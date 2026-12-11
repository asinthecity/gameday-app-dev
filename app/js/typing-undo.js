// GDA-265: iPhone "Shake to Undo" offers "Undo Typing" (even when the phone is only turned) while the page still holds
// typing undo memory. Blurring a box does not clear that memory. This clears it once typing has finished.

const TEXT_BOXES = "input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea";

/** True while the user is in a text box (typing: leave their undo memory alone). */
function typingNow() {
  const active = document.activeElement;
  return !!active && active.matches?.(TEXT_BOXES);
}

/**
 * Empties the page's typing undo memory. Safe to call at any time: it does nothing while a text box has focus,
 * and the undo steps cannot change anything: every text box still on the page gets its value put back, and the
 * input events the undo fires are swallowed so no screen reacts to them.
 */
export function clearTypingUndo() {
  if (typingNow() || !document.queryCommandEnabled?.("undo")) {
    return;
  }
  const boxes = [...document.querySelectorAll(TEXT_BOXES)].map((box) => [box, box.value]);
  const swallow = (event) => event.stopImmediatePropagation();
  document.addEventListener("input", swallow, true);
  document.addEventListener("beforeinput", swallow, true);
  try {
    for (let steps = 0; steps < 500 && document.queryCommandEnabled("undo"); steps++) {
      if (!document.execCommand("undo")) {
        break; // nothing more to undo (or the browser refused): stop rather than loop
      }
    }
  } catch (error) {
    console.warn("Could not clear the typing undo memory", error);
  } finally {
    document.removeEventListener("input", swallow, true);
    document.removeEventListener("beforeinput", swallow, true);
    for (const [box, value] of boxes) {
      if (box.value !== value) {
        box.value = value; // setting the value in code adds no undo step
      }
    }
  }
}

/** Clears the memory after a redraw and whenever a text box loses focus (a pop-up closing without a redraw). */
export function watchTypingUndo() {
  document.addEventListener("focusout", () => setTimeout(clearTypingUndo, 0));
}
