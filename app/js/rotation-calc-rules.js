// GDA-159: the Rotation calculator's rules. A stand-alone what-if tool: it works out how long each sub's turn on the
// pitch could be, and when the swaps would happen. It never changes the game's rotation length or any other setting.
// The only thing saved is the calculator's own numbers (formation pick, subs, turns) on the game (`rotationCalc`); half length always comes
// from the game. Pure functions, no screen and no database.

import { lineSizes } from "./formation-rules.js";
import { formatMinSec } from "./game-rules.js"; // (game-rules also imports this file; both only call each other inside functions, so the loop is safe)

/** The steps for "turns each a half". 0.5 means one turn every second half. */
export const TURNS = [0.5, 1, 2, 3];

/** [lowest, highest] for each of the three numbers the steppers change. */
export const LIMITS = { half: [5, 45], subs: [0, 8], turns: [0.5, 3] };

/** Keeps a number inside its limits. Not a whole number or not a number at all gives the lowest. */
function clampTo(key, value) {
  const [low, high] = LIMITS[key];
  return Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : low;
}

/** A turns value that is not one of the four steps becomes 1. */
function cleanTurns(value) {
  return TURNS.includes(value) ? value : 1;
}

/**
 * The first numbers shown for a game: half length is the game's own, subs are the players here less the players per
 * side (GDA-229: never below 2; the - button can still reach 0), turns each is 1.
 */
export function calcPrefill({ halfMinutes, playersPerSide, playersHere }) {
  return {
    half: clampTo("half", halfMinutes),
    subs: clampTo("subs", Math.max(2, playersHere - playersPerSide)),
    turns: 1,
  };
}

/** GDA-229: a formation written like "3-3-2" (each line 1 to 5 players). */
const isShape = (text) => typeof text === "string" && /^[1-5](-[1-5])+$/.test(text);

/** GDA-228: how many lines the game's formation has (3-3-2 is 3). A missing or unreadable formation uses the app's default. */
function gameLinesOf(gameFormation) {
  const sizes = lineSizes(gameFormation);
  const readable = sizes.length >= 1 && sizes.every((n) => Number.isInteger(n) && n >= 1);
  return readable ? sizes.length : lineSizes(undefined).length;
}

/** GDA-229: the game's formation as text; a missing or unreadable one is the app's default. */
function gameShape(gameFormation) {
  const sizes = lineSizes(gameFormation);
  const readable = sizes.every((n) => Number.isInteger(n) && n >= 1);
  return readable ? sizes.join("-") : lineSizes(undefined).join("-");
}

/** GDA-229: the outfield players a formation has (3-3-2 is 8). This is the number used in every sum. */
export function outfieldOf(formation) {
  return lineSizes(formation).reduce((a, b) => a + b, 0);
}

/**
 * GDA-227: every shape for `outfield` players in `lines` lines (each 1 to 5), as text like "3-3-2". Most even first; ties go to
 * more players at the back, then more in midfield (8 in 3 lines: 3-3-2, 3-2-3, 2-3-3, ...). Empty when nothing fits.
 */
export function shapesFor(outfield, lines) {
  const found = [];
  const fill = (left, parts) => {
    if (parts.length === lines - 1) {
      if (left >= 1 && left <= 5) found.push([...parts, left]);
      return;
    }
    for (let x = 1; x <= 5; x++) {
      if (left - x >= lines - parts.length - 1) fill(left - x, [...parts, x]);
    }
  };
  fill(outfield, []);
  const spread = (a) => Math.max(...a) - Math.min(...a);
  found.sort((a, b) => spread(a) - spread(b) || b[0] - a[0] || b[1] - a[1] || (b[2] ?? 0) - (a[2] ?? 0));
  return found.map((a) => a.join("-"));
}

/** GDA-229: what the Formation select lists: every shape with the game's outfield total and number of lines. The game's own is always in. */
export function formationOptions(gameFormation) {
  const game = gameShape(gameFormation);
  const list = shapesFor(outfieldOf(game), gameLinesOf(game));
  return list.includes(game) ? list : [game, ...list];
}

/**
 * What the calculator shows: the saved numbers if the game has them, else the pre-fill. Half is always the game's own.
 * Formation is the saved pick while it is still in the game's list, else the game's. The switch always starts off.
 * Old saved outfield, by and shapes are ignored.
 */
export function calcStart(saved, prefill, gameFormation) {
  const game = gameShape(gameFormation);
  const s = saved && typeof saved === "object" ? saved : {};
  const whole = (value, key, fallback) => (Number.isInteger(value) ? clampTo(key, value) : fallback);
  return {
    half: prefill.half,
    formation: formationOptions(game).includes(s.formation) ? s.formation : game,
    subs: whole(s.subs, "subs", prefill.subs),
    turns: saved ? cleanTurns(s.turns) : prefill.turns,
    by: false,
  };
}

/** The part that is remembered for the game: the formation pick, subs and turns (not the half length, not the switch). */
export function calcToSave(calc) {
  return { ...(isShape(calc.formation) ? { formation: calc.formation } : {}), subs: calc.subs, turns: calc.turns };
}

/** The four numbers a result is worked out from: outfield comes from the chosen formation. */
export function calcSums(calc) {
  return { half: calc.half, outfield: outfieldOf(calc.formation), subs: calc.subs, turns: calc.turns };
}

/** GDA-227: "One sub per line" works with 2, 3 or 4 subs (one for each line), and the line names for each. */
const LINE_NAMES = { 2: ["Defence", "Attack"], 3: ["Defence", "Midfield", "Forwards"], 4: ["Defence", "Def mid", "Att mid", "Forwards"] };

/** GDA-229: is the "One sub per line" switch offered? Only when subs equals the number of lines in the chosen formation (2 to 4). */
export function byLineOffered(calc) {
  const lines = lineSizes(calc.formation).length;
  return calc.subs === lines && lines in LINE_NAMES;
}

/** GDA-227: the by-line view is showing: switch on and the row offered. */
export function byLineOn(calc) {
  return calc.by === true && byLineOffered(calc);
}

/**
 * GDA-227: one result per line, back to front, each worked out with the same rule as the all-together view for
 * (line players + 1) sharing one bench seat. `{ name, players, result }`.
 */
export function byLineResults(calc) {
  const sizes = lineSizes(calc.formation);
  const names = LINE_NAMES[sizes.length];
  return sizes.map((players, i) => ({
    name: names[i],
    players,
    result: calcResult({ half: calc.half, outfield: players, subs: 1, turns: calc.turns }),
  }));
}

/** GDA-227: the switch turned on or off (only while the calculator is open). */
export function withBy(calc, on) {
  return { ...calc, by: on === true };
}

/** GDA-229: a formation picked from the list. */
export function withCalcFormation(calc, formation) {
  return { ...calc, formation };
}

/** One press of − or + (change is -1 or +1) on "half", "subs" or "turns". Stops at the limits. */
export function stepCalc(calc, key, change) {
  if (key === "turns") {
    const at = TURNS.indexOf(calc.turns);
    const next = TURNS[Math.min(TURNS.length - 1, Math.max(0, at + change))];
    return { ...calc, turns: next };
  }
  return { ...calc, [key]: clampTo(key, calc[key] + change) };
}

/** True when the button for this direction is at its limit. */
export function atLimit(calc, key, change) {
  return stepCalc(calc, key, change)[key] === calc[key];
}

/** Seconds as m:ss, rounded to the nearest second. */
function mmss(seconds) {
  return formatMinSec(Math.round(seconds));
}

/** 10 stays "10", 7.5 stays "7.5". */
function niceNumber(n) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/**
 * The result for the four numbers. With no subs: `{ none: true }`. Otherwise:
 * - `rotations`, how many equal rotations the half is cut into (bench turns ÷ subs, rounded UP);
 * - `length` seconds, exact ÷ rotations rounded DOWN to 15 s and never under 15 s (the big figure), and `exact` seconds (the sum line);
 * - `sumText`, the sum line;
 * - `swaps`, the swap times in seconds from the start of the half (all subs swap together; none at half time);
 * - `spare`, seconds left over at the end from the rounding, else 0;
 * - `repeats`, how many players must sit out twice so every rotation is full, else 0;
 * - `note`, one line or "" (sits out twice first, then short, then long).
 */
export function calcResult({ half, outfield, subs, turns }) {
  if (subs === 0) {
    return { none: true, sumText: "No subs, so no rotation." };
  }
  const halfSeconds = half * 60;
  const benchTurns = (outfield + subs) * turns; // keeper left out: their half in goal is their turn
  const rotations = Math.max(1, Math.ceil(benchTurns / subs - 0.001)); // small tolerance: exact whole numbers stay whole
  const exact = halfSeconds / rotations;
  const length = Math.max(15, Math.floor(exact / 15) * 15);
  const swaps = [];
  for (let k = 1; k <= rotations - 1; k++) {
    swaps.push(k * length);
  }
  const spare = halfSeconds - rotations * length; // only ever from rounding
  const repeats = Math.max(0, Math.round(rotations * subs - benchTurns));
  let note = "";
  if (repeats > 0) {
    note = repeats === 1
      ? "1 player sits out twice: pick a different one each half."
      : `${repeats} players sit out twice: pick different ones each half.`;
  } else if (length < 180) {
    note = "Short turns: fewer turns each would give longer ones.";
  } else if (length > 600) {
    note = "Long turns: more turns each would shorten them.";
  }
  return {
    none: false,
    length,
    exact,
    benchTurns,
    rotations,
    repeats,
    sumText: `${half} min ÷ ${rotations} rotation${rotations > 1 ? "s" : ""} = ${mmss(exact)}`,
    swaps,
    spare: spare > 0.5 ? spare : 0,
    note,
  };
}

/** The "Swap at ..." line under the timeline. */
export function swapLine(result) {
  const times = result.swaps.map(mmss);
  const head = times.length ? `Swap at ${times.join(" · ")}` : "No swap during the half";
  return result.spare ? `${head} · ${mmss(result.spare)} spare` : head;
}

/** The figure shown big: m:ss, or a dash when there are no subs. */
export function lengthText(result) {
  return result.none ? "—" : mmss(result.length);
}

/** A copy of the game with the calculator's numbers saved on it. Every other field is exactly as it was. */
export function withRotationCalc(game, calc) {
  return { ...game, rotationCalc: calcToSave(calc) };
}
