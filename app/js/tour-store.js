// The App tour's saving (GDA-212): the first-open decision, making the Demo team, and the "seen" marks.
//
// The Demo team is made ONLY with the app's own team, player and game functions (no demo-only data paths),
// so it follows every rule a real team does. Each step is its own saved change, as everywhere else, so a failure
// part-way is undone here by deleting the half-made team (deleteTeam removes a team with all its records at once).

import { getMeta, read, setMeta } from "./db.js";
import { addGame, addGoal, changeGame, endHalf, fullTime, movePlayer, planPair, startFirstHalf, startSecondHalf, swapPlayers } from "./game-store.js";
import { withPotd } from "./game-rules.js";
import { addPlayer, loadSquad } from "./squad-store.js";
import { saveLogo } from "./logo-store.js";
import { savePhoto } from "./photo-store.js";
import { PHOTO_QUALITY, PHOTO_SIZE } from "./photo-rules.js";
import { addTeam, deleteTeam, loadTeams } from "./team-store.js";
import { newGameFormFor, teamValuesToSave } from "./team-rules.js";
import { cleanSeen, DEMO_LOGO_FILE, DEMO_PLAYERS, demoPhotoFile, OFF_KEY, DEMO_TEAM, demoEarlierPlan, demoFinishedPlan, demoGames, demoTeamExists, isFreshInstall, SEEN_KEY, TOUR_FLAG } from "./tour-rules.js";

const MINUTE = 60 * 1000;

/** Reads what the fresh-install rule needs, in ONE read: every team, player and game record, and the flag. */
function readFacts(db) {
  return read(db, ["teams", "players", "games", "meta"], (tx, answer) => {
    const facts = {};
    let waiting = 4;
    const done = () => {
      waiting -= 1;
      if (waiting === 0) {
        answer(facts);
      }
    };
    for (const [store, key] of [["teams", "teams"], ["players", "players"], ["games", "games"]]) {
      tx.objectStore(store).getAll().onsuccess = (found) => {
        facts[key] = found.target.result;
        done();
      };
    }
    tx.objectStore("meta").get(TOUR_FLAG).onsuccess = (found) => {
      facts.flag = found.target.result?.value;
      done();
    };
  });
}

/**
 * Draws one of the app's own demo pictures (app/demo/*.svg) as the same small square JPEG the photo and logo
 * pickers save (photo-image.js), so it behaves like any picture: shown, replaced, removed, backed up.
 */
async function demoPicture(file) {
  const image = new Image();
  image.src = new URL(file, document.baseURI).href;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const context = canvas.getContext("2d");
  context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--card").trim(); // GDA-240: the --card token (white). A JPEG has no see-through: the pictures sit on white, as the circles are on the pitch card
  context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  context.drawImage(image, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  return canvas.toDataURL("image/jpeg", PHOTO_QUALITY);
}

/** The crest as the team's logo and a picture for each player, through the existing logo and photo stores. A picture that cannot be made is skipped: the team is still complete. */
async function addDemoPictures(db, teamId, squad) {
  try {
    await saveLogo(db, teamId, await demoPicture(DEMO_LOGO_FILE));
    for (const player of squad) {
      await savePhoto(db, player.id, await demoPicture(demoPhotoFile(player.name)));
    }
  } catch (error) {
    console.warn("Demo pictures not added", error);
  }
}

/**
 * Makes the Demo team, its squad of 12, a ready game v "Sample FC" and five finished games (the latest v "Example United",
 * won 3-2; GDA-261 added four earlier weeks) with goals, minutes and a Player of the day. The Demo team becomes the current team (addTeam does it).
 * If any step fails, the half-made team is deleted and the error is thrown: nothing half-made is left.
 */
async function createDemoTeam(db, now = new Date()) {
  let teamId = null;
  try {
    teamId = await addTeam(db, teamValuesToSave({ name: DEMO_TEAM.name, playersPerSide: DEMO_TEAM.playersPerSide, halfMinutes: DEMO_TEAM.halfMinutes }, null, null));
    const { teams, firstTeamId } = await loadTeams(db);
    const team = teams.find((candidate) => candidate.id === teamId);
    for (const name of DEMO_PLAYERS) {
      await addPlayer(db, name, teamId, firstTeamId);
    }
    const squad = await loadSquad(db, teamId, firstTeamId);
    await addDemoPictures(db, teamId, squad);
    const games = demoGames(now);

    // The finished games, oldest first (GDA-261: four earlier weeks, then last week's 3-2): kick-off, goals, half time, 2nd half, Full Time.
    const playFinished = async (details, plan) => {
      const { kickOffAt: ignored, ...form } = details;
      const finishedId = await addGame(db, { ...newGameFormFor(team), ...form }, team, firstTeamId);
      // The coach's starting line-up, as a drag on the line-up screen: the plan's `start` (default squad players 0 to 8) on places 0 to 8, the rest on the bench.
      // (A new game starts with an empty pitch; the plans' minutes assume this line-up.)
      for (let place = 0; place < 9; place++) {
        try {
          await movePlayer(db, finishedId, squad[plan.start?.[place] ?? place].id, { place }, plan.firstHalfStart - MINUTE);
        } catch (alreadyThere) {
          // A player already in that place is refused as "no move": fine, the line-up is as wanted.
        }
      }
      await startFirstHalf(db, finishedId, plan.firstHalfStart);
      // One half, in time order: its goals and its Swaps (each Swap plans every move, then swaps them together, as in a real game).
      const playHalf = async (half) => {
        const steps = [...plan.goals.filter((g) => g.half === half).map((g) => ({ ...g, kind: "goal" })), ...plan.swaps.filter((w) => w.half === half).map((w) => ({ ...w, kind: "swap" }))].sort((x, y) => x.at - y.at);
        for (const step of steps) {
          if (step.kind === "goal") {
            const scorerId = step.scorer === null ? null : squad[step.scorer].id;
            await addGoal(db, finishedId, { id: crypto.randomUUID(), side: step.side, scorerId, at: step.at });
          } else {
            for (const move of step.moves) {
              await planPair(db, finishedId, squad[move.on].id, { place: move.place });
            }
            await swapPlayers(db, finishedId, step.at);
          }
        }
      };
      await playHalf(1);
      await endHalf(db, finishedId, plan.firstHalfEnd);
      await startSecondHalf(db, finishedId, plan.secondHalfStart);
      await playHalf(2);
      await endHalf(db, finishedId, plan.secondHalfEnd);
      await changeGame(db, finishedId, (game) => withPotd(game, squad[plan.potd].id, true));
      await fullTime(db, finishedId);
    };
    for (const [index, details] of games.earlier.entries()) {
      await playFinished(details, demoEarlierPlan(index, details.kickOffAt, team.halfMinutes));
    }
    await playFinished(games.finished, demoFinishedPlan(games.kickOffAt, team.halfMinutes));

    // The ready game: today, line-up set by the game's own pre-placing (9 on the pitch, 3 on the bench).
    await addGame(db, { ...newGameFormFor(team), ...games.ready }, team, firstTeamId);
    return teamId;
  } catch (error) {
    if (teamId !== null) {
      try {
        await deleteTeam(db, teamId); // undo: the team and everything made for it go together
      } catch (undoError) {
        console.warn("Could not undo the half-made Demo team", undoError);
      }
    }
    throw error;
  }
}

/**
 * Runs once on every start, before the first screen. Fresh install: make the Demo team and set the flag.
 * Any other phone with no flag yet (Ben's, with a player, a game or a second team): set the flag and change
 * nothing else. A phone with the flag: nothing at all. Never throws: a problem must not stop the app opening.
 * Finishes with "demo", "flagged" or "none".
 */
export async function runFirstOpen(db, now = new Date()) {
  try {
    const facts = await readFacts(db);
    if (facts.flag !== undefined) {
      return "none";
    }
    if (isFreshInstall(facts)) {
      try {
        await createDemoTeam(db, now);
        await setMeta(db, TOUR_FLAG, true);
        return "demo";
      } catch (error) {
        console.warn("Could not make the Demo team; opening normally", error);
        await setMeta(db, TOUR_FLAG, true).catch(() => {});
        return "none";
      }
    }
    await setMeta(db, TOUR_FLAG, true); // an existing phone: silent, nothing else changes
    return "flagged";
  } catch (error) {
    console.warn("App tour start-up check failed", error);
    return "none";
  }
}

/** True when the coach chose "Explore on my own" (tips off until App tour). */
export async function loadTourOff(db) {
  return (await getMeta(db, OFF_KEY)) === true;
}

/** Saves the tips on (false) or off (true). */
export function saveTourOff(db, off) {
  return setMeta(db, OFF_KEY, off);
}

/** The tips already closed. */
export async function loadSeen(db) {
  return cleanSeen(await getMeta(db, SEEN_KEY));
}

/** Saves the list of closed tips. */
export function saveSeen(db, seen) {
  return setMeta(db, SEEN_KEY, seen);
}

/**
 * ☰ > App tour: clears every seen mark, and makes the Demo team again if there is none (deleted), as at first open.
 * Finishes with true when a Demo team was made. `teams` is every team including archived ones.
 */
export async function restartTour(db, teams, now = new Date()) {
  await saveSeen(db, []);
  await saveTourOff(db, false); // App tour turns the tips back on
  if (demoTeamExists(teams)) {
    return false;
  }
  await createDemoTeam(db, now);
  return true;
}
