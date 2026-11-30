// Remembered fields (GDA-158). Pure rules, no database or screen here.
// The list is kept in the "meta" store under one key ("fields"), so Back up data and Restore carry it. Each entry is
// { name } or { name, clubId }. The same name may appear under two clubs (separate entries); under one club (or with no
// club) a name is unique ignoring capitalisation. A played game keeps its own copy of the field name (R-C1).

import { tidyName } from "./opposition-rules.js";
import { clubOf } from "./club-rules.js";

export const FIELDS_KEY = "fields";
export const FIELD_TAKEN = "That field is already in this list.";
export const FIELD_NEEDED = "Type a field name.";

const lower = (text) => tidyName(text).toLowerCase();
const sameClub = (a, b) => (a ?? null) === (b ?? null);

/** The saved value as a clean list. Missing (an older backup) or unreadable gives an empty list. */
export function cleanFields(saved) {
  const list = [];
  for (const entry of Array.isArray(saved) ? saved : []) {
    const name = tidyName(entry?.name);
    const clubId = Number.isFinite(entry?.clubId) ? entry.clubId : null;
    if (name && !list.some((f) => lower(f.name) === name.toLowerCase() && sameClub(f.clubId, clubId))) {
      list.push(clubId === null ? { name } : { name, clubId });
    }
  }
  return list;
}

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** The fields for the picker: the relevant club's fields first (A-Z), then every other field A-Z. No club known: all A-Z.
 *  Typed letters filter by name (any capitalisation). A field whose club no longer exists counts as "no club". */
export function fieldsFor(fields, clubs, clubId, typed = "", usedNames = []) {
  const wanted = lower(typed);
  const shown = fields.filter((f) => lower(f.name).includes(wanted));
  // v143: on Home, a field with no club that one of our own Home games was played on also counts as ours
  // (fields saved before the team's Club was set stay "no club").
  const used = new Set(usedNames.map(lower));
  const mine = (f) => clubId !== null && (clubOf(clubs, f) === clubId || (clubOf(clubs, f) === null && used.has(lower(f.name))));
  return [...shown.filter(mine).sort(byName), ...shown.filter((f) => !mine(f)).sort(byName)];
}

/** True when the typed name is not in the list at all (any club), so the picker offers `Add "..." as a new field`. */
export const isNewField = (fields, typed) => tidyName(typed) !== "" && !fields.some((f) => lower(f.name) === lower(typed));

/** The fields of one club, A-Z. */
export const fieldsOfClub = (fields, clubId) => fields.filter((f) => f.clubId === clubId).sort(byName);

/** The club a game's field belongs to when it reaches Full Time (R-C4): Away = the opposition team's club, Home = our club, else none. */
export function groundClubId(game, oppositionTeams, clubs, ourClubId) {
  if (game.venueTag === "Home") {
    return clubOf(clubs, { clubId: ourClubId });
  }
  if (game.venueTag === "Away") {
    const team = oppositionTeams.find((t) => lower(t.name) === lower(game.opposition));
    return clubOf(clubs, team);
  }
  return null;
}

/** The list with this field added under this club (or none). Blank, or already there (any capitalisation): unchanged.
 *  With no club known, a field of that name under any club counts as already there. */
export function withField(fields, name, clubId = null) {
  const tidy = tidyName(name);
  const there = fields.some((f) => lower(f.name) === tidy.toLowerCase() && (clubId === null || sameClub(f.clubId, clubId)));
  return !tidy || there ? fields : [...fields, clubId === null ? { name: tidy } : { name: tidy, clubId }];
}

/** Adds by hand on a club's page. Returns { ok, fields } or { ok: false, message }. */
export function addFieldByHand(fields, name, clubId) {
  const tidy = tidyName(name);
  if (!tidy) {
    return { ok: false, message: FIELD_NEEDED };
  }
  if (fields.some((f) => lower(f.name) === tidy.toLowerCase() && sameClub(f.clubId, clubId))) {
    return { ok: false, message: FIELD_TAKEN };
  }
  return { ok: true, fields: [...fields, { name: tidy, clubId }] };
}

/** Renames one field of a club. Another field of that club with the new name is refused; only the capitals of its own is fine. */
export function renameField(fields, clubId, oldName, newName) {
  const tidy = tidyName(newName);
  if (!tidy) {
    return { ok: false, message: FIELD_NEEDED };
  }
  const mine = (f) => sameClub(f.clubId, clubId);
  if (fields.some((f) => mine(f) && lower(f.name) !== lower(oldName) && lower(f.name) === tidy.toLowerCase())) {
    return { ok: false, message: FIELD_TAKEN };
  }
  return { ok: true, fields: fields.map((f) => (mine(f) && lower(f.name) === lower(oldName) ? { ...f, name: tidy } : f)) };
}

/** Removes one field of a club. */
export const removeField = (fields, clubId, name) => fields.filter((f) => !(sameClub(f.clubId, clubId) && lower(f.name) === lower(name)));

/** Deleting a club keeps its fields as "no club" (R-C3). A name already in the list with no club is not doubled. */
export function clearClubFromFields(fields, clubId) {
  return fields.reduce((list, f) => {
    if (f.clubId !== clubId) {
      return [...list, f];
    }
    return list.some((x) => x.clubId == null && lower(x.name) === lower(f.name)) ? list : [...list, { name: f.name }];
  }, []);
}

/** The last words of a name that must stay visible when it is cut: the last word, plus the one before it when the last is a number. */
export function tailOf(name) {
  const words = tidyName(name).split(" ");
  const keep = words.length > 1 && /\d/.test(words[words.length - 1]) ? 2 : 1;
  return words.slice(-keep).join(" ");
}

/**
 * The name as shown in a row (criterion 6). If it fits, it is returned whole. Only if it does not fit is it cut in the
 * middle ("Lanham Pa…Field 2"): the start is trimmed until it fits, the tail stays. `fits(text)` says whether the text fits the row.
 */
export function cutMiddle(name, fits) {
  if (fits(name)) {
    return name;
  }
  const tail = tailOf(name);
  const room = name.length - tail.length; // the most start letters there could be
  let low = 0;
  let high = Math.max(0, room - 1);
  while (low < high) { // the longest start that still fits
    const mid = Math.ceil((low + high) / 2);
    fits(name.slice(0, mid).trimEnd() + "…" + tail) ? (low = mid) : (high = mid - 1);
  }
  return name.slice(0, low).trimEnd() + "…" + tail;
}
