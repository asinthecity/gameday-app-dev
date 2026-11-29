// Remembered opposition teams (GDA-168). Pure rules, no database or screen here.
// The list is kept in the "meta" store under one key, so Back up data and Restore carry it with no database upgrade.
// Each entry is { name } or, once a club is chosen (GDA-220), { name, clubId }. A name is unique ignoring capitalisation. A game keeps its own copy of the name (R-C1),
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
      list.push(Number.isFinite(entry?.clubId) ? { name, clubId: entry.clubId } : { name });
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
export function addByHand(list, name, clubId = null) {
  const tidy = tidyName(name);
  if (!tidy) {
    return { ok: false, message: NAME_NEEDED };
  }
  return list.some((t) => sameName(t.name, tidy)) ? { ok: false, message: NAME_TAKEN } : { ok: true, list: withTeam(list, tidy).map((t) => (t.name === tidy && clubId !== null ? { ...t, clubId } : t)) };
}

/** The entry with this club (a number), or with no club (null). `undefined` leaves the club as it was. */
function withClub(team, clubId) {
  if (clubId === undefined) {
    return team;
  }
  const { clubId: _old, ...rest } = team;
  return clubId === null ? rest : { ...rest, clubId };
}

/** Renames one team and, if `clubId` is given (a number, or null for no club), sets its club. A name already used by ANOTHER team is refused; changing only the capitals of its own name is fine. */
export function renameTeam(list, oldName, newName, clubId) {
  const tidy = tidyName(newName);
  if (!tidy) {
    return { ok: false, message: NAME_NEEDED };
  }
  if (list.some((t) => !sameName(t.name, oldName) && sameName(t.name, tidy))) {
    return { ok: false, message: NAME_TAKEN };
  }
  return { ok: true, list: list.map((t) => (sameName(t.name, oldName) ? withClub({ ...t, name: tidy }, clubId) : t)) };
}

/** Removes one team from the list. */
export const removeTeam = (list, name) => list.filter((t) => !sameName(t.name, name));
