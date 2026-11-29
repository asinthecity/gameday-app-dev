// Clubs (GDA-220). Pure rules, no database or screen here.
// Clubs are one list in the "meta" store under "clubs": [{ id, name }]. A team (opposition entry or one of our own Teams)
// links to a club by `clubId`. A club name is unique ignoring capitalisation. A played game keeps its own copy of the
// names (R-C1), so nothing here touches a game. Deleting a club leaves its teams with no club (R-C3).

import { tidyName } from "./opposition-rules.js";

export const CLUBS_KEY = "clubs";
export const CLUB_TAKEN = "That club is already in the list.";
export const CLUB_NEEDED = "Type a club name.";

const sameName = (a, b) => tidyName(a).toLowerCase() === tidyName(b).toLowerCase();

/** The saved value as a clean list. Missing (an older backup) or unreadable gives an empty list. */
export function cleanClubs(saved) {
  const list = [];
  for (const entry of Array.isArray(saved) ? saved : []) {
    const name = tidyName(entry?.name);
    if (name && Number.isFinite(entry?.id) && !list.some((c) => c.id === entry.id || sameName(c.name, name))) {
      list.push({ id: entry.id, name });
    }
  }
  return list;
}

/** A-Z, ignoring capitalisation. */
export const sortedClubs = (clubs) => [...clubs].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

/** Adds a club. Returns { ok, clubs } or { ok: false, message } (empty, or the same name in any capitalisation). */
export function addClub(clubs, name) {
  const tidy = tidyName(name);
  if (!tidy) {
    return { ok: false, message: CLUB_NEEDED };
  }
  if (clubs.some((c) => sameName(c.name, tidy))) {
    return { ok: false, message: CLUB_TAKEN };
  }
  const id = clubs.reduce((top, c) => Math.max(top, c.id), 0) + 1;
  return { ok: true, clubs: [...clubs, { id, name: tidy }], id };
}

/** Renames a club. Another club's name is refused; changing only the capitals of its own name is fine. */
export function renameClub(clubs, id, name) {
  const tidy = tidyName(name);
  if (!tidy) {
    return { ok: false, message: CLUB_NEEDED };
  }
  if (clubs.some((c) => c.id !== id && sameName(c.name, tidy))) {
    return { ok: false, message: CLUB_TAKEN };
  }
  return { ok: true, clubs: clubs.map((c) => (c.id === id ? { ...c, name: tidy } : c)) };
}

/** Deletes a club (R-C3). Opposition teams and our own Teams that used it keep everything else and now have no club. */
export function deleteClub(clubs, oppositionTeams, ourTeams, id) {
  const clear = ({ clubId, ...rest }) => (clubId === id ? rest : { clubId, ...rest });
  return {
    clubs: clubs.filter((c) => c.id !== id),
    oppositionTeams: oppositionTeams.map((t) => (t.clubId === id ? clear(t) : t)),
    ourTeams: ourTeams.map((t) => (t.clubId === id ? { ...t, clubId: null } : t)),
  };
}

/** Which club a team shows under: its clubId if that club still exists, otherwise none (null). */
export const clubOf = (clubs, team) => (clubs.some((c) => c.id === team?.clubId) ? team.clubId : null);
