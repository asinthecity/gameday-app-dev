// Saving and loading the remembered opposition teams (GDA-168). One list in the "meta" store, so it is part of
// Back up data and Restore. A game is never read or written here (R-C1).

import { getMeta, setMeta } from "./db.js";
import { OPPOSITION_KEY, cleanList } from "./opposition-rules.js";

/** The remembered teams, [{ name }]. Missing or unreadable gives an empty list. */
export async function loadOpposition(db) {
  return cleanList(await getMeta(db, OPPOSITION_KEY));
}

/** Saves the whole list (add by hand, rename, delete). One small write. */
export function saveOpposition(db, list) {
  return setMeta(db, OPPOSITION_KEY, list);
}
