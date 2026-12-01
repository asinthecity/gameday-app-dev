// Club logos (GDA-221). Pure rules, no database or screen here.
// A club logo is kept on this phone only (never in Back up data or the export), keyed by the club's id.
// Each saved entry also remembers the club's name, so a restore that brings back a different club under the
// same id can never show the old club's logo: the name must match, otherwise the club shows initials.
// Saved shape: { [clubId]: { name, data } }.

import { isStoredLogo } from "./photo-rules.js";
import { tidyName } from "./opposition-rules.js";

const sameName = (a, b) => tidyName(a).toLowerCase() === tidyName(b).toLowerCase();

/** The saved text as a clean map. Anything unreadable or not our own small picture is dropped. */
export function cleanClubLogos(text) {
  let saved;
  try {
    saved = JSON.parse(text ?? "{}");
  } catch {
    return {};
  }
  const clean = {};
  for (const [id, entry] of Object.entries(saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {})) {
    if (Number.isFinite(Number(id)) && typeof entry?.name === "string" && isStoredLogo(entry.data)) {
      clean[id] = { name: entry.name, data: entry.data };
    }
  }
  return clean;
}

/** The logo to show for a club: only when the club still exists and the entry was saved under its name. */
export function logoOfClub(stored, club) {
  const entry = club ? stored[club.id] : null;
  return entry && sameName(entry.name, club.name) ? entry.data : null;
}

/** GDA-225 (R-C11): what our own team shows: its own logo, else its club's logo, else null (initials). Nothing is copied or saved. */
export function logoOfTeam(ownLogo, clubId, clubs, stored) {
  return ownLogo || logoOfClub(stored, clubs.find((c) => c.id === clubId)) || null;
}

/** The logo for an opposition team name: its club's logo, or null (no such team, no club, club deleted, no logo). */
export function logoForOpposition(name, oppositionTeams, clubs, stored) {
  const team = oppositionTeams.find((t) => sameName(t.name, name));
  return logoOfClub(stored, clubs.find((c) => c.id === team?.clubId));
}

/** Sets a club's logo (one per club). */
export function withClubLogo(stored, club, data) {
  return { ...stored, [club.id]: { name: club.name, data } };
}

/** Removes a club's logo (also used when the club is deleted). */
export function withoutClubLogo(stored, id) {
  const { [id]: _gone, ...rest } = stored;
  return rest;
}

/** The logo follows a rename: the entry takes the new name. */
export function renamedClubLogo(stored, id, newName) {
  return stored[id] ? { ...stored, [id]: { ...stored[id], name: newName } } : stored;
}
