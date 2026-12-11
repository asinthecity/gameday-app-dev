// Starts the app and holds what is on screen. The order for every change is:
// save it, read the saved data back, then draw. So the screen only ever shows
// what is really stored.

import { DB_VERSION, getMeta, openDatabase, readAllStores, replaceAllStores } from "./db.js";
import { seasonKey } from "./season-rules.js";
import { watchLineUpPresses } from "./drag.js";
import { sortAfterTap } from "./interchange-rules.js";
import { NO_SWIPE_START, POPUP_OPEN, swipeOf } from "./swipe-rules.js";
import {
  canCreateGame,
  isBye,
  isByeName,
  canDrag,
  canReorderBench,
  canAddGoal,
  canEditNotes,
  canCorrect,
  canCorrectFinished,
  noteOf,
  potdOf,
  shownFormation,
  withNote,
  withPotd,
  lastGoal,
  goalRemoved,
  goalScorerChanged,
  THEM,
  US,
  liveAction,
  movedOnto,
  lineUpMoved,
  planMoved,
  planView,
  needsPrePlacing,
  halfOf,
  formationRowHalf,
  withFormation,
  NOT_STARTED,
  FINISHED,
  gameToResume,
  screenForOpening,
  phaseOf,
  backScreen,
  nextScreen,
  IN_PROGRESS_PHASE,
  NOT_STARTED_PHASE,
  withRotation,
  withCarryOver,
  carriesRotationOrder,
  showsSeasonChart,
  showsRotationCounts,
  withDisplayChoice,
  carriesBenchTime,
  withVenue,
  hereDifferences,
  withDetails,
  canUndoKickOff,
} from "./game-rules.js";
import { loadSeasonEvents, loadGameEvents, addBye, archiveGame, deleteGame, addGame, addGoal, removeGoal, changeGame, endHalf, fullTime, loadGames, moveFieldPlayer, movePlan, movePlayer, planPair, prePlaceGame, reopenHalf, reorderBench, reorderPlanBench, startFirstHalf, startSecondHalf, undoKickOff, restartGame, swapPlayers, toggleHere, undoSwap, unplanPair } from "./game-store.js";
import { exportCsv, exportFileName, exportRows, EXPORT_FAILED, NOTHING_TO_EXPORT } from "./export-rules.js";
import { shareFile } from "./share-file.js";
import { reloadIfTyped, takeReopenNote, watchTypingReload } from "./reopen.js";
import { backupFileName, BACKUP_FAILED, makeBackup, parseBackup, RESTORE_BUSY, RESTORE_FAILED } from "./backup-rules.js";
import { countGameFinished, countOnOpen } from "./count-send.js";
import { COUNT_ID_KEY, withPhoneId } from "./count-rules.js";
import { placeCount } from "./formation-rules.js";
import { calcPrefill, calcStart, calcToSave, stepCalc, withBy, withCalcFormation, withRotationCalc } from "./rotation-calc-rules.js";
import { askToKeepDataOnce } from "./persistence.js";
import { drawClock, drawLineUpActions, drawPairLines, drawScreen, screenHalf, setClubLogoLookup, setLogos, setPhotos, startScoreFlash } from "./screens.js";
import { shrinkPhoto, loadPhotoBitmap, cropPhoto } from "./photo-image.js";
import { PHOTO_PROBLEM, cropSource, startCrop } from "./photo-rules.js";
import { loadPhotos, removePhoto, savePhoto } from "./photo-store.js";
import { addByHand, ofOurTeam, removeTeam, renameTeam } from "./opposition-rules.js";
import { loadClubs, loadFields, saveFields, loadOpposition, giveOppositionOwners, saveClubs, saveOpposition, deleteClubEverywhere } from "./opposition-store.js";
import { addClub, renameClub } from "./club-rules.js";
import { addFieldByHand, removeField, renameField } from "./field-rules.js";
import { loadLogos, removeLogo, saveLogo } from "./logo-store.js";
import { loadClubLogos, saveClubLogos } from "./club-logo-store.js";
import { logoForOpposition, renamedClubLogo, withClubLogo, withoutClubLogo } from "./club-logo-rules.js";
import { EMPTY_BOX_PROBLEM, NUMBER_PROBLEM, cleanName, duplicateNameMessage, parseShirtNumber, parseSquadBox, squadBoxProblem } from "./squad-rules.js";
import { addPlayer, addPlayers, loadSquad, removePlayer, renamePlayer } from "./squad-store.js";
import { rotationFromSquad } from "./team-rules.js";
import { addTeam, archiveTeam, bringBackTeam, deleteTeam, loadTeams, switchTeam, updateTeam } from "./team-store.js";
import { rememberFirstTeamId, canSwitchTeams, cleanTeamForm, deleteRefusal, newGameFormFor, teamFormValues, teamValuesToSave } from "./team-rules.js";
import { applyUpdate, currentUpdateNotice, startUpdates } from "./updates.js";
import { loadSeen, loadTourOff, restartTour, runFirstOpen, saveSeen, saveTourOff } from "./tour-store.js"; // GDA-212: the App tour
import { openFeedback } from "./feedback.js"; // GDA-216
import { isDemoTeam, metaWithFlag, TIP_COUNT, withSeen } from "./tour-rules.js";
import { drawTip, drawWelcome } from "./tips.js";
import { drawIntro } from "./intro-cards.js"; // GDA-260: the intro cards

const SAVE_PROBLEM = "That did not save. Please try again.";
const FULL_TIME_PROBLEM = "Not saved. The game is still open. Tap End game and save to try again.";
// After a screen change, ignore taps briefly, so the second half of a fast
// double tap cannot land on whatever is now under the finger.
const TAP_PAUSE_MS = 300;
// GDA-207: a "can't be undone" sheet ignores taps this long after it opens, so a double tap (or a tap the phone counts twice)
// on the button that opened it cannot land on the red confirm that appears in the same place. Long enough for a slow double tap;
// nobody reads the sheet and confirms faster.
const CONFIRM_PAUSE_MS = 600;

let db = null;
let ignoreTapsUntil = 0;
let saving = false;
let listScroll = 0; // Where the Squad list was, for coming back to it.

const state = {
  screen: "home",
  players: [],
  games: [],
  form: null, // What is typed on the New game screen, until it is saved or left.
  gameId: null, // The game whose line-up is open.
  viewId: null, // GDA-100: the finished game being looked at from Home. Never saved; gameId (a game in progress) is not touched.
  editId: null,
  crop: null, // GDA-119: the open Move and zoom screen (picture, position), or null
  photos: {}, // playerId -> small photo, kept on this phone only (GDA-52).
  logos: {}, // teamId -> small logo, kept on this phone only (GDA-126).
  addCameFrom: "home",
  showRemoveWarning: false,
  pictureAsk: null, // GDA-239: the open photo or logo pop-up: { kind: "photo" | "logo", step: "choose" | "confirm" }, or null
  hereDraft: null, // GDA-43: the Who is here picker's unsaved draft (a Set of player ids), or null when closed.
  restartMenu: false, // GDA-214: the long-press sheet (Restart half / Restart game) is open.
  restartAsk: null, // GDA-214: "half" or "game" while that restart's confirm shows.
  goalsTab: "scorers", // GDA-245: Full Time's goals card tab; always opens on Scorers (not saved)
  goalOpen: false, // The "Who scored?" page (GDA-90, GDA-248).
  goalDialogTab: "new", // GDA-248: which tab of Who scored? is showing ("new" or "list"); it opens on "new" every time. Never saved.
  goalFixId: null, // GDA-94: the goal whose change/remove pop-up is open (from the Summary). Never saved.
  goalRemoveAsk: null, // GDA-94: the goal whose "Remove this goal?" confirm is showing. Never saved.
  interchange: null, // GDA-121: { events } read when Interchange history opens. Never saved.
  interchangeBack: null, // The screen Interchange history returns to. Never saved.
  tallySort: { column: "name", descending: false }, // The bench time table's sort. GDA-223: kept in memory while the app is open (not saved to the phone).
  listTab: "game", // GDA-213: the tab of a game's List view ("game" = Interchange history, "season" = Season positions). Never saved; opens on "game".
  listView: false, // GDA-48: the line-up / game shows the List instead of the Pitch. Never saved; every screen opens on the Pitch.
  seasonEvents: {}, // GDA-176: saved events by game, read when the List opens (the minutes are worked out from them)
  chartKey: null, // GDA-250: the season's games (seasonKey) whose events are loaded for the line-up chart; the chart shows only when it matches. Never saved.
  historyTab: "results", // GDA-187: the season tabs ("players" or "results"), on Season history and (GDA-185) on Home. Home and Season history both open on Results. Not remembered.
  historySort: { column: "name", descending: false }, // GDA-187: its player table's sort. Not remembered.
  seasonSort: { column: "name", descending: false }, // GDA-48: the season List's sort. GDA-223: kept in memory while the app is open (not saved to the phone).
  noteFor: null, // The player whose hold sheet is open (GDA-81), or null. Never saved.
  noteDraft: null, // What is typed in the note box, until Done (null = not typed yet). Never saved.
  potdSort: { column: "count", descending: false }, // GDA-174: the Player of the day list's sort; opens fewest first, never saved.
  potdOpen: false, // The Player of the day picker (GDA-110). Never saved.
  undo: null, // After Swap, for about 5 seconds: { before, eventId, until }. Never saved.
  problem: "",
  justSaved: false, // GDA-186: true only on Full Time straight after End game and save; shows the "Game saved" line.
  teams: [], // The teams in the team list, oldest first (GDA-68). Archived teams are not here (GDA-208).
  archivedTeams: [], // GDA-208: teams hidden from the list, everything kept.
  archiveTeamOpen: false, // The "Archive team?" confirm. Never saved.
  archivedListOpen: false, // The Archived teams list inside the team drop-down. Never saved.
  currentTeamId: null, // The team Home and Squad show.
  firstTeamId: null, // What a record with no team ID belongs to.
  teamForm: null, // The Add / Team settings form: { mode, values, errors }. Never saved until Save.
  deleteTeamOpen: false, // The "Delete team?" confirm. Never saved.
  menuId: null, // The game whose ⋯ menu is open. Never saved.
  topMenuOpen: false, // The ☰ menu on Home. Never saved.
  oppositionTeams: [], // GDA-168: the remembered opposition teams of ALL our teams, [{ name, teamId, clubId? }]. Saved in meta; filled at Full Time (R-C2). Screens use only the current team's (R-C7).
  fields: [], // GDA-158: the remembered fields, [{ name, clubId? }]. Saved in meta; filled at Full Time (R-C2).
  clubs: [], // GDA-220: the clubs, [{ id, name }]. Saved in meta.
  clubLogos: {}, // GDA-221: clubId -> { name, data }, kept on this phone only (not in Back up data).
  clubAdding: false, // The club page is in Add mode (no club yet). Never saved.
  clubPendingLogo: null, // A logo picked in Add mode, kept until Save. Never saved.
  clubId: null, // GDA-220: the club open on the Club screen. Never saved.
  clubDraft: null, // The club name as typed on its page, until Save (R-C9). null = not edited. Never saved.
  clubError: "", // A refusal of the typed club name (empty, or another club has it). Never saved.
  calc: null, // GDA-159: the Rotation calculator's four numbers while it is open: { half, formation, subs, turns, by }. Only formation, subs and turns are saved (not by, which always starts off) (on the game or the New game form).
  calcFrom: null, // GDA-159: the screen the calculator was opened from ("createGame" or "newGame"), where its back arrow goes.
  clubSheet: null, // GDA-168: the Add / Rename / Delete sheet on the Clubs screen: { mode, name, problem }. Never saved.
  teamListOpen: false, // The team list under Home's team line (GDA-157). Never saved.
  fullTimeAsk: false, // "End the game?" is showing on Full Time. Never saved.
  archiveId: null, // The finished game being asked about ("Archive?"). Never saved.
  restoreAsk: false, // "Restore will replace all data?" is showing. Never saved.
  deleteId: null, // The not-started game being asked about ("Delete?"). Never saved.
  updateNotice: currentUpdateNotice(),
  tourOff: false, // GDA-212: the coach chose "Explore on my own": no tips until App tour (saved, meta "tourOff").
  setup: null, // GDA-259b: the "Set up my team" path: { step: 1 | 2 | 3 } while on it, else null. Never saved.
  tourEnd: false, // GDA-259b: the card at the end of the App tour is showing
  introOpen: false, // GDA-260: the intro cards are open over the welcome. Never saved; changes no data.
  welcomeOpen: false, // GDA-212: the full-screen welcome is showing (first open, or App tour). Never saved: it shows once.
  tourSeen: [], // GDA-212: the tip numbers closed with Got it (saved on the phone, meta "tourSeen").
};

// The current team's squad and games (never another team's).
const squadNow = () => loadSquad(db, state.currentTeamId, state.firstTeamId);
const gamesNow = () => loadGames(db, state.currentTeamId, state.firstTeamId);

/** The current team's record, or undefined. */
function currentTeam() {
  return state.teams.find((team) => team.id === state.currentTeamId);
}

/** Reads teams, then the current team's squad and games. */
async function loadEverything() {
  const { teams, archivedTeams, currentTeamId, firstTeamId } = await loadTeams(db);
  state.teams = teams;
  state.archivedTeams = archivedTeams;
  state.currentTeamId = currentTeamId;
  state.firstTeamId = firstTeamId; // GDA-208: from ALL teams, archived included
  rememberFirstTeamId(state.firstTeamId);
  state.players = await squadNow();
  state.photos = await loadPhotos(db);
  setPhotos(state.photos);
  state.logos = await loadLogos(db);
  state.clubLogos = loadClubLogos(); // GDA-221
  setLogos(state.logos);
  state.games = await gamesNow();
  state.tourSeen = await loadSeen(db); // GDA-212
  state.tourOff = await loadTourOff(db);
  await giveOppositionOwners(db, state.currentTeamId); // R-C8: once; older entries with no owning team get one
  await refreshRememberedLists();
  state.clubs = await loadClubs(db); // GDA-220
}

/** Reads the remembered opposition teams and fields again. Needed after Full Time, which adds to them in the database (the empty-list bug, version 138). */
async function refreshRememberedLists() {
  state.oppositionTeams = await loadOpposition(db); // GDA-168
  state.fields = await loadFields(db); // GDA-158
}

const LOGO_PROBLEM = "Couldn't save the logo";

/** GDA-221: saves the club logos on this phone, then uses them. If the phone refuses, the old ones stay. */
function keepClubLogos(next) {
  try {
    saveClubLogos(next);
    state.clubLogos = next;
  } catch (error) {
    console.warn("Club logos not saved", error);
    state.problem = LOGO_PROBLEM;
  }
}

// The screens ask for an opposition team's logo by name; the answer follows the club link, so it is always current.
setClubLogoLookup((name) => logoForOpposition(name, ofOurTeam(state.oppositionTeams, state.currentTeamId), state.clubs, state.clubLogos));

/** Writes the form's logo choice for a team that is already saved. Finishes with a message if it failed, else nothing. */
async function applyLogo(teamId, logo) {
  if (logo === undefined) {
    return null;
  }
  try {
    await (logo === null ? removeLogo(db, teamId) : saveLogo(db, teamId, logo));
    return null;
  } catch (error) {
    console.warn("Logo not saved", error);
    return LOGO_PROBLEM;
  }
}

/** Redraws the team form after a logo change, keeping what was typed in the name box. */
function drawKeepingTypedTeamName() {
  const box = document.getElementById("teamName");
  if (box) {
    state.teamForm.values.name = box.value;
  }
  draw();
}

/** GDA-259b step 1 to 2: saves the new team (made current), then shows the squad box. A failed save keeps the form. */
async function saveSetupTeamThenStep2(save) {
  saving = true;
  try {
    await save(); // a logo that could not be saved is already logged by applyLogo; the team is kept
    await loadEverything();
    saving = false;
    state.teamForm = null;
    state.setup = { step: 2 };
    state.addCameFrom = "home";
    state.manyDraft = "";
    goTo("addMany");
    document.getElementById("squadBox")?.focus();
  } catch (error) {
    console.warn("Team change failed", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
  }
}

/**
 * GDA-259b step 2 to 3: saves the whole box (all or nothing), then sets the team's Rotation length once from the squad (B4a),
 * then opens the New game form for the new team. If only the rotation write fails the players are kept and the 6 min default stays.
 */
async function saveSetupSquadThenStep3(names) {
  saving = true;
  try {
    await addPlayers(db, names, state.currentTeamId, state.firstTeamId);
  } catch (error) {
    console.warn("Save failed", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    drawKeepingTypedName();
    return;
  }
  try {
    state.players = await squadNow();
    const rotation = rotationFromSquad(currentTeam(), state.players.length);
    if (rotation) {
      try {
        await updateTeam(db, state.currentTeamId, rotation);
        state.teams = state.teams.map((t) => (t.id === state.currentTeamId ? { ...t, ...rotation } : t));
      } catch (error) {
        console.warn("Rotation length not set", error);
      }
    }
    saving = false;
    state.form = newGameFormFor(currentTeam());
    state.gameSettingsOpen = false;
    state.setup = { step: 3 }; // set first: createGame is on the path, so goTo keeps it
    goTo("createGame");
  } catch (error) {
    saving = false;
    showCannotOpen(error);
  }
}

/** Saves a team change, reloads everything, then shows Home. A failed save shows a message and keeps the form. */
async function saveTeamThenHome(save) {
  saving = true;
  try {
    // save() may finish with a plain message (a logo that could not be saved after the team was).
    const logoProblem = await save();
    await loadEverything();
    saving = false;
    if (logoProblem) {
      // The team is saved; stay on its settings so the coach sees why the logo is not there.
      const team = currentTeam();
      state.teamForm = { mode: "edit", values: teamFormValues(team), errors: {} };
      state.problem = logoProblem;
      draw();
      return;
    }
    state.teamForm = null;
    goTo("home");
  } catch (error) {
    console.warn("Team change failed", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
  }
}

// GDA-250: the line-up's season chart is worked out from minutes, so it needs the games' events. They are read in the background
// when a half's screen draws and the season's games have changed; the line-up never waits (no chart until they are in).
let chartAsked = null;
function loadChartEvents() {
  if (state.screen !== "half1" && state.screen !== "half2") {
    return;
  }
  const key = seasonKey(state.games);
  if (key === chartAsked) {
    return; // already read (or already tried: a failed read is not retried in a loop)
  }
  chartAsked = key;
  if (key === "") {
    state.chartKey = key; // no finished games: nothing to read
    return;
  }
  loadSeasonEvents(db)
    .then((events) => {
      state.seasonEvents = events;
      state.chartKey = key;
      draw();
    })
    .catch((error) => console.warn("Could not read the season's events for the chart", error)); // no chart
}

// GDA-265: after typing, the page reloads itself once and reopens on the same screen (the only way to empty Safari's typing undo memory).
// Only screens that hold nothing unsaved are reopened; anywhere else (a form, a pop-up, a drag, a half-typed note) it waits.
const REOPEN_SCREENS = ["home", "squad", "newGame", "half1", "half2", "fullTime"];

/** True when the screen is fully described by the saved data plus the small note below, so a reload loses nothing. */
function safeToReload() {
  return (
    REOPEN_SCREENS.includes(state.screen) &&
    !saving &&
    !presses.isActive() &&
    !document.querySelector(POPUP_OPEN) &&
    !state.form && !state.teamForm && !state.setup && !state.calc && !state.crop && !state.undo &&
    !state.hereDraft && state.noteDraft === null && !state.noteFor && !state.goalOpen && !state.potdOpen &&
    !state.welcomeOpen && !state.introOpen && !state.tourEnd && !state.clubDraft && !state.restartMenu && !state.restartAsk
  );
}

/** Waits for every save already started: a write to every store queues behind all earlier writes and finishes after them. */
function allSavesDone() {
  return new Promise((done, fail) => {
    const tx = db.transaction([...db.objectStoreNames], "readwrite");
    tx.oncomplete = () => done();
    tx.onerror = tx.onabort = () => fail(tx.error ?? new Error("Could not finish saving"));
  }).then(() => new Promise((done) => setTimeout(done, 50))); // and any save that was one step from starting
}

/** What the page must know to open the same view again. Nothing here is data: that all comes from the saved records. */
function reopenNote() {
  return {
    screen: state.screen, gameId: state.gameId, viewId: state.viewId, teamId: state.currentTeamId,
    listView: state.listView, listTab: state.listTab, historyTab: state.historyTab, goalsTab: state.goalsTab,
  };
}

watchTypingReload({ isSafe: safeToReload, makeNote: reopenNote, flushSaves: allSavesDone });

/**
 * GDA-265: reopens the screen left by the reload, if it is still valid (same team, the game still there).
 * Anything else gives false and the app opens as it always did. A game in progress always wins (GDA-33).
 */
function reopenIfNoted() {
  const note = takeReopenNote();
  const gameScreen = ["newGame", "half1", "half2", "fullTime"].includes(note?.screen);
  if (!note || !REOPEN_SCREENS.includes(note.screen) || note.teamId !== state.currentTeamId) {
    return false;
  }
  const live = gameToResume(state.games);
  if (live && (!gameScreen || note.gameId !== live.game.id)) {
    return false;
  }
  if (gameScreen && !state.games.some((game) => game.id === (note.viewId ?? note.gameId))) {
    return false;
  }
  state.welcomeOpen = false; // never the welcome or intro on such a reload
  state.screen = note.screen;
  state.gameId = gameScreen ? note.gameId : null;
  state.viewId = gameScreen ? note.viewId ?? null : null;
  state.listView = note.listView === true;
  state.listTab = note.listTab === "season" ? "season" : "game";
  state.historyTab = note.historyTab === "players" ? "players" : "results";
  state.goalsTab = note.goalsTab === "list" ? "list" : "scorers";
  return true;
}

function draw() {
  state.updateNotice = currentUpdateNotice();
  loadChartEvents();
  drawScreen(state, actions);
  drawIntro(state, actions); // GDA-260: the intro cards sit over the welcome while open
  drawWelcome(state, actions); // GDA-212: the first-open welcome, over whatever screen is under it
  drawTip(state, actions); // GDA-212: at most one tip, only on the Demo team; it changes no data
  reloadIfTyped(); // GDA-265: a quiet moment after typing: reload once (see safeToReload)
}

/** GDA-259b: the screens the "Set up my team" path uses (the rotation calculator is opened from step 3 and comes back to it). */
const SETUP_SCREENS = ["teamForm", "addMany", "createGame", "rotCalc"];

function goTo(screen) {
  // GDA-246: drop the focus (and its typing undo memory) so iPhone Shake to Undo never offers "Undo Typing" on the next screen.
  document.activeElement?.blur();
  state.screen = screen;
  if (!SETUP_SCREENS.includes(screen)) {
    state.setup = null; // leaving the path (its three screens and the calculator) ends it
  }
  state.listView = false; // GDA-48: a screen always opens on the Pitch
  state.listTab = "game";
  if (screen === "home") {
    state.viewId = null; // Leaving a finished game's view.
    state.historyTab = "results"; // GDA-185: Home opens on Results every time (the tab is not remembered)
    state.historySort = { column: "name", descending: false };
  }
  state.problem = "";
  state.showRemoveWarning = false;
  state.pictureAsk = null;
  state.restartMenu = false;
  state.restartAsk = null;
  state.hereDraft = null;
  state.undo = null;
  state.goalOpen = false;
  state.goalsTab = "scorers";
  state.goalFixId = null;
  state.goalRemoveAsk = null;
  state.noteFor = null;
  state.noteDraft = null;
  state.potdOpen = false;
  state.clubSheet = null;
  state.restoreAsk = false; // GDA-244: the Restore confirm lives on the Data back up page
  if (screen !== "fullTime") {
    state.justSaved = false; // The "Game saved" line goes once I leave Full Time.
  }
  state.deleteId = null;
  state.menuId = null;
  state.topMenuOpen = false;
  state.teamListOpen = false;
  state.archiveId = null;
  state.fullTimeAsk = false;
  state.deleteTeamOpen = false;
  state.archiveTeamOpen = false;
  state.archivedListOpen = false;
  ignoreTapsUntil = Date.now() + TAP_PAUSE_MS;
  draw();
  window.scrollTo(0, 0);
  if (screen === "squad") {
    document.querySelector(".list").scrollTop = listScroll;
  }
}

/** Call just before leaving the Squad list for a screen that comes back to it. */
function rememberListScroll() {
  listScroll = document.querySelector(".list").scrollTop;
}

/** GDA-207: call when a destructive confirm opens. */
function pauseForConfirm() {
  ignoreTapsUntil = Date.now() + CONFIRM_PAUSE_MS;
}

function readyForTaps() {
  return !saving && Date.now() >= ignoreTapsUntil;
}

/**
 * Wraps a tap handler so it is ignored during a save, just after a screen change,
 * or while another finger is on a player: a button must not redraw the screen
 * under a drag.
 */
function tap(handler) {
  return (...args) => {
    if (!readyForTaps() || presses.isActive()) {
      return;
    }
    handler(...args);
  };
}

/** GDA-73: the shirt number box read as { ok, value }. */
function numberTyped() {
  return parseShirtNumber(document.getElementById("num").value);
}

function nameTyped() {
  return cleanName(document.getElementById("nm").value);
}

function showCannotOpen(error) {
  console.warn("Could not read the database", error);
  state.screen = "cannotOpen";
  draw();
}

/** GDA-73: true (and the message shown, typed name and number kept) when the shirt number is not a whole number from 0 to 99. */
function refuseNumber() {
  if (numberTyped().ok) return false;
  state.problem = NUMBER_PROBLEM;
  drawKeepingTypedName();
  return true;
}

/** GDA-197: true (and the problem line shown, typed name kept) when the name is already in this squad. */
async function refuseDuplicate(name, exceptId) {
  if (saving) return true; // A second tap in the same instant: the first one is already being checked or saved.
  saving = true; // Held while checking so two quick taps cannot both pass the check.
  let message;
  try {
    message = duplicateNameMessage(await squadNow(), name, exceptId);
  } finally {
    saving = false;
  }
  if (!message) return false;
  state.problem = message;
  drawKeepingTypedName();
  return true;
}

/** Redraws the add or edit screen without losing what is typed in the name box. */
function drawKeepingTypedName() {
  if (state.screen === "addMany") {
    state.manyDraft = document.getElementById("squadBox").value; // GDA-259a: the list stays as typed
    draw();
    return;
  }
  const typed = document.getElementById("nm").value;
  const typedNumber = document.getElementById("num").value; // GDA-73: a refused number stays in its box
  draw();
  const box = document.getElementById("nm");
  box.value = typed;
  document.getElementById("num").value = typedNumber;
  box.dispatchEvent(new Event("input")); // Keeps Save available or unavailable to match.
}

/**
 * Adds, replaces (file) or removes (null) the edited player's photo (GDA-52). Only the photo is
 * written, so a failure shows one message and leaves the player, squad and games as they were.
 */
async function changePhoto(file) {
  if (!file || saving) {
    return; // The picker was cancelled: nothing changes.
  }
  const playerId = state.editId;
  if (file !== "remove") {
    // GDA-119: a picked photo opens Move and zoom; nothing is stored until Save is tapped there.
    try {
      const bitmap = await loadPhotoBitmap(file);
      state.crop = { bitmap, playerId, typed: document.getElementById("nm")?.value ?? "", ring: 0, ...startCrop() };
      state.problem = "";
      draw();
    } catch (error) {
      console.warn("Photo not read", error);
      state.problem = PHOTO_PROBLEM;
      drawKeepingTypedName();
    }
    return;
  }
  saving = true;
  try {
    const next = { ...state.photos };
    await removePhoto(db, playerId);
    delete next[playerId];
    state.photos = next;
    setPhotos(next);
    state.problem = "";
  } catch (error) {
    console.warn("Photo not saved", error);
    state.problem = PHOTO_PROBLEM;
  }
  saving = false;
  drawKeepingTypedName();
}

/** Leaves Move and zoom for the edit screen, with the name box as it was. */
function closeCrop() {
  const { bitmap, typed } = state.crop;
  bitmap.close();
  state.crop = null;
  draw();
  const box = document.getElementById("nm");
  if (box) {
    box.value = typed;
    box.dispatchEvent(new Event("input")); // Keeps Save available or unavailable to match.
  }
}

/** Save on Move and zoom: stores the part of the photo inside the circle. Only the photo is written. */
async function saveCrop() {
  const crop = state.crop;
  if (!crop || saving) {
    return;
  }
  saving = true;
  let problem = "";
  try {
    const data = cropPhoto(crop.bitmap, cropSource(crop, crop.bitmap.width, crop.bitmap.height, crop.ring));
    await savePhoto(db, crop.playerId, data);
    const next = { ...state.photos, [crop.playerId]: data };
    state.photos = next;
    setPhotos(next);
  } catch (error) {
    console.warn("Photo not saved", error);
    problem = PHOTO_PROBLEM;
  }
  saving = false;
  closeCrop();
  state.problem = problem;
  drawKeepingTypedName();
}

/**
 * Saves one change. The list screen appears only after it is safely stored.
 * saveChange may finish with a player's id, to bring that player into view.
 */
async function saveThenShowSquad(saveChange) {
  saving = true;
  let playerToShow;
  try {
    playerToShow = await saveChange();
  } catch (error) {
    console.warn("Save failed", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    state.showRemoveWarning = false;
    drawKeepingTypedName();
    return;
  }
  try {
    state.players = await squadNow();
    state.games = await gamesNow(); // Removing a player changes games too.
    saving = false;
    goTo("squad");
    if (playerToShow !== undefined) {
      document.querySelector(`[data-player="${playerToShow}"]`).scrollIntoView({ block: "nearest" });
    }
  } catch (error) {
    saving = false;
    showCannotOpen(error);
  }
}

/** Saves a new game. Its line-up appears only after it is safely stored. */
async function saveGameThenShowLineUp() {
  saving = true;
  let gameId;
  try {
    const team = currentTeam();
    gameId = await addGame(db, state.form, team, state.firstTeamId);
    // GDA-231: the team remembers the start choice last used (its default for the next game).
    const startFromLast = state.form.startFromLast === true;
    if ((team.startFromLast === true) !== startFromLast) {
      await updateTeam(db, team.id, { startFromLast });
      state.teams = state.teams.map((t) => (t.id === team.id ? { ...t, startFromLast } : t));
    }
  } catch (error) {
    console.warn("Save failed", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw(); // Built from state.form, so nothing typed is lost.
    return;
  }
  try {
    state.games = await gamesNow();
    saving = false;
    state.form = null;
    state.gameId = gameId;
    // A game already started cannot go back to its line-up (full resume is GDA-33).
    goTo(screenForOpening(state.games.find((game) => game.id === gameId)));
  } catch (error) {
    saving = false;
    showCannotOpen(error);
  }
}

/** GDA-219: saves the bye (date only) and returns to Home, where the Results list shows it. */
async function saveByeThenHome() {
  saving = true;
  try {
    await addBye(db, state.form, currentTeam());
  } catch (error) {
    console.warn("Save failed", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw(); // Built from state.form, so nothing typed is lost.
    return;
  }
  try {
    state.games = await gamesNow();
    saving = false;
    state.form = null;
    goTo("home");
  } catch (error) {
    saving = false;
    showCannotOpen(error);
  }
}

/** Opens a game's line-up from Home, first placing the squad if the game is from before GDA-18. */
async function openLineUp(gameId) {
  saving = true;
  try {
    if (needsPrePlacing(state.games.find((game) => game.id === gameId))) {
      await prePlaceGame(db, gameId);
    }
  } catch (error) {
    console.warn("Save failed", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
    return;
  }
  try {
    state.games = await gamesNow();
    saving = false;
    state.gameId = gameId;
    // A game already started cannot go back to its line-up (full resume is GDA-33).
    goTo(screenForOpening(state.games.find((game) => game.id === gameId)));
  } catch (error) {
    saving = false;
    showCannotOpen(error);
  }
}

/** GDA-48: in a running game's List view, re-reads the saved swaps so the history shows a swap, Undo or move just made. */
async function refreshHistory() {
  if (state.listView && state.interchange) {
    try {
      state.interchange = { events: await loadGameEvents(db, state.viewId ?? state.gameId) };
    } catch (error) {
      console.warn("Could not re-read the swaps", error); // The list stays as it was; the next switch reads it again.
    }
  }
}

/** Saves a change to the line-up. The screen changes only after it is safely stored. */
async function saveThenShowLineUp(saveChange) {
  saving = true;
  try {
    await saveChange();
  } catch (error) {
    console.warn("Save failed", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw(); // A selected player stays selected, so trying again is one tap.
    return;
  }
  try {
    state.games = await gamesNow();
    await refreshHistory();
    saving = false;
    state.problem = "";
    draw();
  } catch (error) {
    saving = false;
    showCannotOpen(error);
  }
}

function saveMove(playerId, spot) {
  return saveThenShowLineUp(() => movePlayer(db, state.gameId, playerId, spot, Date.now()));
}

/**
 * A change on the game screen (GDA-30): plan a pair, move a field player, or re-order
 * the bench. Anything but Swap itself makes Undo go.
 */
function saveLive(playerId, spot) {
  const gameId = state.gameId;
  state.undo = null;
  const action = liveAction(openGame(), playerId, spot);
  if (action === "plan") {
    return saveThenShowLineUp(() => planPair(db, gameId, playerId, spot));
  }
  if (action === "move") {
    return saveWithUndo(() => moveFieldPlayer(db, gameId, playerId, spot, Date.now()), "Move");
  }
  if (action === "reorder") {
    return saveThenShowLineUp(() => reorderBench(db, gameId, playerId, spot.playerId));
  }
  draw();
}

/** Swap, then Undo: saved first, shown after. Undo stays for about 5 seconds. */
const UNDO_MS = 5000;
function saveSwap() {
  return saveWithUndo(() => swapPlayers(db, state.gameId, Date.now()), "Swap", true);
}

/** Used by Swap and by a field-to-field move (GDA-198): `save` finishes with { before, eventId }. */
async function saveWithUndo(save, what, planAllowed = false) {
  saving = true;
  try {
    const done = await save();
    state.games = await gamesNow();
    await refreshHistory();
    // A field move offers no Undo while a pair is planned (the button shows Swap then). Swap itself always does.
    const planned = !planAllowed && (done?.before?.plannedPairs ?? []).length > 0;
    state.undo = done && !planned ? { before: done.before, eventId: done.eventId, until: Date.now() + UNDO_MS } : null;
  } catch (error) {
    console.warn(what + " did not save", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
    return;
  }
  saving = false;
  state.problem = "";
  ignoreTapsUntil = Date.now() + TAP_PAUSE_MS; // Undo appears where Swap was: a double tap must not hit it.
  draw();
  const shown = state.undo;
  setTimeout(() => {
    if (state.undo === shown) {
      state.undo = null;
      if (isLiveScreen() && !presses.isActive()) {
        draw();
      }
    }
  }, UNDO_MS);
}

async function saveUndo() {
  const undo = state.undo;
  state.undo = null;
  saving = true;
  try {
    await undoSwap(db, state.gameId, undo.before, undo.eventId);
    state.games = await gamesNow();
    await refreshHistory();
  } catch (error) {
    console.warn("Undo did not save", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
    return;
  }
  saving = false;
  state.problem = "";
  draw();
}

/**
 * A goal: saved first, shown after (the score is counted from the saved goals). The dialog closes.
 * `scorerId` is a player id, or null for a goal against and for "Own goal".
 */
async function saveGoal(side, scorerId) {
  const game = openGame();
  state.goalOpen = false;
  if (!game || !(canAddGoal(game) || canCorrectFinished(game))) {
    draw();
    return;
  }
  const goal = { id: crypto.randomUUID(), side, scorerId, at: Date.now() }; // `at` gives the minute within the half (GDA-82)
  saving = true;
  try {
    await addGoal(db, state.viewId ?? state.gameId, goal);
    state.games = await gamesNow();
  } catch (error) {
    console.warn("Goal did not save", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
    return;
  }
  saving = false;
  state.problem = "";
  ignoreTapsUntil = Date.now() + TAP_PAUSE_MS; // A double tap must not land on whatever is under the closed dialog.
  startScoreFlash();
  draw();
}

/** Undo last goal: saves the removal, closes the dialog, then draws the corrected score. */
async function saveGoalRemoval(goalId) {
  state.goalOpen = false;
  saving = true;
  try {
    await removeGoal(db, state.viewId ?? state.gameId, goalId);
    state.games = await gamesNow();
  } catch (error) {
    console.warn("Goal removal did not save", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
    return;
  }
  saving = false;
  state.problem = "";
  ignoreTapsUntil = Date.now() + TAP_PAUSE_MS; // A double tap on Undo removes one goal only.
  startScoreFlash();
  draw();
}

/** GDA-94: saves a goal correction (one step, then closes the pop-up and confirm). */
async function saveGoalFix(change) {
  state.goalFixId = null;
  state.goalRemoveAsk = null;
  await saveGameChange(change);
}

/** Saves a change to the open game (notes, Player of the day), then redraws. Gives false (and a message) if it did not save. */
async function saveGameChange(change) {
  saving = true;
  try {
    await changeGame(db, state.viewId ?? state.gameId, change);
    state.games = await gamesNow();
  } catch (error) {
    console.warn("Change did not save", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
    return false;
  }
  saving = false;
  state.problem = "";
  draw();
  return true;
}

function saveBenchMove(playerId, targetId) {
  return saveThenShowLineUp(() => reorderBench(db, state.gameId, playerId, targetId));
}

/** The current value of a GDA-86 switch. */
function carryValue(game, which) {
  return which === "carryRotationOrder" ? carriesRotationOrder(game) : carriesBenchTime(game);
}

function openGame() {
  return state.games.find((game) => game.id === (state.viewId ?? state.gameId));
}

/** GDA-159/227: shows the calculator's new numbers and remembers them (on the form for New game, else on the game). */
function changeRotCalc(next) {
  state.calc = next;
  if (state.calcFrom === "createGame") {
    state.form.rotationCalc = calcToSave(next); // kept with the form; saved with the game on Create game, dropped if New game is left
  } else {
    const id = state.gameId;
    state.games = state.games.map((game) => (game.id === id ? withRotationCalc(game, next) : game));
    changeGame(db, id, (game) => withRotationCalc(game, next)).catch((error) => console.warn("Could not save the calculator numbers", error));
  }
  draw();
}

const actions = {
  goHome: tap(() => goTo("home")),
  openSquad: tap(() => {
    listScroll = 0; // From Home, the list starts at the top.
    goTo("squad");
  }),
  backToSquad: tap(() => goTo("squad")),
  // GDA-244: ☰ > Data back up and ☰ > About (the rows moved off the menu; their actions are unchanged).
  openDataBackup: tap(() => goTo("backup")),
  openAbout: tap(() => goTo("about")),
  // GDA-220: ☰ > Clubs, the clubs A-Z, shared by all our teams.
  openClubs: tap(() => {
    state.topMenuOpen = false;
    state.clubDraft = null;
    state.clubError = "";
    goTo("clubs");
  }),
  // GDA-168: ☰ > Opposition teams, the current team's list A-Z. Add, edit and delete change only this list, never a played game (R-C1, R-C7).
  openOppositionTeams: tap(() => {
    state.topMenuOpen = false;
    goTo("opposition");
  }),
  openAddOppTeam: tap(() => {
    state.clubSheet = { mode: "add", name: "", clubId: null, problem: "" };
    draw();
  }),
  openRenameTeam: tap((name) => {
    const team = ofOurTeam(state.oppositionTeams, state.currentTeamId).find((t) => t.name === name);
    state.clubSheet = { mode: "rename", name, draft: name, clubId: team?.clubId ?? null, problem: "" };
    draw();
  }),
  askDeleteOppTeam: tap((name) => {
    state.clubSheet = { mode: "delete", name, problem: "" };
    draw();
  }),
  // GDA-158: a club's fields. Add / rename / delete change only this list, never a played game (R-C1).
  openAddField: tap(() => {
    state.clubSheet = { mode: "addField", problem: "" };
    draw();
  }),
  openRenameField: tap((name) => {
    state.clubSheet = { mode: "renameField", name, draft: name, problem: "" };
    draw();
  }),
  askDeleteField: tap((name) => {
    state.clubSheet = { mode: "deleteField", name, problem: "" };
    draw();
  }),
  confirmDeleteField: tap(async () => {
    if (state.clubSheet?.mode === "deleteField") {
      const list = removeField(state.fields, state.clubId, state.clubSheet.name);
      await saveClubList(() => saveFields(db, list), () => { state.fields = list; });
    }
  }),
  cancelClubSheet: tap(() => {
    state.clubSheet = null;
    draw();
  }),
  // Add or Rename: the typed name is checked by the rules (empty or already in the list is refused with a message).
  confirmClubSheet: tap(async () => {
    const sheet = state.clubSheet;
    if (!sheet || sheet.mode === "delete" || sheet.mode === "deleteField") {
      return;
    }
    const typed = document.getElementById("clubName")?.value ?? "";
    if (sheet.mode === "addField" || sheet.mode === "renameField") {
      const result = sheet.mode === "addField" ? addFieldByHand(state.fields, typed, state.clubId) : renameField(state.fields, state.clubId, sheet.name, typed);
      if (!result.ok) {
        sheet.draft = typed;
        sheet.problem = result.message;
        draw();
        return;
      }
      await saveClubList(() => saveFields(db, result.fields), () => { state.fields = result.fields; });
      return;
    }
    if (sheet.mode === "addClub") {
      const result = addClub(state.clubs, typed);
      if (!result.ok) {
        sheet.draft = typed;
        sheet.problem = result.message;
        draw();
        return;
      }
      await saveClubList(() => saveClubs(db, result.clubs), () => { state.clubs = result.clubs; });
      return;
    }
    const picked = document.getElementById("teamClub")?.value; // the native Club select ("" = No club)
    const clubId = picked ? Number(picked) : null;
    const result = sheet.mode === "add" ? addByHand(state.oppositionTeams, state.currentTeamId, typed, clubId) : renameTeam(state.oppositionTeams, state.currentTeamId, sheet.name, typed, clubId);
    if (!result.ok) {
      sheet.draft = typed;
      sheet.clubId = clubId;
      sheet.problem = result.message;
      draw();
      return;
    }
    await saveClubList(() => saveOpposition(db, result.list), () => { state.oppositionTeams = result.list; });
  }),
  confirmDeleteOppTeam: tap(async () => {
    if (state.clubSheet?.mode === "delete") {
      const list = removeTeam(state.oppositionTeams, state.currentTeamId, state.clubSheet.name);
      await saveClubList(() => saveOpposition(db, list), () => { state.oppositionTeams = list; });
    }
  }),
  // GDA-220: clubs. Add / rename / delete change only the clubs and their teams' links, never a played game (R-C1, R-C3).
  // Add a club opens the club page in Add mode (no Fields, no Delete); Save returns to the Clubs list.
  openAddClub: tap(() => {
    state.clubId = null;
    state.clubAdding = true;
    state.clubPendingLogo = null;
    state.clubDraft = "";
    state.clubError = "";
    goTo("club");
  }),
  openClub: tap((id) => {
    state.clubId = id;
    state.clubAdding = false;
    state.clubPendingLogo = null;
    state.clubDraft = null;
    state.clubError = "";
    goTo("club");
  }),
  // R-C9: the name is saved only here. Refused (empty, or another club's name) keeps the page open with a message.
  saveClub: tap(async () => {
    const typed = document.getElementById("clubNameInput")?.value ?? state.clubDraft ?? "";
    if (state.clubAdding) {
      const added = addClub(state.clubs, typed);
      if (!added.ok) {
        state.clubDraft = typed;
        state.clubError = added.message;
        draw();
        return;
      }
      try {
        await saveClubs(db, added.clubs);
      } catch (error) {
        console.warn("Could not save the club", error);
        state.clubDraft = typed;
        state.clubError = SAVE_PROBLEM;
        draw();
        return;
      }
      state.clubs = added.clubs;
      if (state.clubPendingLogo) {
        keepClubLogos(withClubLogo(state.clubLogos, { id: added.id, name: added.clubs.find((c) => c.id === added.id).name }, state.clubPendingLogo));
      }
      state.clubAdding = false;
      state.clubPendingLogo = null;
      state.clubDraft = null;
      state.clubError = "";
      goTo("clubs");
      return;
    }
    const result = renameClub(state.clubs, state.clubId, typed);
    if (!result.ok) {
      state.clubDraft = typed;
      state.clubError = result.message;
      draw();
      return;
    }
    try {
      await saveClubs(db, result.clubs);
    } catch (error) {
      console.warn("Could not save the club", error);
      state.clubDraft = typed;
      state.clubError = SAVE_PROBLEM;
      draw();
      return;
    }
    state.clubs = result.clubs;
    keepClubLogos(renamedClubLogo(state.clubLogos, state.clubId, result.clubs.find((c) => c.id === state.clubId)?.name)); // the logo follows the rename
    if (state.clubPendingLogo) {
      keepClubLogos(withClubLogo(state.clubLogos, result.clubs.find((c) => c.id === state.clubId), state.clubPendingLogo)); // the logo picked on this page, kept now
    }
    state.clubPendingLogo = null;
    state.clubDraft = null;
    state.clubError = "";
    goTo("clubs");
  }),
  clubNameTyped: (text) => {
    state.clubDraft = text; // kept so adding a field (which redraws the page) does not lose it
  },
  askDeleteClub: tap(() => {
    state.clubSheet = { mode: "deleteClub", problem: "" };
    draw();
  }),
  // GDA-221, GDA-224: a club's logo, picked from photos with the same centre-square cut as a team logo. Held on this page
  // and kept only when Save is tapped; Back without Save leaves the logo as it was (an existing club or a new one).
  clubLogoPicked: async (file) => {
    const club = state.clubs.find((c) => c.id === state.clubId);
    if (!file || (!club && !state.clubAdding)) {
      return; // The picker was cancelled: nothing changes.
    }
    try {
      state.clubPendingLogo = await shrinkPhoto(file);
      state.clubDraft = document.getElementById("clubNameInput")?.value ?? state.clubDraft; // the typed name survives the redraw
      state.problem = "";
    } catch (error) {
      console.warn("Club logo not read", error); // the old logo (or initials) stays
      state.problem = LOGO_PROBLEM;
    }
    draw();
  },
  confirmDeleteClub: tap(async () => {
    const id = state.clubId;
    try {
      await deleteClubEverywhere(db, id);
      await loadEverything(); // the clubs, the teams' links and our own Teams' Club, as saved
      keepClubLogos(withoutClubLogo(state.clubLogos, id)); // the club's logo goes with it (its games fall back to initials)
      state.clubSheet = null;
      state.clubId = null;
      goTo("clubs");
    } catch (error) {
      console.warn("Could not delete the club", error);
      state.clubSheet.problem = SAVE_PROBLEM;
      draw();
    }
  }),
  setHistoryTab: tap(async (tab) => {
    state.historyTab = tab === "results" ? "results" : "players";
    if (state.historyTab === "players" && state.screen === "home") {
      // GDA-185: Home's Players tab needs the season's events for Minutes (Season history reads them when it opens).
      try {
        state.seasonEvents = await loadSeasonEvents(db);
      } catch (error) {
        console.warn("Could not read the season's events", error);
        state.seasonEvents = {}; // no events: minutes show dashes
      }
    }
    draw();
  }),
  sortHistory: tap((column) => {
    state.historySort = sortAfterTap(state.historySort, column);
    draw();
  }),
  openHistoryProfile: tap((playerId) => {
    state.noteFor = playerId; // the existing player profile; closing it returns here
    state.noteDraft = null;
    draw();
  }),
  addFromHome: tap(() => {
    listScroll = 0;
    openAddMany("home"); // GDA-259a: Home's "+ Add players" opens the squad box
  }),
  addSeveralFromSquad: tap(() => {
    rememberListScroll();
    openAddMany("squad");
  }),
  // GDA-259a: saves the whole box for the current team, all or nothing.
  saveMany: tap(async () => {
    if (saving) return;
    const names = parseSquadBox(document.getElementById("squadBox").value);
    if (names.length === 0) {
      state.problem = EMPTY_BOX_PROBLEM;
      drawKeepingTypedName();
      return;
    }
    saving = true; // Held while checking so two quick taps cannot both pass the check.
    let message;
    try {
      message = squadBoxProblem(names, await squadNow());
    } finally {
      saving = false;
    }
    if (message) {
      state.problem = message;
      drawKeepingTypedName();
      return;
    }
    if (state.setup) {
      saveSetupSquadThenStep3(names);
      return;
    }
    saveThenShowSquad(() => addPlayers(db, names, state.currentTeamId, state.firstTeamId));
  }),
  // ---- "Set up my team" (GDA-259b) ----
  // Starts the path: step 1 is the Add team form. The Demo team and the tour are not touched.
  setupTeam: tap(() => {
    state.welcomeOpen = false;
    state.introOpen = false;
    state.tourEnd = false;
    state.topMenuOpen = false;
    state.teamForm = { mode: "add", values: teamFormValues(null), errors: {} };
    state.setup = { step: 1 };
    goTo("teamForm");
  }),
  // The X on steps 2 and 3: Home with the new team current. What is saved stays; nothing else is written.
  closeSetup: tap(() => {
    state.form = null;
    goTo("home");
  }),
  tourEndDone: () => {
    state.tourEnd = false;
    draw();
  },
  addFromSquad: tap(() => {
    rememberListScroll();
    openAdd("squad");
  }),
  leaveAdd: tap(() => goTo(state.addCameFrom)),
  openEdit: tap((id) => {
    rememberListScroll();
    state.editId = id;
    goTo("edit");
  }),
  saveNew: tap(async () => {
    const name = nameTyped();
    if (name) {
      if (refuseNumber()) return;
      if (await refuseDuplicate(name, null)) return;
      const number = numberTyped().value;
      saveThenShowSquad(() => addPlayer(db, name, state.currentTeamId, state.firstTeamId, number));
    }
  }),
  saveRename: tap(async () => {
    const name = nameTyped();
    if (name) {
      if (refuseNumber()) return;
      if (await refuseDuplicate(name, state.editId)) return;
      const number = numberTyped().value;
      saveThenShowSquad(() => renamePlayer(db, state.editId, name, number));
    }
  }),
  askRemove: tap(() => {
    document.activeElement?.blur(); // Closes the keyboard so the warning can be seen.
    showWarning(true);
  }),
  cancelRemove: tap(() => showWarning(false)),
  photoPicked: (file) => changePhoto(file),
  saveCrop: tap(() => saveCrop()), // GDA-119
  cancelCrop: tap(() => closeCrop()),
  // GDA-239: one tap on the picture opens the choice (a photo or logo is already there); Remove asks once more.
  openPictureAsk: tap((kind) => {
    document.activeElement?.blur();
    state.pictureAsk = { kind, step: "choose" };
    drawPictureAsk();
  }),
  // Choose a new picture: the pop-up goes (without a redraw, so the file input stays on the page) and the phone's own picker opens.
  pictureChoose: tap(() => {
    const kind = state.pictureAsk?.kind;
    state.pictureAsk = null;
    document.getElementById("pictureChoice")?.remove();
    document.getElementById(kind === "logo" ? "logoFile" : "photoFile")?.click();
  }),
  pictureAskRemove: tap(() => {
    state.pictureAsk = { ...state.pictureAsk, step: "confirm" };
    ignoreTapsUntil = Date.now() + TAP_PAUSE_MS; // A double tap on Remove must not land on the red confirm button.
    drawPictureAsk();
  }),
  pictureCancel: tap(() => {
    const kind = state.pictureAsk?.kind;
    state.pictureAsk = null;
    drawPictureAsk(kind);
  }),
  pictureConfirmRemove: tap(() => {
    const kind = state.pictureAsk?.kind;
    state.pictureAsk = null;
    if (kind === "logo") {
      state.teamForm.logo = null; // removed when Save is tapped, like any logo change
      drawKeepingTypedTeamName();
    } else {
      changePhoto("remove");
    }
  }),
  confirmRemove: tap(() => saveThenShowSquad(() => removePlayer(db, state.editId))),
  openCreateGame: tap(() => {
    // GDA-22: the game takes the team's half length. GDA-167: and starts from the team's default settings
    // (rotation, Formation, the two carry-overs). A rotation longer than the half is lowered, with a note.
    state.form = newGameFormFor(currentTeam());
    state.gameSettingsOpen = false; // the Game settings fold starts closed each time
    state.setup = null; // the normal New game; the path opens its own (openSetupStep3)
    goTo("createGame");
  }),
  leaveCreateGame: tap(() => {
    state.form = null; // GDA-159: this also drops the calculator's numbers kept on the form
    goTo("home");
  }),
  // GDA-159: the Rotation calculator, from New game (`from` = "createGame") or from Game details ("newGame"). It is its own screen and
  // never changes the rotation length or any setting; only its own three numbers are remembered, on the form or on the game.
  openRotCalc: tap((from) => {
    const game = from === "newGame" ? openGame() : null;
    const prefill = game
      ? calcPrefill({ halfMinutes: halfOf(game), playersPerSide: placeCount(game.formation), playersHere: state.players.filter((p) => !game.absent.includes(p.id)).length })
      : calcPrefill({ halfMinutes: state.form.halfMinutes, playersPerSide: state.form.playersPerSide, playersHere: state.players.length });
    state.calcFormation = game ? shownFormation(game) : state.form.formation; // GDA-228: as Game settings shows it; the Formation select starts here; never changed by the calculator
    state.calc = calcStart(game ? game.rotationCalc : state.form.rotationCalc, prefill, state.calcFormation);
    state.calcFrom = from;
    goTo("rotCalc");
  }),
  leaveRotCalc: tap(() => {
    const back = state.calcFrom;
    state.calc = null;
    goTo(back); // New game still holds its form and fold state; Game details is as it was
  }),
  stepRotCalc: (key, change) => changeRotCalc(stepCalc(state.calc, key, change)),
  // GDA-229: the Formation pick is remembered like the numbers; the "One sub per line" switch is not (it lives only while the screen is open).
  setRotCalcBy: (on) => changeRotCalc(withBy(state.calc, on)),
  setRotCalcFormation: (formation) => changeRotCalc(withCalcFormation(state.calc, formation)),
  makeGame: tap(() => {
    if (canCreateGame(state.form)) {
      // GDA-219: a bye is saved as a finished game for this Team and we go back to Home; nothing else is opened.
      isByeName(state.form.opposition) ? saveByeThenHome() : saveGameThenShowLineUp();
    }
  }),
  openLineUp: tap((gameId) => openLineUp(gameId)),
  // The ‹ and › arrows (GDA-95). They only change which screen is shown: nothing is saved, and the
  // clock, swap alert and bench timers (all worked out from saved times) carry on underneath.
  // GDA-100: open a finished game for looking. It starts on 1st Half; ‹ there goes back to Home. Nothing is written.
  viewGame: tap((gameId) => {
    const game = state.games.find((g) => g.id === gameId);
    if (!game || !game.record || game.archived || isBye(game)) {
      return;
    }
    state.viewId = gameId;
    goTo("fullTime"); // GDA-155: a finished game opens on Full Time; ‹ goes back through 2nd Half and 1st Half
  }),
  // GDA-149: leave a finished game being looked at, straight to Home. goTo("home") clears viewId; nothing is saved.
  closeGame: tap(() => {
    if (state.viewId) {
      goTo("home");
    }
  }),
  goBack: tap(() => {
    const to = state.viewId && state.screen === "half1" ? "home" : backScreen(state.screen);
    if (to) {
      goTo(to);
    }
  }),
  goNext: tap(() => {
    const to = openGame() ? nextScreen(openGame(), state.screen) : null;
    if (to) {
      goTo(to);
    }
  }),
  // GDA-106: a new minutes or seconds choice is saved at once (NFR-2). The clock and timers keep running underneath.
  setRotation: (minutes, extraSeconds) => {
    const id = state.gameId;
    changeGame(db, id, (game) => withRotation(game, minutes, extraSeconds))
      .then(() => gamesNow())
      .then((games) => {
        state.games = games;
        drawClock(state);
      })
      .catch((error) => console.warn("Could not save the rotation length", error));
    // Show the new length straight away; the save follows within milliseconds.
    state.games = state.games.map((game) => (game.id === id ? withRotation(game, minutes, extraSeconds) : game));
    drawClock(state);
  },
  // GDA-86: a carry-over switch. On New game it only changes the form; on a saved game it is saved at once,
  // and only while the 2nd half has not started (a locked game comes back unchanged).
  toggleCarryOver: (which) => {
    const game = state.form ? null : openGame();
    if (state.form) {
      state.form[which] = !state.form[which];
      draw();
      return;
    }
    if (!game) {
      return;
    }
    state.games = state.games.map((g) => (g.id === game.id ? withCarryOver(g, which, !carryValue(g, which)) : g));
    draw();
    changeGame(db, game.id, (g) => withCarryOver(g, which, !carryValue(game, which))).catch((error) => console.warn("Could not save the choice", error));
  },
  // GDA-177 / GDA-251: the per-game "Rotation counts" switch, saved at once; never touches the team default.
  setDisplayChoice: (which) => {
    const game = openGame();
    if (!game) {
      return;
    }
    const value = !showsRotationCounts(game, currentTeam());
    state.games = state.games.map((g) => (g.id === game.id ? withDisplayChoice(g, which, value) : g));
    draw();
    changeGame(db, game.id, (g) => withDisplayChoice(g, which, value)).catch((error) => console.warn("Could not save the choice", error));
  },
  // GDA-88: the Home / Away / Other tag or the Field text, saved at once from the Game details sheet.
  changeVenue: (change) => {
    const game = openGame();
    if (!game || game.state === FINISHED) {
      return; // Not offered after Full Time.
    }
    state.games = state.games.map((g) => (g.id === game.id ? withVenue(g, change) : g));
    changeGame(db, game.id, (g) => (g.state === FINISHED ? g : withVenue(g, change)))
      .catch((error) => console.warn("Could not save the venue", error));
  },
  // GDA-199: date, kick-off or opposition, saved when the field is left. Refused after Full Time; blanks are ignored by the rule.
  changeDetails: (change) => {
    const game = openGame();
    if (!game || game.state === FINISHED) {
      return;
    }
    state.games = state.games.map((g) => (g.id === game.id ? withDetails(g, change) : g));
    changeGame(db, game.id, (g) => (g.state === FINISHED ? g : withDetails(g, change)))
      .catch((error) => console.warn("Could not save the game details", error));
  },
  // GDA-22, GDA-127: a valid typed shape for the next half to be played (see formationRowHalf). Same places, so
  // nobody moves. GDA-167: it no longer changes the team's default Formation. A stale screen (row now read-only) changes nothing.
  setFormation: (formation) => {
    const game = openGame();
    if (!game || formationRowHalf(game) === null) {
      return;
    }
    state.games = state.games.map((g) => (g.id === game.id ? withFormation(g, formation) : g));
    changeGame(db, game.id, (g) => (formationRowHalf(g) !== null ? withFormation(g, formation) : g))
      .catch((error) => console.warn("Could not save the formation", error));
  },
  // GDA-214: Restart half / Restart game (replace Undo kick-off). A 600 ms hold on the chip or clock opens the menu; each choice asks first.
  openRestartMenu: tap(() => {
    const game = openGame();
    if (game && canUndoKickOff(game, screenHalf(state.screen))) {
      state.restartMenu = true;
      draw();
    }
  }),
  closeRestartMenu: tap(() => {
    state.restartMenu = false;
    draw();
  }),
  askRestart: tap((which) => {
    state.restartMenu = false;
    state.restartAsk = which;
    pauseForConfirm();
    draw();
  }),
  cancelRestart: tap(() => {
    state.restartAsk = null;
    draw();
  }),
  confirmRestart: tap(async () => {
    const which = state.restartAsk;
    state.restartAsk = null;
    if (which === "game") {
      // Both halves, back to before 1st-half kick-off; the game then opens on the 1st Half, not started.
      await saveThenGoTo(() => restartGame(db, state.gameId), "half1");
    } else if (which === "half") {
      // The half the screen shows. The save checks the saved game still agrees, so an out-of-date screen changes nothing.
      const half = screenHalf(state.screen);
      await saveThenGoTo(() => undoKickOff(db, state.gameId, half), half === 2 ? "half2" : "half1");
    }
  }),
  // GDA-43 picker: the draft is the set of players ticked as here. Nothing is saved until Done.
  openHere: tap(() => {
    const game = openGame();
    state.hereDraft = new Set(state.players.filter((p) => !game.absent.includes(p.id)).map((p) => p.id));
    draw();
  }),
  toggleHereDraft: (playerId) => {
    if (!state.hereDraft) {
      return;
    }
    const grid = document.querySelector(".pgrid");
    const scrolled = grid ? grid.scrollTop : 0;
    state.hereDraft.has(playerId) ? state.hereDraft.delete(playerId) : state.hereDraft.add(playerId);
    draw();
    const again = document.querySelector(".pgrid"); // draw() rebuilds the grid; keep its scroll place
    if (again) {
      again.scrollTop = scrolled;
    }
  },
  cancelHere: tap(() => {
    state.hereDraft = null;
    draw();
  }),
  // Done: each changed player goes through the same toggleHere rules, then back to the Game details sheet.
  doneHere: tap(async () => {
    const draft = state.hereDraft;
    state.hereDraft = null;
    try {
      const ids = hereDifferences(openGame(), state.players.map((p) => p.id), draft);
      for (const id of ids) {
        await toggleHere(db, state.gameId, id, Date.now());
        state.games = await gamesNow();
      }
      if (ids.length > 0) {
        state.undo = null; // A Swap's Undo would put the old line-up back over this change.
      }
      state.problem = "";
    } catch (error) {
      console.warn("Who is here did not save", error);
      state.games = await gamesNow();
      state.problem = SAVE_PROBLEM;
    }
    draw();
  }),
  startFirstHalf: tap(() => {
    startGame();
  }),
  swap: tap(() => saveSwap()),
  // GDA-90: the score header opens "Who scored?" while a half runs and at Half Time.
  openGoalDialog: tap(() => {
    if (canAddGoal(openGame())) {
      state.goalOpen = true;
      state.goalDialogTab = "new";
      draw();
    }
  }),
  chooseScorer: tap((playerId) => saveGoal(US, playerId)),
  setGoalDialogTab: tap((tab) => {
    state.goalDialogTab = tab === "list" ? "list" : "new";
    draw();
  }),
  closeGoalDialog: tap(() => {
    state.goalOpen = false;
    draw();
  }),
  goalAgainst: tap(() => saveGoal(THEM, null)),
  // GDA-91: removes the newest goal (either side); the dialog closes.
  undoLastGoal: tap(() => {
    const goal = lastGoal(openGame());
    if (goal && (canAddGoal(openGame()) || canCorrectFinished(openGame()))) {
      saveGoalRemoval(goal.id);
    }
  }),
  // GDA-94: tap a goal in the Summary's timeline. Before End game and save, and (GDA-155) on a finished game.
  openGoalFix: tap((goalId) => {
    if (canCorrect(openGame())) {
      state.goalFixId = goalId;
      draw();
    }
  }),
  closeGoalFix: tap(() => {
    state.goalFixId = null;
    draw();
  }),
  changeGoalScorer: tap((scorerId) => {
    const goalId = state.goalFixId;
    const same = openGame().goals.find((g) => g.id === goalId)?.scorerId === scorerId;
    if (same) {
      state.goalFixId = null;
      draw();
      return;
    }
    saveGoalFix((game) => goalScorerChanged(game, goalId, scorerId));
  }),
  askRemoveGoal: tap(() => {
    state.goalRemoveAsk = state.goalFixId;
    state.goalFixId = null;
    draw();
  }),
  cancelRemoveGoal: tap(() => {
    state.goalRemoveAsk = null;
    draw();
  }),
  confirmRemoveGoal: tap(() => {
    const goalId = state.goalRemoveAsk;
    saveGoalFix((game) => goalRemoved(game, goalId));
  }),
  // GDA-121: Interchange history. Reads the saved swaps once when it opens; nothing is saved. Back returns to the screen it came from.
  openInterchange: tap(async () => {
    const id = state.viewId ?? state.gameId;
    try {
      const events = await loadGameEvents(db, id);
      state.interchangeBack = state.screen;
      state.interchange = { events };
      state.tallySort = { column: "name", descending: false };
      goTo("interchange");
    } catch (error) {
      console.warn("Could not read the swaps", error);
      state.problem = "Could not open the interchange history. Try again.";
      draw();
    }
  }),
  closeInterchange: tap(() => goTo(state.interchangeBack ?? "half1")),
  // GDA-48: the Pitch / List switch. Before kick-off the List is the season positions; in a started game it is the Interchange
  // history (its swaps are read once here, then again after each swap). Nothing is saved, and the app never switches by itself.
  toggleView: tap(async () => {
    if (state.listView) {
      state.listView = false;
      draw();
      return;
    }
    state.listTab = "game"; // GDA-213: List view always opens on Interchange history
    const game = openGame();
    try {
      if (game && typeof game.firstHalfStartedAt === "number") {
        state.interchange = { events: await loadGameEvents(db, state.viewId ?? state.gameId) };
        // GDA-223: the sort is kept (in memory, while the app is open) when Ben toggles out of the List and back in.
      } else {
        state.seasonEvents = await loadSeasonEvents(db); // the minutes are worked out from these
      }
      state.listView = true;
    } catch (error) {
      console.warn("Could not open the list", error);
      state.problem = "Could not open the list. Try again.";
    }
    draw();
  }),
  // GDA-213: the tabs of a game's List view. Season positions needs the season's saved events (for Minutes), read when it is first opened.
  setListTab: tap(async (which) => {
    state.listTab = which === "season" ? "season" : "game";
    if (state.listTab === "season") {
      state.seasonSort = state.seasonSort ?? { column: "name", descending: false };
      try {
        state.seasonEvents = await loadSeasonEvents(db);
      } catch (error) {
        console.warn("Could not read the season's events", error);
        state.seasonEvents = {}; // no events: minutes show dashes
      }
    }
    draw();
  }),
  sortSeason: tap((column) => {
    state.seasonSort = sortAfterTap(state.seasonSort, column);
    draw();
  }),
  sortPotd: tap((column) => {
    state.potdSort = sortAfterTap(state.potdSort, column);
    draw();
  }),
  // GDA-245: "Add goal" on Full Time's Goal list (before or after saving) opens Who scored? (no Undo last goal there).
  openAddGoal: tap(() => {
    if (canAddGoal(openGame()) || canCorrectFinished(openGame())) {
      state.goalOpen = true;
      state.goalDialogTab = "new";
      draw();
    }
  }),
  setGoalsTab: tap((tab) => {
    state.goalsTab = tab === "list" ? "list" : "scorers";
    draw();
  }),
  sortTally: tap((column) => {
    state.tallySort = sortAfterTap(state.tallySort, column);
    draw();
  }),
  // GDA-81: the hold sheet. The note is saved when Done is tapped (typing alone changes nothing stored).
  noteTyped: (text) => {
    state.noteDraft = text;
  },
  closeNote: tap(async () => {
    const playerId = state.noteFor;
    const text = state.noteDraft;
    if (text !== null && !(await saveGameChange((game) => withNote(game, playerId, text)))) {
      return; // Not saved: the sheet stays open with a message and the typed text.
    }
    state.noteFor = null;
    state.noteDraft = null;
    state.problem = "";
    ignoreTapsUntil = Date.now() + TAP_PAUSE_MS; // A double tap on the background or X must not land on what is underneath.
    draw();
  }),
  // GDA-110: the switch in the hold sheet and the tiles in the picker. Each change is saved at once.
  setPotd: (playerId, on) => {
    if (readyForTaps()) {
      saveGameChange((game) => withPotd(game, playerId, on));
    }
  },
  openPotdPicker: tap(() => {
    state.potdSort = { column: "count", descending: false };
    state.potdOpen = true;
    draw();
  }),
  closePotdPicker: tap(() => {
    state.potdOpen = false;
    draw();
  }),
  pickPotd: tap(async (playerId) => {
    state.potdOpen = false;
    await saveGameChange((game) => withPotd(game, playerId, potdOf(game) !== playerId)); // The chosen player's tile again clears it.
  }),
  undo: tap(() => saveUndo()),
  unpair: tap((benchId) => {
    state.undo = null;
    saveThenShowLineUp(() => unplanPair(db, state.gameId, benchId));
  }),
  // End Half stays on the same screen, which now shows that half Ended. `half` is the half the screen
  // shows: the save checks the saved game still agrees, so an out-of-date screen does nothing wrong.
  endHalf: tap(() => {
    const half = screenHalf(state.screen);
    saveThenGoTo(() => endHalf(db, state.gameId, Date.now(), half), state.screen);
  }),
  // Resume half: the Ended half runs again (only while the next half has not started).
  resumeHalf: tap(() => {
    const half = screenHalf(state.screen);
    saveThenGoTo(() => reopenHalf(db, state.gameId, Date.now(), half), state.screen);
  }),
  startSecondHalf: tap(() => saveThenGoTo(() => startSecondHalf(db, state.gameId, Date.now()), "half2")),
  askFullTime: tap(() => {
    state.fullTimeAsk = true;
    pauseForConfirm();
    draw();
  }),
  cancelFullTime: tap(() => {
    state.fullTimeAsk = false;
    draw();
  }),
  fullTime: tap(async () => {
    state.fullTimeAsk = false;
    const gameId = state.gameId;
    const gameBefore = state.games.find((game) => game.id === gameId);
    const wasFinished = gameBefore?.state === FINISHED;
    let saved = false;
    // GDA-186: on success stay on Full Time, now showing the finished game as when opened from Home, plus the "Game saved" line.
    await saveThenGoTo(async () => {
      await fullTime(db, gameId);
      saved = true;
      await refreshRememberedLists(); // the team and field just added are on New game's lists without a reload
    }, "fullTime", FULL_TIME_PROBLEM, () => {
      state.viewId = gameId;
      state.justSaved = true;
    });
    // GDA-256: only after the save worked, and outside it, so counting can never fail or slow the save. Does nothing without a site code.
    if (saved) {
      countGameFinished(db, self.GAMEDAY_CONFIG, gameBefore, currentTeam(), wasFinished);
    }
  }),
  // ---- Export to spreadsheet (GDA-189) ----
  // One CSV of every team's finished games. Read-only: nothing stored changes.
  exportData: tap(async () => {
    state.topMenuOpen = false;
    state.problem = "";
    try {
      const stores = await readAllStores(db);
      const rows = exportRows(stores.teams, stores.games);
      if (rows.length === 0) {
        state.problem = NOTHING_TO_EXPORT;
      } else {
        await shareFile(exportCsv(rows), exportFileName(), "text/csv");
      }
    } catch (error) {
      console.warn("Could not export", error);
      state.problem = EXPORT_FAILED;
    }
    draw();
  }),
  // ---- Send feedback (GDA-216) ----
  // Opens the feedback form in a new tab and closes the menu. Nothing is saved or changed.
  sendFeedback: () => {
    state.topMenuOpen = false;
    openFeedback();
    draw();
  },
  // ---- App tour (GDA-212) ----
  // Clears the closed tips and makes the Demo team again if it was deleted. Stays where it is: no screen change.
  appTour: tap(async () => {
    state.topMenuOpen = false;
    state.problem = "";
    saving = true;
    try {
      await restartTour(db, [...state.teams, ...state.archivedTeams]);
      await loadEverything();
      state.welcomeOpen = true; // App tour shows the welcome again
      state.introOpen = false;
    } catch (error) {
      console.warn("App tour failed", error);
      state.problem = SAVE_PROBLEM;
    }
    saving = false;
    draw();
  }),
  // The welcome's two buttons. Start the tour: Home with tip 1. Explore on my own: no tips until App tour. Neither touches team data.
  // GDA-260: the welcome's "Take a tour" opens the intro cards; nothing is saved. Their "Try the Demo team first" calls startTour.
  openIntro: () => {
    state.introOpen = true;
    draw();
  },
  startTour: async () => {
    state.welcomeOpen = false;
    state.introOpen = false;
    state.tourOff = false;
    // The tips show on the Demo team only (GDA-259 B8): when the coach's own team is current, go to the Demo team first.
    // An archived Demo team is brought back (it is then current), as App tour makes a deleted one again.
    const archivedDemo = state.archivedTeams.find(isDemoTeam);
    const demo = state.teams.find(isDemoTeam) ?? archivedDemo;
    const toDemo = demo && demo.id !== state.currentTeamId && canSwitchTeams(state.games);
    if (!toDemo) {
      draw();
    }
    try {
      await saveTourOff(db, false);
    } catch (error) {
      console.warn("Could not save the tour setting", error);
    }
    if (toDemo) {
      await saveTeamThenHome(() => (demo === archivedDemo ? bringBackTeam(db, demo.id) : switchTeam(db, demo.id)));
    }
  },
  exploreAlone: async () => {
    state.welcomeOpen = false;
    state.tourOff = true;
    draw();
    try {
      await saveTourOff(db, true);
    } catch (error) {
      console.warn("Could not save the tour setting", error);
    }
  },
  // Got it: the tip is closed and marked seen. It only ever writes the seen list, never team, player or game data.
  tipGotIt: async (n, skipEnd = false) => {
    state.tourSeen = withSeen(state.tourSeen, n);
    state.tourEnd = n === TIP_COUNT && !skipEnd; // GDA-259b: after the last tip, the end-of-tour card offers "Set up my team"
    draw(); // closes it at once, even if saving the mark fails (it then shows again next time)
    try {
      await saveSeen(db, state.tourSeen);
    } catch (error) {
      console.warn("Could not save the seen tip", error);
    }
  },
  // ---- Back up and restore (GDA-153) ----
  backUpData: tap(async () => {
    state.topMenuOpen = false;
    state.problem = "";
    try {
      const text = makeBackup(DB_VERSION, await readAllStores(db));
      await shareFile(text, backupFileName(), "application/json");
    } catch (error) {
      console.warn("Could not back up", error);
      state.problem = BACKUP_FAILED;
    }
    draw();
  }),
  askRestore: tap(() => {
    state.topMenuOpen = false;
    if (!canSwitchTeams(state.games)) {
      state.problem = RESTORE_BUSY; // Nothing else opens.
    } else {
      state.problem = "";
      state.restoreAsk = true;
      pauseForConfirm();
    }
    draw();
  }),
  cancelRestore: tap(() => {
    state.restoreAsk = false;
    draw();
  }),
  // The picker must open straight from this tap, so it is made and clicked right here.
  confirmRestore: tap(() => {
    state.restoreAsk = false;
    draw();
    document.getElementById("restoreFile")?.remove();
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = ".json,application/json";
    picker.id = "restoreFile";
    picker.hidden = true;
    picker.onchange = () => restoreFrom(picker.files[0]);
    document.body.append(picker);
    picker.click();
  }),
  // ---- Teams (GDA-68) ----
  switchTeam: tap(async (id) => {
    if (!canSwitchTeams(state.games)) {
      return; // Locked while a game is in progress.
    }
    if (id === state.currentTeamId) {
      state.teamListOpen = false;
      draw();
      return;
    }
    await saveTeamThenHome(() => switchTeam(db, id));
  }),
  openAddTeam: tap(() => {
    if (!canSwitchTeams(state.games)) {
      return;
    }
    state.setup = null;
    state.teamForm = { mode: "add", values: teamFormValues(null), errors: {} };
    goTo("teamForm");
  }),
  openTeamSettings: tap(() => {
    state.setup = null;
    state.teamForm = { mode: "edit", values: teamFormValues(currentTeam()), errors: {} };
    goTo("teamForm");
  }),
  // Logo (GDA-126): the picture is held in the form and saved with the team when Save is tapped.
  logoPicked: async (file) => {
    if (!file || saving) {
      return; // The picker was cancelled: nothing changes.
    }
    try {
      state.teamForm.logo = await shrinkPhoto(file);
      state.problem = "";
    } catch (error) {
      console.warn("Logo not read", error);
      state.problem = LOGO_PROBLEM;
    }
    drawKeepingTypedTeamName();
  },
  saveTeam: tap(() => {
    // Size and half length are steppers, so their values are already in the form (name is the only text box).
    const typed = { ...state.teamForm.values, name: document.getElementById("teamName").value, clubId: Number(document.getElementById("teamClub")?.value) || null }; // GDA-220: Club, "" = No club // GDA-167: keeps the default game settings too
    const cleaned = cleanTeamForm(typed.name, typed.size, typed.minutes);
    if (!cleaned.ok) {
      state.teamForm = { ...state.teamForm, values: typed, errors: cleaned.errors };
      draw();
      return;
    }
    const logo = state.teamForm.logo; // undefined = unchanged, a picture, or null = remove
    if (state.teamForm.mode === "add" && state.setup) {
      // GDA-259b step 1: the team is saved and made current, then step 2 (the squad box). Closing later keeps this team.
      const toSave = { ...teamValuesToSave(cleaned.values, typed.defaults, null), clubId: typed.clubId };
      saveSetupTeamThenStep2(async () => applyLogo(await addTeam(db, toSave), logo));
    } else if (state.teamForm.mode === "add") {
      const toSave = { ...teamValuesToSave(cleaned.values, typed.defaults, null), clubId: typed.clubId };
      saveTeamThenHome(async () => applyLogo(await addTeam(db, toSave), logo));
    } else {
      saveTeamThenHome(async () => {
        await updateTeam(db, state.currentTeamId, { ...teamValuesToSave(cleaned.values, typed.defaults, currentTeam()), clubId: typed.clubId });
        return applyLogo(state.currentTeamId, logo);
      });
    }
  }),
  cancelTeamForm: tap(() => {
    state.teamForm = null;
    goTo("home");
  }),
  askDeleteTeam: tap(() => {
    state.deleteTeamOpen = true;
    pauseForConfirm();
    draw();
  }),
  cancelDeleteTeam: tap(() => {
    state.deleteTeamOpen = false;
    draw();
  }),
  askArchiveTeam: tap(() => {
    state.archiveTeamOpen = true;
    pauseForConfirm();
    draw();
  }),
  cancelArchiveTeam: tap(() => {
    state.archiveTeamOpen = false;
    draw();
  }),
  confirmArchiveTeam: tap(() => {
    if (deleteRefusal(state.teams, state.games)) {
      return;
    }
    state.archiveTeamOpen = false;
    saveTeamThenHome(() => archiveTeam(db, state.currentTeamId));
  }),
  // The Archived teams list under "+ Add team": opens and closes; a team in it is brought back with one tap (no confirm).
  openArchivedTeams: tap(() => {
    if (!canSwitchTeams(state.games)) {
      return;
    }
    state.archivedListOpen = !state.archivedListOpen;
    draw();
  }),
  bringBackTeam: tap((id) => {
    if (!canSwitchTeams(state.games)) {
      return;
    }
    state.archivedListOpen = false;
    saveTeamThenHome(() => bringBackTeam(db, id));
  }),
  confirmDeleteTeam: tap(() => {
    if (deleteRefusal(state.teams, state.games)) {
      return;
    }
    saveTeamThenHome(() => deleteTeam(db, state.currentTeamId));
  }),
  openMenu: tap((gameId) => {
    state.topMenuOpen = false;
    state.teamListOpen = false;
    state.menuId = state.menuId === gameId ? null : gameId;
    draw();
  }),
  openTopMenu: tap(() => {
    state.menuId = null;
    state.teamListOpen = false;
    state.topMenuOpen = !state.topMenuOpen;
    draw();
  }),
  openTeamList: tap(() => {
    state.menuId = null;
    state.topMenuOpen = false;
    state.teamListOpen = !state.teamListOpen;
    draw();
  }),
  closeMenu: tap(() => {
    state.menuId = null;
    state.topMenuOpen = false;
    state.teamListOpen = false;
    draw();
  }),
  askArchive: tap((gameId) => {
    state.menuId = null;
    state.archiveId = gameId;
    pauseForConfirm();
    draw();
  }),
  cancelArchive: tap(() => {
    state.archiveId = null;
    draw();
  }),
  confirmArchive: tap(() => {
    const gameId = state.archiveId;
    state.archiveId = null;
    saveThenGoTo(() => archiveGame(db, gameId), "home");
  }),
  askDelete: tap((gameId) => {
    state.menuId = null;
    state.deleteId = gameId;
    pauseForConfirm();
    draw();
  }),
  cancelDelete: tap(() => {
    state.deleteId = null;
    draw();
  }),
  confirmDelete: tap(() => {
    const gameId = state.deleteId;
    state.deleteId = null;
    saveThenGoTo(() => deleteGame(db, gameId), "home");
  }),
  applyUpdate: tap(() => applyUpdate()),
  tryAgain: tap(() => window.location.reload()),
};

// Which way the circles on the current screen work (GDA-95):
//   "live"  - a half In progress: plan a swap pair, move a field player, re-order the bench.
//   "edit"  - the 1st half before kick-off.
//   "plan"  - the 2nd half Not started (GDA-97): the 2nd-half plan, from before kick-off until Start 2nd half.
//   null    - nothing to move (Ended halves).
function circleMode() {
  const half = screenHalf(state.screen);
  const game = half === 0 ? null : openGame();
  if (!game) {
    return null;
  }
  const phase = phaseOf(game, half);
  if (phase === IN_PROGRESS_PHASE) {
    return "live";
  }
  if (phase !== NOT_STARTED_PHASE) {
    return null;
  }
  return half === 1 ? "edit" : "plan";
}
const isLiveScreen = () => circleMode() === "live";

// Taps and drags on the line-up's circles. See drag.js.
// On the plan the rules run on the plan view (GDA-97), so they never touch the running half.
const onPlan = () => circleMode() === "plan";
const ruleGame = () => (onPlan() ? planView(openGame(), state.players) : openGame());
const canMoveOnLineUp = (game, id, spot) => (onPlan() ? planMoved(openGame(), id, spot, state.players) !== null : lineUpMoved(game, id, spot, state.players) !== null);
function saveEdit(playerId, spot) {
  return onPlan() ? saveThenShowLineUp(() => movePlan(db, state.gameId, playerId, spot)) : saveMove(playerId, spot);
}
function saveEditBench(playerId, targetId) {
  return onPlan() ? saveThenShowLineUp(() => reorderPlanBench(db, state.gameId, playerId, targetId)) : saveBenchMove(playerId, targetId);
}
const lineUpRules = {
  // GDA-181: a tap on a circle opens that player's profile (GDA-109). Moves and swaps are by dragging only.
  // Open from the line-up before kick-off (an Absent circle too) and in a running game; never on a saved game.
  canOpen: (spot) => {
    const game = openGame();
    return spot.playerId !== undefined && readyForTaps() && screenHalf(state.screen) !== 0 && (!state.viewId || canCorrectFinished(game)) && state.noteFor === null && Boolean(game) && (canCorrect(game) || game.state === NOT_STARTED);
  },
  async tapped(spot) {
    try {
      state.seasonEvents = await loadSeasonEvents(db); // the minutes are worked out from these
    } catch (error) {
      console.warn("Could not read the season's events", error);
      state.seasonEvents = {}; // no events: minutes show dashes
    }
    state.noteFor = spot.playerId;
    state.noteDraft = null;
    state.problem = "";
    ignoreTapsUntil = Date.now() + TAP_PAUSE_MS; // GDA-120: lifting the finger must not hit Done, which can now sit under a low bench circle
    draw();
  },
  canPress: () => circleMode() !== null && readyForTaps(),
  canDrag: (spot) => canDrag(ruleGame(), spot),
  canDrop: (playerId, spot) =>
    isLiveScreen() ? liveAction(openGame(), playerId, spot) !== null : canMoveOnLineUp(openGame(), playerId, spot) || canReorderBench(ruleGame(), playerId, spot.playerId),
  dragStarted() {
    state.problem = "";
    // The live screen is not redrawn here: that would remove the circle under the finger.
    if (state.screen === "half1" && !isLiveScreen()) {
      drawLineUpActions(state, actions);
    }
  },
  dropped(playerId, spot) {
    if (isLiveScreen()) {
      spot ? saveLive(playerId, spot) : draw();
    } else if (spot && canReorderBench(ruleGame(), playerId, spot.playerId)) {
      saveEditBench(playerId, spot.playerId);
    } else if (spot) {
      saveEdit(playerId, spot);
    } else {
      draw();
    }
  },
};
const presses = watchLineUpPresses(lineUpRules);

// GDA-218: in List view a tap on a player's row (Season or Today) opens the same profile as a tap on their circle, by the same rules.
// Headings are not rows, so they still sort; the swap button is its own button, so it never lands here.
document.addEventListener("click", (event) => {
  const row = event.target.closest?.("tr[data-open]");
  const spot = row ? { playerId: Number(row.dataset.open) } : null;
  if (spot && lineUpRules.canOpen(spot)) {
    lineUpRules.tapped(spot);
  }
});

/** GDA-259a: opens the squad box (an empty one) for the current team. */
function openAddMany(cameFrom) {
  state.addCameFrom = cameFrom;
  state.manyDraft = "";
  goTo("addMany");
  // Inside the tap itself, because iPhones open the keyboard only during a tap.
  document.getElementById("squadBox").focus();
}

function openAdd(cameFrom) {
  state.addCameFrom = cameFrom;
  goTo("add");
  // Inside the tap itself, because iPhones open the keyboard only during a tap.
  document.getElementById("nm").focus();
}

/** Redraws the screen the photo or logo pop-up belongs to, keeping what was typed. */
function drawPictureAsk(kind = state.pictureAsk?.kind) {
  if (kind === "logo") {
    drawKeepingTypedTeamName();
  } else {
    drawKeepingTypedName();
  }
}

function showWarning(show) {
  state.showRemoveWarning = show;
  drawKeepingTypedName();
}

/** Start 1st half. The running half appears only after the start time is safely saved. */
async function startGame() {
  saving = true;
  try {
    await startFirstHalf(db, state.gameId, Date.now());
    state.games = await gamesNow();
  } catch (error) {
    console.warn("Could not start the game", error);
    saving = false;
    state.problem = SAVE_PROBLEM;
    draw();
    return;
  }
  saving = false;
  goTo("half1");
}

/**
 * End Half, its back arrow and Finish test game: save, read back, then show the
 * next screen. The screen changes only once the change is safely stored, so the
 * clock cannot show one thing while the saved game says another.
 */
async function saveThenGoTo(saveChange, screen, problem = SAVE_PROBLEM, afterSave = null) {
  saving = true;
  try {
    await saveChange();
    state.games = await gamesNow();
  } catch (error) {
    console.warn("Could not save", error);
    saving = false;
    state.problem = problem;
    draw();
    return;
  }
  saving = false;
  afterSave?.();
  goTo(screen);
}

/** GDA-168/220: saves the team or club list, then closes the sheet. If the save fails the sheet stays, with a message. */
async function saveClubList(save, apply) {
  try {
    await save();
    apply();
    state.clubSheet = null;
  } catch (error) {
    console.warn("Could not save the team list", error);
    state.clubSheet.problem = SAVE_PROBLEM;
  }
  draw();
}

/** Reads the chosen file, checks all of it, then replaces everything in one transaction. */
async function restoreFrom(file) {
  document.getElementById("restoreFile")?.remove();
  if (!file) {
    return; // The picker was cancelled: nothing changes.
  }
  try {
    const parsed = parseBackup(await file.text(), DB_VERSION);
    if (!parsed.ok) {
      state.problem = parsed.message;
      draw();
      return;
    }
    // GDA-212: a restored phone shows exactly what the backup holds, plus the "tour shown" flag, so it never gets a Demo team or tips.
    // GDA-256: the phone keeps its own anonymous count number across a restore (a number in the file was already dropped).
    const ownPhoneId = await getMeta(db, COUNT_ID_KEY);
    await replaceAllStores(db, { ...parsed.stores, meta: withPhoneId(metaWithFlag(parsed.stores.meta), ownPhoneId) });
    await loadEverything();
    state.welcomeOpen = false; // a restored phone never shows the welcome
    goTo("home");
  } catch (error) {
    console.warn("Could not restore", error);
    state.problem = RESTORE_FAILED;
    draw();
  }
}

/** A new version may be noticed at any moment. Home shows the dot and About shows the card (GDA-244), so those two redraw. */
function onUpdateNews() {
  if (state.screen === "home" || state.screen === "about") {
    draw();
  }
}

/**
 * GDA-33: a game under way opens straight back to the right screen for its saved state (GDA-95:
 * 1st Half, 2nd Half or Full Time). Home and Squad are not shown until the game is
 * closed. A game whose saved data cannot be shown falls back to Home so Ben is
 * never stuck on a broken screen.
 */
function resumeGameIfAny() {
  const resume = gameToResume(state.games);
  if (!resume || !resume.ok) {
    return;
  }
  state.gameId = resume.game.id;
  state.screen = resume.screen;
}

async function start() {
  document.documentElement.dataset.version = self.GAMEDAY_VERSION;
  try {
    db = await openDatabase(self.GAMEDAY_CONFIG.storageName);
    // GDA-212: on a brand-new install, make the Demo team; any other phone just gets the flag. Never stops the app.
    const firstOpen = await runFirstOpen(db);
    await loadEverything();
    state.welcomeOpen = firstOpen === "demo"; // GDA-212: the welcome shows once, only on a brand-new install
    resumeGameIfAny();
    reopenIfNoted(); // GDA-265: after the reload that follows typing, the same screen again (no welcome, no intro)
    draw();
  } catch (error) {
    if (error.upgradeFailed) {
      // The upgrade was undone, so the saved data is as it was. Say so on Home.
      state.upgradeFailed = true;
      state.screen = "home";
      draw();
      db = null;
    } else {
      showCannotOpen(error);
    }
  }
  // Neither of these may hold up or stop the app.
  startUpdates(onUpdateNews);
  if (db) {
    countOnOpen(db, self.GAMEDAY_CONFIG, self.GAMEDAY_VERSION); // GDA-222: not waited for; does nothing without a site code
    askToKeepDataOnce(db);
  }
}

// The clock is worked out from the saved start time each time it is drawn, so a
// locked phone cannot make it wrong. These only keep the number moving, and bring
// it right the moment the app comes back to the front.
setInterval(() => drawClock(state), 250);
document.addEventListener("visibilitychange", () => drawClock(state));
window.addEventListener("pageshow", () => drawClock(state));
// GDA-80: the planned-swap lines follow the circles when the window changes size or turns.
window.addEventListener("resize", () => drawPairLines(state));

// GDA-122: swipe left or right to move between the game screens, exactly as the › and ‹ arrows do.
// Decided when the finger lifts. Touch events (not pointer events) so it never interferes with drag.js,
// which owns every press that starts on a circle. A swipe saves nothing: it calls the same actions as the arrows.
const SWIPE_SCREENS = ["newGame", "half1", "half2", "fullTime"];
let swipeStart = null; // Where the one finger went down, or null when this touch cannot be a swipe.
document.addEventListener("touchstart", (event) => {
  const blocked = event.touches.length !== 1 || !SWIPE_SCREENS.includes(state.screen) || event.target.closest(NO_SWIPE_START) || document.querySelector(POPUP_OPEN);
  swipeStart = blocked ? null : { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });
document.addEventListener("touchmove", (event) => {
  if (event.touches.length > 1) {
    swipeStart = null; // A second finger joined: not a swipe.
  }
}, { passive: true });
document.addEventListener("touchcancel", () => { swipeStart = null; }, { passive: true });
document.addEventListener("touchend", (event) => {
  const from = swipeStart;
  swipeStart = null;
  const lift = event.changedTouches[0];
  const way = from && event.touches.length === 0 && !presses.isActive() && !document.querySelector(POPUP_OPEN) ? swipeOf(lift.clientX - from.x, lift.clientY - from.y) : null;
  if (!way) {
    return;
  }
  const before = state.screen;
  if (way === "next") {
    actions.goNext();
  } else {
    actions.goBack();
  }
  if (state.screen !== before) {
    // Slide the new screen in from the side the finger moved towards. Restarting the animation needs a reflow.
    const screen = document.getElementById("screen");
    screen.classList.remove("slideFromRight", "slideFromLeft");
    void screen.offsetWidth;
    screen.classList.add(way === "next" ? "slideFromRight" : "slideFromLeft");
  }
}, { passive: true });

// GDA-109: a clear swipe down closes the player profile (saving the note like Done). It must start on the header, or on the
// content when that is scrolled to the top (so it never fights scrolling), and not in the note box.
let profileSwipe = null;
document.addEventListener("touchstart", (event) => {
  const sheet = event.target.closest?.(".sheet.profile");
  const body = event.target.closest?.(".psb");
  profileSwipe = sheet && event.touches.length === 1 && !event.target.closest("textarea, select, input, button:not(.potdrow)") && (!body || body.scrollTop === 0) ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
}, { passive: true });
document.addEventListener("touchmove", (event) => {
  if (event.touches.length > 1) {
    profileSwipe = null;
  }
}, { passive: true });
document.addEventListener("touchend", (event) => {
  const from = profileSwipe;
  profileSwipe = null;
  if (!from || (state.noteFor === null && !state.potdOpen)) {
    return;
  }
  const dy = event.changedTouches[0].clientY - from.y;
  const dx = event.changedTouches[0].clientX - from.x;
  if (dy >= 80 && dy > 2 * Math.abs(dx)) {
    (state.potdOpen ? actions.closePotdPicker : actions.closeNote)(); // GDA-174: the list closes like the profile, changing nothing
  }
}, { passive: true });

start();
