// The thin sender for the anonymous count (GDA-222). The rules are in count-rules.js.
//
// Fire and forget: the marks are saved first (so a count is never sent twice), then the request goes out
// and is not waited for. A failure, a block or no answer is ignored: no message, no retry, no queue.

import { getMeta, setMeta } from "./db.js";
import { COUNTED_KEY, COUNTED_VERSION_KEY, COUNT_ID_KEY, countAddress, countsGame, decideCount, gameCompletedPath, isPhoneId, makePhoneId, siteCode } from "./count-rules.js";

/** Sends one count. Nothing but the address: no cookies, no referrer, no body. Never throws, never waited for. */
function send(address) {
  try {
    fetch(address, { mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true }).catch(() => {});
  } catch {
    // Counting must never disturb the app.
  }
}

/** Called once when the app opens. Does nothing at all on a copy with no site code. */
export async function countOnOpen(db, config, version) {
  try {
    const code = siteCode(config);
    if (!code) {
      return;
    }
    const saved = { counted: await getMeta(db, COUNTED_KEY), lastVersion: await getMeta(db, COUNTED_VERSION_KEY) };
    const { events, save } = decideCount(code, saved, version);
    if (save) {
      await setMeta(db, COUNTED_KEY, save.counted);
      await setMeta(db, COUNTED_VERSION_KEY, save.lastVersion);
    }
    events.forEach((name) => send(countAddress(code, name)));
  } catch {
    // Lost silently.
  }
}

/**
 * GDA-256: called after End game and save has succeeded (never before, never inside the save). Sends one event for a real game
 * finished for the first time. Makes this phone's random number on first use. Never throws and is never waited for by the screen.
 */
export async function countGameFinished(db, config, game, team, wasFinished) {
  try {
    const code = siteCode(config);
    if (!code || !countsGame(game, team, wasFinished)) {
      return;
    }
    let phoneId = await getMeta(db, COUNT_ID_KEY);
    if (!isPhoneId(phoneId)) {
      phoneId = makePhoneId(crypto.getRandomValues(new Uint8Array(16)));
      await setMeta(db, COUNT_ID_KEY, phoneId);
    }
    send(countAddress(code, gameCompletedPath(phoneId)));
  } catch {
    // Lost silently: the game is already saved.
  }
}
