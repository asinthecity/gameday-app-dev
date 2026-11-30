// Remembered opposition teams (GDA-168). Pure rules, no database or screen here.
// The list is kept in the "meta" store under one key, so Back up data and Restore carry it with no database upgrade.
// Each entry is { name, teamId } and, once a club is chosen (GDA-220), { name, teamId, clubId }. `teamId` is the one of OUR teams
// the entry belongs to (R-C7). A name is unique ignoring capitalisation WITHIN one of our teams. A game keeps its own copy of
// the name (R-C1), so nothing here ever touches a game. An older entry with no teamId is given one by `assignOwners` (R-C8).

export const OPPOSITION_KEY = "oppositionTeams";
export const NAME_TAKEN = "That team is already in the list.";
export const NAME_NEEDED = "Type a team name.";

/** A name tidied for use: leading and trailing spaces removed, inner runs of spaces made one. */
export const tidyName = (text) => String(text ?? "").trim().replace(/\s+/g, " ");

const sameName = (a, b) => tidyName(a).toLowerCase() === tidyName(b).toLowerCase();

const sameOwner = (a, b) => (a ?? null) === (b ?? null);

/** The saved value as a clean list: unreadable or missing gives an empty list (an older backup has none). An entry may have no teamId yet. */
export function cleanList(saved) {
  const list = [];
  for (const entry of Array.isArray(saved) ? saved : []) {
    const name = tidyName(entry?.name);
    const teamId = Number.isFinite(entry?.teamId) ? entry.teamId : null;
    if (name && !list.some((t) => sameOwner(t.teamId, teamId) && sameName(t.name, name))) {
      list.push({ name, ...(teamId === null ? {} : { teamId }), ...(Number.isFinite(entry?.clubId) ? { clubId: entry.clubId } : {}) });
    }
  }
  return list;
}

/** Only the teams that belong to this one of our teams (R-C7). */
export const ofOurTeam = (list, teamId) => list.filter((t) => t.teamId === teamId);

/**
 * R-C8: gives every entry with no owner to the team(s) that played it (by finished games, a copy per team if two of our
 * teams played it), otherwise to `fallbackTeamId`. Entries that already have an owner are untouched. `games` are all games.
 * Returns the same list object when nothing needed changing.
 */
export function assignOwners(list, games, fallbackTeamId) {
  if (!list.some((t) => t.teamId === undefined)) {
    return list;
  }
  const next = list.filter((t) => t.teamId !== undefined);
  for (const entry of list.filter((t) => t.teamId === undefined)) {
    const played = new Set(games.filter((g) => g.state === "finished" && Number.isFinite(g.teamId) && sameName(g.opposition, entry.name)).map((g) => g.teamId));
    for (const teamId of played.size ? played : [fallbackTeamId]) {
      if (!next.some((t) => t.teamId === teamId && sameName(t.name, entry.name))) {
        next.push({ ...entry, teamId });
      }
    }
  }
  return next;
}

/** A–Z, ignoring capitalisation. */
export const sortedList = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

/** The whole list with this name added to one of our teams' lists. Already there (any capitalisation) or blank: returned unchanged. */
export function withTeam(list, name, teamId) {
  const tidy = tidyName(name);
  return !tidy || ofOurTeam(list, teamId).some((t) => sameName(t.name, tidy)) ? list : [...list, { name: tidy, teamId }];
}

/** Teams whose name contains the typed letters (any capitalisation), A–Z. Nothing typed shows every team. */
export function matching(list, typed) {
  const wanted = tidyName(typed).toLowerCase();
  return sortedList(list).filter((t) => t.name.toLowerCase().includes(wanted));
}

/** True when the typed name is not already in the list, so the picker offers `Add "..." as a new team`. */
export const isNewName = (list, typed) => tidyName(typed) !== "" && !list.some((t) => sameName(t.name, typed));

/** Adds by hand (☰ > Opposition teams) to one team's list. Returns { ok, list } (the whole list) or { ok: false, message }. */
export function addByHand(list, teamId, name, clubId = null) {
  const tidy = tidyName(name);
  if (!tidy) {
    return { ok: false, message: NAME_NEEDED };
  }
  if (ofOurTeam(list, teamId).some((t) => sameName(t.name, tidy))) {
    return { ok: false, message: NAME_TAKEN };
  }
  return { ok: true, list: [...list, { name: tidy, teamId, ...(clubId === null ? {} : { clubId }) }] };
}

/** The entry with this club (a number), or with no club (null). `undefined` leaves the club as it was. */
function withClub(team, clubId) {
  if (clubId === undefined) {
    return team;
  }
  const { clubId: _old, ...rest } = team;
  return clubId === null ? rest : { ...rest, clubId };
}

/** Renames one of this team's opposition teams and, if `clubId` is given (a number, or null for no club), sets its club. A name already used by ANOTHER team in the same list is refused; changing only the capitals of its own name is fine. */
export function renameTeam(list, teamId, oldName, newName, clubId) {
  const tidy = tidyName(newName);
  if (!tidy) {
    return { ok: false, message: NAME_NEEDED };
  }
  const mine = ofOurTeam(list, teamId);
  if (mine.some((t) => !sameName(t.name, oldName) && sameName(t.name, tidy))) {
    return { ok: false, message: NAME_TAKEN };
  }
  return { ok: true, list: list.map((t) => (t.teamId === teamId && sameName(t.name, oldName) ? withClub({ ...t, name: tidy }, clubId) : t)) };
}

/** Removes one team from one of our teams' lists. */
export const removeTeam = (list, teamId, name) => list.filter((t) => !(t.teamId === teamId && sameName(t.name, name)));

/** R-C8: deleting one of our teams removes its opposition list. */
export const withoutOwner = (list, teamId) => list.filter((t) => t.teamId !== teamId);
