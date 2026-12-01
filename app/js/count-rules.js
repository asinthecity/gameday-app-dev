// The plain rules for the anonymous count (GDA-222). No saving and no network here, so they can be tested alone.
//
// What may leave the phone: one event name ("first-open" or "updated-to-vN") and GoatCounter's own "event" flag.
// No cookie, no ID, no game data. Counting is off unless the copy's config.js names a GoatCounter site code,
// so the test copy (which has none) never counts.

/** The keys in the app's meta store: "has this phone been counted" and "the last version counted". */
export const COUNTED_KEY = "countedFirstOpen";
export const COUNTED_VERSION_KEY = "countedVersion";

/** The one plain line in the ☰ menu, shown only while counting is on. */
export const COUNT_NOTE = "The app sends an anonymous count when it's first opened and when it updates. No game data.";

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
