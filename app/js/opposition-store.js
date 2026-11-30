// Saving and loading the remembered opposition teams (GDA-168). One list in the "meta" store, so it is part of
// Back up data and Restore. A game is never read or written here (R-C1).

import { change, getMeta, setMeta } from "./db.js";
import { CLUBS_KEY, cleanClubs, deleteClub } from "./club-rules.js";
import { OPPOSITION_KEY, assignOwners, cleanList } from "./opposition-rules.js";
import { FIELDS_KEY, cleanFields, clearClubFromFields } from "./field-rules.js";

/** The remembered teams, [{ name }]. Missing or unreadable gives an empty list. */
export async function loadOpposition(db) {
  return cleanList(await getMeta(db, OPPOSITION_KEY));
}

/**
 * R-C8: once, on load: opposition teams with no owning team go to the team that played them, else `fallbackTeamId` (the current team).
 * Saved in one transaction, and only when something changed. Never reads or writes a game's contents beyond looking.
 */
export function giveOppositionOwners(db, fallbackTeamId) {
  return change(db, ["meta", "games"], (tx) => {
    const meta = tx.objectStore("meta");
    meta.get(OPPOSITION_KEY).onsuccess = (saved) => {
      const before = cleanList(saved.target.result?.value);
      if (!before.some((t) => t.teamId === undefined)) {
        return;
      }
      tx.objectStore("games").getAll().onsuccess = (games) => {
        meta.put({ key: OPPOSITION_KEY, value: assignOwners(before, games.target.result, fallbackTeamId) });
      };
    };
  });
}

/** Saves the whole list (add by hand, rename, delete). One small write. */
export function saveOpposition(db, list) {
  return setMeta(db, OPPOSITION_KEY, list);
}

// ---- Clubs (GDA-220): the club list and the links to it live in "meta" (and our teams' records), so Back up data carries them ----
/** The clubs, [{ id, name }]. Missing or unreadable gives an empty list. */
export async function loadClubs(db) {
  return cleanClubs(await getMeta(db, CLUBS_KEY));
}

/** The remembered fields, [{ name, clubId? }] (GDA-158). Missing (an older backup) gives an empty list. */
export async function loadFields(db) {
  return cleanFields(await getMeta(db, FIELDS_KEY));
}

/** Saves the whole field list (add, rename, delete on a club's page). */
export function saveFields(db, fields) {
  return setMeta(db, FIELDS_KEY, fields);
}

/** Saves the whole club list (add, rename). */
export function saveClubs(db, clubs) {
  return setMeta(db, CLUBS_KEY, clubs);
}

/** Deletes a club, then clears it from teams and our own Teams, all in ONE transaction. A played game is never read or written (R-C1, R-C3). */
export function deleteClubEverywhere(db, id) {
  return change(db, ["meta", "teams"], (tx) => {
    const meta = tx.objectStore("meta");
    const teams = tx.objectStore("teams");
    meta.get(CLUBS_KEY).onsuccess = (c) => {
      meta.get(OPPOSITION_KEY).onsuccess = (o) => {
        meta.get(FIELDS_KEY).onsuccess = (fl) => meta.put({ key: FIELDS_KEY, value: clearClubFromFields(cleanFields(fl.target.result?.value), id) }); // R-C3
        teams.getAll().onsuccess = (t) => {
          const result = deleteClub(cleanClubs(c.target.result?.value), cleanList(o.target.result?.value), t.target.result, id);
          meta.put({ key: CLUBS_KEY, value: result.clubs });
          meta.put({ key: OPPOSITION_KEY, value: result.oppositionTeams });
          result.ourTeams.forEach((team, i) => {
            if (team !== t.target.result[i]) {
              teams.put(team);
            }
          });
        };
      };
    };
  });
}
