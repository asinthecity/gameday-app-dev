// GDA-159: the Rotation calculator's rules. A stand-alone what-if tool: it works out how long each sub's turn on the
// pitch could be, and when the swaps would happen. It never changes the game's rotation length or any other setting.
// The only thing saved is the calculator's own three numbers on the game (`rotationCalc`); half length always comes
// from the game. Pure functions, no screen and no database.

/** The steps for "turns each a half". 0.5 means one turn every second half. */
export const TURNS = [0.5, 1, 2, 3];

/** [lowest, highest] for each of the four numbers. */
export const LIMITS = { half: [5, 45], outfield: [1, 10], subs: [0, 8], turns: [0.5, 3] };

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
 * The first numbers shown for a game: half length is the game's own, outfield players are the players per side
 * less the keeper, subs are the players here less the players per side (never below 0), turns each is 1.
 */
export function calcPrefill({ halfMinutes, playersPerSide, playersHere }) {
  return {
    half: clampTo("half", halfMinutes),
    outfield: clampTo("outfield", playersPerSide - 1),
    subs: clampTo("subs", Math.max(0, playersHere - playersPerSide)),
    turns: 1,
  };
}

/** What the calculator shows: the saved numbers if the game has them, else the pre-fill. Half is always the game's own. */
export function calcStart(saved, prefill) {
  if (!saved || typeof saved !== "object") {
    return { ...prefill };
  }
  const whole = (value, key, fallback) => (Number.isInteger(value) ? clampTo(key, value) : fallback);
  return {
    half: prefill.half,
    outfield: whole(saved.outfield, "outfield", prefill.outfield),
    subs: whole(saved.subs, "subs", prefill.subs),
    turns: cleanTurns(saved.turns),
  };
}

/** The part that is remembered for the game (not the half length). */
export function calcToSave(calc) {
  return { outfield: calc.outfield, subs: calc.subs, turns: calc.turns };
}

/** One press of − or + (change is -1 or +1) on "half", "outfield", "subs" or "turns". Stops at the limits. */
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
export function mmss(seconds) {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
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
