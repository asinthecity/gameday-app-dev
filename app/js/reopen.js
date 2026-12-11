// GDA-265: iPhone "Shake to Undo" offers "Undo Typing" (even when the phone is only turned) while the page still holds
// typing undo memory. Blurring a box does not clear it, and nothing in a page can empty it, except loading the page again.
// So once typing has finished and everything is saved, the app reloads itself once and reopens on the same screen.
//
// This file only decides WHEN to reload and keeps the "reopen here" note. What counts as a safe moment, what the note
// holds and how to wait for saves are given by main.js, so every rule about the app's own state lives there.

const NOTE_KEY = "gamedayReopen";
const QUIET_MS = 400; // typing must have stopped this long (a tap from one box to the next must not reload)

const TEXT_BOXES = "input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea";

let typed = false; // true once the user has typed since this page loaded. A reload starts it at false: one reload per round of typing.
let timer = null;
let reloading = false;
let hooks = null; // { isSafe(), makeNote(), flushSaves() }, given by main.js

const typingNow = () => !!document.activeElement?.matches?.(TEXT_BOXES);

// Checks in the test runs switch the reload off (set before the page loads) unless the check is about it.
const switchedOff = () => window.__noReopen === true;

async function attempt() {
  timer = null;
  if (!typed || reloading || switchedOff() || typingNow() || !hooks.isSafe()) {
    return; // not a quiet moment: the next draw or focus change tries again
  }
  reloading = true;
  try {
    await hooks.flushSaves(); // every save to the phone's database has finished
    if (typingNow() || !hooks.isSafe()) {
      reloading = false; // something happened while waiting: try again at the next quiet moment
      return;
    }
    sessionStorage.setItem(NOTE_KEY, JSON.stringify(hooks.makeNote()));
    typed = false;
    window.location.reload();
  } catch (error) {
    reloading = false;
    console.warn("Could not reload after typing", error); // harmless: the app just carries on as before
  }
}

/** Asks for a reload at the next quiet moment (only does anything if the user has typed since the page loaded). */
export function reloadIfTyped() {
  if (!typed || reloading) {
    return;
  }
  clearTimeout(timer);
  timer = setTimeout(attempt, QUIET_MS);
}

/** Starts watching. `given` = { isSafe, makeNote, flushSaves } from main.js. */
export function watchTypingReload(given) {
  hooks = given;
  document.addEventListener("input", (event) => {
    if (event.target?.matches?.(TEXT_BOXES)) {
      typed = true;
    }
  }, true);
  document.addEventListener("focusout", () => reloadIfTyped());
}

/** The note left by the last reload, read once and removed at once (so it can never be used twice), or null. */
export function takeReopenNote() {
  try {
    const text = sessionStorage.getItem(NOTE_KEY);
    sessionStorage.removeItem(NOTE_KEY);
    const note = text ? JSON.parse(text) : null;
    return note && typeof note === "object" ? note : null;
  } catch {
    return null;
  }
}
