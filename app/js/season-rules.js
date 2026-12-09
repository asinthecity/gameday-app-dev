// Season totals from the saved games (GDA-173). No screen code and no storage, so it
// runs under `node --test`. GDA-48 (List) and GDA-57 (circle chart) read the answer.
//
// Only the current team's games that reached Full Time (they carry a saved record) count;
// archived games do not (GDA-204: Archive is a soft delete). Every player is compared only with
// themselves: this file only adds up, it never ranks or suggests.

import { formationOf } from "./formation-rules.js";
import { countsInSeason, halfPosition, timeInPositions } from "./record-rules.js";

/** The four areas, in the order screens show them. */
export const AREAS = ["Goal", "Defence", "Midfield", "Attack"];

/** Whole-number percent of part/whole, .5 rounds up. Integer maths so there are no float surprises. */
function percentOf(part, whole) {
  return Math.floor((200 * part + whole) / (2 * whole));
}

/**
 * Level 0 to 3 on the TRUE share (never the rounded percent):
 * 0 none; 1 up to and including one third; 2 up to and including two thirds; 3 above.
 * Whole-number comparison (3 x n against played) so exactly one third is never misjudged.
 */
export function levelOf(n, played) {
  if (n <= 0 || played <= 0) {
    return 0;
  }
  if (3 * n <= played) {
    return 1;
  }
  return 3 * n <= 2 * played ? 2 : 3;
}

const emptyAreas = () => Object.fromEntries(AREAS.map((a) => [a, 0]));

/** GDA-250: which games count in the season, as one text. The line-up chart reloads the games' events when it changes. */
export function seasonKey(games) {
  return games.filter(countsInSeason).map((g) => g.id).join(",");
}

/** Games newest first: by date, then by the game's id. */
function newestFirst(lines) {
  return [...lines].sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.gameId > a.gameId ? 1 : b.gameId < a.gameId ? -1 : 0));
}

/**
 * @param {object} input
 * @param {object[]} input.games       the current team's games (any state, archived too)
 * @param {object[]} input.players     the current team's players [{ id, name }]
 * @param {Map|object} input.eventsByGame  gameId -> that game's saved events (a missing entry = no events)
 * @returns {{ gamesCounted: number, gamesWithMinutes: number, players: Map<number, PlayerSeason> }}
 *
 * PlayerSeason = {
 *   minutes: { ... },                  // minutes on the pitch in that area (may be fractional)
 *   minutesTotal,                      // all minutes on the pitch
 *   minutesShare:   { ... },           // true fraction of minutes (0 if none)
 *   minutesPercent: { ... },           // whole number, .5 up; null when no minutes
 *   goals, potdCount,                // GDA-109: season counts (real numbers, 0 allowed)
 *   lastGames: [{ gameId, date, opposition, minutes: { Goal, Defence, Midfield, Attack, Bench } | null }], newest first (GDA-262: all of them), plus length (minutes, null without timings), goals, potd
 * }
 * GDA-250: season figures are minutes only. Which games a player was in comes from each saved record (matched to players by ID; older
 * records by line-ups and events, else by name); the minutes are worked out from the game's events. A game saved without events has no minutes and is left out of every share.
 */
export function seasonTotals({ games, players, eventsByGame }) {
  const eventsOf = (id) => (eventsByGame instanceof Map ? eventsByGame.get(id) : eventsByGame?.[id]) ?? [];
  const ms = new Map(players.map((p) => [p.id, emptyAreas()]));
  const idByName = new Map(players.map((p) => [p.name, p.id]));
  const ids = players.map((p) => p.id);
  const stats = new Map(players.map((p) => [p.id, { goals: 0, potd: 0, games: [] }])); // GDA-109
  let gamesCounted = 0;
  let gamesWithMinutes = 0;

  for (const game of games) {
    if (!countsInSeason(game)) {
      continue; // not at Full Time, no record, or archived: not counted
    }
    gamesCounted++;
    // Minutes come from the events. A game with no events has no minutes (left out of every share).
    const events = eventsOf(game.id);
    const hasTimes = events.length > 0 && typeof game.firstHalfStartedAt === "number" && typeof game.secondHalfStartedAt === "number";
    const first = hasTimes ? timeInPositions(game.lineups.firstHalf.positions, ids, events, "firstHalf", game.firstHalfStartedAt, game.firstHalfEndedAt, formationOf(game, 1)) : null;
    const second = hasTimes ? timeInPositions(game.lineups.secondHalf.positions, ids, events, "secondHalf", game.secondHalfStartedAt, game.secondHalfEndedAt, formationOf(game, 2)) : null;
    const rows = game.record.players ?? [];
    // What each player did in this game (GDA-109): [1st half, 2nd half] names, goals and Player of the Day.
    const pair = new Map();
    const note = (id, names) => {
      if (id !== undefined && ms.has(id)) {
        pair.set(id, names);
      }
    };
    if (rows.some((r) => r.id !== undefined)) {
      // GDA-178: records now carry each player's ID, so match by ID (a deleted player's row is skipped).
      for (const row of rows) {
        note(row.id, [row.firstHalf, row.secondHalf]);
      }
    } else if (hasTimes) {
      // Older record, no IDs: work each player's half position out by ID, as buildRecord did.
      for (const id of ids) {
        note(id, [halfPosition(first.get(id), formationOf(game, 1)), halfPosition(second.get(id), formationOf(game, 2))]);
      }
    } else {
      // Older record and no events to work from: fall back to the name.
      for (const row of rows) {
        note(idByName.get(row.name), [row.firstHalf, row.secondHalf]);
      }
    }
    const inGame = new Map(); // GDA-262: this game's goals and Player of the day per player, for the profile table
    for (const row of rows) {
      const id = row.id !== undefined ? row.id : idByName.get(row.name);
      inGame.set(id, { goals: Number(row.goals) || 0, potd: !!row.playerOfTheDay });
      if (stats.has(id)) {
        stats.get(id).goals += Number(row.goals) || 0;
        stats.get(id).potd += row.playerOfTheDay ? 1 : 0;
      }
    }
    // The player's own line for this game, kept only if they were on the pitch for part of a half (profile games table, GDA-109, GDA-262).
    for (const [id, names] of pair) {
      if (!names.some((n) => AREAS.includes(n))) {
        continue;
      }
      const line = { gameId: game.id, date: game.record.date, opposition: game.record.opposition, minutes: null, length: null, goals: inGame.get(id)?.goals ?? 0, potd: inGame.get(id)?.potd ?? false };
      if (hasTimes) {
        // The game's full length in minutes (both halves): the bars' levels are a share of this (GDA-262)
        line.length = (game.firstHalfEndedAt - game.firstHalfStartedAt + (game.secondHalfEndedAt - game.secondHalfStartedAt)) / 60000;
        const times = { Goal: 0, Defence: 0, Midfield: 0, Attack: 0, Bench: 0 };
        [[first, game.firstHalfStartedAt, game.firstHalfEndedAt, names[0]], [second, game.secondHalfStartedAt, game.secondHalfEndedAt, names[1]]].forEach(([half, from, to, name]) => {
          let onPitch = 0;
          for (const [group, { ms }] of Object.entries(half.get(id)?.groups ?? {})) {
            if (AREAS.includes(group)) {
              times[group] += ms / 60000;
              onPitch += ms;
            }
          }
          if (name !== "Absent") {
            times.Bench += Math.max(0, to - from - onPitch) / 60000; // a half's time off the pitch
          }
        });
        line.minutes = times;
      }
      stats.get(id).games.push(line);
    }
    if (!hasTimes) {
      continue;
    }
    gamesWithMinutes++;
    for (const half of [first, second]) {
      for (const [id, { groups }] of half) {
        for (const name of Object.keys(groups)) {
          if (AREAS.includes(name)) {
            ms.get(id)[name] += groups[name].ms;
          }
        }
      }
    }
  }

  const result = new Map();
  for (const { id } of players) {
    const m = ms.get(id);
    const msTotal = AREAS.reduce((sum, a) => sum + m[a], 0);
    const each = (fn) => Object.fromEntries(AREAS.map((a) => [a, fn(a)]));
    result.set(id, {
      minutes: each((a) => m[a] / 60000),
      minutesTotal: msTotal / 60000,
      minutesShare: each((a) => (msTotal ? m[a] / msTotal : 0)),
      minutesLevel: each((a) => levelOf(m[a], msTotal)), // GDA-218: the same thresholds on the TRUE minutes share (whole-ms counts)
      minutesPercent: each((a) => (msTotal ? percentOf(m[a], msTotal) : null)),
      goals: stats.get(id).goals, // GDA-109: season goals
      potdCount: stats.get(id).potd, // GDA-109: times Player of the Day (saved games only, so never today)
      lastGames: newestFirst(stats.get(id).games), // GDA-262: every game played in (GDA-109 had the last three)
    });
  }
  return { gamesCounted, gamesWithMinutes, players: result };
}

/**
 * GDA-174: the rows of the Player of the Day list. One row per player who is here (absent players are left out), each with the
 * season count of saved games where they were picked (never today: only saved games are counted). Fewest awards first,
 * the same count in name order A to Z. `totals` is seasonTotals(); a player it does not know counts 0.
 * @returns {{ player: object, count: number }[]}
 */
export function potdListRows(players, totals, absentIds = [], sort = { column: "count", descending: false }) {
  // Sort by "name" (A to Z) or "count" (fewest first); a second tap on the same heading flips it. Ties are always A to Z.
  const byName = (a, b) => a.player.name.localeCompare(b.player.name);
  const flip = sort.descending ? -1 : 1;
  return players
    .filter((p) => !absentIds.includes(p.id))
    .map((player) => ({ player, count: totals.players.get(player.id)?.potdCount ?? 0 }))
    .sort((a, b) => (sort.column === "name" ? flip * byName(a, b) : flip * (a.count - b.count) || byName(a, b)));
}
