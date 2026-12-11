// The season List (GDA-48): who is listed, in what order. No screen code, so it runs under `node --test`.
// It only orders what GDA-173 (seasonTotals) already worked out. It never ranks, suggests or highlights:
// the coach chooses the sort by tapping a heading, and the app never sorts by itself.

import { AREAS } from "./season-rules.js";

/** The List's columns, in order: the name, the four areas, then Player of the day (GDA-264). */
export const LIST_COLUMNS = ["name", ...AREAS, "potd"];

const byName = (a, b) => a.name.localeCompare(b.name);

/**
 * @param {object[]} players  the current squad [{ id, name }]
 * @param {Map} totals        seasonTotals(...).players (id -> PlayerSeason)
 * @param {number[]} absentIds players marked Absent for this game
 * @param {{column: string, descending: boolean}} sort
 * @returns {{ here: Row[], absent: Row[] }}   Row = { id, name, played, percent: {Goal.. Attack}, level: {Goal.. Attack} 0..3, potd } (percent null = show a dash)
 *
 * Absent players are listed last, under their own heading, sorted the same way within it.
 * On an area column, players with no minutes (dashes) come last in BOTH directions.
 * Ties are always by name A to Z. The sort uses the whole-number percent that is shown.
 */
export function listRows(players, totals, absentIds, sort) {
  const rows = players.map((p) => {
    const season = totals.get(p.id);
    const zero = Object.fromEntries(AREAS.map((a) => [a, 0]));
    const none = Object.fromEntries(AREAS.map((a) => [a, null]));
    // "played" here means "has minutes": a player with no minutes shows dashes, last in either direction (S5).
    return { id: p.id, name: p.name, played: season?.minutesTotal > 0 ? 1 : 0, percent: season?.minutesPercent ?? none, level: season?.minutesLevel ?? zero, potd: season?.potdCount ?? 0 };
  });
  const way = sort.descending ? -1 : 1;
  const order = (a, b) => {
    if (sort.column === "name") {
      return byName(a, b) * way;
    }
    if (sort.column === "potd") {
      return (a.potd - b.potd) * way || byName(a, b); // GDA-264: a plain count (0 for none), ties A to Z
    }
    if (a.played === 0 || b.played === 0) {
      return a.played === b.played ? byName(a, b) : a.played === 0 ? 1 : -1; // dashes last, whichever way it sorts
    }
    return (a.percent[sort.column] - b.percent[sort.column]) * way || byName(a, b);
  };
  const sorted = [...rows].sort(order);
  return { here: sorted.filter((r) => !absentIds.includes(r.id)), absent: sorted.filter((r) => absentIds.includes(r.id)) };
}

/** The caption above the list (GDA-250: minutes is the only measure). */
export const LIST_CAPTION = "% of minutes played";
