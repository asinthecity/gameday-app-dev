import { isBye } from "./game-rules.js";
import { isDemoTeam } from "./tour-rules.js";

// The plain rules for the anonymous count (GDA-222). No saving and no network here, so they can be tested alone.
//
// What may leave the phone: one event name ("first-open", "updated-to-vN" or, GDA-256, "game-completed/<phone number>")
// and GoatCounter's own "event" flag. No cookie, no name, no team, no score, no game data. The phone number is random, made the
// first time a real game is finished, kept only in this phone's meta store and never put in a backup or export. Counting is off unless the copy's config.js names a GoatCounter site code,
// so the test copy (which has none) never counts.

/** The keys in the app's meta store: "has this phone been counted" and "the last version counted". */
export const COUNTED_KEY = "countedFirstOpen";
export const COUNTED_VERSION_KEY = "countedVersion";

/** GDA-256: the meta key holding this phone's random number. Made at the first finished game, not at first open. */
export const COUNT_ID_KEY = "countId";

/** The plain note on About, shown only while counting is on (Ben's words, GDA-256). */
export const COUNT_NOTE = "All your team's data stays on your phone. Game details, player names and photos never go anywhere. The app only counts basic activity, like games played, without knowing who you are. Back up your data somewhere safe now and then.";

const ID_LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const ID_LENGTH = 16;

/** A random phone number: 16 letters and digits from 16 random bytes (a crypto source is passed in, so this is testable). */
export function makePhoneId(randomBytes) {
  let id = "";
  for (let i = 0; i < ID_LENGTH; i++) {
    id += ID_LETTERS[randomBytes[i] % ID_LETTERS.length];
  }
  return id;
}

/** True for a usable stored number: at least 12 letters and digits. */
export function isPhoneId(value) {
  return typeof value === "string" && /^[a-z0-9]{12,}$/i.test(value);
}

/** The event path for one finished game: "game-completed/<phone number>". */
export function gameCompletedPath(phoneId) {
  return "game-completed/" + phoneId;
}

/**
 * Which finished games count: a real game that has just been saved at Full Time for the first time.
 * Not a bye, not a game of the Demo team, and not a game that was already finished (viewing, editing or saving it again).
 */
export function countsGame(game, team, wasFinished) {
  return Boolean(game) && !wasFinished && !isBye(game) && !isDemoTeam(team);
}

/** A backup or export never carries the phone number: the meta records without it. */
export function withoutPhoneId(meta) {
  return meta.filter((record) => record.key !== COUNT_ID_KEY);
}

/** After a restore the phone keeps its own number: the restored meta records plus this phone's (if it had one). */
export function withPhoneId(meta, phoneId) {
  return isPhoneId(phoneId) ? [...withoutPhoneId(meta), { key: COUNT_ID_KEY, value: phoneId }] : withoutPhoneId(meta);
}

/** A site code is letters, digits and dashes only; anything else (or nothing) means counting is off. */
export function siteCode(config) {
  const code = config?.goatcounter;
  return typeof code === "string" && /^[a-z0-9-]+$/i.test(code) ? code : null;
}

/** The one address a count goes to, using GoatCounter's own parameters only: p (the event name) and e (it is an event). */
export function countAddress(code, eventName) {
  return `https://${code}.goatcounter.com/count?p=${encodeURIComponent(eventName)}&e=true`;
}

/**
 * Decides what to count when the app opens.
 * saved = { counted, lastVersion } as stored on the phone; version = this app's version.
 * Returns { events: [names to send], save: { counted, lastVersion } or null if nothing changes }.
 * A first open stores the current version too, so an existing phone counts once and never sends both events in one run.
 */
export function decideCount(code, saved, version) {
  if (!code) {
    return { events: [], save: null };
  }
  if (!saved.counted) {
    return { events: ["first-open"], save: { counted: true, lastVersion: version } };
  }
  if (saved.lastVersion !== version) {
    return { events: ["updated-to-v" + version], save: { counted: true, lastVersion: version } };
  }
  return { events: [], save: null };
}
