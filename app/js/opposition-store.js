// Saving and loading the remembered opposition teams (GDA-168). One list in the "meta" store, so it is part of
// Back up data and Restore. A game is never read or written here (R-C1).

import { change, getMeta, setMeta } from "./db.js";
import { CLUBS_KEY, cleanClubs, deleteClub } from "./club-rules.js";
import { OPPOSITION_KEY, cleanList } from "./opposition-rules.js";

/** The remembered teams, [{ name }]. Missing or unreadable gives an empty list. */
export async function loadOpposition(db) {
  return cleanList(await getMeta(db, OPPOSITION_KEY));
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
