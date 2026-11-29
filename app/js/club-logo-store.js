// Saving and loading club logos (GDA-221). Kept in this phone's own storage, NOT in the database, so Back up data,
// Restore and the export can never carry or wipe them. One entry holds every club logo (see club-logo-rules.js).

import { cleanClubLogos } from "./club-logo-rules.js";

const keyName = () => `${self.GAMEDAY_CONFIG?.storageName ?? "gameday"}-club-logos`;

/** Every club logo as saved. A missing or damaged entry gives none (initials). */
export function loadClubLogos() {
  try {
    return cleanClubLogos(localStorage.getItem(keyName()));
  } catch {
    return {};
  }
}

/** Saves the whole map. Throws if the phone refuses (storage full). */
export function saveClubLogos(stored) {
  localStorage.setItem(keyName(), JSON.stringify(stored));
}
