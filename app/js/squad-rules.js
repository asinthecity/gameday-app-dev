// Squad rules. No screen code and no storage here, so they run under `node --test`.

// The number of placeholder colours (.c0 to .c7 in style.css).
export const COLOUR_COUNT = 8;

/** Removes spaces before and after: "  Kit " becomes "Kit". */
export function cleanName(text) {
  return String(text ?? "").trim();
}

/** A blank name, or only spaces, cannot be saved. */
export function canSaveName(text) {
  return cleanName(text).length > 0;
}

/**
 * The placeholder text: the first two letters in capitals, or one letter for a
 * one-letter name. Characters that are not letters are skipped ("O'Neil" gives
 * "ON"). A name with no letters or digits at all shows its first two characters.
 */
export function initialsFor(name) {
  const letters = name.match(/\p{L}\p{M}*|\p{N}/gu) ?? Array.from(name);
  return letters.slice(0, 2).join("").toUpperCase();
}

export const NUMBER_PROBLEM = "Enter a whole number from 0 to 99";

/**
 * GDA-73: the shirt number typed in the box. Blank means no number (value null). Otherwise one or two digits
 * (0 to 99; "07" is 7). Anything else (negative, decimal, 3 digits, letters) is refused: ok is false.
 */
export function parseShirtNumber(text) {
  const typed = String(text ?? "").trim();
  if (typed === "") {
    return { ok: true, value: null };
  }
  return /^\d{1,2}$/.test(typed) ? { ok: true, value: Number(typed) } : { ok: false, value: null };
}

/** A player's shirt number if they have one (0 counts), otherwise null. Old players have none. */
export function shirtNumberOf(player) {
  return Number.isInteger(player?.number) ? player.number : null;
}

/**
 * The colour for a new player, taken in turn. The count includes removed
 * players, so it only ever goes up. The colour is stored with the player and
 * never worked out again, so it survives restarts and renames.
 */
export function colourForNewPlayer(playersEverAdded) {
  return playersEverAdded % COLOUR_COUNT;
}

/** Alphabetical by name, ignoring capitals. Two players of the same name keep the order they were added. */
export function compareByName(a, b) {
  return a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id - b.id;
}

/** The squad as shown: removed players left out, in alphabetical order. */
export function squadInOrder(allPlayers) {
  return allPlayers.filter((player) => player.active).sort(compareByName);
}

/** The same name for this check: spaces at either end and capitals are ignored. */
const sameName = (a, b) => cleanName(a).toLowerCase() === cleanName(b).toLowerCase();

/**
 * The refusal shown when a first name is already in the squad (GDA-197), or "" if the name is free.
 * `squad` is the one team's players still in the squad (removed players do not count).
 * `exceptId` is the player being edited, who never clashes with themselves.
 */
export function duplicateNameMessage(squad, name, exceptId = null) {
  const tidy = cleanName(name);
  if (!squad.some((player) => player.active !== false && player.id !== exceptId && sameName(player.name, tidy))) {
    return "";
  }
  return `${tidy} is already in the squad. Add a letter to tell them apart, e.g. ${tidy} M.`;
}
