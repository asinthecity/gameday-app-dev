// Remembered opposition teams (GDA-168). Pure rules, no database or screen here.
// The list is kept in the "meta" store under one key, so Back up data and Restore carry it with no database upgrade.
// Each entry is { name }. A name is unique ignoring capitalisation. A game keeps its own copy of the name (R-C1),
// so nothing here ever touches a game.

export const OPPOSITION_KEY = "oppositionTeams";
export const NAME_TAKEN = "That team is already in the list.";
export const NAME_NEEDED = "Type a team name.";

/** A name tidied for use: leading and trailing spaces removed, inner runs of spaces made one. */
export const tidyName = (text) => String(text ?? "").trim().replace(/\s+/g, " ");

const sameName = (a, b) => tidyName(a).toLowerCase() === tidyName(b).toLowerCase();

/** The saved value as a clean list: unreadable or missing gives an empty list (an older backup has none). */
export function cleanList(saved) {
  const list = [];
  for (const entry of Array.isArray(saved) ? saved : []) {
    const name = tidyName(entry?.name);
    if (name && !list.some((t) => sameName(t.name, name))) {
      list.push({ name });
    }
  }
  return list;
}

/** A–Z, ignoring capitalisation. */
export const sortedList = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

/** The list with this name added. Already there (any capitalisation) or blank: the list is returned unchanged. */
export function withTeam(list, name) {
  const tidy = tidyName(name);
  return !tidy || list.some((t) => sameName(t.name, tidy)) ? list : [...list, { name: tidy }];
}

/** Teams whose name contains the typed letters (any capitalisation), A–Z. Nothing typed shows every team. */
export function matching(list, typed) {
  const wanted = tidyName(typed).toLowerCase();
  return sortedList(list).filter((t) => t.name.toLowerCase().includes(wanted));
}

/** True when the typed name is not already in the list, so the picker offers `Add "..." as a new team`. */
export const isNewName = (list, typed) => tidyName(typed) !== "" && !list.some((t) => sameName(t.name, typed));

/** Adds by hand (☰ > Clubs > Add a team). Returns { ok, list } or { ok: false, message }. */
export function addByHand(list, name) {
  const tidy = tidyName(name);
  if (!tidy) {
    return { ok: false, message: NAME_NEEDED };
  }
  return list.some((t) => sameName(t.name, tidy)) ? { ok: false, message: NAME_TAKEN } : { ok: true, list: withTeam(list, tidy) };
}

/** Renames one team. A name already used by ANOTHER team is refused; changing only the capitals of its own name is fine. */
export function renameTeam(list, oldName, newName) {
  const tidy = tidyName(newName);
  if (!tidy) {
    return { ok: false, message: NAME_NEEDED };
  }
  if (list.some((t) => !sameName(t.name, oldName) && sameName(t.name, tidy))) {
    return { ok: false, message: NAME_TAKEN };
  }
  return { ok: true, list: list.map((t) => (sameName(t.name, oldName) ? { ...t, name: tidy } : t)) };
}

/** Removes one team from the list. */
export const removeTeam = (list, name) => list.filter((t) => !sameName(t.name, name));
