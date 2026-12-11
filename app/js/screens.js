// Builds each screen from the current state. Nothing here saves anything: taps
// go to the `actions` that main.js passes in.
//
// Names only ever reach the page as plain text (never as HTML), so a name
// containing < or & just shows as typed.

import { trimmedLine } from "./drag.js";
import { canDeleteGame, canArchiveGame, FINISHED, FIRST_HALF, SECOND_HALF, canPlan, IN_PROGRESS_PHASE, NOT_STARTED_PHASE, phaseOf, canStartHalf, canResumeHalf, halfLineUpView, nextScreen, canEndGame, lineupKey, canChangeWhoIsHere, startedAtOf, endedAtOf, canUndoKickOff, canRestartGame, formationRowHalf, shownFormation, benchSeconds, benchTimerText, formatMinSec, canCreateGame, missingForCreate, BYE_NAME, isBye, isByeName, VENUE_TAGS, venueLine, clockText, isBenchLate, ringFraction, planFigures, planFiguresFor, firstHalfFigures, firstHalfCopyOf, dotsFor, dotsLabel, showsSeasonChart, showsRotationCounts, formatGameDate, formatShortDate, formatKickOff, isBlank, isTimeUp, lineUpView, swapMessage, pairsOf, movesOf, hasPlan, offAfterSwap, benchNumberOf, rotationSecondsOf, rotationText, ROTATION_EXTRA_SECONDS, snappedSeconds, clampRotation, halfOf, carriesRotationOrder, carriesBenchTime, canChangeCarryOver, MIN_ROTATION, MAX_ROTATION, NOT_STARTED, scoreOf, canAddGoal, scorerChoices, undoLineOf, lastGoal, US, canEditNotes, canCorrect, canCorrectFinished, noteOf, potdOf, summaryOf, scorersOf, goalFixOf } from "./game-rules.js";
import { LIMITS, atLimit, byLineOffered, byLineOn, byLineResults, calcResult, calcSums, formationOptions, lengthText, swapLine, TURNS } from "./rotation-calc-rules.js";
import { isInstalled } from "./persistence.js";
import { COUNT_NOTE, siteCode } from "./count-rules.js";
import { TALLY_COLUMNS, interchangeRows, sortTally, tallyRows } from "./interchange-rules.js";
import { LIST_COLUMNS, LIST_CAPTION, listRows } from "./season-list-rules.js";
import { AREAS, levelOf, seasonKey, seasonTotals, potdListRows } from "./season-rules.js";
import { gamesPlayed, goalDifferenceText, historyRows, resultRows, teamRecord } from "./history-rules.js";
import { checkFormation, formatFormationDigits, formationOf, pitchRows } from "./formation-rules.js";
import { canSaveName, initialsFor, parseSquadBox, shirtNumberOf, squadBoxButtonLabel } from "./squad-rules.js";
import { isNewName, matching, ofOurTeam, sortedList, tidyName } from "./opposition-rules.js";
import { clubOf, sortedClubs } from "./club-rules.js";
import { logoOfClub, logoOfTeam } from "./club-logo-rules.js";
import { cutMiddle, fieldsFor, fieldsOfClub, groundClubId, isNewField } from "./field-rules.js";
import { baseScale, dragBy, zoomAbout, MAX_ZOOM } from "./photo-rules.js";
import { previewCanvas } from "./photo-image.js";
import { RESTORE_ASK } from "./backup-rules.js";
import { MIN_SIDE, MAX_SIDE, formationAfterSizeChange, canSwitchTeams, deleteRefusal, deleteSummary, IN_PROGRESS_REFUSAL, LAST_TEAM_MESSAGE, LOCKED_MESSAGE, plural, UPGRADE_FAILED_MESSAGE } from "./team-rules.js";

/** One small inline SVG icon (24px, 2.2 stroke, round ends, takes the text colour). GDA-74. */
const ICONS = {
  // Settings: two sliders.
  settings: ["M4 7h9", "M17 7h3", "M4 17h3", "M11 17h9", "M13 4v6", "M7 14v6"],
  // Back arrow (GDA-75) and End half flag.
  back: ["M15 5l-7 7 7 7"],
  next: ["M9 5l7 7-7 7"],
  // GDA-211: the Home team-switch chevron, drawn like back and next (no font size).
  chevDown: ["M6 9l6 6 6-6"],
  chevUp: ["M6 15l6-6 6 6"],
  close: ["M6 6l12 12", "M18 6L6 18"], // GDA-149: Close game on a finished game's Full Time page
  // GDA-166: stopwatch with a tick inside the face (Full time).
  stopwatch: ["M12 6a8 8 0 1 0 0 16a8 8 0 1 0 0-16", "M10 2.5h4", "M12 2.5V6", "M18.5 7l1.5-1.5", "M8.5 14.3l2.4 2.4 4.6-5"],
  flag: ["M6 21V4", "M6 5h11l-2.5 4 2.5 4H6"],
  // Start triangle and Stop square on the head bar chip (GDA-120). "F " paths are filled.
  play: ["F M8 5l11 7-11 7z"],
  stop: ["F M6 6h12v12H6z"],
  // Undo arrow (GDA-125): the swap pill after a swap.
  undo: ["M9 14L4 9l5-5", "M4 9h10a6 6 0 0 1 0 12h-3"],
  // Goalkeeper glove (GDA-85): three fingers, a thumb and a cuff.
  // Star (GDA-262): Player of the day on the profile, drawn like the ball (stroke only).
  star: ["F M12 3.5L14.6 9L20.5 9.7L16.1 13.8L17.3 19.7L12 16.7L6.7 19.7L7.9 13.8L3.5 9.7L9.4 9Z"], // GDA-263: solid, the one Player of the day star everywhere
  // Football (GDA-108): a circle with a centre patch and seam lines.
  // A path starting with "F " is filled (the solid centre patch makes it read as a ball, not a wheel, at text size).
  ball: ["M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18", "F M12 7.8L16 10.7L14.47 15.4H9.53L8 10.7Z", "M12 7.8V3", "M16 10.7L20.56 9.22", "M14.47 15.4L17.29 19.28", "M9.53 15.4L6.71 19.28", "M8 10.7L3.44 9.22"],
  // GDA-121: the Interchange history arrows (down = off, up = on).
  arrowDown: ["M12 4v16", "M6 14l6 6 6-6"],
  arrowUp: ["M12 20V4", "M6 10l6-6 6 6"],
  // GDA-48: the Pitch / List switch shows the view it switches TO (list lines, or a small pitch).
  plus: ["M12 5v14", "M5 12h14"], // GDA-224: the "add a logo" badge
  pencil: ["M4 20l1-4L16 5l3 3L8 19z", "M14 7l3 3"], // GDA-224: the "change logo" badge
  list: ["M5 7h.01", "M5 12h.01", "M5 17h.01", "M9 7h11", "M9 12h11", "M9 17h11"],
  pitch: ["M5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4z", "M12 4v16", "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6"],
  glove: ["M9 13V6.5a1.5 1.5 0 0 1 3 0V11", "M12 11V5a1.5 1.5 0 0 1 3 0v6", "M15 11V6.5a1.5 1.5 0 0 1 3 0V15c0 3-2 5-5 5h-1.5c-2 0-3-1-4-2.5l-3-4.5a1.5 1.5 0 0 1 2.4-1.8L9 13", "M8.5 22h8"],
};
function icon(name) {
  // The HTML parser makes a real SVG element from this text; no web address is needed.
  const holder = document.createElement("span");
  const paths = ICONS[name].map((d) => (d.startsWith("F ") ? `<path d="${d.slice(2)}" fill="currentColor"/>` : `<path d="${d}"/>`)).join("");
  holder.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  return holder.firstChild;
}

/** GDA-263: the one Player of the day star, solid, in the pink tag colour (style.css .pstar). Hidden from screen readers; the label beside it, or the aria-label of what holds it, gives the name. */
function podStar() {
  return h("span", { class: "pstar", "aria-hidden": "true" }, icon("star"));
}

/** Makes one element. Props starting "on" are tap or typing handlers. */
function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) {
      element.addEventListener(key.slice(2), value);
    } else if (key === "class") {
      element.className = value;
    } else if (typeof value === "boolean") {
      element[key] = value;
    } else {
      element.setAttribute(key, value);
    }
  }
  element.append(...children.filter((child) => child !== null));
  return element;
}

function header(title, onBack, right = null, extra = null, crest = null) {
  const back = onBack ? h("button", { class: "back", "aria-label": "Back", onclick: onBack }, icon("back")) : null;
  return h("div", { class: "hdr" }, back, crest, h("h1", {}, title), right, extra);
}

/** GDA-259b: the small "Step n of 3" label of the "Set up my team" path (the same caption style on every step), or nothing outside the path. */
function stepLabel(state) {
  return state.setup ? h("div", { class: "swhead", id: "stepLabel" }, `Step ${state.setup.step} of 3`) : null;
}

/** GDA-259b: the close X for steps 2 and 3 (the existing round close X). */
function setupClose(actions) {
  return h("button", { class: "back", id: "setupClose", "aria-label": "Close", onclick: actions.closeSetup }, icon("close"));
}

function problemLine(text) {
  return text ? h("p", { class: "problem", role: "alert" }, text) : null;
}

// ---- Settings rows and sheets (GDA-99 rules 6 and 7) ----
/** Rows grouped in one white card, a 1px divider between them. */
function setCard(...rows) {
  return h("div", { class: "setcard" }, ...rows.filter((row) => row != null));
}
/** A read-only fact: label left, value right. `id` goes on the value (or on the whole row when `onRow`). */
function factRow(label, value, id, onRow = false) {
  return h("div", { class: "setrow", id: onRow ? id : undefined }, h("span", {}, label), onRow ? h("span", { class: "ro" }, value) : h("span", { class: "ro", id }, value));
}
/** A sheet's top: title on the left, X on the right (the X is how a sheet is dismissed). */
function sheetHead(title, onClose, xid = "sheetX") {
  return h("div", { class: "shead" }, h("h2", {}, title), h("button", { class: "pkx", id: xid, "aria-label": "Close", onclick: onClose }, "\u00d7"));
}

// ---- The four game screens and their arrows (GDA-95) ----
// New game, 1st Half, 2nd Half and Full Time all start with the same row: a ‹ arrow at the left and a
// › arrow at the right, the same box on every screen. The arrows only move between screens.

/** Which half a screen shows: 1, 2, or 0 for a screen that is not a half screen. */
export function screenHalf(screen) {
  return screen === "half1" ? 1 : screen === "half2" ? 2 : 0;
}

/** True when the screen shows a half that is In progress (so the clock, swaps and bench timers are live). */
function isLiveView(state) {
  const half = screenHalf(state.screen);
  const game = half === 0 ? null : openGame(state);
  return !!game && phaseOf(game, half) === IN_PROGRESS_PHASE;
}

/** The same as isLiveView, for a game already in hand (drawClock runs every 250 ms, on any screen). */
function isLiveViewOf(state, game) {
  const half = screenHalf(state.screen);
  return half !== 0 && !!game && phaseOf(game, half) === IN_PROGRESS_PHASE;
}

/** An arrow-only button. `onClick` null makes it greyed out and inert (aria-disabled), not removed. */
function arrowButton(kind, onClick, { iconName = kind, label = kind === "back" ? "Back" : "Next" } = {}) {
  const props = { class: onClick ? "arrow" : "arrow off", id: kind === "back" ? "navBack" : "navNext", "aria-label": label };
  if (onClick) {
    props.onclick = onClick;
  } else {
    props["aria-disabled"] = "true";
  }
  return h("button", props, icon(iconName));
}

/** The arrows for a game screen: Back always works; Next works where the rules say there is a screen to go to. */
function navArrows(state, actions, nextGo = false) {
  const game = openGame(state);
  const hasNext = state.screen === "createGame" ? true : !!game && nextScreen(game, state.screen) !== null;
  // GDA-166: on the 2nd Half the Next arrow is the Full time stopwatch (same button, same action and availability).
  const toFullTime = state.screen === "half2";
  let next = arrowButton("next", hasNext ? actions.goNext : null, toFullTime ? { iconName: "stopwatch", label: "Full time" } : {});
  if (state.screen === "fullTime" && state.viewId) {
    // GDA-149: a finished game looked at from Home: the inactive next arrow becomes Close game (same 44px slot).
    next = h("button", { class: "back", id: "closeGameTop", "aria-label": "Close game", onclick: actions.closeGame }, icon("close"));
  }
  if (nextGo) {
    next.classList.add("go"); // GDA-120: at Half Time the next arrow is the solid dark "go" style
  }
  return [arrowButton("back", actions.goBack), next];
}

/** The top row of a screen with no clock: arrow, title (and a small state tag), arrow. Same box as the game header card. */
function navBar(title, tag, state, actions, pinned = false) {
  const [back, next] = navArrows(state, actions);
  return h("div", { class: pinned ? "clk bar ctr pinned" : "clk bar ctr" }, back, h("h1", {}, title), tag ? h("span", { class: "tag" }, tag) : null, next);
}

/** The player's photo if they have one (GDA-52), otherwise their coloured initials. */
function avatar(player, photos = currentPhotos, showNumber = false) {
  const photo = photos[player.id];
  if (photo) {
    return h("div", { class: "av pic" }, h("img", { src: photo, alt: "", draggable: false }));
  }
  // GDA-73: on the pitch and bench the shirt number replaces the initials (0 shows as "0").
  const number = showNumber ? shirtNumberOf(player) : null;
  if (number !== null) {
    return h("div", { class: "av num c" + player.colour }, h("span", { class: "in" }, String(number)));
  }
  return h("div", { class: "av c" + player.colour }, h("span", { class: "in" }, initialsFor(player.name)));
}

// Photos by player id, kept on this phone. main.js sets them before each draw.
let currentPhotos = {};
export function setPhotos(photos) {
  currentPhotos = photos;
}

const ABOUT_TEXT = "Game Day makes coaching kids' community sport easier. We want every child to get involved and fall in love with the game. It's a passion project. All feedback is welcome.";
// GDA-256: game data never leaves the phone; the only thing sent (on the real copy) is the anonymous count described on About.
const PRIVACY_NOTE = "All your Game Day data stays in the app. Your teams, games, names and photos never go anywhere else, until you choose to back up or export them.";
/** GDA-253: the intro of Data back up ends with the reminder; "add to Home Screen" only while the app is not on the Home Screen. */
const BACKUP_REMINDER = "Back up now and then.";
const HOME_SCREEN_REMINDER = "Add the app to your Home Screen first.";
function backupIntro() {
  return `${PRIVACY_NOTE} ${isInstalled() ? "" : HOME_SCREEN_REMINDER + " "}${BACKUP_REMINDER}`;
}

function updateCard(notice, actions) {
  if (!notice.show) {
    return null;
  }
  const button = notice.canUpdate ? h("button", { class: "btn pri", id: "applyUpdate", onclick: actions.applyUpdate }, "Update") : null; // GDA-244: the one Main button on About
  return h("div", { class: "card" }, h("b", {}, notice.text), problemLine(notice.problem), button);
}

/**
 * GDA-185: one not-finished game as a two-line row in Home's games tile: date, "v Opponent" with the venue under it, and the
 * kick-off time (the live score once started) with the status text under that. The whole row opens the game as the old
 * Line-up button did. Upcoming / In progress is worked out from the saved game each time Home is drawn (never stored).
 */
function gameRow(game, actions) {
  const notStarted = game.state === NOT_STARTED;
  const label = notStarted ? "Upcoming" : "In progress";
  const score = scoreOf(game);
  const venue = venueLine(game);
  return h(
    "li",
    { class: "gameRow", "data-game": game.id, role: "button", tabindex: "0", onclick: () => actions.openLineUp(game.id) },
    h("span", { class: "d" }, formatShortDate(game.date)),
    teamLogo(game.opposition, clubLogoFor(game.opposition), "rowLogo"),
    h("span", { class: "o" }, `v ${game.opposition}`, venue ? h("small", {}, venue) : null),
    h("span", { class: "s" }, notStarted ? formatKickOff(game.kickOff) : `${score.us}\u2013${score.them}`, h("small", { class: "stx" + (notStarted ? "" : " live"), "data-status-tag": label }, label))
  );
}

/** "Archive v Eagles?" with one confirm (asked from Full Time or a bye row on Home). */
function archiveSheet(state, actions) {
  const game = state.games.find((g) => g.id === state.archiveId);
  if (!game) {
    return null;
  }
  return h(
    "div",
    { class: "scrim", id: "archiveConfirm" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, isBye(game) ? "Archive Bye?" : `Archive v ${game.opposition}?`),
      isBye(game) ? null : h("p", { class: "archiveNote" }, "It will no longer count in the season figures or the export. It stays saved on this phone."),
      h("button", { class: "btn pri", id: "confirmArchive", onclick: actions.confirmArchive }, "Archive"),
      h("button", { class: "btn", id: "cancelArchive", onclick: actions.cancelArchive }, "Cancel")
    )
  );
}

/** "Delete the game v Eagles on Sun 15 Nov?" with one confirm (GDA-66). */
function deleteSheet(state, actions) {
  const game = state.games.find((g) => g.id === state.deleteId);
  if (!game) {
    return null;
  }
  return h(
    "div",
    { class: "scrim", id: "deleteConfirm" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, `Delete the game v ${game.opposition} on ${formatGameDate(game.date)}? This can't be undone.`),
      h("button", { class: "btn del", id: "confirmDelete", onclick: actions.confirmDelete }, "Delete"),
      h("button", { class: "btn", id: "cancelDelete", onclick: actions.cancelDelete }, "Cancel")
    )
  );
}

/** "Restore will replace all data..." (GDA-153): one confirm, shown before the file picker opens. */
function restoreSheet(state, actions) {
  if (!state.restoreAsk) {
    return null;
  }
  return h(
    "div",
    { class: "scrim", id: "restoreConfirm" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, RESTORE_ASK),
      h("button", { class: "btn del", id: "confirmRestore", onclick: actions.confirmRestore }, "Continue"),
      h("button", { class: "btn", id: "cancelRestore", onclick: actions.cancelRestore }, "Cancel")
    )
  );
}

/** GDA-224: the small round white badge on the logo circle that shows it can be tapped: "+" with no logo, a pencil with one. Decorative. */
const logoBadge = (hasLogo) => h("span", { class: "logoBadge", "aria-hidden": "true" }, icon(hasLogo ? "pencil" : "plus"));

/** The logo row of the team form (GDA-126, GDA-224): the picture or initials disc; with no logo, tapping it opens the phone's file picker; with one, the choice pop-up (GDA-239). Kept only on Save. */
function logoBlock(state, actions) {
  const form = state.teamForm;
  // form.logo: undefined = unchanged, a picture = chosen but not saved yet, null = removed.
  const own = form.logo !== undefined ? form.logo : form.mode === "edit" ? currentLogos[state.currentTeamId] : null;
  // GDA-225: with no logo of its own, the circle shows the club selected in the form (so it follows a club change); the badge stays "+".
  const shown = logoOfTeam(own, form.values.clubId, state.clubs, state.clubLogos);
  const picker = h("input", { type: "file", accept: "image/*", id: "logoFile", hidden: true, onchange: () => actions.logoPicked(picker.files[0]) });
  return h(
    "div",
    { class: "photoBlock" },
    h("button", { type: "button", class: "photoBig", id: "logoDisc", "aria-label": "Change logo", onclick: () => (own ? actions.openPictureAsk("logo") : picker.click()) }, teamLogo(form.values.name, shown, "bigLogo"), logoBadge(!!own)),
    picker
  );
}

/** GDA-259c: the fold's chevron (28px, ink): points down when closed, the stylesheet turns it up when open. Decorative; the native details announces open/closed. */
const foldChevron = () => h("span", { class: "foldChev", "aria-hidden": "true" }, icon("chevDown"));

/** Add team / Team settings (GDA-68): name, players per side, half length. */
function teamFormScreen(state, actions) {
  const form = state.teamForm;
  const adding = form.mode === "add";
  const defaults = form.values.defaults; // GDA-167: the default game settings, edited in place and saved with Save
  const field = (id, label, value, error) => {
    const input = h("input", { id, type: "text", autocomplete: "off", spellcheck: "false", class: error ? "bad" : "" });
    input.value = value;
    return h("div", { class: "f" }, h("label", { for: id }, h("span", {}, label)), input, error ? h("p", { class: "problem", role: "alert" }, error) : null);
  };
  // Players per side and Half length are steppers (5 to 11; 1 or more). The value lives in form.values.
  const numberRow = (label, key, ids, min, max, text) =>
    h(
      "div",
      { class: "f" },
      h("span", {}, label),
      stepControl({
        ids,
        labels: ["Fewer", "More"],
        get: () => Number(form.values[key]) || min,
        min,
        max,
        text,
        onStep: (change) => {
          form.values[key] = String(Math.min(max, Math.max(min, (Number(form.values[key]) || min) + change)));
          if (key === "size") {
            // GDA-167: correcting Players per side resets the default Formation to a split that fits (back to the team's own if undone).
            form.values.defaults.formation = formationAfterSizeChange(adding ? null : state.teams.find((t) => t.id === state.currentTeamId), Number(form.values.size));
            const box = document.getElementById("formation");
            if (box) {
              box.value = form.values.defaults.formation;
              box.classList.remove("bad");
            }
          }
        },
      })
    );
  const refusal = deleteRefusal(state.teams, state.games);
  const deleteArea = adding
    ? null
    : refusal === "only"
      ? h("p", { class: "hint", id: "onlyTeam" }, LAST_TEAM_MESSAGE)
      : h(
          "div",
          {},
          // GDA-208: plain style (not red), just above Delete team. Not offered for the only team (that case is the hint above).
          h("button", { class: "btn gapbig", id: "archiveTeam", onclick: actions.askArchiveTeam }, "Archive team"),
          h("button", { class: "btn redtext", id: "deleteTeam", onclick: actions.askDeleteTeam }, "Delete team")
        );
  return {
    nodes: [
      header(adding ? "Add team" : "Team settings", actions.cancelTeamForm),
      h(
        "div",
        { class: "body" },
        stepLabel(state),
        state.setup ? h("p", { class: "hint", id: "setupHint" }, "Only the team name is needed.") : null,
        // GDA-259c: only the four everyday settings show; the rest sits in the closed "More settings" fold. The fold stays in the page when closed, so Save still reads every value inside it.
        setCard(
          field("teamName", "Team name", form.values.name, form.errors.name),
          numberRow("Players per side", "size", { less: "teamSizeLess", more: "teamSizeMore", value: "teamSize" }, MIN_SIDE, MAX_SIDE, (n) => String(n)),
          numberRow("Half length", "minutes", { less: "teamMinutesLess", more: "teamMinutesMore", value: "teamMinutes" }, 1, 90, (n) => `${n} min`),
          formationBox({ size: () => Number(form.values.size), shown: defaults.formation, disabled: false, onValid: (formation) => { defaults.formation = formation; } })
        ),
        h("div", { class: "swhead", id: "foldCaptionMore" }, "More settings"),
        h(
          "details",
          { class: "fold teamMore", id: "moreSettings", open: !!form.moreOpen, ontoggle: (event) => { form.moreOpen = event.target.open; } },
          h("summary", { class: "setrow", "aria-labelledby": "foldCaptionMore moreHint" }, h("span", { class: "foldHint", id: "moreHint" }, "Logo, club, rotation, switches"), foldChevron()),
          h(
            "div",
            { class: "foldin" },
            logoBlock(state, actions),
            setCard(
              // GDA-220: optional Club, the phone's own select. Clubs are added in the menu; there is no "our club" tick (R-C5).
              h("div", { class: "f" }, h("label", { for: "teamClub" }, h("span", {}, "Club")), clubSelect("teamClub", state.clubs, form.values.clubId, (id) => { form.values.clubId = id; })),
              // GDA-167: the usual settings a new game starts from; each can still be changed on the New game form.
              h(
                "div",
                { class: "setrow" }, // label left, the two native selects right: the same row as New game
                h("span", {}, "Rotation length"),
                rotationPicker(defaults.rotationMinutes, defaults.rotationExtraSeconds ?? 0, MAX_ROTATION, (minutes, seconds) => {
                  defaults.rotationMinutes = minutes;
                  defaults.rotationExtraSeconds = snappedSeconds(seconds, minutes, MAX_ROTATION);
                })
              )
            ),
            carryOverSwitches(defaults, false, { toggleCarryOver: (which) => { defaults[which] = !defaults[which]; } }),
            // GDA-177: what is drawn on the pitch; the Rotation counts switch can still be changed per game on Game details.
            setCard(
              displaySwitch("showSeasonChart", "Season chart on line-up", defaults.showSeasonChart, () => { defaults.showSeasonChart = !defaults.showSeasonChart; }),
              displaySwitch("showRotationCounts", "Rotation counts", defaults.showRotationCounts, () => { defaults.showRotationCounts = !defaults.showRotationCounts; })
            )
          )
        ),
        adding ? null : h("p", { class: "hint" }, "Size, half length and default game settings apply to new games only. Existing games keep theirs."),
        problemLine(state.problem),
        h("button", { class: "btn pri", id: "saveTeam", onclick: actions.saveTeam }, "Save"),
        deleteArea ? h("div", { class: "gapbig" }, deleteArea) : null
      ),
      state.deleteTeamOpen ? deleteTeamSheet(state, actions, refusal) : null,
      state.archiveTeamOpen ? archiveTeamSheet(state, actions, refusal) : null,
      state.pictureAsk?.kind === "logo" ? pictureSheet(state.pictureAsk, "logo", "The team shows no logo of its own once you tap Save.", actions) : null, // GDA-239
    ].filter(Boolean),
  };
}

/** The Delete team confirm, or the refusal when a game is in progress in that team. */
function deleteTeamSheet(state, actions, refusal) {
  const team = state.teams.find((t) => t.id === state.currentTeamId);
  if (refusal) {
    return h("div", { class: "scrim", id: "deleteTeamConfirm" }, h("div", { class: "sheet" }, h("h2", {}, `Can't delete ${team.name}`), h("p", { class: "refuse" }, IN_PROGRESS_REFUSAL + "."), h("button", { class: "btn", id: "cancelDeleteTeam", onclick: actions.cancelDeleteTeam }, "OK")));
  }
  const counts = deleteSummary(state.players, state.games);
  return h(
    "div",
    { class: "scrim", id: "deleteTeamConfirm" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, `Delete team ${team.name}?`),
      h("p", { id: "deleteTeamCounts" }, `This erases ${plural(counts.players, "player")}, ${plural(counts.games, "game")} (archived games included), and their events. It can't be undone.`),
      h("p", { id: "deleteTeamWarn" }, "Back up data first if you want to keep a copy."),
      h("button", { class: "btn del", id: "confirmDeleteTeam", onclick: actions.confirmDeleteTeam }, "Delete team"),
      h("button", { class: "btn", id: "cancelDeleteTeam", onclick: actions.cancelDeleteTeam }, "Cancel")
    )
  );
}

/** GDA-208: the Archive team confirm, or the refusal when a game is in progress in that team. */
function archiveTeamSheet(state, actions, refusal) {
  const team = state.teams.find((t) => t.id === state.currentTeamId);
  if (refusal) {
    return h("div", { class: "scrim", id: "archiveTeamConfirm" }, h("div", { class: "sheet" }, h("h2", {}, `Can't archive ${team.name}`), h("p", { class: "refuse" }, IN_PROGRESS_REFUSAL + "."), h("button", { class: "btn", id: "cancelArchiveTeam", onclick: actions.cancelArchiveTeam }, "OK")));
  }
  return h(
    "div",
    { class: "scrim", id: "archiveTeamConfirm" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, `Archive ${team.name}?`),
      h("p", { id: "archiveTeamText" }, "The team leaves the team list. Its players and games stay saved on this phone and still go into Back up data and Export to spreadsheet. You can bring it back from Archived teams."),
      h("button", { class: "btn pri", id: "confirmArchiveTeam", onclick: actions.confirmArchiveTeam }, "Archive team"),
      h("button", { class: "btn", id: "cancelArchiveTeam", onclick: actions.cancelArchiveTeam }, "Cancel")
    )
  );
}

/** The team line on Home's white team card (GDA-157, GDA-185): crest, name, "N players" and a bare ▾. The whole line is one tap target that opens the team list. */
function teamLine(state, actions) {
  const team = currentTeamOf(state);
  if (!team) {
    return null;
  }
  return h(
    "button",
    { class: "team", id: "teamLine", "aria-label": `Team: ${team.name}. Change team`, onclick: actions.openTeamList },
    teamLogo(team.name, teamLogoOf(state, team), "homeLogo"),
    h("span", { class: "tx" }, h("b", {}, team.name), h("span", { class: "tsize" }, plural(state.players.length, "player"))),
    h("span", { class: "chev", "aria-hidden": "true" }, icon(state.teamListOpen ? "chevUp" : "chevDown"))
  );
}

/** The team list under the team line: tick on the current team, "+ Add team" last, locked while a game is in progress. */
function teamMenuItems(state, actions) {
  const locked = !canSwitchTeams(state.games);
  const items = state.teams.map((team) => {
    // The tick (violet) goes before the current team; the others get blank space of the same width so names line up.
    const mark = team.id === state.currentTeamId ? h("span", { class: "tickMark tickCol" }, "\u2713") : h("span", { class: "tickCol" });
    return h("button", { class: "mi teamItem", "data-team": team.id, disabled: locked, onclick: () => actions.switchTeam(team.id) }, mark, teamLogo(team.name, teamLogoOf(state, team), "rowLogo"), h("span", { class: "tmName" }, team.name, h("span", { class: "tsize" }, ` \u00b7 ${team.playersPerSide} a side`)));
  });
  return [
    locked ? h("div", { class: "mlock", id: "teamLock" }, LOCKED_MESSAGE) : null,
    ...items,
    h("button", { class: "mi addTeam", disabled: locked, onclick: actions.openAddTeam }, "+ Add team"),
    // GDA-208: only once a team is archived. Tapping it shows the archived teams; tapping one brings it back and makes it current.
    state.archivedTeams.length ? h("button", { class: "mi archivedTeams", id: "archivedTeams", disabled: locked, onclick: actions.openArchivedTeams }, `Archived teams (${state.archivedTeams.length})`) : null,
    ...(state.archivedListOpen && !locked
      ? state.archivedTeams.map((team) =>
          h("button", { class: "mi teamItem", "data-archived-team": team.id, onclick: () => actions.bringBackTeam(team.id) }, h("span", { class: "tickCol" }), teamLogo(team.name, teamLogoOf(state, team), "rowLogo"), h("span", { class: "tmName" }, team.name, h("span", { class: "tsize" }, ` \u00b7 ${team.playersPerSide} a side`)))
        )
      : []),
  ].filter(Boolean);
}

/**
 * The season section of Home (GDA-185): the tally row, then one card with Results (first) and Players tabs. It reuses Season
 * history's own pieces (historyPlayers, historyResults), so Home and that page always show the same games and figures.
 */
function seasonOnHome(state, actions, record) {
  const figure = (label, value) => h("div", {}, h("span", {}, label), h("b", {}, String(value)));
  const tally = h(
    "div",
    { class: "card tally", id: "homeTally" },
    h("div", { class: "lt" }, figure("P", record.played), figure("W", record.won), figure("D", record.drawn), figure("L", record.lost), figure("GF", record.goalsFor), figure("GA", record.goalsAgainst), figure("GD", goalDifferenceText(record.goalDifference)))
  );
  return [
    tally,
    h(
      "div",
      { class: "card hcard", id: "homeSeason" },
      ...seasonTabs(state, actions)
    ),
  ];
}

function homeScreen(state, actions) {
  // The saved data could not be upgraded and was left as it was: say so, and never show an empty squad.
  if (state.upgradeFailed) {
    return {
      nodes: [header("Game Day"), h("div", { class: "body" }, h("div", { class: "problem upgradeFailed" }, UPGRADE_FAILED_MESSAGE))],
    };
  }
  const hasPlayers = state.players.length > 0;
  // GDA-185: the floating pink "+ New game" pill replaces the "+ Create game" button (not shown with no players).
  const newGamePill = hasPlayers
    ? h("div", { class: "fabWrap" }, h("button", { class: "fab", id: "newGame", onclick: actions.openCreateGame }, "+ New game"))
    : null;
  // Upcoming and in-progress games share one tile (GDA-185); no tile when there are none.
  const unfinished = state.games.filter((game) => game.state !== FINISHED);
  const gamesTile = unfinished.length > 0 ? h("div", { class: "card gamesTile" }, h("ul", { class: "res" }, ...unfinished.map((game) => gameRow(game, actions)))) : null;
  // The season on Home (GDA-185): the same counted games as Season history (history-rules.js), hidden until one has finished.
  const record = teamRecord(state.games);
  const season = record.played > 0 ? seasonOnHome(state, actions, record) : [];
  const addPlayers = hasPlayers
    ? []
    : [
        h("div", { class: "msg" }, "Add your players"),
        h("button", { class: "btn pri", onclick: actions.addFromHome }, "+ Add players"),
      ];
  // The ☰ menu at the top holds Squad and Sheet settings (GDA-69).
  const topMenu = h(
    "div",
    { class: "menuwrap topMenuWrap" },
    h("button", { class: "ic topMenuBtn", "aria-label": "Menu", onclick: actions.openTopMenu }, "\u2630", state.updateNotice.show ? h("span", { class: "notifDot", "aria-hidden": "true" }) : null),
    // The items stay in the page but hidden until ☰ is tapped.
    h(
      "div",
      {},
      state.topMenuOpen ? h("div", { class: "menuCover", onclick: actions.closeMenu }) : null,
      h(
        "div",
        { class: "pop topMenu" + (state.topMenuOpen ? " show" : "") },
        h("div", { class: "mhd" }, "Team"),
        h("button", { class: "mi teamSettings", onclick: actions.openTeamSettings }, "Team settings"),
        // With no players, "+ Add players" on Home does the job, so the Squad item waits until there is a squad.
        hasPlayers ? h("button", { class: "mi squadItem", onclick: actions.openSquad }, `Squad (${state.players.length})`) : null,
        h("button", { class: "mi oppItem", onclick: actions.openOppositionTeams }, "Opposition teams"), // GDA-168: the current team's remembered opposition (a Team item)
        h("div", { class: "mhd" }, "App"),
        h("button", { class: "mi clubsItem", onclick: actions.openClubs }, "Clubs"), // GDA-220: clubs, shared by all our teams
        h("button", { class: "mi appTour", onclick: actions.appTour }, "App tour"), // GDA-212
        h("button", { class: "mi backupItem", onclick: actions.openDataBackup }, "Data back up"), // GDA-244: Export, Back up and Restore live on this page
        // GDA-252: the same dot as on the menu button sits at the right end of the About row, after "Update ready".
        // GDA-244: About holds the version, feedback and the update. "Update ready" (and the dot on ☰) shows only while an update waits.
        h("button", { class: "mi aboutItem", onclick: actions.openAbout }, h("span", {}, "About"), state.updateNotice.show ? h("span", { class: "upReady" }, "Update ready", h("span", { class: "notifDot inline", "aria-hidden": "true" })) : null)
      )
    )
  );
  return {
    nodes: [
      // Home's band (GDA-157): small app header (clock logo, Game Day, menu button), then the team line that opens the team list.
      h("div", { class: "hdr homeHdr" }, h("div", { class: "hrow" }, h("img", { class: "appLogo", src: "icons/icon-180.png", alt: "", draggable: false }), h("h1", {}, "Game Day"), topMenu)),
      // GDA-185: the team line sits on a white card that overlaps the slim band; the team list drops down from it.
      h(
        "div",
        { class: "teamCard" },
        teamLine(state, actions),
        h(
          "div",
          {},
          state.teamListOpen ? h("div", { class: "menuCover", onclick: actions.closeMenu }) : null,
          h("div", { class: "pop teamList" + (state.teamListOpen ? " show" : "") }, ...teamMenuItems(state, actions))
        )
      ),
      h("div", { class: "body homeBody" }, problemLine(state.problem), gamesTile, ...season, ...addPlayers),
      newGamePill,
      noteSheet(state, null, actions), // a player's profile opened from the Players tab (figures only)
      state.archiveId ? archiveSheet(state, actions) : null, // GDA-219: a bye row's Archive confirm (a game's own is on its details sheet)
    ].filter(Boolean),
  };
}

/** GDA-244: ☰ > Data back up. Export, Back up and Restore (moved from the menu; each does what it did there). Restore is last, red and set apart. */
function backupScreen(state, actions) {
  // A plain row: title and one-line explanation on the left, the Row button (the only tap target) on the right. `red` makes the title red (Restore).
  const action = (cls, label, hint, btnLabel, onclick, red) =>
    h("div", { class: "setrow actRow" + (red ? " d" : "") }, h("div", { class: "tx" }, h("span", {}, label), h("span", { class: "hint" }, hint)), h("button", { type: "button", class: "btn " + cls, onclick }, btnLabel));
  return {
    nodes: [
      header("Data back up", actions.goHome),
      h(
        "div",
        { class: "body" },
        h("p", { class: "fineprint", id: "privacyNote" }, backupIntro()), // Ben, Gate R: the privacy line is the intro of Data back up
        problemLine(state.problem),
        setCard(
          action("exportData", "Export to spreadsheet", "A table of every team's finished games, to open in a spreadsheet. It cannot be restored.", "Export", actions.exportData),
          action("backUpData", "Back up data", "One file with everything on this phone: teams, players, games, photos and settings. Keep it somewhere safe.", "Back up", actions.backUpData)
        ),
        h("div", { class: "setcard apart" }, action("restoreData", "Restore data", "Replaces everything on this phone with a backup file.", "Restore", actions.askRestore, true))
      ),
      restoreSheet(state, actions),
    ],
  };
}

/** GDA-244: ☰ > About. Name and logo, what the app is for, the update card (only while one waits), Version, Send feedback, and (real copy only) the counting note. */
function aboutScreen(state, actions) {
  return {
    nodes: [
      header("About", actions.goHome),
      h(
        "div",
        { class: "body" },
        h("div", { class: "aboutId" }, h("img", { class: "aboutLogo", src: "icons/icon-180.png", alt: "Game Day logo", draggable: false }), h("b", {}, "Game Day")),
        h("div", { class: "card" }, h("p", { id: "aboutText" }, ABOUT_TEXT)),
        updateCard(state.updateNotice, actions),
        setCard(h("div", { class: "setrow", id: "aboutVersion" }, `Version ${self.GAMEDAY_RELEASE}`)),
        h("p", { class: "fineprint", id: "aboutBuild" }, `Build ${self.GAMEDAY_VERSION}`), // GDA-257: the counting build number, small and muted
        h("button", { class: "btn sendFeedback", id: "sendFeedback", onclick: actions.sendFeedback }, "Send feedback"), // GDA-216
        // GDA-222: only when this copy counts (it has a site code), so the line never describes something that is not happening.
        siteCode(self.GAMEDAY_CONFIG) ? h("p", { class: "fineprint countNote" }, COUNT_NOTE) : null
      ),
    ],
  };
}

function squadScreen(state, actions) {
  const rows = state.players.map((player) =>
    h(
      "div",
      { class: "prow", "data-player": player.id },
      avatar(player),
      h("span", { class: "pn" }, player.name),
      shirtNumberOf(player) !== null ? h("span", { class: "sn" }, "#" + shirtNumberOf(player)) : null, // GDA-73
      h("button", { class: "btn", onclick: () => actions.openEdit(player.id) }, "Edit")
    )
  );
  return {
    fixed: true, // The list scrolls; + Add player stays on screen.
    nodes: [
      header(`Squad (${state.players.length})`, actions.goHome),
      h("div", { class: "list" }, ...rows),
      // GDA-259a: Main + Secondary pair (the existing .acts .pair): Add several opens the squad box.
      h("div", { class: "acts" }, h("div", { class: "pair" }, h("button", { class: "btn", id: "addSeveral", onclick: actions.addSeveralFromSquad }, "Add several"), h("button", { class: "btn pri", onclick: actions.addFromSquad }, "+ Add player"))),
    ],
  };
}

/** The name box and Save button, shared by the add and edit screens. */
function nameForm(startingName, startingNumber, onSave) {
  const save = h("button", { class: "btn pri", id: "save", disabled: !canSaveName(startingName), onclick: onSave }, "Save");
  const input = h("input", {
    id: "nm",
    type: "text",
    autocomplete: "off",
    autocapitalize: "words",
    autocorrect: "off",
    spellcheck: "false",
    oninput: () => {
      save.disabled = !canSaveName(input.value);
    },
  });
  input.value = startingName;
  const field = h("div", { class: "f" }, h("label", { for: "nm" }, h("span", {}, "First name")), input);
  // GDA-73: the optional shirt number, a plain text box that brings up the number keypad. Checked on Save.
  const number = h("input", { id: "num", type: "text", inputmode: "numeric", autocomplete: "off", placeholder: "Optional" });
  number.value = startingNumber;
  const numberField = h("div", { class: "f" }, h("label", { for: "num" }, h("span", {}, "Shirt number")), number);
  return [setCard(field, numberField), save];
}

function addScreen(state, actions) {
  return {
    nodes: [
      header("Add player", actions.leaveAdd),
      h("div", { class: "body" }, ...nameForm("", "", actions.saveNew), problemLine(state.problem)),
    ],
  };
}

/**
 * GDA-259a: "Add several players": one native multi-line box, one name per line. The Save button shows the count as the
 * box changes; the message sits under the box, above Save, so it stays in view with the keyboard up.
 * `onSave` is given by the caller, so the same screen can serve any team.
 */
function addManyScreen(state, actions) {
  const save = h("button", { class: "btn pri", id: "saveMany", onclick: actions.saveMany }, "Save");
  const box = h("textarea", {
    id: "squadBox",
    "aria-label": "First names, one per line",
    autocomplete: "off",
    autocapitalize: "words",
    autocorrect: "off",
    spellcheck: "false",
    oninput: () => {
      save.textContent = squadBoxButtonLabel(parseSquadBox(box.value).length);
    },
  });
  box.value = state.manyDraft ?? "";
  save.textContent = squadBoxButtonLabel(parseSquadBox(box.value).length);
  return {
    fixed: true, // The box fills the space; Save stays on screen with the keyboard up.
    nodes: [
      state.setup ? h("div", { class: "hdr" }, h("span", { class: "navGap" }), h("h1", {}, "Add players"), setupClose(actions)) : header("Add players", actions.leaveAdd),
      h("div", { class: "body manyBody" }, stepLabel(state), h("p", { class: "hint", id: "manyHint" }, "One first name per line. You can paste a list."), box, problemLine(state.problem)),
      h("div", { class: "acts" }, save),
    ],
  };
}

/** The current photo (or initials) as one round button (GDA-52, GDA-239): no photo opens the phone's file picker; a photo opens the choice pop-up. */
function photoBlock(player, actions) {
  const has = Boolean(currentPhotos[player.id]);
  // A plain file picker: on an iPhone it offers Take photo and Photo library.
  const picker = h("input", { type: "file", accept: "image/*", id: "photoFile", hidden: true, onchange: () => actions.photoPicked(picker.files[0]) });
  return h(
    "div",
    { class: "photoBlock" },
    h("button", { type: "button", class: "photoBig", id: "photoDisc", "aria-label": has ? "Change photo" : "Add photo", onclick: () => (has ? actions.openPictureAsk("photo") : picker.click()) }, avatar(player), logoBadge(has)),
    picker
  );
}

/**
 * GDA-239: the same two pop-ups for a player photo and a team logo (the existing pop-up panel and destructive confirmation).
 * Step "choose": Choose a new ..., Remove ... (red text), Cancel. Step "confirm": Remove ...? with the red Remove and Cancel.
 */
function pictureSheet(ask, noun, consequence, actions) {
  const word = noun === "photo" ? "photo" : "logo";
  if (ask.step === "confirm") {
    return h(
      "div",
      { class: "scrim", id: "pictureConfirm" },
      h(
        "div",
        { class: "sheet" },
        h("h2", {}, `Remove ${word}?`),
        h("p", {}, consequence),
        h("button", { class: "btn del", id: "pictureRemoveConfirm", onclick: actions.pictureConfirmRemove }, "Remove"),
        h("button", { class: "btn", id: "pictureCancel", onclick: actions.pictureCancel }, "Cancel")
      )
    );
  }
  return h(
    "div",
    { class: "scrim", id: "pictureChoice" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, `Change ${word}`),
      h("button", { class: "btn", id: "pictureChoose", onclick: actions.pictureChoose }, `Choose a new ${word}`),
      h("button", { class: "btn redtext", id: "pictureRemove", onclick: actions.pictureAskRemove }, `Remove ${word}`),
      h("button", { class: "btn", id: "pictureCancel", onclick: actions.pictureCancel }, "Cancel")
    )
  );
}

function editScreen(state, actions) {
  const player = state.players.find((candidate) => candidate.id === state.editId);
  const warning = state.showRemoveWarning
    ? h(
        "div",
        { class: "scrim" },
        h(
          "div",
          { class: "sheet" },
          h("h2", {}, `Remove ${player.name}?`),
          h("button", { class: "btn del", onclick: actions.confirmRemove }, "Remove"),
          h("button", { class: "btn", onclick: actions.cancelRemove }, "Cancel")
        )
      )
    : null;
  return {
    nodes: [
      header("Edit player", actions.backToSquad),
      h(
        "div",
        { class: "body" },
        photoBlock(player, actions),
        ...nameForm(player.name, shirtNumberOf(player) === null ? "" : String(shirtNumberOf(player)), actions.saveRename),
        problemLine(state.problem),
        h("button", { class: "btn redtext gapbig", onclick: actions.askRemove }, "Remove from squad")
      ),
      warning,
      state.pictureAsk?.kind === "photo" ? pictureSheet(state.pictureAsk, "photo", `${player.name} will show initials again.`, actions) : null, // GDA-239
    ].filter(Boolean),
  };
}

/**
 * One box on the New game screen. It keeps state.form up to date as it changes,
 * and marks itself Needed when left blank. Fields not reached are never marked.
 */
function detailField(form, key, label, inputProps, onChange, optional = false) {
  const needed = h("span", { class: "nw", hidden: !form.marked[key] }, "Needed");
  const input = h("input", { id: "i-" + key, ...inputProps });
  input.value = form[key];
  const field = h(
    "div",
    { class: form.marked[key] ? "f need" : "f", id: "f-" + key },
    h("label", { for: "i-" + key }, h("span", {}, label), needed),
    input
  );

  function mark(on) {
    form.marked[key] = on;
    field.classList.toggle("need", on);
    needed.hidden = !on;
  }
  function changed() {
    form[key] = input.value;
    if (!isBlank(input.value)) {
      mark(false);
    }
    onChange();
  }
  // Date and time pickers may report through either event, so both are heard.
  input.addEventListener("input", changed);
  input.addEventListener("change", changed);
  input.addEventListener("focusout", () => {
    changed(); // In case a picker was cleared without reporting it.
    if (isBlank(input.value) && !optional) {
      mark(true);
    }
  });
  return field;
}

/**
 * One slim stepper row: [-] value [+] with 44px buttons (GDA-99). `get()` is read each time; `onStep(change)` is
 * told -1 or +1. Both buttons grey out at `min` and `max`. `ids` = { less, more, value }.
 */
function stepControl({ ids, labels, get, min, max, text, onStep }) {
  const number = h("div", { class: "val", id: ids.value });
  const less = h("button", { type: "button", class: "btn", id: ids.less, "aria-label": labels[0], onclick: () => step(-1) }, "\u2212");
  const more = h("button", { type: "button", class: "btn", id: ids.more, "aria-label": labels[1], onclick: () => step(1) }, "+");
  const show = () => {
    number.textContent = text(get());
    less.disabled = get() <= min;
    more.disabled = get() >= max;
  };
  const step = (change) => {
    onStep(change);
    show();
  };
  show();
  return h("div", { class: "step" }, less, number, more);
}

/**
 * The rotation length (GDA-106): two of the phone's own pickers, minutes (1 to the half length, at most 25) and
 * seconds (0, 15, 30, 45; only 0 at the longest length). `onChange(minutes, seconds)` is told the new length.
 * `minutes` and `seconds` are the current length; `halfMinutes` sets the longest.
 */
function rotationPicker(minutes, seconds, halfMinutes, onChange) {
  const top = Math.min(MAX_ROTATION, halfMinutes);
  const optionFor = (value, label, chosen) => h("option", { value: String(value), selected: value === chosen }, label);
  const minuteBox = h("select", { class: "pick", id: "rotMinutes", "aria-label": "Rotation minutes" },
    ...Array.from({ length: top - MIN_ROTATION + 1 }, (_, i) => optionFor(MIN_ROTATION + i, `${MIN_ROTATION + i} min`, minutes)));
  const secondBox = h("select", { class: "pick", id: "rotSeconds", "aria-label": "Rotation seconds" },
    ...ROTATION_EXTRA_SECONDS.map((value) => optionFor(value, `${value} s`, seconds)));
  // At the longest length only 0 seconds is allowed.
  const limitSeconds = () => {
    const atTop = Number(minuteBox.value) >= top;
    [...secondBox.options].forEach((option) => (option.disabled = atTop && option.value !== "0"));
    if (atTop) {
      secondBox.value = "0";
    }
  };
  limitSeconds();
  const changed = () => {
    limitSeconds();
    onChange(Number(minuteBox.value), Number(secondBox.value));
  };
  minuteBox.addEventListener("change", changed);
  secondBox.addEventListener("change", changed);
  return h("div", { class: "picks" }, minuteBox, secondBox);
}

/**
 * GDA-88: the Home / Away / Other choice (three buttons, one chosen at most; none at first).
 * `current` is the chosen tag or "". Tapping calls onPick(tag) and moves the highlight here, so the
 * same control serves the Create game form and the Game details sheet.
 */
function venueTagChoice(current, onPick) {
  // Two slim buttons built on native radio inputs (GDA-99): the input sits invisibly over its button.
  const labels = VENUE_TAGS.map((tag) =>
    h(
      "label",
      { class: "vtBtn" + (tag === current ? " vtOn" : "") },
      h("input", { type: "radio", name: "venueTag", value: tag, "data-tag": tag, checked: tag === current, onchange: () => choose(tag) }),
      h("span", {}, tag)
    )
  );
  function choose(tag) {
    for (const label of labels) {
      label.classList.toggle("vtOn", label.querySelector("input").dataset.tag === tag);
    }
    onPick(tag);
  }
  return h("div", { class: "vtChoice", id: "vtChoice", role: "radiogroup", "aria-label": "Home or Away" }, ...labels);
}

/** GDA-159: the "Rotation calculator ›" tap row (the same row as Game settings and Who is here). */
function calcRow(onOpen) {
  return h("button", { class: "setrow rowbtn", id: "calcRow", type: "button", onclick: onOpen }, h("span", {}, "Rotation calculator"), h("span", { class: "ro" }, "\u203a"));
}

/** GDA-227/229: the "One sub per line" row: just the phone's own switch. It always starts off. */
function byLineRow(calc, actions) {
  return h(
    "div",
    { class: "calcBy", id: "calcBy" },
    h("label", { class: "calcSwitch" }, h("input", { type: "checkbox", switch: "", id: "calcByLine", checked: calc.by === true, onchange: (e) => actions.setRotCalcBy(e.target.checked) }), "One sub per line")
  );
}

/**
 * GDA-159: the Rotation calculator. One result panel (all centred; the timeline bar is full width) and four steppers.
 * It writes no setting: there is no "use this" button. state.calc holds the numbers while it is open.
 */
function rotCalcScreen(state, actions) {
  const calc = state.calc;
  const result = calcResult(calcSums(calc)); // outfield players come from the chosen formation
  // The timeline: one half as a bar, a mark for each swap, hatched where there is spare time at the end.
  const timeline = (res, cls, id) => {
    const bar = h("div", { class: cls, id });
    const at = (seconds) => `${(seconds / (calc.half * 60)) * 100}%`;
    res.swaps.forEach((seconds) => bar.append(h("span", { class: "calcTick", style: `left: ${at(seconds)}` })));
    if (res.spare) {
      bar.append(h("span", { class: "calcSpare", style: `width: ${at(res.spare)}` }));
    }
    return bar;
  };
  const track = result.none ? null : timeline(result, "calcTrack", "calcTrack");
  // GDA-227: with "One sub per line" on, one row per line replaces the big figure.
  const byLine = byLineOn(calc);
  const lineRows = byLine
    ? byLineResults(calc).map((line, i) =>
        h(
          "div",
          { class: "calcLineRow", id: `calcLine${i}` },
          h("div", { class: "calcLineHead" }, h("span", { class: "calcLineName" }, line.name, h("span", { class: "ro" }, ` ${line.players} + 1 sub`)), h("span", { class: "calcLineLen" }, lengthText(line.result))),
          timeline(line.result, "calcTrack thin", null),
          h("p", { class: "calcLineSwaps" }, swapLine(line.result))
        )
      )
    : [];
  const stepper = (key, label, text) =>
    h(
      "div",
      { class: "calcCell" },
      h("span", { class: "ro" }, label),
      stepControl({
        ids: { less: `calc-${key}-less`, more: `calc-${key}-more`, value: `calc-${key}` },
        labels: [`Less ${label}`, `More ${label}`],
        get: () => (key === "turns" ? TURNS.indexOf(calc.turns) : calc[key]),
        min: key === "turns" ? 0 : LIMITS[key][0],
        max: key === "turns" ? TURNS.length - 1 : LIMITS[key][1],
        text: (value) => (key === "turns" ? (TURNS[value] === 0.5 ? "\u00bd" : String(TURNS[value])) : String(value)),
        onStep: (change) => actions.stepRotCalc(key, change),
      })
    );
  // GDA-229: Formation is the phone's own select, in the same cell as the steppers.
  const formationCell = () =>
    h(
      "div",
      { class: "calcCell" },
      h("span", { class: "ro" }, "Formation"),
      h(
        "select",
        { class: "lmode", id: "calcFormation", "aria-label": "Formation", onchange: (e) => actions.setRotCalcFormation(e.target.value) },
        ...formationOptions(state.calcFormation).map((shape) => h("option", { value: shape, selected: shape === calc.formation }, shape))
      )
    );
  return {
    nodes: [
      h("div", { class: "clk bar ctr" }, arrowButton("back", actions.leaveRotCalc), h("h1", {}, "Rotation calculator"), h("span", { class: "navGap" })),
      h(
        "div",
        { class: "body" },
        h(
          "div",
          { class: "setcard calcPanel", id: "calcResult" },
          ...(byLine
            ? lineRows
            : [
                h("div", { class: "ro" }, "Rotation length"),
                h("div", { class: "calcFigure", id: "calcFigure" }, lengthText(result)),
                h("p", { class: "calcLine", id: "calcSum" }, result.sumText),
                track,
                result.none ? null : h("p", { class: "calcLine", id: "calcSwaps" }, swapLine(result)),
              ])
        ),
        h(
          "div",
          { class: "setcard calcSteppers" },
          formationCell(),
          stepper("subs", "Subs"),
          stepper("half", "Half length (min)"),
          stepper("turns", "Turns each a half"),
          byLineOffered(calc) ? byLineRow(calc, actions) : null,
          // GDA-230: the note lives here, in a space that keeps its height when empty, so nothing moves. Only the all-together view has one.
          h("p", { class: "calcNote", id: "calcNote" }, byLine ? "" : result.note)
        )
      ),
    ],
  };
}

function createGameScreen(state, actions) {
  const form = state.form;
  const make = h(
    "button",
    { class: "btn pri", id: "make", disabled: !canCreateGame(form), "aria-describedby": "makeMissing", onclick: actions.makeGame },
    "Create game"
  );
  // GDA-254: one plain line under the button naming the first missing thing. It always takes its line of space (empty when
  // nothing is missing), so showing or hiding it never moves Create game. Not red: nothing is wrong yet.
  const missingLine = h("p", { class: "fineprint", id: "makeMissing" }, missingForCreate(form));
  // GDA-219: with Bye picked only the date and Opposition rows stay; the button reads "Add bye". Everything else is only hidden, so
  // picking a real team again brings it back as it was.
  const syncBye = () => {
    const bye = isByeName(form.opposition);
    make.textContent = bye ? "Add bye" : "Create game";
    for (const el of byeHidden) {
      el.hidden = bye;
    }
  };
  const byeHidden = [];
  // GDA-134: no hint under the form (Ben, 2026-11-14); Create game is simply greyed out until Home or Away is picked.
  // The › arrow does what Create game does, so it is greyed out in the same cases.
  const nextArrow = arrowButton("next", actions.makeGame);
  const syncNext = () => {
    const ok = canCreateGame(form);
    nextArrow.classList.toggle("off", !ok);
    nextArrow.setAttribute("aria-disabled", String(!ok));
  };
  const onChange = () => {
    make.disabled = !canCreateGame(form);
    missingLine.textContent = missingForCreate(form);
    syncNext();
    syncBye();
  };
  syncNext();
  // The closed "Game settings" row shows the values: "6 min · 3-3-2 · 25 min ›".
  // The muted › is its own child so the stylesheet can turn it to point down while the fold is open.
  const summaryText = document.createTextNode("");
  // The values are in their own first span so the stylesheet can hide them while the fold is open (GDA-224); the › is the last span.
  const summary = h("span", { class: "foldHint", id: "gameSettingsValues" }, summaryText);
  const showSummary = () => {
    summaryText.data = `${form.formation} \u00b7 ${form.halfMinutes} min`; // GDA-159: formation and half length only; Rotation length now sits above the fold
  };
  showSummary();
  const kickOffRow = detailField(form, "kickOff", "Kick-off", { type: "time" }, onChange);
  const venueRow = h("div", { class: "f", id: "f-venueTag" }, h("span", {}, "Home or away"), venueTagChoice(form.venueTag, (tag) => { form.venueTag = tag; onChange(); }));
  const fieldRowEl = fieldRow(form, state, onChange);
  const settingsEl = h(
            "details",
            { class: "fold gameSettings", id: "gameSettings", open: !!state.gameSettingsOpen, ontoggle: (event) => { state.gameSettingsOpen = event.target.open; } },
            h("summary", { class: "setrow", "aria-labelledby": "foldCaptionLineup gameSettingsValues" }, summary, foldChevron()),
            // GDA-127: the first game's shape, starting from the team's last-used one; never read-only here.
            formationBox({ size: form.playersPerSide, shown: form.formation, disabled: false, onValid: (formation) => { form.formation = formation; showSummary(); } }),
            // GDA-22: the half length is the team's, fixed for this game. Shown so it is not a surprise.
            factRow("Half length", `${form.halfMinutes} min`, "halfInfo"),
            // GDA-231: how the new game starts; same switch row as the carry-overs. Off = fresh start; remembered per team.
            h(
              "label",
              { class: "swrow", id: "tg-startFromLast" },
              h("span", {}, "Start from last game's line-up"),
              h("input", { type: "checkbox", switch: "", id: "tgi-startFromLast", checked: form.startFromLast === true, onchange: () => { form.startFromLast = !form.startFromLast; } })
            ),
            carryOverSwitches(form, false, actions)
          );
  // GDA-159: Rotation length moved out of the fold (it is what the calculator informs); the calculator opens from the row under it.
  const rotationEl = h(
    "div",
    { class: "setrow" }, // one line: label left, the two native selects right (same row as Game details' Rotation length)
    h("span", {}, "Rotation length"),
    rotationPicker(form.rotationMinutes, form.rotationExtraSeconds ?? 0, form.halfMinutes, (minutes, seconds) => {
      form.rotationMinutes = clampRotation(minutes, form.halfMinutes);
      form.rotationExtraSeconds = snappedSeconds(seconds, form.rotationMinutes, form.halfMinutes);
    })
  );
  const calcRowEl = calcRow(() => actions.openRotCalc("createGame"));
  const rotNoteEl = form.rotationNote ? h("div", { class: "ro", id: "rotNote" }, form.rotationNote) : null;
  const foldCaption = h("div", { class: "swhead", id: "foldCaptionLineup" }, "Line-up options");
  const foldCard = setCard(settingsEl);
  byeHidden.push(kickOffRow, venueRow, fieldRowEl, rotationEl, calcRowEl, foldCaption, foldCard, ...(rotNoteEl ? [rotNoteEl] : []));
  syncBye();
  return {
    nodes: [
      state.setup
        ? h("div", { class: "clk bar ctr" }, h("span", { class: "navGap" }), h("h1", {}, "New game"), setupClose(actions)) // GDA-259b: close only, no back and no forward arrow
        : h("div", { class: "clk bar ctr" }, arrowButton("back", actions.leaveCreateGame), h("h1", {}, "New game"), nextArrow),
      h(
        "div",
        { class: "body" },
        stepLabel(state),
        setCard(
          detailField(form, "date", "Date", { type: "date" }, onChange),
          kickOffRow,
          oppositionField(form, state, onChange),
          venueRow,
          fieldRowEl,
          rotationEl,
          calcRowEl,
        ),
        // GDA-259c: the fold pattern: caption above, then the row with the closed summary and a chevron (native details, opens in place).
        foldCaption,
        foldCard,
        rotNoteEl,
        make,
        missingLine,
        problemLine(state.problem)
      ),
    ],
  };
}

/**
 * One picker row on New game: shows the chosen text (or the empty prompt) and opens a picker sheet on tap. Same row look as
 * the other fields. `required` rows show "Needed" if the sheet is closed with nothing chosen.
 */
function pickRow({ form, key, label, empty, required, open }, onChange) {
  const needed = h("span", { class: "nw", hidden: !form.marked[key] }, "Needed");
  const button = h("button", { type: "button", id: "i-" + (key === "venue" ? "venue" : key), class: "pick" + (form[key] ? "" : " empty") }, form[key] || empty);
  const field = h("div", { class: form.marked[key] ? "f need" : "f", id: "f-" + key }, h("label", { for: "i-" + key }, h("span", {}, label), needed), button);
  const show = () => {
    needed.hidden = !form.marked[key];
    field.classList.toggle("need", !!form.marked[key]);
    button.textContent = form[key] || empty;
    button.classList.toggle("empty", !form[key]);
  };
  button.addEventListener("click", () => {
    open(form[key], (name) => {
      form[key] = name;
      form.marked[key] = false;
      show();
      onChange();
    }, () => {
      form.marked[key] = required && isBlank(form[key]); // closed with nothing chosen: say it is needed
      show();
    });
  });
  return field;
}

/** GDA-168: the Opposition row on New game. */
function oppositionField(form, state, onChange) {
  return pickRow({
    form, key: "opposition", label: "Opposition", empty: "Choose or type a team", required: true,
    open: (current, onPick, onClose) => openPicker({ ...oppositionPickerSetup(state, true), onPick, onClose }),
  }, onChange);
}

/**
 * The Opposition picker's rows and rules, shared by New game and the Game details page (so the two cannot drift apart again).
 * Each row is the same row as ☰ > Opposition teams (teamRow): logo or initials disc, bold team name, the club's name under it.
 */
function oppositionPickerSetup(state, withBye = false) {
  const teams = ofOurTeam(state.oppositionTeams, state.currentTeamId);
  return {
    title: "Opposition", noun: "team",
    find: (typed) => [
      ...matching(teams, typed).map((t) => {
        const club = state.clubs.find((c) => c.id === clubOf(state.clubs, t));
        return { name: t.name, disc: rowDisc(t.name, club ? logoOfClub(state.clubLogos, club) : null), sub: club?.name ?? "" };
      }),
      // GDA-219 (R-C12): "Bye" is the LAST row, built in (never stored as a team), only on New game, and only while it matches the typed text. No logo disc.
      ...(withBye && BYE_NAME.toLowerCase().includes(typed.toLowerCase()) ? [{ name: BYE_NAME, noDisc: true }] : []),
    ],
    // Typing "Bye" never offers to add a team called Bye (on New game it is the built-in row; on Game details it simply is not a team name).
    isNew: (typed) => !isByeName(typed) && isNewName(teams, typed),
  };
}

/** The Field picker's rows and rules, shared by New game and the Game details page. The relevant club's fields come first (R-C4). */
function fieldPickerSetup(state, venueTag, opposition) {
  const team = state.teams?.find((t) => t.id === state.currentTeamId);
  // Away: the opposition team's club; Home: our club; otherwise none known (all fields A-Z).
  const clubId = groundClubId({ venueTag, opposition }, ofOurTeam(state.oppositionTeams, state.currentTeamId), state.clubs, team?.clubId ?? null);
  const homeVenues = (state.games ?? []).filter((g) => g.venueTag === "Home" && g.venue).map((g) => g.venue); // v143: grounds of our own Home games
  return {
    title: "Field", noun: "field", fitToRow: true,
    find: (typed) => fieldsFor(state.fields, state.clubs, clubId, typed, venueTag === "Home" ? homeVenues : []).map((f) => ({ name: f.name, sub: state.clubs.find((c) => c.id === clubOf(state.clubs, f))?.name ?? "" })),
    isNew: (typed) => isNewField(state.fields, typed),
  };
}

/** GDA-158: the Field row on New game (optional). The picker puts the relevant club's fields first (R-C4). */
function fieldRow(form, state, onChange) {
  return pickRow({
    form, key: "venue", label: "Field", empty: "Choose or type a field", required: false,
    open: (current, onPick, onClose) => openPicker({ ...fieldPickerSetup(state, form.venueTag, form.opposition), onPick, onClose }),
  }, onChange);
}

/**
 * GDA-168/158: the shared picker sheet (Opposition and Field). `find(typed)` gives the rows to show, in order, as
 * { name, disc?, sub? }; a typed name that is not in the list (`isNew`) gets a first row `Add "<typed>" as a new <noun>` that
 * picks it at once. Tapping a row picks it and closes the sheet. Built on its own (no page redraw while typing, so the
 * keyboard stays up). Nothing is saved here: the item joins its list only when the game reaches Full Time (R-C2).
 * With `fitToRow`, a name that does not fit its row is cut in the middle so its ending stays visible (cutMiddle).
 */
function openPicker({ title, noun, find, isNew, onPick, onClose, fitToRow = false }) {
  const input = h("input", { id: "oppQuery", type: "text", class: "pickq", placeholder: "Type to filter or add a name", autocomplete: "off", autocapitalize: "words", autocorrect: "off", spellcheck: "false", "aria-label": title });
  const rows = h("div", { class: "pickrows", id: "oppRows" });
  // GDA-267: Confirm under the box (Main action, as the Add a team sheet); greyed out while the box is empty. Does what Enter does.
  const confirmButton = h("button", { type: "button", class: "btn pri", id: "oppConfirm", disabled: true, onclick: () => confirm() }, "Confirm");
  const scrim = h("div", { class: "scrim", id: "oppPicker" }, h("div", { class: "sheet picker" }, h("div", { class: "phead" }, h("h2", {}, title), h("button", { type: "button", class: "pkx", id: "closeOpp", "aria-label": "Close" }, "\u2715")), h("div", { class: "pickin" }, input, confirmButton), rows));
  const close = () => scrim.remove();
  const pick = (name) => {
    close();
    onPick(name);
  };
  const row = (item, id) => {
    const text = id === "new" ? `Add "${item.name}" as a new ${noun}` : item.name;
    const shown = h("span", { class: "nm", "data-full": text }, text);
    return h("button", { type: "button", class: "prow pickrow" + (fitToRow && id !== "new" ? " oneline" : ""), "data-pick": id, onclick: () => pick(item.name) },
      fitToRow ? null : item.noDisc ? h("span", { class: "discSpace", "aria-hidden": "true" }) : id === "new" ? h("div", { class: "av c0" }, h("span", { class: "in" }, "+")) : item.disc ?? rowDisc(item.name, null), // the field picker has no disc (fields are not teams)
      h("span", { class: "pn" }, shown, item.sub ? h("small", { class: "sub" }, item.sub) : null));
  };
  // A name that fits its row is shown whole; only one that does not fit is cut in the middle.
  const fitNames = () => {
    for (const el of rows.querySelectorAll(".oneline .nm")) {
      el.textContent = cutMiddle(el.dataset.full, (text) => {
        el.textContent = text;
        return el.scrollWidth <= el.clientWidth;
      });
    }
  };
  function fill() {
    const typed = tidyName(input.value);
    confirmButton.disabled = !typed;
    rows.replaceChildren(...(isNew(typed) ? [row({ name: typed }, "new")] : []), ...find(typed).map((item) => row(item, noun)));
    if (fitToRow && rows.isConnected) {
      fitNames();
    }
  }
  input.addEventListener("input", fill);
  // Enter and Confirm are the same thing: the typed name, or the existing one it matches (ignoring capitals).
  function confirm() {
    const typed = tidyName(input.value);
    if (!typed) {
      return;
    }
    const exact = find("").find((t) => t.name.toLowerCase() === typed.toLowerCase());
    pick(exact ? exact.name : typed);
  }
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && tidyName(input.value)) {
      event.preventDefault();
      confirm();
    }
  });
  scrim.querySelector("#closeOpp").addEventListener("click", () => {
    close();
    onClose();
  });
  input.value = "";
  document.getElementById("screen").append(scrim);
  fill();
  input.focus();
}

/** GDA-220: the Club select (the phone's own control): "No club" first, then the clubs A-Z. `clubId` is the chosen one, or null. */
function clubSelect(id, clubs, clubId, onChange) {
  const chosen = clubOf(clubs, { clubId });
  const box = h("select", { class: "pick", id, "aria-label": "Club" }, h("option", { value: "", selected: chosen === null }, "No club"), ...sortedClubs(clubs).map((c) => h("option", { value: String(c.id), selected: c.id === chosen }, c.name)));
  box.addEventListener("change", () => onChange(box.value ? Number(box.value) : null));
  return box;
}

/** GDA-221: the round picture at the left of a Clubs row: the club's logo when it has one, otherwise the initials disc as before. */
function rowDisc(name, logo) {
  return logo ? teamLogo(name, logo, "rowLogo") : h("div", { class: "av c0" }, h("span", { class: "in" }, initialsFor(name)));
}

/** One opposition team row: the team's club logo (or initials), the name (bold), its club under it if it has one, a muted ›. The whole row opens Edit team. */
function teamRow(team, actions, state) {
  const club = state.clubs.find((c) => c.id === clubOf(state.clubs, team));
  return h(
    "button",
    { type: "button", class: "prow pickrow renameTeam", "data-team-name": team.name, onclick: () => actions.openRenameTeam(team.name) },
    rowDisc(team.name, club ? logoOfClub(state.clubLogos, club) : null),
    h("span", { class: "pn" }, team.name, club ? h("small", { class: "sub teamClubName" }, club.name) : null),
    h("span", { class: "ro" }, "\u203a")
  );
}

/** One field row on a club's page: the name (regular) and a muted ›; the whole row opens Edit field. */
function fieldListRow(field, actions) {
  return h(
    "button",
    { type: "button", class: "setrow rowbtn renameField", "data-field-name": field.name, onclick: () => actions.openRenameField(field.name) },
    h("span", {}, field.name),
    h("span", { class: "ro" }, "\u203a")
  );
}

/** GDA-220: ☰ > Clubs. The clubs A-Z, one list for all our teams, with Add a club. Played games are never touched (R-C1). */
function clubsScreen(state, actions) {
  const clubs = sortedClubs(state.clubs);
  return {
    fixed: true, // The list scrolls; + Add a club stays on screen, as on Squad (GDA-224).
    nodes: [
      header("Clubs", actions.goHome),
      h(
        "div",
        { class: "list" },
        clubs.length
          ? h("div", { id: "clubNames", class: "teamNames" }, ...clubs.map((c) => h("button", { type: "button", class: "prow pickrow", "data-club-id": String(c.id), onclick: () => actions.openClub(c.id) }, rowDisc(c.name, logoOfClub(state.clubLogos, c)), h("span", { class: "pn" }, c.name), h("span", { class: "ro" }, "\u203a"))))
          : h("p", { id: "noClubs", class: "ro" }, "No clubs yet. Add one to group teams and fields.")
      ),
      h("div", { class: "acts" }, h("button", { class: "btn pri", id: "addClub", onclick: actions.openAddClub }, "+ Add a club")),
      state.clubSheet ? clubSheet(state.clubSheet, state, actions) : null,
    ],
  };
}

/** GDA-168: ☰ > Opposition teams. The current team's list A-Z (R-C7), each with its club if any, Add a team, Edit and Delete. */
function oppositionScreen(state, actions) {
  const teams = sortedList(ofOurTeam(state.oppositionTeams, state.currentTeamId));
  return {
    fixed: true, // The list scrolls; + Add a team stays on screen, as on Squad (GDA-224).
    nodes: [
      header("Opposition teams", actions.goHome),
      h(
        "div",
        { class: "list" },
        teams.length
          ? h("div", { id: "teamNames", class: "teamNames" }, ...teams.map((t) => teamRow(t, actions, state)))
          : h("p", { id: "noTeams", class: "ro" }, "No opposition teams yet. A team you play appears here once its game reaches Full Time, or add one now."),
      ),
      h("div", { class: "acts" }, h("button", { class: "btn pri", id: "addOppTeam", onclick: actions.openAddOppTeam }, "+ Add a team")),
      state.clubSheet ? clubSheet(state.clubSheet, state, actions) : null,
    ],
  };
}

/** GDA-221, GDA-224: the logo row of a club's page: the picture or initials disc; tapping it opens the file picker. Like logoBlock. */
function clubLogoBlock(club, stored, actions, pending = null, adding = false) {
  const shown = pending ?? logoOfClub(stored, club); // `pending`: a logo picked on this page, kept only when Save is tapped
  const picker = h("input", { type: "file", accept: "image/*", id: "clubLogoFile", hidden: true, onchange: () => actions.clubLogoPicked(picker.files[0]) });
  return h(
    "div",
    { class: "photoBlock" },
    h("button", { type: "button", class: "photoBig", id: "clubLogoDisc", "aria-label": adding ? "Choose logo" : "Change logo", onclick: () => picker.click() }, teamLogo(club.name, shown, "bigLogo"), logoBadge(!!shown)),
    picker
  );
}

/** GDA-220: one club, laid out like Team settings: logo, name (an editable field), its fields, a primary Save, then Delete club. No teams list here. */
function clubScreen(state, actions) {
  const adding = state.clubAdding; // Add mode: same page, no Fields and no Delete (the club does not exist yet)
  const club = adding ? { id: 0, name: state.clubDraft ?? "" } : state.clubs.find((c) => c.id === state.clubId);
  if (!club) {
    return clubsScreen(state, actions);
  }
  const fields = adding ? [] : fieldsOfClub(state.fields, club.id);
  const input = h("input", { id: "clubNameInput", type: "text", autocomplete: "off", spellcheck: "false", autocapitalize: "words", class: state.clubError ? "bad" : "" });
  if (adding) {
    input.placeholder = "Club name";
  }
  input.value = state.clubDraft ?? club.name; // what was typed stays if the page is redrawn before Save (R-C9)
  input.addEventListener("input", () => actions.clubNameTyped(input.value));
  return {
    nodes: [
      header(adding ? "Add a club" : "Club", actions.openClubs), // Back leaves without saving the name
      h(
        "div",
        { class: "body" },
        clubLogoBlock(club, state.clubLogos, actions, state.clubPendingLogo, adding),
        setCard(h("div", { class: "f" }, h("label", { for: "clubNameInput" }, h("span", {}, "Club name")), input, state.clubError ? h("p", { class: "problem", role: "alert" }, state.clubError) : null)),
        // GDA-158: this club's fields, with Add a field, Edit and Delete.
        adding ? null : h("div", { class: "swhead" }, "Fields"),
        adding ? null : fields.length ? h("div", { id: "fieldNames" }, setCard(...fields.map((f) => fieldListRow(f, actions)))) : h("p", { id: "noFields", class: "ro" }, "No fields in this club yet."),
        adding ? null : h("button", { class: "btn", id: "addField", onclick: actions.openAddField }, "Add a field"),
        problemLine(state.problem),
        h("button", { class: "btn pri", id: "saveClub", onclick: actions.saveClub }, "Save"),
        adding ? null : h("div", { class: "gapbig" }, h("button", { class: "btn redtext", id: "deleteClub", onclick: actions.askDeleteClub }, "Delete club"))
      ),
      state.clubSheet ? clubSheet(state.clubSheet, state, actions) : null,
    ],
  };
}

/** The Add / Edit / Delete sheets for teams and clubs. */
function clubSheet(sheet, state, actions) {
  const sheetOf = (...kids) => h("div", { class: "scrim", id: "clubSheet" }, h("div", { class: "sheet" }, ...kids));
  if (sheet.mode === "delete") {
    return sheetOf(
      h("h2", {}, `Delete ${sheet.name}?`),
      h("p", {}, "Games already played keep the name. It only leaves this list."),
      problemLine(sheet.problem),
      h("button", { class: "btn del", id: "confirmDeleteOppTeam", onclick: actions.confirmDeleteOppTeam }, "Delete"),
      h("button", { class: "btn", id: "cancelClubSheet", onclick: actions.cancelClubSheet }, "Cancel")
    );
  }
  if (sheet.mode === "deleteClub") {
    const club = state.clubs.find((c) => c.id === state.clubId);
    return sheetOf(
      h("h2", {}, `Delete ${club?.name ?? "club"}?`),
      h("p", { id: "deleteClubText" }, "Its opposition teams will become \"no club\". Games already played keep their names."),
      problemLine(sheet.problem),
      h("button", { class: "btn del", id: "confirmDeleteClub", onclick: actions.confirmDeleteClub }, "Delete club"),
      h("button", { class: "btn", id: "cancelClubSheet", onclick: actions.cancelClubSheet }, "Cancel")
    );
  }
  if (sheet.mode === "deleteField") {
    return sheetOf(
      h("h2", {}, `Delete ${sheet.name}?`),
      h("p", {}, "Games already played keep the field name. It only leaves this list."),
      problemLine(sheet.problem),
      h("button", { class: "btn del", id: "confirmDeleteField", onclick: actions.confirmDeleteField }, "Delete"),
      h("button", { class: "btn", id: "cancelClubSheet", onclick: actions.cancelClubSheet }, "Cancel")
    );
  }
  // GDA-224: Add / Edit sheets: title and X, one labelled card (Name, and Club for a team), Add or Save, then Delete (edit only). No Cancel: the X closes.
  const isField = sheet.mode === "addField" || sheet.mode === "renameField";
  const input = h("input", { id: "clubName", type: "text", autocomplete: "off", autocapitalize: "words", autocorrect: "off", spellcheck: "false", "aria-label": (isField ? "Field" : "Team") + " name" });
  input.value = sheet.draft ?? (sheet.mode === "rename" ? sheet.name : "");
  const title = { add: "Add a team", rename: "Edit team", addField: "Add a field", renameField: "Edit field" }[sheet.mode];
  const adding = sheet.mode === "add" || sheet.mode === "addField";
  const remove = h("button", { class: "btn redtext gapbig", id: "deleteFromSheet", onclick: () => (sheet.mode === "renameField" ? actions.askDeleteField(sheet.name) : actions.askDeleteOppTeam(sheet.name)) }, "Delete");
  return sheetOf(
    sheetHead(title, actions.cancelClubSheet, "clubSheetX"),
    setCard(
      h("div", { class: "f" }, h("label", { for: "clubName" }, h("span", {}, "Name")), input),
      isField ? null : h("div", { class: "f" }, h("label", { for: "teamClub" }, h("span", {}, "Club")), clubSelect("teamClub", state.clubs, sheet.clubId ?? null, (id) => { sheet.clubId = id; }))
    ),
    problemLine(sheet.problem),
    h("button", { class: "btn pri", id: "confirmClubName", onclick: actions.confirmClubSheet }, adding ? "Add" : "Save"),
    adding ? null : remove
  );
}

/**
 * The game details page (GDA-95, GDA-210): this game's details and all its settings. Reached with ‹ from the 1st Half (the
 * 2nd Half goes via the 1st). Every setting is changeable exactly when it was in the old cog sheet (game-rules.js decides),
 * and a game that is running keeps running underneath. Delete game is at the bottom, before kick-off only.
 */
function newGameScreen(state, actions) {
  const game = openGame(state);
  const finished = game.state === FINISHED;
  return {
    nodes: [
      navBar("Game details", null, state, actions, true), // GDA-210: pinned while the page scrolls
      h(
        "div",
        { class: "body" },
        setCard(
          hereRow(state, game, actions), // GDA-251: once the game has kicked off, "Who is here" is the first row (null before kick-off)
          // GDA-199: editable until Full Time, read-only after.
          ...(finished
            ? [
                factRow("Date", formatGameDate(game.date), "ngDate"),
                factRow("Kick-off", formatKickOff(game.kickOff), "ngKickOff"),
                factRow("Opposition", game.opposition, "ngOpposition"),
              ]
            : [
                detailEditor(game, "date", "Date", { type: "date" }, actions),
                detailEditor(game, "kickOff", "Kick-off", { type: "time" }, actions),
                // Same picker button and sheet as New game (oppositionPickerSetup). The game keeps its own copy of the name (R-C1).
                detailPicker({ id: "ng-opposition", label: "Opposition", value: game.opposition, empty: "Choose or type a team", setup: () => oppositionPickerSetup(state), onChoose: (name) => actions.changeDetails({ opposition: name }) }),
              ]),
          // GDA-105: Home / Away and Field are changed here (they used to be in the cog sheet); locked after Full Time.
          ...(finished
            ? [factRow("Home or away", game.venueTag || "Not set", "ngVenueTag"), factRow("Field", game.venue || "Not set", "ngVenue")]
            : venueEditor(game, state, actions))
        ),
        setCard(
          factRow("Half length", `${halfOf(game)} min`, "halfInfo"),
          // GDA-210: the rotation length picker (same picker and limits as the old cog sheet), read-only once the game is saved.
          finished
            ? factRow("Rotation length", rotationText(rotationSecondsOf(game)), "ngRotation")
            : h("div", { class: "setrow" }, h("span", {}, "Rotation length"), rotationPicker(clampRotation(game.rotationMinutes ?? 6, halfOf(game)), snappedSeconds(game.rotationExtraSeconds, clampRotation(game.rotationMinutes ?? 6, halfOf(game)), halfOf(game)), halfOf(game), actions.setRotation)),
          finished ? null : calcRow(() => actions.openRotCalc("newGame")), // GDA-159: until Full Time
          formationRow(game, actions),
          // GDA-177 / GDA-251: the rotation counts from kick-off until saved. (The season chart is the team's setting only.)
          canEditNotes(game) ? displaySwitch("showRotationCounts", "Rotation counts", showsRotationCounts(game, currentTeamOf(state)), () => actions.setDisplayChoice("showRotationCounts")) : null
        ),
        carryOverSwitches(carryValuesOf(game), !canChangeCarryOver(game), actions),
        // Set apart at the bottom: Restart game (from kick-off until End game and save) or Delete game (before kick-off); never both.
        !finished && canRestartGame(game) ? h("div", { class: "gapbig" }, setCard(h("button", { class: "btn redtext", id: "restartGame", onclick: () => actions.askRestart("game") }, "Restart game"))) : null,
        canDeleteGame(game) ? h("button", { class: "btn redtext gapbig", id: "deleteGame", onclick: () => actions.askDelete(game.id) }, "Delete game") : null
      ),
      state.deleteId ? deleteSheet(state, actions) : null,
      state.hereDraft ? hereDraftPicker(state, actions) : null,
      restartAskSheet(state, actions),
    ],
  };
}

/**
 * One player on the pitch, the bench or the ABSENT row. There is no tap handler
 * here: drag.js reads data-player and data-place, so a tap and a drag take one
 * path. Slots without them, on the before-kick-off screen, do nothing.
 */
/** GDA-57: season levels (id -> {Goal, Defence, ...}) for the circles of the 1st half's line-up before kick-off; null everywhere else. Set by planBody. */
let chartLevels = null;

/** GDA-57: the small season chart on a circle: four columns (Goal, Defence, Midfield, Attack), height by level 0 to 3. Only worked out by seasonTotals (GDA-173). */
function seasonChart(levels) {
  return h("span", { class: "sch", "aria-hidden": "true" }, ...AREAS.map((area) => h("i", { class: "l" + levels[area] })));
}

function playerSlot(player, state, canMove, isKeeper = false, benchTimer = false, onPitch = false, dims = { size: 48, weight: 4 }) {
  const game = isLiveView(state) ? openGame(state) : null;
  // GDA-266: OFF is on whoever ends on the Bench after Swap (worked out from the whole plan); any player in a plan line is "planned".
  const plannedOff = !!game && offAfterSwap(game).includes(player.id);
  const planned = !!game && (plannedOff || pairsOf(game).some((pair) => pair.benchId === player.id || pair.fieldId === player.id) || movesOf(game).some((move) => move.playerId === player.id || move.fieldId === player.id));
  // The bench-order number (GDA-56): shown on field and bench circles during a game. A number, not just colour.
  const started = screenHalf(state.screen) !== 0 && openGame(state).state !== NOT_STARTED;
  // GDA-116: the 1st Half screen after the 2nd half has started shows the 1st half as it ended (numbers, rings, bench tag),
  // drawn from the copy saved at kick-off and never moving. An older game without the copy shows none of them.
  const afterHalf = screenHalf(state.screen) === 1 && started && [SECOND_HALF, FINISHED].includes(openGame(state).state);
  const atWhistle = afterHalf ? firstHalfCopyOf(openGame(state)) : null;
  const number = started ? benchNumberOf(afterHalf ? atWhistle ?? {} : openGame(state), player.id) : null;
  // GDA-156: the bench-turn dots under the circle replace the frozen rings, the number badge and the glove badge.
  // GDA-107: the 2nd Half plan shows the 1st half's turns (moving while it runs, frozen at the whistle), by the player.
  const figures = afterHalf ? firstHalfFigures(openGame(state)) : screenHalf(state.screen) === 2 && started ? planFigures(openGame(state), Date.now()) : null;
  const shown = figures ? planFiguresFor(figures, player.id, onPitch) : null;
  const dotData = !started || !player.id ? null : afterHalf ? openGame(state).firstHalfDotTurns : figures || (screenHalf(state.screen) === 2) === (lineupKey(openGame(state)) === "secondHalf") ? openGame(state).dotTurns : null;
  const countsOn = !dotData || showsRotationCounts(openGame(state), currentTeamOf(state)); // GDA-177: Off hides the whole row (dots, glove dot, bench number); the turns are still counted
  const dots = dotData && countsOn ? dotRow(dotsFor(dotData, player.id, number)) : null;
  // Plan bench: the existing bench ring, filled to the spell running at the whistle, and the .tm tag (none if not on the bench then).
  const planBench = shown && !onPitch && (!benchTimer || afterHalf);
  // GDA-116: the 1st half's bench circles are drawn as it ended and do not tick (no data-plan-bench, so drawBenchTimers leaves them).
  const rotation = rotationSecondsOf(openGame(state));
  // A planned swap: OFF and ON tags on the circles (GDA-75), and a dotted line between them (GDA-80, drawPairLines).
  const planTag = plannedOff ? h("span", { class: "pt" }, "OFF") : null; // GDA-165: no ON tag; the dotted line pairs the players
  // The keeper is shown by a glove dot under the circle (GDA-99: no "GK" text after the name).
  const plateNumber = currentPhotos[player.id] ? shirtNumberOf(player) : null; // GDA-73: a photo keeps the face, so the number leads the name ("7 Ben")
  const nameLine = h("div", { class: "nm" }, plateNumber === null ? player.name : `${plateNumber} ${player.name}`);
  return h(
    "div",
    {
      class: ["slot", planned ? "plan" : "", isKeeper ? "keeper" : "", planBench && shown.seconds !== null && tagFade(shown.seconds, rotation) >= PILL_WHITE_FROM ? "wh" : ""].join(" ").trim(),
      ...(planBench && shown.seconds !== null ? { style: `--wait-fade: ${tagFade(shown.seconds, rotation).toFixed(3)}` } : {}), // GDA-160: ring and tag colour for a frozen plan circle
      ...(canMove ? { "data-player": player.id } : {}),
      ...((!state.viewId || canCorrectFinished(openGame(state))) && (canCorrect(openGame(state)) || (openGame(state).state === NOT_STARTED && !openGame(state).absent.includes(player.id))) ? { "data-note": player.id } : {}), // GDA-81/109: can be held for the profile (not an Absent circle, not a saved game)
      ...(planBench && !afterHalf ? { "data-plan-bench": player.id } : {}), // GDA-107: the plan's bench circles move with the 1st half
      ...(benchTimer ? { "data-bench": player.id } : {}), // Marks a timer circle; it is not draggable.
    },
    h("div", { class: dotData ? "ci dotted" : "ci" }, avatar(player, currentPhotos, true), isKeeper && !started ? h("span", { class: "gkb", "aria-hidden": "true" }, icon("glove")) : null, chartLevels && !started && chartLevels.has(player.id) ? seasonChart(chartLevels.get(player.id)) : null, benchTimer && !afterHalf ? ring(dims, 0) : planBench || (afterHalf && benchTimer) ? ring(dims, !shown || shown.seconds === null ? 0 : ringFraction(shown.seconds, rotation)) : null, dots, planTag, benchTimer && !afterHalf ? h("div", { class: "tm" }) : planBench && shown.seconds !== null ? h("div", { class: "tm" }, benchTimerText(shown.seconds)) : null), // Bench time: a small tag at the circle's bottom-right; drawBenchTimers fills it.
    nameLine
  );
}

/**
 * Status rings (GDA-85). One slot sits flush against the circle's white edge (the 2px border plus the 2px halo);
 * extra rings stack outward with a 1px gap. `dims` is the circle's size and the ring weight (RING_WEIGHT).
 * The SVG is a 140px box centred on the circle, so the rings scale with the circle and never move the layout.
 */
/** Ring thickness everywhere (GDA-99): thin, about 2px. */
const RING_WEIGHT = 2;
/** Circle widths in px (GDA-118), read from the --circle-* tokens in tokens.css (the one place they are set) so the rings fit. */
function circleSize(token, fallback) {
  const px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(token));
  return Number.isFinite(px) ? px : fallback;
}
const CIRCLE_SIZES = {
  get pitch() { return circleSize("--circle-pitch", 50); },
  get pitchTight() { return circleSize("--circle-pitch-tight", 40); },
  get large() { return circleSize("--circle-large", 80); },
  get bench() { return circleSize("--circle-bench", 44); },
  get benchMany() { return circleSize("--circle-bench-many", 36); },
  get benchWrap() { return circleSize("--circle-bench-wrap", 44); },
};
/**
 * GDA-255: a bench of 8 to 14 is drawn 7 across in two rows (7 or fewer stays one row, as before) of full-size (44px) circles with names, class "two".
 * Only where the pitch stays at least 348px tall (Ben): the screen must be at least the height in the token `--bench-two-min-height-<where>`
 * (tokens.css, measured). Shorter screens keep the older one-row look (smaller circles, or the overlapping fan). More than 14: not designed for, also the older look.
 */
function benchInTwoRows(count, where) {
  if (count < 8 || count > 14) return false;
  const need = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--bench-two-min-height-${where}`));
  return Number.isFinite(need) && window.innerHeight >= need;
}
function ringCircles(dims, arcs, className, firstSlot = 0) {
  const { size, weight } = dims;
  let out = "";
  arcs.forEach((arc, i) => {
    const r = size / 2 + 2 + weight / 2 + (firstSlot + i) * (weight + 1);
    const length = 2 * Math.PI * r;
    const dash = `${(arc.fraction * length).toFixed(1)} ${length.toFixed(1)}`;
    out +=
      `<circle class="r0" cx="70" cy="70" r="${r}" stroke-width="${weight}"></circle>` +
      `<circle class="r1${arc.late ? " late" : ""}" cx="70" cy="70" r="${r}" stroke-width="${weight}" data-len="${length.toFixed(2)}" transform="rotate(-90 70 70)" stroke-dasharray="${dash}"></circle>`;
  });
  return `<svg class="${className}" viewBox="0 0 140 140" ${arcs.label ? `role="img" aria-label="${arcs.label}"` : 'aria-hidden="true"'}>${out}</svg>`;
}

/** The ring round a bench circle. Its fill is set by drawBenchTimers, not here. */
function ring(dims, fraction = 0, firstSlot = 0) {
  // Parsed as HTML so the browser puts the SVG parts in the right namespace.
  const holder = document.createElement("div");
  holder.innerHTML = ringCircles(dims, [{ fraction, late: false }], "rg", firstSlot);
  return holder.firstChild;
}

/**
 * The row of turn dots under a circle (GDA-156). Dark = bench turn had, glove = keeper turn, light with a dark edge =
 * turn due; the bench order number sits inside the first dot that is not a glove. The glove dot keeps the class `gkb`
 * and a numbered dot the class `turn` (the names the glove and number had before), so the screen checks can find them.
 */
function dotRow(dots) {
  const label = dotsLabel(dots);
  return h(
    "div",
    { class: "dots", role: "img", "aria-label": label, title: label },
    ...dots.map((dot) =>
      dot.kind === "g"
        ? h("span", { class: "dot gl gkb" }, icon("glove"))
        : h("span", { class: `dot ${dot.kind === "d" ? "dk" : "lt"}${dot.number ? " turn" : ""}` }, dot.number ? String(dot.number) : null)
    )
  );
}

/** A position with nobody in it. The no-break space keeps it the same height as a filled one. */
function emptySlot(place, canMove, state) {
  const planned = isLiveView(state) && [...pairsOf(openGame(state)), ...movesOf(openGame(state))].some((item) => item.fieldId === null && item.place === place);
  return h(
    "div",
    { class: planned ? "slot plan" : "slot", ...(canMove ? { "data-place": place } : {}) },
    h("div", { class: "ci" }, h("div", { class: "av em" })),
    h("div", { class: "nm none" }, "\u00a0") // GDA-139: keeps the height, shows no plate
  );
}

function lineUpRow(title, rowClass, players, state, canMove, benchTimers = false, zone = null) {
  // Circle size and ring weight (GDA-85): a crowded live bench has smaller circles and thinner rings.
  const dims = { size: rowClass.includes("two") ? CIRCLE_SIZES.benchWrap : rowClass.includes("many") ? CIRCLE_SIZES.benchMany : CIRCLE_SIZES.bench, weight: RING_WEIGHT };
  const slots = players.map((player) => playerSlot(player, state, canMove, false, benchTimers, false, dims));
  // An empty BENCH row keeps its normal height (Ben, 2026-11-14): one invisible stand-in slot, built like a real one,
  // so the row measures the same with or without players. It carries no player id, so it can't be dragged or tapped.
  if ((title === "BENCH" || title === "ABSENT") && slots.length === 0) { // GDA-62 fix-up: ABSENT keeps full height too
    const ghost = playerSlot({ id: "", name: "Bench" }, state, false, false, false, false, dims);
    ghost.removeAttribute("data-player");
    ghost.classList.add("ghost");
    ghost.setAttribute("aria-hidden", "true");
    slots.push(ghost);
  }
  // `zone` makes the whole row a drop target (GDA-62): "absent" or "bench", line-up screen only.
  return h("div", { class: rowClass, ...(rowClass.includes("live") ? { style: `--subs: ${Math.max(players.length, 4)}` } : {}), ...(zone ? { "data-zone": zone } : {}) }, h("span", { class: "t" }, title), ...slots);
}

/** The pitch and bench, shared by the line-up and the before-kick-off screen. */
function openRowsTight(shape) {
  return pitchRows(shape).length >= 5;
}
function pitchAndBench(view, state, canMove, crowded, live = false, benchZone = false, overlay = null, actions = null, switchBtn = null) {
  const game = openGame(state);
  // GDA-127: the pitch draws the Formation of the half the screen shows.
  const shape = formationOf(game, screenHalf(state.screen) || 1);
  // GDA-162: 3 rows or fewer (the keeper's row counts) get the large circles; the same row count decides 58px / 52px.
  const roomy = pitchRows(shape).length <= 3;
  const tight = !roomy && (crowded || openRowsTight(shape));
  const dims = { size: roomy ? CIRCLE_SIZES.large : tight ? CIRCLE_SIZES.pitchTight : CIRCLE_SIZES.pitch, weight: RING_WEIGHT };
  const line = (places) =>
    h(
      "div",
      { class: places.length >= 4 ? `line across${places.length}` : "line" },
      ...places.map((place) => {
        const player = view.positions[place];
        return player ? playerSlot(player, state, canMove, place === 0, false, true, dims) : emptySlot(place, canMove, state);
      })
    );
  // GDA-22: one row per line of the game's shape, attack at the top and goal at the bottom.
  const rows = pitchRows(shape);
  const pitch = h(
    "div",
    // Five or more rows need the smaller circles to fit.
    // GDA-48: a top row of 3 or more would run under the corner switch, so the rows start lower (padding only; the pitch keeps its height).
    { class: (tight ? "pitch tight" : roomy ? "pitch roomy" : "pitch") + (overlay ? " pilled" : "") + (switchBtn && rows[0].length >= 3 ? " push" : ""), style: `grid-template-rows: repeat(${rows.length}, minmax(0, 1fr))` },
    ...rows.map(line),
    overlay, // GDA-125: the swap pill sits inside the pitch's bottom-right corner (live half only)
    switchBtn // GDA-48: the Pitch / List switch, top right
  );
  if (live) {
    // Game under way: bench circles carry timers. The row stays when nobody is on the bench, so nothing moves (Ben, 2026-11-14).
    const rowClass = benchInTwoRows(view.bench.length, "game") ? "row live many two" : view.bench.length > 6 ? "row live many" : view.bench.length > 4 ? "row live snug" : "row live";
    return [pitch, lineUpRow("BENCH", rowClass, view.bench, state, canMove, true)];
  }
  // GDA-107: the 2nd Half plan at half time carries the bench ring and tag, so its bench row is drawn the way the live one is.
  const atHalfTime = screenHalf(state.screen) === 2 && planFigures(game, 0) !== null;
  // GDA-217: the 1st half's line-up before kick-off, 9 or more on the bench: one row, the discs overlap (leftmost on top). See "fan" in style.css.
  // GDA-255: a bench of 8 to 14 uses two rows where the pitch keeps its height; the fan below is now only the fallback on short screens.
  const twoRows = benchInTwoRows(view.bench.length, atHalfTime ? "game" : "lineup");
  const fanned = !twoRows && benchZone && view.bench.length >= 9 ? "row many fan" : null;
  const benchClass = twoRows ? (atHalfTime ? "row live many two" : "row many two") : fanned ? fanned : atHalfTime ? (view.bench.length > 6 ? "row live many" : view.bench.length > 4 ? "row live snug" : "row live") : view.bench.length > 6 ? "row many" : "row"; // GDA-134: 7 or more subs share one row
  const bench = lineUpRow("BENCH", benchClass, view.bench, state, canMove, false, benchZone ? "bench" : null);
  if (fanned) {
    bench.style.setProperty("--n", String(view.bench.length));
    [...bench.querySelectorAll(".slot")].forEach((slot, index, all) => { slot.style.zIndex = String(all.length - index); }); // leftmost on top
  }
  return [pitch, bench];
}

/** The game the game screens show: the finished game being looked at (GDA-100), otherwise the open game. */
function openGame(state) {
  return state.games.find((candidate) => candidate.id === (state.viewId ?? state.gameId));
}

/**
 * The row under the pitch (GDA-120). The Start / End Half / Resume half button and the cog have moved to the head bar and
 * the pitch, so this row is normally empty (and takes no room). It only holds an error message.
 */
function bottomBar(state, actions) {
  return h("div", { class: "acts game" }, problemLine(state.problem));
}

/** The pitch, bench and ABSENT row of a half that is Not started. `editable` false shows them for looking only. */
function planBody(game, view, state, actions, { editable, firstHalf, note, overlay = null }) {
  // GDA-165: only the 1st half's line-up before kick-off keeps the "setup" look (name plates). The 2nd half plan uses the live game's name layout.
  const crowded = view.bench.length > 6 || view.absent.length > 6;
  // GDA-48: the 1st half's line-up can show the season List in place of the pitch, bench and Absent row (the Pitch is always how it opens).
  if (firstHalf && state.listView) {
    return h("div", { class: "lu setup" }, seasonList(state, game, actions));
  }
  // GDA-48 (Ben, after Gate R): the 2nd half plan has the switch too; its List is this game's Interchange history (no bench, GDA-218).
  if (!firstHalf && state.listView) {
    return h("div", { class: "lu" }, historyList(state, game, actions, overlay)); // GDA-218: List view hides the bench as well as the pitch
  }
  // GDA-57: before kick-off the circles of players who are here carry the season chart (Absent circles do not: their row is built without it).
  // Before kick-off the 2nd half plan shows it too (GDA-109); once the game has kicked off the half time plan has none.
  // GDA-250: levels come from minutes, which need the games' events. Until main.js has loaded them (state.chartKey matches the season's games) no chart shows, never a halves-based one.
  const wantsChart = (firstHalf ? editable : !gameHasKickedOff(game)) && showsSeasonChart(game, currentTeamOf(state)) && state.chartKey === seasonKey(state.games);
  const totals = wantsChart ? seasonTotals({ games: state.games, players: state.players, eventsByGame: state.seasonEvents ?? {} }).players : null;
  chartLevels = totals ? new Map([...totals].map(([id, season]) => [id, season.minutesLevel])) : null;
  // A player with no minutes has no chart (as on the Season list), not an empty one.
  if (chartLevels) {
    for (const [id, season] of totals) {
      if (!(season.minutesTotal > 0)) {
        chartLevels.delete(id);
      }
    }
  }
  const rows = pitchAndBench(view, state, editable, crowded, false, editable && firstHalf, overlay, actions, viewSwitch(state, actions));
  chartLevels = null; // the ABSENT row below has no chart
  return h(
    "div",
    { class: firstHalf ? "lu setup" : "lu" },
    ...rows,
    // GDA-62: always there, below the bench, even when empty (then slim). Only the 1st half's line-up can change who is absent.
    // 2nd half: no Absent row; leavers are marked through Who is here in Game details (GDA-99).
    firstHalf ? lineUpRow("ABSENT", view.absent.length > 0 ? "row ab" : "row ab empty", view.absent, state, editable, false, editable ? "absent" : null) : null
  );
}

/** GDA-143: true once either half has kicked off (the game details screen is then "Game details", not "New game"). */
function gameHasKickedOff(game) {
  return typeof game.firstHalfStartedAt === "number" || typeof game.secondHalfStartedAt === "number";
}

/** True while the 1st half is In progress (started, not ended). GDA-142 uses it for goals from the 2nd half plan. */
function firstHalfRunning(game) {
  return game.state === FIRST_HALF && typeof game.firstHalfStartedAt === "number" && typeof game.firstHalfEndedAt !== "number";
}

/**
 * A half that is Not started (GDA-95, GDA-120). The head bar has the Start chip (1st Half: always; 2nd Half: greyed out until the
 * 1st half has ended) and a 0:00 clock. 1st Half: the line-up. 2nd Half: the half-time plan, or the line-up for looking at.
 */
function notStartedHalf(state, actions, half) {
  const game = openGame(state);
  const view = halfLineUpView(game, state.players, half);
  const startable = half === 1 ? true : canStartHalf(game, 2);
  const chip = half === 1
    ? headChip("startFirst", "Start 1st half", "play", true, actions.startFirstHalf)
    : headChip("startSecond", "Start 2nd half", "play", true, startable ? actions.startSecondHalf : null);
  // GDA-97: the 2nd half plan can be edited from before kick-off until Start 2nd half.
  const editable = half === 1 ? true : canPlan(game);
  return {
    fixed: true,
    noMove: true,
    nodes: [
      // GDA-142: on the 2nd half plan while the 1st half runs, the score card takes goals (they go to the 1st half).
      ...gameHead(state, actions, { label: half === 1 ? "1st Half" : "2nd Half", clock: "0:00", chip, tapScore: half === 2 && firstHalfRunning(game) }),
      planBody(game, view, state, actions, { editable, firstHalf: half === 1 }), // Absent / Back in is by drag only (Ben, 2026-11-15)
      bottomBar(state, actions), // empty unless there is an error message
      half === 2 && firstHalfRunning(game) ? goalDialog(state, game, actions) : null,
      noteSheet(state, game, actions), // GDA-109: the player profile (before kick-off: figures only)
    ],
  };
}

/**
 * The Formation row (GDA-22, GDA-127), in the New game screen's card and the cog's Game details. It edits the next
 * half to be played (see formationRowHalf) and is read-only (disabled: no keypad) when there is none. Typing is checked
 * at once against the team size (its number of places): a valid shape is saved; an invalid one gets a red outline and
 * the last good shape stays saved.
 */
function formationRow(game, actions) {
  return formationBox({
    size: game.lineups.firstHalf.positions.length,
    shown: shownFormation(game),
    disabled: formationRowHalf(game) === null,
    onValid: actions.setFormation,
  });
}

/** The Formation box itself, used by the game rows above and by the Create game form (GDA-127). */
function formationBox({ size, shown, disabled, onValid }) {
  const input = h("input", {
    id: "formation",
    type: "text", // text (not number) so the value can hold dashes
    value: shown,
    // GDA-83: the number keypad (it has no "-", which GDA-71 hit); the box adds the dashes itself.
    inputmode: "numeric",
    autocomplete: "off",
    autocapitalize: "off",
    autocorrect: "off",
    spellcheck: "false",
    "aria-label": "Formation",
    disabled,
  });
  // The shape last saved from this box (the closed-over `game` goes stale as Ben types).
  let saved = shown;
  input.addEventListener("input", () => {
    // Show only the digits joined by dashes; setting the value puts the caret at the end.
    const typed = formatFormationDigits(input.value);
    if (input.value !== typed) {
      input.value = typed;
    }
    const result = checkFormation(input.value, typeof size === "function" ? size() : size); // a function when the size can change under the box (team form)
    input.classList.toggle("bad", !result.ok);
    if (result.ok && result.formation !== saved) {
      saved = result.formation;
      onValid(result.formation);
    }
  });
  return h("div", { class: "f" }, h("label", { for: "formation" }, "Formation"), input);
}

/**
 * Who is here (GDA-43): one row in the Game details sheet, "Who is here - N of M", that opens the
 * player picker. Only while the game is running (before kick-off the line-up screen does this).
 */
function hereRow(state, game, actions) {
  if (!canChangeWhoIsHere(game)) {
    return null;
  }
  const here = state.players.filter((p) => !game.absent.includes(p.id)).length;
  return h("button", { class: "setrow rowbtn", id: "hereRow", onclick: actions.openHere }, h("span", {}, "Who is here"), h("span", { class: "ro" }, `${here} of ${state.players.length} \u203a`));
}

/** GDA-121: the row that opens Interchange history (Game details sheet and Full Time). */
function interchangeRow(actions) {
  return h("button", { class: "setrow rowbtn", id: "interchangeRow", onclick: actions.openInterchange }, h("span", {}, "Interchange history"), h("span", { class: "ro" }, "\u203a"));
}

/**
 * A reusable player picker pop-up (GDA-43; the goal fix sheet uses it too). Fixed title and footer,
 * only the grid scrolls. The optional gridTail and footer let the goal fix sheet add its Own goal tile and Remove button. `selected` is a Set of player ids. multi = ticks (here / absent); single =
 * one tap picks and finishes. Taps call onToggle(id); the caller keeps the draft.
 */
function playerPicker({ title, subtitle, players, selected, multi, doneLabel, onToggle, onDone, onCancel, id = "pickerSheet", columns = 3, gridTail = null, footer = null, chosen = null }) {
  const tile = (player) => {
    const on = selected.has(player.id);
    return h(
      "button",
      { class: "ptile" + (multi ? (on ? " here" : " away") : "") + (chosen === player.id ? " here" : ""), "data-here": player.id, "aria-pressed": multi ? String(on) : undefined, "aria-label": multi ? `${player.name}, ${on ? "here" : "absent"}` : player.name, onclick: () => onToggle(player.id) },
      h("span", { class: "pav" }, avatar(player)),
      h("span", { class: "pnm" }, player.name),
      multi || chosen === player.id ? h("span", { class: "pchk" }, on || chosen === player.id ? "\u2713" : "") : null
    );
  };
  return h(
    "div",
    { class: "scrim", id },
    h(
      "div",
      { class: "sheet picker" },
      h("div", { class: "phead" }, h("h2", {}, title, subtitle ? h("small", { id: "pickerSub" }, subtitle) : null), h("button", { class: "pkx", id: "pickerX", "aria-label": "Close", onclick: onCancel }, "\u00d7")),
      h("div", { class: "pgrid" + (columns === 4 ? " cols4" : "") }, ...players.map(tile), gridTail),
      footer ?? (multi ? h("div", { class: "pfoot" }, h("button", { class: "btn pri", id: "pickerDone", onclick: onDone }, doneLabel)) : null)
    )
  );
}

/** The Who is here picker, drawn while state.hereDraft is open. */
function hereDraftPicker(state, actions) {
  const n = state.hereDraft.size;
  const total = state.players.length;
  return playerPicker({
    title: "Who is here?",
    players: state.players,
    selected: state.hereDraft,
    multi: true,
    doneLabel: `Done \u00b7 ${n} here`,
    onToggle: actions.toggleHereDraft,
    onDone: actions.doneHere,
    onCancel: actions.cancelHere,
  });
}

/**
 * One picker row on the Game details page of a game that already exists (Opposition, Field): the same button and the same picker
 * sheet as New game's pickRow (`setup` gives the sheet's rows and rules). A pick is saved at once through `onChoose`.
 */
function detailPicker({ id, label, value, empty, setup, onChoose }) {
  const button = h("button", { type: "button", id, class: "pick" + (value ? "" : " empty") }, value || empty);
  button.addEventListener("click", () => {
    openPicker({
      ...setup(),
      onPick: (name) => {
        button.textContent = name;
        button.classList.remove("empty");
        onChoose(name);
      },
      onClose: () => {},
    });
  });
  return h("div", { class: "f" }, h("label", { for: id }, h("span", {}, label)), button);
}

/**
 * GDA-199: one editable game detail (date, kick-off), same inputs as the New game form. Saved when the
 * field is left; a blank value is not saved and the saved one is shown again.
 */
function detailEditor(game, key, label, inputProps, actions) {
  const input = h("input", { id: "ng-" + key, ...inputProps, "aria-label": label });
  let saved = game[key] ?? ""; // the last saved value, shown again if the field is left blank
  input.value = saved;
  input.addEventListener("change", () => {
    if (isBlank(input.value)) {
      input.value = saved;
      return;
    }
    saved = key === "opposition" ? input.value.trim() : input.value;
    input.value = saved;
    actions.changeDetails({ [key]: input.value });
  });
  return h("div", { class: "f" }, h("span", {}, label), input);
}

/**
 * GDA-88: change Home / Away / Other and the Field text in the Game details sheet. Each change is
 * saved at once. An older game shows its old venue text in Field and has no tag chosen.
 * (The sheet only opens on the game screens, never after Full Time.)
 */
function venueEditor(game, state, actions) {
  return [
    h("div", { class: "setrow" }, h("span", {}, "Home or away"), venueTagChoice(game.venueTag ?? "", (tag) => actions.changeVenue({ venueTag: tag }))),
    // Same picker button and sheet as New game (fieldPickerSetup). Read the game afresh when it opens, so a tag changed a moment ago counts.
    detailPicker({ id: "i-detField", label: "Field", value: game.venue ?? "", empty: "Choose or type a field", setup: () => { const now = openGame(state) ?? game; return fieldPickerSetup(state, now.venueTag ?? "", now.opposition); }, onChoose: (name) => actions.changeVenue({ venue: name }) }),
  ];
}

/**
 * GDA-214: the sheet a long press on the chip or clock opens. 1st half: Restart half. 2nd half: Restart half and Restart game.
 * Nothing is changed by opening or closing it; each choice asks first (restartAskSheet).
 */
function restartMenuSheet(state, actions) {
  if (!state.restartMenu) {
    return null;
  }
  return h(
    "div",
    { class: "scrim", id: "restartMenu" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, "Restart"),
      h("button", { class: "btn redtext", id: "restartHalf", onclick: () => actions.askRestart("half") }, "Restart half"),
      screenHalf(state.screen) === 2 ? h("button", { class: "btn redtext", id: "restartGameFromSheet", onclick: () => actions.askRestart("game") }, "Restart game") : null,
      h("button", { class: "btn", id: "closeRestartMenu", onclick: actions.closeRestartMenu }, "Cancel")
    )
  );
}

/** GDA-214: the confirm for Restart half or Restart game: one short line, a red confirm (ignores taps for 600 ms, GDA-207) and Cancel. */
function restartAskSheet(state, actions) {
  if (!state.restartAsk) {
    return null;
  }
  const game = state.restartAsk === "game";
  return h(
    "div",
    { class: "scrim", id: "restartAsk" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, game ? "Restart game?" : "Restart half?"),
      h("p", {}, game ? "Both halves go back to before kick-off. Goals, swaps and times are removed." : "This half goes back to 0:00. Its goals, swaps and times are removed."),
      h("button", { class: "btn del", id: "confirmRestart", onclick: actions.confirmRestart }, game ? "Restart game" : "Restart half"),
      h("button", { class: "btn", id: "cancelRestart", onclick: actions.cancelRestart }, "Cancel")
    )
  );
}

/** GDA-177: one native switch row for a "what is drawn" choice (Team settings default, or Game settings for one game). */
function displaySwitch(which, text, on, onchange) {
  return h("label", { class: "swrow", id: "ds-" + which }, h("span", {}, text), h("input", { type: "checkbox", switch: "", id: "dsi-" + which, checked: on, onchange }));
}

/**
 * GDA-86: the two "Carry over" switches, as native `<input type="checkbox" switch>` (the real iOS switch on
 * iOS Safari 17.4+, a plain checkbox elsewhere). The whole label row is the tap target. Once the 2nd half
 * has started (`locked`) the inputs are disabled and the heading says LOCKED.
 */
function carryOverSwitches(values, locked, actions) {
  const row = (which, text, on) =>
    h(
      "label",
      { class: "swrow", id: "tg-" + which },
      h("span", {}, text),
      h("input", { type: "checkbox", switch: "", id: "tgi-" + which, checked: on, disabled: locked, onchange: () => actions.toggleCarryOver(which) })
    );
  return h(
    "div",
    { class: "swlist", id: "carrySwitches" },
    h("div", { class: "swhead" }, "Carry over from 1st half", locked ? h("span", { class: "swlock" }, " \u00b7 LOCKED") : null),
    setCard(row("carryRotationOrder", "Carry over rotation order to 2nd half", values.carryRotationOrder), row("carryBenchTime", "Carry over bench time", values.carryBenchTime))
  );
}
function carryValuesOf(game) {
  return { carryRotationOrder: carriesRotationOrder(game), carryBenchTime: carriesBenchTime(game) };
}

/**
 * The score for the top band (GDA-40): "US 2 - 1 THEM", counted from the saved goals,
 * always labelled. With `actions` it is a button (tap = Remove last goal, GDA-39);
 * without, it is plain text (before kick-off, nothing to remove).
 */
let scoreFlashAt = 0;
const SCORE_FLASH_MS = 1500; // the score card fades from pink to white over this long (keep in step with scoreFade in style.css)
/** Class (and delay) for a score panel. While the flash runs, a redraw resumes the fade part-way instead of restarting it. */
function scoreFlashProps(cls) {
  const elapsed = Date.now() - scoreFlashAt;
  return elapsed >= 0 && elapsed < SCORE_FLASH_MS ? { class: cls + " flash", style: `animation-delay: -${elapsed}ms` } : { class: cls };
}
/** Starts the violet outline flash (1 second) on the score panel (GDA-90). Screens are redrawn often, so scoreBox keeps it going. */
export function startScoreFlash() {
  scoreFlashAt = Date.now();
}

/** A team's logo (GDA-126) if it has one, otherwise a grey disc with its initials (always the case for the opposition). */
function teamLogo(name, logo, extraClass = "") {
  return logo
    ? h("img", { class: ("logo pic " + extraClass).trim(), src: logo, alt: "", draggable: false })
    : h("span", { class: ("logo disc " + extraClass).trim(), "aria-hidden": "true" }, initialsFor(name));
}

function currentTeamOf(state) {
  return state.teams.find((t) => t.id === state.currentTeamId);
}

// Team logos by team id, kept on this phone. main.js sets them before each draw (like setPhotos).
let currentLogos = {};
export function setLogos(logos) {
  currentLogos = logos;
}
/** GDA-225 (R-C11): the one lookup for our own team's disc everywhere: own logo, else its club's logo, else null (initials). */
function teamLogoOf(state, team) {
  return team ? logoOfTeam(currentLogos[team.id], team.clubId, state.clubs, state.clubLogos) : null;
}
// GDA-221: the logo of an opposition team's club, looked up by the team's name (null = show initials). Set by main.js.
let clubLogoFor = () => null;
export function setClubLogoLookup(fn) {
  clubLogoFor = fn;
}

/** GDA-214: how long a press must last to count as a hold (a check accepts 500 to 800 ms). */
const HOLD_MS = 600;

/**
 * GDA-214: a press held for HOLD_MS calls `onHold`; the tap that follows the hold is swallowed, so holding never starts or stops the clock.
 * Letting go earlier is a normal tap. A finger that slides away cancels the hold. Text selection and the iOS callout are switched off in CSS (.holdable).
 */
function makeHoldable(element, onHold) {
  let timer = null;
  let held = false;
  let start = null;
  const cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  element.classList.add("holdable");
  element.addEventListener("pointerdown", (event) => {
    held = false;
    start = { x: event.clientX, y: event.clientY };
    cancel();
    timer = setTimeout(() => {
      timer = null;
      held = true;
      onHold();
    }, HOLD_MS);
  });
  element.addEventListener("pointermove", (event) => {
    if (timer && start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
      cancel();
    }
  });
  for (const name of ["pointerup", "pointercancel", "pointerleave"]) {
    element.addEventListener(name, cancel);
  }
  element.addEventListener("contextmenu", (event) => event.preventDefault()); // Android's long-press menu
  // Capture: runs before the element's own tap handler, so the tap after a hold does nothing.
  element.addEventListener(
    "click",
    (event) => {
      if (held) {
        held = false;
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true
  );
}

/**
 * One round chip on the head bar (GDA-120): Start (triangle), Stop (square) or Resume half (undo arrow). `go` is the solid dark look.
 * `onClick` null draws it greyed out and inert (aria-disabled). The chip always sits in the same 64px slot.
 */
function headChip(id, label, iconName, go, onClick) {
  const props = { class: (go ? "chip go" : "chip") + (onClick ? "" : " off"), id, "aria-label": label };
  if (onClick) {
    props.onclick = onClick;
  } else {
    props.disabled = true; // a real disabled button: it cannot be tapped or focused, and a screen reader says so
  }
  const chip = h("button", props, icon(iconName));
  chip.tapAction = onClick; // GDA-141: the clock beside it does the same thing
  return chip;
}

/**
 * The clock in the head bar (GDA-141). With a live chip beside it, a tap on the clock does exactly what the chip does (it is the
 * chip's own handler, so a double tap is guarded the same way). With no chip or a greyed one it is plain text and does nothing.
 * Its name is the chip's name, so a screen reader hears the same thing. drawClock only changes its text.
 */
function clockNode(clock, chip, over = false) {
  const action = chip && !chip.disabled ? chip.tapAction : null;
  return action
    ? h("button", { class: "clockBtn", id: "clock", "aria-label": chip.getAttribute("aria-label"), onclick: action }, clock)
    : h("b", { id: "clock" }, clock);
}

/** The inside of the slim score card (`withIds` false for the copy on Who scored?, so ids stay unique) (our logo and name, the score, their name and logo): the in-game card and Who scored?'s Goal list tab. */
function scoreCardParts(state, game, withIds = true) {
  const score = scoreOf(game);
  const team = state.teams.find((t) => t.id === (game.teamId ?? state.currentTeamId));
  const usName = team?.name ?? "Us";
  return [
    h("span", { class: "side l" }, teamLogo(usName, teamLogoOf(state, team)), h("span", { class: "tn" }, usName)),
    h("span", { class: "mid" }, h("span", { class: "tg", id: withIds ? "scoreUs" : undefined }, String(score.us)), h("span", { class: "dash", "aria-hidden": "true" }, "\u2013"), h("span", { class: "tg", id: withIds ? "scoreThem" : undefined }, String(score.them))),
    h("span", { class: "side r" }, h("span", { class: "tn" }, game.opposition), teamLogo(game.opposition, clubLogoFor(game.opposition))),
  ];
}

/**
 * The top of every half screen (GDA-120), as two rows. Row 1 is the hero band: back arrow, half label (plain text, a fixed 64px slot),
 * the clock (dead centre, never tappable), the chip's 64px slot, next arrow. Row 2 is the white 44px score card: our logo and name on the
 * left, the score in the middle, their name and logo on the right. With `tapScore` (a game that can take goals) the whole card is one
 * button that opens Who scored?. The same sizes in every stage, so nothing moves between them.
 * `chip` null leaves the slot empty (Full Time, or nothing to resume).
 */
function gameHead(state, actions, { label, clock, over = false, chip = null, nextGo = false, tapScore = true, showScore = true }) {
  const game = openGame(state);
  const score = scoreOf(game);
  const team = state.teams.find((t) => t.id === (game.teamId ?? state.currentTeamId));
  const usName = team?.name ?? "Us";
  const [back, next] = navArrows(state, actions, nextGo);
  const words = label.split(" ");
  const labelNode = h("h1", { class: "hl" }, words[0], " ", h("br"), words.slice(1).join(" ")); // the screen's heading, in two lines
  const clockEl = clockNode(clock, chip, over);
  if (chip?.holdAction) {
    // GDA-214: a 600 ms hold on the chip or the clock (when the clock is a button) opens the Restart sheet instead of a tap.
    makeHoldable(chip, chip.holdAction);
    if (clockEl.tagName === "BUTTON") {
      makeHoldable(clockEl, chip.holdAction);
    }
  }
  const band = h("div", { class: over ? "clk bar hb over" : "clk bar hb" }, back, labelNode, h("div", { class: "ck" }, clockEl), h("div", { class: "cs" }, chip), next);
  const parts = scoreCardParts(state, game);
  const card = tapScore && canAddGoal(game)
    ? h("button", { ...scoreFlashProps("scard"), id: "score", "aria-label": `${usName} ${score.us}, ${game.opposition} ${score.them}. Who scored?`, onclick: actions.openGoalDialog }, ...parts)
    : h("div", { ...scoreFlashProps("scard"), id: "score" }, ...parts);
  // GDA-144: Full Time shows the score once (the big one below), so it asks for no score row here.
  return showScore ? [band, card] : [band];
}

/**
 * A half that is In progress or Ended (GDA-95, GDA-120). In progress: the time is worked out from the saved start
 * time every time it is drawn; the Stop chip (End Half) is on the head bar. Ended: the clock is frozen at the saved end
 * time, there is no swap pill, nothing can be moved, and the chip is Resume half (only while the next half has not
 * started). The head bar and pitch are the same size in both states, so nothing jumps. The Stop chip is always
 * drawn, and drawClock turns it solid dark when time is up and fills in the swap pill, so nothing is rebuilt as the clock runs.
 */
function runningHalf(state, actions, half) {
  const game = openGame(state);
  const live = phaseOf(game, half) === IN_PROGRESS_PHASE;
  const view = halfLineUpView(game, state.players, half);
  const startedAt = half === 2 ? game.secondHalfStartedAt : game.firstHalfStartedAt;
  const endedAt = half === 2 ? game.secondHalfEndedAt : game.firstHalfEndedAt;
  const clock = clockText(startedAt, live ? Date.now() : endedAt, halfOf(game));
  const label = half === 2 ? "2nd Half" : "1st Half";
  let chip = null; // nothing to stop or resume: the slot stays, empty
  if (live) {
    // Stop = End Half (no confirmation; Resume half at Half Time is the way back). drawClock makes it solid dark when time is up.
    chip = headChip("endHalf", "End half", "stop", true, actions.endHalf);
  } else if (canResumeHalf(game, half)) {
    chip = headChip("resumeHalf", "Resume half", "play", false, actions.resumeHalf);
  }
  // GDA-214: holding the chip or the clock opens Restart half / Restart game (only while those are offered).
  if (chip && canUndoKickOff(game, half)) {
    chip.holdAction = actions.openRestartMenu;
  }
  return {
    fixed: true,
    noMove: true,
    nodes: [
      ...gameHead(state, actions, { label, clock, over: isTimeUp(startedAt, live ? Date.now() : endedAt, halfOf(game)), chip, nextGo: !live }),
      // GDA-125: no strip. The swap pill lives on the pitch and only while the half is running.
      h("div", { class: "lu" }, ...gameBody(view, state, game, actions, live)),
      bottomBar(state, actions), // empty unless there is an error message
      goalDialog(state, game, actions),
      noteSheet(state, game, actions),
      restartMenuSheet(state, actions),
      restartAskSheet(state, actions),
    ],
    after: () => {
      drawClock(state);
      drawPairLines(state);
    },
  };
}

/**
 * GDA-48: the pitch and bench of a running half, or (List view) the Interchange history in the pitch's place; the bench is hidden too (GDA-218).
 * The swap pill and Settings stay in their corners in both views, so Swap works in either; the view never changes by itself.
 */
function gameBody(view, state, game, actions, live) {
  const pill = live ? swapPill(game, state, actions) : null;
  if (!state.listView) {
    return pitchAndBench(view, state, live, view.bench.length > 6, true, false, pill, actions, viewSwitch(state, actions));
  }
  return [historyList(state, game, actions, pill)]; // GDA-218: no bench in List view (bench times keep counting underneath)
}

/** The 1st Half and 2nd Half screens: Not started, In progress or Ended, whichever the saved game says. */
function halfScreen(state, actions) {
  const half = screenHalf(state.screen);
  return phaseOf(openGame(state), half) === NOT_STARTED_PHASE ? notStartedHalf(state, actions, half) : runningHalf(state, actions, half);
}

/**
 * "Who scored?" (GDA-90/91, GDA-248): a full page over the screen it was opened from (a half, the 2nd half plan or Full Time), so
 * Back, a goal or Undo last goal simply close it and you are where you were. The Page pattern: hero band, round Back, centred
 * title. From the score card it has two tabs, "New goal" (always first) and "Goal list" (the slim score and the goals; a tap opens
 * the goal fix sheet). From Full Time's "Add goal" (`fromFullTime`) it has no tabs and no Undo last goal.
 */
function goalDialog(state, game, actions, fromFullTime = false) {
  if (!state.goalOpen || !(canAddGoal(game) || canCorrectFinished(game))) {
    return null;
  }
  const onList = !fromFullTime && state.goalDialogTab === "list";
  const head = h("div", { class: "hdr" }, h("button", { class: "back", id: "goalBack", "aria-label": "Back", onclick: actions.closeGoalDialog }, icon("back")), h("h1", {}, "Who scored?"));
  const tab = (id, which, text) =>
    h("button", { type: "button", class: "htab", id, role: "tab", "aria-selected": String(onList === (which === "list")), onclick: () => actions.setGoalDialogTab(which) }, text);
  const tabs = fromFullTime ? null : h("div", { class: "htabs", role: "tablist" }, tab("tabNewGoal", "new", "New goal"), tab("tabGoalListPage", "list", "Goal list"));
  return h(
    "div",
    { class: "scrim", id: "goalDialog" },
    h("div", { class: "sheet picker" }, head, tabs, onList ? goalListPane(state, game, actions) : newGamePane(state, game, actions, fromFullTime)),
    fromFullTime ? null : goalFixSheet(state, game, actions, canEditNotes(game) || canCorrectFinished(game))
  );
}

/** Who scored?, New goal tab: the player tiles with Own goal, the Opposition goal button and (from a game in play) Undo last goal. */
function newGamePane(state, game, actions, fromFullTime) {
  const players = scorerChoices(game, state.players, game.played);
  const undoLine = undoLineOf(game, (id) => state.players.find((p) => p.id === id)?.name);
  const tile = (player) =>
    h(
      "button",
      { class: "ptile", "data-here": player.id, "aria-label": player.name, onclick: () => actions.chooseScorer(player.id) },
      h("span", { class: "pav" }, avatar(player)),
      h("span", { class: "pnm" }, player.name)
    );
  const ownGoal = h(
    "button",
    { class: "ptile og", id: "ownGoal", onclick: () => actions.chooseScorer(null) },
    h("span", { class: "pav" }, h("span", { class: "av c3" }, "OG")),
    h("span", { class: "pnm" }, "Own goal")
  );
  return h(
    "div",
    { class: "gpane", role: fromFullTime ? undefined : "tabpanel" },
    h("div", { class: "pgrid" + (players.length >= 13 ? " cols4" : "") }, ...players.map(tile), ownGoal), // 13 or more players: 4 per row so 15 fit without scrolling (Ben, 2026-11-11)
    h("div", { class: "gagainst" }, h("button", { class: "btn pri", id: "goalThem", onclick: actions.goalAgainst }, "Opposition goal")),
    fromFullTime
      ? null
      : h(
          "div",
          { class: "pfoot" },
          h("button", { class: "btn undo2", id: "undoGoal", disabled: undoLine === null, onclick: actions.undoLastGoal }, "Undo last goal", undoLine ? h("small", { id: "undoLine" }, undoLine) : null)
        )
  );
}

/** Who scored?, Goal list tab: the slim score (not tappable) above the goals, oldest first. A tap on a goal opens the fix sheet. */
function goalListPane(state, game, actions) {
  const summary = summaryOf(game, state.players);
  const canChoose = canEditNotes(game) || canCorrectFinished(game);
  return h(
    "div",
    { class: "gpane", role: "tabpanel" },
    h("div", { class: "scard", id: "goalListScore" }, ...scoreCardParts(state, game, false)), // no ids: the game screen under this page owns #score, #scoreUs and #scoreThem
    h(
      "div",
      { class: "glist" },
      summary.goals.length === 0
        ? h("div", { class: "empty", id: "noGoals" }, "No goals yet")
        : h("div", { class: "card", id: "timeline" }, ...summary.goals.map((g) => goalRow(g, canChoose, actions, true)))
    )
  );
}

/**
 * The swap button (GDA-125, round 64px since GDA-164), inside the pitch's bottom-right corner, in the keeper's row. It does every job the old
 * swap strip did, at 64 x 64 and never changing size: counts down to the swap (the pill fades from white to pink), shows Swap
 * in the last 30 seconds, SWAP TIME, late, TIME, and Undo for UNDO_MS after a swap. Only drawn while a half runs.
 * drawSwapPill fills in the words each second. The button on top is there only when a tap does something
 * (Swap while a pair is planned, Undo after a swap), so with nothing planned a tap does nothing.
 */
function swapPill(game, state, actions) {
  const planned = hasPlan(game);
  const undo = !planned && state.undo && Date.now() < state.undo.until ? state.undo : null;
  return h(
    "span", // not a div: the pitch's last-of-type rules count its lines (divs) only
    { class: undo ? "pill undo" : "pill next", id: "swapPill" },
    undo ? null : pillRing(),
    undo ? h("div", { class: "ptx" }, h("div", { class: "pu" }, icon("undo"), "Undo")) : h("div", { class: "ptx", id: "pillText" }),
    undo
      ? h("button", { class: "pillTap", id: "undo", "aria-label": "Undo the swap", onclick: actions.undo })
      : planned ? h("button", { class: "pillTap", id: "swap", "aria-label": "Swap", onclick: actions.swap }) : null
  );
}

/**
 * The ring round the swap pill (Ben, 2026-11-14): works like the ring round a bench circle. It fills clockwise
 * from the top as the longest-waiting bench player's time runs towards the rotation length, is full when the swap
 * is due, and turns red once it is late. It sits just inside the pill's edge, so the pill never changes size.
 * drawSwapPill sets the fill. The path is measured as 100 long (pathLength), so the fill is a plain percentage.
 */
function pillRing() {
  const w = 3; // stroke width; the path runs down the middle of it
  const [W, H] = [64, 64]; // the button's fixed size (--s64 x --s64): a circle (GDA-164)
  const r = H / 2 - w / 2;
  const [l, t, rt, b] = [w / 2, w / 2, W - w / 2, H - w / 2];
  const d =
    `M ${W / 2} ${t} H ${rt - r} A ${r} ${r} 0 0 1 ${rt - r} ${b} H ${l + r} A ${r} ${r} 0 0 1 ${l + r} ${t} Z`;
  const holder = document.createElement("div");
  holder.innerHTML =
    `<svg class="pr" viewBox="0 0 ${W} ${H}" aria-hidden="true">` +
    `<path class="r0" d="${d}" stroke-width="${w}" pathLength="100"></path>` +
    `<path class="r1" d="${d}" stroke-width="${w}" pathLength="100" stroke-dasharray="0 100"></path></svg>`;
  return holder.firstChild;
}

let lastActions = null;

/** How far a planned-pair line or cross keeps from the swap pill (GDA-125). */
const PILL_CLEAR = 4;

/**
 * The parts of the line `cut` that lie outside `box` (grown by `margin`): none, one or two pieces. Lets a planned-pair
 * line run "behind" the swap pill without ever touching it. Plain rectangle clipping along the line.
 */
function outsideBox(cut, box, margin) {
  const left = box.left - margin, right = box.right + margin, top = box.top - margin, bottom = box.bottom + margin;
  const dx = cut.x2 - cut.x1, dy = cut.y2 - cut.y1;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, cut.x1 - left], [dx, right - cut.x1], [-dy, cut.y1 - top], [dy, bottom - cut.y1]]) {
    if (p === 0) {
      if (q < 0) return [cut]; // parallel to this side and outside it: never inside
    } else if (p < 0) {
      t0 = Math.max(t0, q / p);
    } else {
      t1 = Math.min(t1, q / p);
    }
  }
  if (t0 >= t1) return [cut]; // misses the box
  const piece = (from, to) => ({ x1: cut.x1 + dx * from, y1: cut.y1 + dy * from, x2: cut.x1 + dx * to, y2: cut.y1 + dy * to });
  const parts = [];
  if (t0 > 0) parts.push(piece(0, t0));
  if (t1 < 1) parts.push(piece(t1, 1));
  return parts;
}

/**
 * Draws a dotted line for each planned pair, from the bench circle to the field player
 * (or empty position), with a cross where the line leaves the bench (GDA-80: the lines are
 * back, next to the OFF and ON tags). Worked out from where the circles really are, so it
 * follows a pair when its child moves position. Called after every draw and on resize.
 * The line look is the same as the drag line (see .dl in style.css).
 */
export function drawPairLines(state, actions = lastActions) {
  const area = document.querySelector(".lu");
  const game = openGame(state);
  area?.querySelectorAll(".pl, .px").forEach((old) => old.remove());
  if (!area || !game || !isLiveView(state) || !hasPlan(game) || state.listView) {
    return; // GDA-48: in List view there is no pitch to draw lines on
  }
  const box = area.getBoundingClientRect();
  const centre = (slot) => {
    const c = slot.querySelector(".ci").getBoundingClientRect();
    return { x: c.left + c.width / 2 - box.left, y: c.top + c.height / 2 - box.top };
  };
  const edge = (area.querySelector(".row.live")?.getBoundingClientRect().top ?? box.bottom) - box.top;
  // GDA-125: the swap pill's box (with a small margin), so a line never runs over it and a cross never sits on it.
  const pillRaw = area.querySelector("#swapPill")?.getBoundingClientRect();
  const pill = pillRaw
    ? { left: pillRaw.left - box.left, right: pillRaw.right - box.left, top: pillRaw.top - box.top, bottom: pillRaw.bottom - box.top }
    : null;
  // GDA-120: the same keep-clear for the Settings button in the bottom-left corner.
  const cogRaw = area.querySelector("#cog")?.getBoundingClientRect();
  const cog = cogRaw
    ? { left: cogRaw.left - box.left, right: cogRaw.right - box.left, top: cogRaw.top - box.top, bottom: cogRaw.bottom - box.top }
    : null;
  let lines = "";
  const crosses = h("div", { class: "px" });
  // GDA-266: bench pairs (from the bench circle) and field moves (from the mover on the pitch); a field line's cross sits at its middle.
  const items = [...pairsOf(game).map((pair) => ({ ...pair, bench: true })), ...movesOf(game).map((move) => ({ ...move, bench: false }))];
  for (const pair of items) {
    const from = area.querySelector(pair.bench ? `.row.live [data-player="${pair.benchId}"]` : `.pitch [data-player="${pair.playerId}"]`);
    if (!from) {
      continue;
    }
    const to = area.querySelector(pair.fieldId !== null ? `.pitch [data-player="${pair.fieldId}"]` : `.pitch [data-place="${pair.place}"]`);
    const a = centre(from);
    const b = to ? centre(to) : null;
    if (b) {
      // The line stops at the edge of each circle, not over the initials or photo.
      const radius = (slot) => slot.querySelector(".av").getBoundingClientRect().width / 2 + 2;
      const cut = trimmedLine(a, b, radius(from), radius(to));
      if (cut) {
        const clearOfPill = pill ? outsideBox(cut, pill, PILL_CLEAR) : [cut];
        for (const part of cog ? clearOfPill.flatMap((piece) => outsideBox(piece, cog, PILL_CLEAR)) : clearOfPill) {
          lines += `<line class="dl plan" x1="${part.x1}" y1="${part.y1}" x2="${part.x2}" y2="${part.y2}" stroke-dasharray="2 6"></line>`;
        }
      }
    }
    const along = !pair.bench || !b || b.y === a.y ? 0.5 : (edge - a.y) / (b.y - a.y);
    const y = pair.bench || !b ? edge - 14 : a.y + (b.y - a.y) * along - 14;
    let x = Math.max(22, Math.min(box.width - 22, b ? a.x + (b.x - a.x) * along : a.x));
    // The cross is 44px wide to tap; if that would touch the pill it moves to just left of it.
    if (pill && y + 22 > pill.top - PILL_CLEAR && x + 22 > pill.left - PILL_CLEAR && x - 22 < pill.right + PILL_CLEAR) {
      x = pill.left - PILL_CLEAR - 22;
    }
    // The same for the Settings button: the cross moves to just right of it.
    if (cog && y + 22 > cog.top - PILL_CLEAR && x + 22 > cog.left - PILL_CLEAR && x - 22 < cog.right + PILL_CLEAR) {
      x = cog.right + PILL_CLEAR + 22;
    }
    crosses.append(
      h("button", { class: "xx", "aria-label": "Remove pair", style: `left:${x}px;top:${y}px`, onclick: () => (pair.bench ? actions.unpair(pair.benchId) : actions.unmove(pair.playerId)) }, h("span", {}, "\u00d7"))
    );
  }
  // Parsed as HTML so the browser puts the SVG parts in the right namespace.
  const holder = document.createElement("div");
  holder.innerHTML = `<svg class="pl">${lines}</svg>`;
  area.append(holder.firstChild, crosses);
}

/** Moves the clock, the swap pill and the End Half colour on, without redrawing the screen. Safe at any moment. */
export function drawClock(state) {
  if (state.screen === "interchange") {
    drawTally(state);
    return;
  }
  const game = openGame(state);
  const clock = document.getElementById("clock");
  if (isLiveViewOf(state, game) && clock) {
    const now = Date.now();
    clock.textContent = clockText(startedAtOf(game), now, halfOf(game));
    const timeUp = isTimeUp(startedAtOf(game), now, halfOf(game));
    clock.closest(".clk")?.classList.toggle("over", timeUp); // marks time up; no look of its own (GDA-154: the pink head bar was removed)
    clock.classList.toggle("pulse", timeUp); // GDA-182: only the clock numbers pulse pink, and only while the half is running (drawClock runs only on a live half)
    // GDA-150: the pill is drawn first and each part on its own, so a problem in one can never leave the pill without its time.
    try { drawSwapPill(game, state.players, now, timeUp); } catch (error) { console.error("swap pill", error); }
    try { drawBenchTimers(game, now); } catch (error) { console.error("bench timers", error); }
    if (state.listView) { try { drawTally(state); } catch (error) { console.error("tally", error); } } // GDA-48: bench time keeps counting in List view
    // The pill never changes size, so the pair lines never need redrawing here.
  } else if (screenHalf(state.screen) === 2 && game && game.state === FIRST_HALF && typeof game.firstHalfStartedAt === "number" && typeof game.firstHalfEndedAt !== "number") {
    // GDA-107: the 2nd Half plan while the 1st half runs: only the bench rings and tags move (text and ring length, no redraw). (GDA-120: this screen now shows a 0:00 clock on the band, so this no longer depends on there being no clock.)
    drawBenchTimers(game, Date.now());
    if (state.listView) { try { drawTally(state); } catch (error) { console.error("tally", error); } }
  }
}

/**
 * Fills the swap pill (GDA-104, GDA-125): "SWAP IN / 3:20" counting down with the lilac fill draining and the ring
 * filling, "SWAP DUE / 0:00" when due, "SWAP DUE / +1:10" once overdue (full strong pink, white words, from then on:
 * no red, no change to light pink; GDA-160), and "TIME" when the half length is reached. While "Undo" is showing the pill is left alone. Time only, no
 * names. The words carry the message, not colour alone. The pill never changes size, so the pitch never moves.
 */
const PILL_FADE_SECONDS = 15; // GDA-247: the pill stays white until this many seconds before Swap Time, then fades to full pink at 0:00
const PILL_WHITE_FROM = 0.80; // how far that fade must have gone (0 to 1) before the pill text turns white (about 0:03)
/** GDA-247: a bench time tag follows the pill: white until PILL_FADE_SECONDS before the player's wait ends, then fades to full pink (0 to 1). */
function tagFade(seconds, rotation) {
  return Math.min(1, Math.max(0, 1 - (rotation - seconds) / PILL_FADE_SECONDS));
}
function drawSwapPill(game, squad, now, timeUp) {
  const pill = document.getElementById("swapPill");
  if (!pill || pill.classList.contains("undo")) {
    return;
  }
  const message = swapMessage(game, squad, now); // GDA-150: still counts when the half is over time (the clock and the solid Stop chip say time is up)
  // [text, size] pairs: sm = 12px words on top, lg = 20px time below. Always that way round, so the time is
  // always the biggest thing and never swaps places (Ben, 2026-11-14).
  let lines;
  let look;
  let fade = 1; // GDA-140: 0 = white (more than 15 s to go) to 1 = pink (Swap Time and later)
  let ring = 0; // how full the ring is, 0 to 1
  if (!message) {
    lines = [["TIME", "lg"]];
    look = "timeup";
  } else if (message.phase === "none") {
    // GDA-242 (Ben, 2026-12-04): nobody on the bench, so nobody to swap: the pill stays, greyed out, "SWAP" only. No countdown, fill or ring.
    // GDA-266: with a field move planned it is the normal white pill, SWAP only, tappable ("only": no ring).
    lines = [["SWAP", "md"]];
    look = hasPlan(game) ? "only" : "off";
    fade = 0; // white pill with dark words, never pink
  } else if (message.phase === "next" || message.phase === "warn") {
    lines = [["SWAP", "sm"], [formatMinSec(message.countdown), "md"]]; // GDA-164: round 64px button, short words
    look = message.phase;
    ring = 1 - message.countdown / rotationSecondsOf(game);
    fade = Math.max(0, 1 - message.countdown / PILL_FADE_SECONDS); // GDA-247: white until 15 s out, full pink at 0:00
  } else {
    // GDA-160: the same two words from due onwards; "+1:10" shows how long overdue. The look stays full pink with white words.
    lines = [["DUE", "sm"], [message.late > 0 ? `+${formatMinSec(message.late)}` : "0:00", "md"]];
    look = message.late > 0 ? "late" : "swap";
    ring = 1;
  }
  const key = lines.map((line) => line.join(":")).join("|");
  const text = document.getElementById("pillText");
  if (text.dataset.key !== key) {
    text.dataset.key = key;
    text.replaceChildren(...lines.map(([words, size]) => h("div", { class: size }, words)));
    const tap = pill.querySelector(".pillTap");
    if (tap && tap.id === "swap") {
      tap.setAttribute("aria-label", "Swap, " + lines.map((line) => line[0]).join(" "));
    }
  }
  // GDA-140: the words and time go white from the point where the pink is dark enough for white to read (3:1 or better); dark before, so never white on white.
  pill.className = "pill " + look + (look !== "timeup" && fade >= PILL_WHITE_FROM ? " white" : "");
  pill.querySelector(".pr .r1")?.setAttribute("stroke-dasharray", `${(Math.max(0, Math.min(1, ring)) * 100).toFixed(1)} 100`);
  pill.style.setProperty("--pill-fade", Math.max(0, Math.min(1, fade)).toFixed(3)); // the CSS mixes white to pink by this much
}

/**
 * GDA-160: a bench circle's ring and time tag follow the swap pill's timing, for that player's own wait (white until 15 s before it ends, GDA-247)
 * (--wait-fade, 0 to 1, for the tag only; the ring is always full pink since GDA-247). Once the wait reaches the white-words point
 * the tag's words go white, as the pill's do. Full pink and white words stay for as long as the player is overdue.
 */
function setWaitFade(slot, seconds, rotation) {
  const fade = tagFade(seconds, rotation);
  slot.style.setProperty("--wait-fade", fade.toFixed(3));
  slot.classList.toggle("wh", fade >= PILL_WHITE_FROM);
}

/** Sets each bench circle's time and ring from the saved times. Same path as the clock, so a lock or reload cannot skew it. */
function drawBenchTimers(game, now) {
  const rotation = rotationSecondsOf(game); // Read every tick, so a changed length shows at once.
  for (const slot of document.querySelectorAll(".row.live .slot[data-bench], .row.live .slot[data-plan-bench]")) {
    if (!slot.querySelector(".tm")) continue; // a plan circle with no spell running: empty ring, no tag
    const seconds = benchSeconds(game, slot.dataset.bench ?? slot.dataset.planBench, now);
    slot.querySelector(".tm").textContent = benchTimerText(seconds);
    const arc = slot.querySelector(".r1");
    const length = Number(arc.getAttribute("data-len"));
    arc.setAttribute("stroke-dasharray", `${(ringFraction(seconds, rotation) * length).toFixed(1)} ${length.toFixed(1)}`);
    setWaitFade(slot, seconds, rotation);
  }
}

/** "End the game?" (GDA-99): asked before End game and save, so a stray tap cannot close the game. */
function fullTimeSheet(actions) {
  return h(
    "div",
    { class: "scrim", id: "fullTimeConfirm" },
    h(
      "div",
      { class: "sheet" },
      h("h2", {}, "End the game?"),
      h("p", {}, "It can't be restarted. Goals can still be edited."),
      h("button", { class: "btn pri", id: "confirmFullTime", onclick: actions.fullTime }, "End game and save"),
      h("button", { class: "btn", id: "cancelFullTime", onclick: actions.cancelFullTime }, "Cancel")
    )
  );
}

/** GDA-166: the score panel: our logo above our name (left), the score (middle), their logo above their name (right). */
function scorePanel(ourName, ourLogo, theirName, score) {
  const side = (name, logo) => h("div", { class: "pt2" }, teamLogo(name, logo), h("div", { class: "ptn" }, name));
  return h("div", { class: "card pb", id: "scorePanel" }, side(ourName, ourLogo), h("div", { class: "pm", id: "finalScore" }, `${score.us} - ${score.them}`), side(theirName, clubLogoFor(theirName)));
}

/**
 * The Full Time page (GDA-108, GDA-82): score, goal timeline, coach's notes and Player of the day, in that order.
 * Empty sections are hidden, except the Player of the day row while it can still be chosen (it is the way in).
 * `canChoose` is true before End game and save; a finished game shows the page locked (no row if nobody was chosen).
 * Used by the Full Time screen and a finished game opened from Home.
 */
function summaryBody(state, game, actions, { canChoose, canAdd = false }) {
  const team = state.teams.find((t) => t.id === (game.teamId ?? state.currentTeamId));
  const ourName = team?.name ?? "Our team";
  const summary = summaryOf(game, state.players);
  const potdPlayer = potdOf(game) === null ? null : state.players.find((p) => p.id === potdOf(game)) ?? null;
  const potdRow = canChoose
    ? h("button", { class: "setrow rowbtn card", id: "potdRow", onclick: actions.openPotdPicker }, h("span", { class: "podlabel" }, podStar(), "Player of the day"), h("span", { class: "ro", id: "potdValue" }, potdPlayer ? h("span", { class: "mini" }, avatar(potdPlayer)) : null, summary.potd ? h("b", {}, summary.potd) : "Choose", " \u203a"))
    : summary.potd
      ? h("div", { class: "setrow card", id: "potdRow" }, h("span", { class: "podlabel" }, podStar(), "Player of the day"), h("span", { class: "ro", id: "potdValue" }, potdPlayer ? h("span", { class: "mini" }, avatar(potdPlayer)) : null, h("b", {}, summary.potd)))
      : null;
  return [
    scorePanel(ourName, teamLogoOf(state, team), game.opposition, summary.score),
    goalsCard(state, game, actions, summary, { canChoose, canAdd }),
    summary.notes.length > 0 ? h("div", { class: "card nt", id: "notesCard" }, ...summary.notes.map((n) => h("div", {}, h("b", {}, n.name), " ", n.text))) : null,
    potdRow,
    setCard(interchangeRow(actions)),
    goalFixSheet(state, game, actions, canChoose),
  ];
}

/** One row of the Goal list (oldest first; ours left, theirs right and grey). A tap opens the goal fix sheet when `canChoose`. */
function goalRow(g, canChoose, actions, dashIfNoTime) {
  return h(
    canChoose ? "button" : "div",
    { class: g.side === US ? "tl" : "tl them", ...(canChoose ? { type: "button", "data-goal": g.id, onclick: () => actions.openGoalFix(g.id) } : {}) },
    h("span", { class: "t" }, g.when === "" && dashIfNoTime ? "\u2013" : g.when), // GDA-245: a goal with no time shows a dash
    h("span", { class: "ball" }, icon("ball")),
    h("span", { class: g.side === US ? "" : "ro" }, g.who)
  );
}

/**
 * GDA-245: Full Time's goals card (before and after saving): tabs "Scorers | Goal list", always opening on Scorers (the choice is
 * not saved). Scorers is read only; Goal list is the chronological list (tap a goal to fix it) with "Add goal" at the bottom.
 */
function goalsCard(state, game, actions, summary, { canChoose, canAdd }) {
  const onList = state.goalsTab === "list";
  const tab = (id, which, text) =>
    h("button", { type: "button", class: "htab", id, role: "tab", "aria-selected": String(onList === (which === "list")), onclick: () => actions.setGoalsTab(which) }, text);
  const noGoals = h("div", { class: "empty", id: "noGoals" }, "No goals yet");
  const lines = scorersOf(game, (id) => state.players.find((p) => p.id === id)?.name ?? null);
  const scorerLine = (line) => {
    const balls = h("span", { class: "sbl" }, ...Array.from({ length: line.count }, () => h("span", { class: "ball" }, icon("ball"))));
    const times = line.times.length > 0 ? h("span", { class: "stm" }, ...line.times.map((t) => h("span", {}, `${t.half} ${t.minutes.join(" ")}`))) : null;
    const name = h("span", {}, line.who);
    // The opposition line mirrors the Goal list: times, balls, then the name (right-aligned, muted).
    return line.side === US
      ? h("div", { class: "sc", "data-scorer": line.key }, h("span", { class: "snm" }, name, balls), times)
      : h("div", { class: "sc them", "data-scorer": line.key }, times, h("span", { class: "snm" }, balls, name));
  };
  return h(
    "div",
    { class: "card", id: "goalsCard" },
    h("div", { class: "htabs", role: "tablist" }, tab("tabScorers", "scorers", "Scorers"), tab("tabGoalList", "list", "Goal list")),
    onList
      ? h(
          "div",
          { id: "timeline", role: "tabpanel" },
          summary.goals.length === 0 ? noGoals : null,
          ...summary.goals.map((g) => goalRow(g, canChoose, actions, true)),
          canAdd ? h("button", { class: "elink", type: "button", id: "addGoal", onclick: actions.openAddGoal }, "Add goal") : null
        )
      : h("div", { id: "scorers", role: "tabpanel" }, lines.length === 0 ? noGoals : null, ...lines.map(scorerLine))
  );
}

/**
 * GDA-94: the change/remove pop-up for one goal tapped in the Summary's timeline, and its "Remove this goal?" confirm.
 * Our goal: the "Who scored?" tiles (current scorer ticked), Own goal, and Remove this goal. Opposition goal: Remove only.
 * Shown only while the game can still be corrected (before End game and save).
 */
function goalFixSheet(state, game, actions, canChoose) {
  const nameOf = (id) => state.players.find((p) => p.id === id)?.name ?? null;
  const fix = canChoose ? goalFixOf(game, state.goalFixId ?? state.goalRemoveAsk, nameOf) : null;
  if (!fix) {
    return null;
  }
  const remove = h("button", { class: "btn redtext", id: "removeGoal", onclick: actions.askRemoveGoal }, "Remove this goal");
  if (state.goalRemoveAsk !== null) {
    return h(
      "div",
      { class: "scrim", id: "removeGoalConfirm" },
      h(
        "div",
        { class: "sheet" },
        h("h2", {}, "Remove this goal?"),
        h("p", {}, `${fix.title}. The score goes to ${fix.scoreAfter}.`),
        h("button", { class: "btn del", id: "confirmRemoveGoal", onclick: actions.confirmRemoveGoal }, "Remove goal"),
        h("button", { class: "btn", id: "cancelRemoveGoal", onclick: actions.cancelRemoveGoal }, "Cancel")
      )
    );
  }
  if (fix.side !== US) {
    return h(
      "div",
      { class: "scrim", id: "goalFix" },
      h("div", { class: "sheet" }, h("div", { class: "phead" }, h("h2", {}, fix.title), h("button", { class: "pkx", id: "pickerX", "aria-label": "Close", onclick: actions.closeGoalFix }, "\u00d7")), remove)
    );
  }
  const players = scorerChoices(game, state.players, game.played);
  const ownGoal = h(
    "button",
    { class: "ptile og" + (fix.scorerId === null ? " here" : ""), id: "ownGoal", onclick: () => actions.changeGoalScorer(null) },
    h("span", { class: "pav" }, h("span", { class: "av c3" }, "OG")),
    h("span", { class: "pnm" }, "Own goal"),
    fix.scorerId === null ? h("span", { class: "pchk" }, "\u2713") : null
  );
  return playerPicker({
    id: "goalFix",
    columns: players.length >= 13 ? 4 : 3,
    title: fix.title,
    players,
    selected: new Set(),
    multi: false,
    chosen: fix.scorerId,
    onToggle: actions.changeGoalScorer,
    onCancel: actions.closeGoalFix,
    gridTail: ownGoal,
    footer: h("div", { class: "pfoot" }, remove),
  });
}

/** GDA-166: the Full Time header: Back at the left, one centred title with the stopwatch before it, the Close game X (if any) at the right. */
function fullTimeHead(state, actions) {
  const [back, next] = navArrows(state, actions);
  const right = state.viewId ? next : h("div", { class: "hslot" }); // an empty slot keeps the title centred
  return h("div", { class: "clk bar hb ft" }, back, h("h1", { class: "ftt" }, icon("stopwatch"), "Full Time"), right);
}

/**
 * Full Time (GDA-50, GDA-95, GDA-108): reached with \u203a from the 2nd Half (GDA-264: at any time in it). It IS the Summary page, plus
 * End game and save, which stores the record and closes the game for good (a disabled button until the 2nd half has ended, GDA-264). \u2039 only goes back to the 2nd Half (Ended),
 * where Resume half is still there for a last goal. A finished game opened from Home shows it locked.
 */
function fullTimeScreen(state, actions) {
  const game = openGame(state);
  const open = !state.viewId;
  const corrects = Boolean(state.viewId) && canCorrectFinished(game); // GDA-155: a finished game can still be corrected
  return {
    nodes: [
      fullTimeHead(state, actions),
      h(
        "div",
        { class: "body" },
        state.justSaved ? h("p", { class: "hint", id: "gameSaved", role: "status" }, "Game saved") : null, // GDA-186: only straight after saving
        ...summaryBody(state, game, actions, { canChoose: open ? canEditNotes(game) : corrects, canAdd: open ? canAddGoal(game) : corrects }),
        problemLine(state.problem),
        h("div", { class: "endrow" }, open ? h("button", { class: "btn pri", id: "fullTime", disabled: !canEndGame(game), onclick: actions.askFullTime }, "End game and save") : h("button", { class: "btn", id: "closeGameBottom", onclick: actions.closeGame }, "Close game")),
        // GDA-251: Archive game is a Destructive entry (red text, last, gap above), only where canArchiveGame allows.
        canArchiveGame(game) ? h("button", { class: "btn redtext gapbig", id: "archiveGame", onclick: () => actions.askArchive(game.id) }, "Archive game") : null
      ),
      state.archiveId ? archiveSheet(state, actions) : null,
      state.fullTimeAsk ? fullTimeSheet(actions) : null,
      open || corrects ? potdPicker(state, game, actions) : null,
      open || corrects ? goalDialog(state, game, actions, true) : null,
    ],
  };
}

/** One player name with its arrow, for an Interchange history row. */
function moveBit(kind, name) {
  return h("span", { class: "mv" }, h("span", { class: "ar " + (kind === "off" ? "off" : "on"), role: "img", "aria-label": kind }, icon(kind === "off" ? "arrowDown" : "arrowUp")), name);
}

/** A bench time in its pill: lilac once above 0:00, plain muted at 0:00 (GDA-135). The text is the same either way. */
function benchPill(seconds) {
  return h("span", { class: "bt" + (seconds > 0 ? " on" : "") }, benchTimerText(seconds));
}

const TALLY_HEADINGS = { name: "Name", rotations: "Rotations", seconds: "Bench time" };

/**
 * The bench time table (it sorts by heading) and the swaps, oldest first: the two parts of Interchange history (GDA-121).
 * Shared by that screen and by the game's List view (GDA-48). Read only: it reads the saved swaps and changes nothing.
 */
function tallyAndSwaps(state, game, actions) {
  const events = state.interchange?.events ?? [];
  const nameOf = (id) => state.players.find((p) => p.id === id)?.name ?? "Player";
  const sort = state.tallySort;
  const rows = sortTally(tallyRows(game, events, state.players, Date.now()), sort.column, sort.descending);
  const heading = (column) => {
    const sorted = sort.column === column;
    return h(
      "th",
      { class: column === "name" ? "" : "n", scope: "col", ...(sorted ? { "aria-sort": sort.descending ? "descending" : "ascending" } : {}) },
      h("button", { type: "button", class: "sorter", "data-col": column, onclick: () => actions.sortTally(column) }, TALLY_HEADINGS[column], h("span", { class: "so", "aria-hidden": "true" }, sorted ? (sort.descending ? "\u25bc" : "\u25b2") : ""))
    );
  };
  const table = h(
    "table",
    { class: "tally", id: "tally" },
    h("thead", {}, h("tr", {}, ...TALLY_COLUMNS.map(heading))),
    h("tbody", {}, ...rows.map((r) => h("tr", { "data-id": String(r.id), "data-open": String(r.id) }, h("td", {}, r.name), h("td", { class: "n" }, String(r.rotations)), h("td", { class: "n", "data-sec": "1" }, benchPill(r.seconds)))))
  );
  const swaps = interchangeRows(game, events);
  const list = swaps.length === 0
    ? h("div", { class: "empty", id: "noSwaps" }, "No swaps yet")
    : h(
        "div",
        { id: "swapList" },
        h("div", { class: "colh tl" }, h("span", { class: "t" }), h("span", {}, "Off \u203a On")),
        ...swaps.map((row) =>
          h("div", { class: "tl swapRow" }, h("span", { class: "t" }, row.when), h("span", { class: "pairs" }, ...row.pairs.map((pair) => h("span", { class: "pair" }, pair.off !== null ? moveBit("off", nameOf(pair.off)) : null, pair.off !== null && pair.on !== null ? " \u203a " : null, pair.on !== null ? moveBit("on", nameOf(pair.on)) : null))))
        )
      );
  return [table, list];
}

/** Interchange history (GDA-121): opened from the Game details sheet or the Summary page. */
function interchangeScreen(state, actions) {
  const game = openGame(state);
  const [table, list] = tallyAndSwaps(state, game, actions);
  return {
    nodes: [
      header("Interchange history", actions.closeInterchange),
      h("div", { class: "body" }, h("div", { class: "card" }, h("div", { class: "hd" }, "Bench time"), table), h("div", { class: "card" }, h("div", { class: "hd" }, "Swaps"), list)),
    ],
  };
}

/**
 * GDA-48: the Pitch / List switch, a 44px round icon button in the top right corner of the pitch (and of the List, so it stays put).
 * The icon shows the view it switches to. Switching only changes what is drawn; nothing is saved or moved.
 */
function viewSwitch(state, actions) {
  const toList = !state.listView;
  return h("button", { type: "button", class: "vsw", id: "viewSwitch", "aria-label": toList ? "Show the list" : "Show the pitch", onclick: actions.toggleView }, icon(toList ? "list" : "pitch"));
}

/**
 * The box that takes the pitch's place in List view: a header line (caption on the left, the switch on the right), then a
 * scrolling area. Settings (and in a running game the swap pill) stay in their corners, so the screen's other parts do not move.
 */
function listBox(state, actions, caption, content, pill = null, tabs = null) {
  // GDA-213: in a game the header holds the two tabs; the caption (the season caption) then sits at the top of the scrolling area.
  const head = tabs ? [tabs, viewSwitch(state, actions)] : [h("span", { class: "lvcap", id: "listCaption" }, ...[].concat(caption)), viewSwitch(state, actions)];
  const top = tabs && caption ? [h("div", { class: "lvcap lvtop", id: "listCaption" }, ...[].concat(caption))] : [];
  return h(
    "div",
    { class: "listbox" + (pill ? " pilled" : "") },
    h("div", { class: "lvhead" }, ...head),
    h("div", { class: "lvscroll", id: "listScroll" }, ...top, ...[].concat(content)),
    pill
  );
}

/** GDA-213: the Today / Season tabs in a game's List view (the Results / Players tab look). Opens on Interchange history. */
function listTabs(state, actions) {
  const onSeason = state.listTab === "season";
  const tab = (id, which, text) =>
    h("button", { type: "button", class: "htab", id, role: "tab", "aria-selected": String(onSeason === (which === "season")), onclick: () => actions.setListTab(which) }, text);
  return h("div", { class: "htabs", role: "tablist" }, tab("tabGame", "game", LIST_TAB_LABELS.game), tab("tabSeason", "season", LIST_TAB_LABELS.season));
}
const LIST_TAB_LABELS = { game: "Today", season: "Season" };

/** List view in a running game: the existing Interchange history (GDA-121) in the pitch's place. */
function historyList(state, game, actions, pill) {
  const tabs = listTabs(state, actions);
  if (state.listTab === "season") {
    return seasonList(state, game, actions, { tabs, pill }); // GDA-213: the same list the 1st half's line-up shows
  }
  const [table, list] = tallyAndSwaps(state, game, actions);
  return listBox(state, actions, null, [table, h("div", { class: "lvsub" }, "Swaps"), list], pill, tabs);
}

const AREA_HEADINGS = { name: "Name", Goal: "Keeper", Defence: "Defence", Midfield: "Midfield", Attack: "Attack", potd: "Player of the day" }; // the POD column's heading is the star (podStar), labelled with these words (GDA-264)

/**
 * List view before kick-off (GDA-48): every player with the share of minutes they played in each area (GDA-173 works the
 * numbers out), A to Z until a heading is tapped. A dash and no level column for no minutes played; nobody coloured or ranked.
 */
function seasonList(state, game, actions, { tabs = null, pill = null } = {}) {
  const totals = seasonTotals({ games: state.games, players: state.players, eventsByGame: state.seasonEvents ?? {} });
  const sort = state.seasonSort;
  const { here, absent } = listRows(state.players, totals.players, game.absent ?? [], sort);
  const caption = LIST_CAPTION; // GDA-250: minutes is the only measure, so the caption is plain text (no select)
  if (totals.gamesCounted === 0) {
    return listBox(state, actions, caption, h("div", { class: "empty", id: "noSeason" }, "No saved games yet.", h("br"), "This fills in when a game is saved at Full Time."), pill, tabs);
  }
  const heading = (column) => {
    const sorted = sort.column === column;
    return h(
      "th",
      { scope: "col", ...(column === "potd" ? { class: "potdcol" } : {}), ...(sorted ? { "aria-sort": sort.descending ? "descending" : "ascending" } : {}) },
      h("button", { type: "button", class: "sorter", "data-col": column, ...(column === "potd" ? { "aria-label": "Player of the day" } : {}), onclick: () => actions.sortSeason(column) }, column === "potd" ? podStar() : AREA_HEADINGS[column], h("span", { class: "so", "aria-hidden": "true" }, sorted ? (sort.descending ? "\u25bc" : "\u25b2") : ""))
    );
  };
  // GDA-218: one level column and, after it, the % (same l0..l3 look as the line-up chart); a dash has no column
  const cell = (percent, level) =>
    h("td", {}, percent === null ? h("div", { class: "pc" }, h("span", { class: "pp" }, "\u2013")) /* GDA-264: the dash in the same fixed-height box as a bar, so every row's text sits on the same line */ : h("div", { class: "pc" },h("span", { class: "lv", "aria-hidden": "true" }, h("i", { class: `l${level}` })), h("span", { class: "pp" }, `${percent}%`)));
  const row = (r) => h("tr", { "data-id": String(r.id), "data-open": String(r.id) }, h("td", { class: "who" }, r.name), ...AREAS.map((area) => cell(r.percent[area], r.level[area])), h("td", { class: "potdn" }, String(r.potd)));
  const table = h(
    "table",
    { class: "season", id: "seasonTable" },
    h("thead", {}, h("tr", {}, ...LIST_COLUMNS.map(heading))),
    h("tbody", {}, ...here.map(row)),
    absent.length > 0 ? h("tbody", {}, h("tr", { class: "sep" }, h("td", { colspan: "6" }, "ABSENT")), ...absent.map(row)) : null
  );
  return listBox(state, actions, caption, table, pill, tabs);
}

/** GDA-121: while the game runs the tally keeps counting: the bench time cells change their text only, nothing is redrawn or re-sorted. */
function drawTally(state) {
  const game = openGame(state);
  if (!game) {
    return;
  }
  const now = Date.now();
  for (const row of tallyRows(game, state.interchange?.events ?? [], state.players, now)) {
    const cell = document.querySelector(`#tally tr[data-id="${row.id}"] td[data-sec]`);
    if (cell && cell.textContent !== benchTimerText(row.seconds)) {
      cell.replaceChildren(benchPill(row.seconds));
    }
  }
}

/**
 * The Player of the Day list (GDA-174, GDA-175): a sheet like the player profile (same close options: X, swipe down, grey background).
 * One row per player here: picture, name, season count just after the name, tick on today's pick. Tap a heading to sort (GDA-174). Tap a name to pick (replaces any
 * earlier pick) and close; tap the ticked name to clear. The count is saved games only, so today never adds to it.
 */
function potdHeadings(state, actions) {
  const sort = state.potdSort;
  const heading = (column, text) =>
    h("button", { type: "button", class: "sorter" + (sort.column === column ? " on" : ""), "data-col": column, ...(sort.column === column ? { "aria-sort": sort.descending ? "descending" : "ascending" } : {}), onclick: () => actions.sortPotd(column) }, text, h("span", { class: "so", "aria-hidden": "true" }, sort.column === column ? (sort.descending ? "\u25bc" : "\u25b2") : ""));
  return h("div", { class: "potdhead", id: "potdHead" }, h("span", { class: "hp" }), heading("name", "Player"), heading("count", "This season"));
}

function potdPicker(state, game, actions) {
  if (!state.potdOpen || !canCorrect(game)) {
    return null;
  }
  const totals = seasonTotals({ games: state.games, players: state.players, eventsByGame: {} });
  const picked = potdOf(game);
  const rows = potdListRows(state.players, totals, game.absent ?? [], state.potdSort).map(({ player, count }) =>
    h(
      "button",
      { type: "button", class: "potdrow" + (player.id === picked ? " on" : ""), "data-id": String(player.id), "aria-pressed": player.id === picked ? "true" : "false", onclick: () => actions.pickPotd(player.id) },
      avatar(player),
      h("span", { class: "pn" }, player.name),
      h("span", { class: "pc" }, String(count)),
      h("span", { class: "ps" }, player.id === picked ? podStar() : null) // the pick is marked by the star (GDA-263, was a tick)
    )
  );
  const onScrim = (event) => {
    if (event.target === event.currentTarget) {
      actions.closePotdPicker(); // only the grey background itself, never the sheet
    }
  };
  return h(
    "div",
    { class: "scrim", id: "potdPicker", onclick: onScrim },
    h(
      "div",
      { class: "sheet profile potd" },
      h("div", { class: "phd" }, h("h2", { class: "podlabel" }, podStar(), "Player of the day"), h("button", { class: "pkx", id: "potdClose", "aria-label": "Close", onclick: actions.closePotdPicker }, "\u00d7")),
      potdHeadings(state, actions),
      h("div", { class: "psb potdlist", id: "potdList" }, ...rows)
    )
  );
}

/** GDA-109: "Goal" is stored in games and the export; on screen the position is called Keeper (S8). */
const AREA_LABELS = { Goal: "Keeper", Defence: "Defence", Midfield: "Midfield", Attack: "Attack", Bench: "Bench", Absent: "Absent" };

/** GDA-262: the profile's games table columns: heading and the minutes key. */
const GAME_COLUMNS = [["Kpr", "Goal"], ["Def", "Defence"], ["Mid", "Midfield"], ["Att", "Attack"], ["Bench", "Bench"]];

/** One row of the profile's games table: opponent over date (+ goals, star), then five minute cells (same look as the list view's table). */
function profileGameRow(line) {
  const goals = line.goals > 0 ? h("span", { class: "gic" }, icon("ball"), String(line.goals)) : null;
  const star = line.potd ? h("span", { class: "gic", role: "img", "aria-label": "Player of the day" }, podStar()) : null;
  const cell = ([, key]) => {
    const minutes = line.minutes ? Math.round(line.minutes[key]) : 0; // no timings: dashes
    const level = line.minutes ? levelOf(line.minutes[key], line.length) : 0;
    return h("td", {}, minutes === 0 ? h("div", { class: "pc" }, h("span", { class: "pp" }, "\u2013")) : h("div", { class: "pc" }, h("span", { class: "lv", "aria-hidden": "true" }, h("i", { class: `l${level}` })), h("span", { class: "pp" }, String(minutes))));
  };
  return h("tr", { class: "pgame" }, h("td", { class: "g" }, h("div", { class: "o" }, line.opposition), h("div", { class: "d" }, h("span", {}, formatShortDate(line.date)), goals, star)), ...GAME_COLUMNS.map(cell));
}

/**
 * The season part of the profile (GDA-109, final layout GDA-174): SEASON heading, the column chart
 * (four positions, Goals as a 5th element), ONE "Player of the day" line FIRST (under the note box in a game, under the name before kick-off; the switch is passed in only during a game), then every game as a table (GDA-262). Only shows numbers (S3, S4).
 */
function profileSeason(state, player, actions, potdSwitch) {
  const season = seasonTotals({ games: state.games, players: state.players, eventsByGame: state.seasonEvents ?? {} }).players.get(player.id);
  const potdLine = h("div", { class: "ppod", id: "profileCounts" }, h("span", { class: "gic" }, podStar(), "Player of the day"), h("span", { class: "pmuted" }, "\u00b7 ", h("b", { id: "profilePotd" }, String(season.potdCount)), " this season"), potdSwitch ?? null);
  if (season.lastGames.length === 0) {
    return [
      potdLine,
      h("div", { class: "pcap" }, "SEASON"),
      h("div", { class: "pnone", id: "profileNone" }, `Nothing played yet. Positions and games appear once ${player.name} has played.`),
      h("div", { class: "pgoal", id: "profileGoalsLine" }, "Goals ", h("b", { id: "profileGoals" }, String(season.goals))),
    ];
  }
  const percent = season.minutesPercent;
  const column = (area) =>
    h("div", { class: "pcol", "data-area": area }, h("b", { class: "pp" }, percent[area] === null ? "\u2013" : `${percent[area]}%`), h("span", { class: "well" }, percent[area] === null ? null : h("i", { class: `l${season.minutesLevel[area]}`, style: `height: ${percent[area]}%` })), h("span", { class: "plab" }, AREA_LABELS[area]));
  return [
    potdLine,
    h("div", { class: "phead" }, h("span", { class: "pcap" }, "SEASON")),
    h("div", { class: "pchart" }, ...AREAS.map(column), h("div", { class: "pcol pgoals" }, h("b", { class: "pp" }, "\u00a0"), h("span", { class: "well" }, h("b", { id: "profileGoals" }, String(season.goals))), h("span", { class: "plab" }, "Goals"))),
    h("div", { class: "pcap" }, `ALL GAMES (${season.lastGames.length}), MINUTES`),
    h(
      "table",
      { class: "season pgames", id: "profileGames" },
      h("colgroup", {}, h("col", { class: "gcol" }), ...GAME_COLUMNS.map(() => h("col", {}))),
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Game"), ...GAME_COLUMNS.map(([t]) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, ...season.lastGames.map(profileGameRow))
    ),
  ];
}

/**
 * The player profile (GDA-109, replaces the GDA-81 hold sheet): opened by press and hold on a circle. Always: name, picture,
 * the season figures. In a running game also today's note (the phone's own text box, saved when Done is tapped) and the
 * Player of the day switch (the phone's own, saved at once). Closes with Done, the X, a tap on the background or a swipe down; all save the note. The typed text is kept in state.noteDraft.
 */
function noteSheet(state, game, actions) {
  const player = state.players.find((p) => p.id === state.noteFor);
  if (state.noteFor === null || !player) {
    return null;
  }
  const inGame = Boolean(game) && canCorrect(game); // GDA-187: opened from Season history there is no game, so figures only
  const done = h("button", { class: "btn pri", id: "noteDone", onclick: actions.closeNote }, "Done");
  // GDA-109: three more ways to close, all saving exactly as Done does: this X, a tap on the grey background, a swipe down (main.js).
  const head = h("div", { class: "phd" }, avatar(player), h("h2", {}, player.name), h("button", { class: "pkx", id: "noteClose", "aria-label": "Close", onclick: actions.closeNote }, "\u00d7"));
  const onScrim = (event) => {
    if (event.target === event.currentTarget) {
      actions.closeNote(); // only the grey background itself, never the sheet
    }
  };
  if (!inGame) {
    return h("div", { class: "scrim", id: "noteSheet", onclick: onScrim }, h("div", { class: "sheet profile" }, head, h("div", { class: "psb" }, ...profileSeason(state, player, actions, null)), done));
  }
  const potdSwitch = h("input", { type: "checkbox", switch: "", id: "potdSwitch", "aria-label": "Player of the day", checked: potdOf(game) === player.id, onchange: () => actions.setPotd(player.id, document.getElementById("potdSwitch").checked) });
  const box = h("textarea", { id: "noteText", rows: "3", "aria-label": `Note about ${player.name}`, oninput: () => actions.noteTyped(box.value) });
  box.value = state.noteDraft ?? noteOf(game, player.id);
  return h(
    "div",
    { class: "scrim", id: "noteSheet", onclick: onScrim },
    h(
      "div",
      { class: "sheet profile" },
      head,
      h(
        "div",
        { class: "psb" },
        h("div", { class: "pcap" }, "TODAY'S NOTE"),
        box,
        problemLine(state.problem),
        ...profileSeason(state, player, actions, potdSwitch)
      ),
      done
    )
  );
}

function cannotOpenScreen(state, actions) {
  return {
    nodes: [
      header("Game Day"),
      h(
        "div",
        { class: "body" },
        h("div", { class: "msg" }, "Could not open your saved players"),
        h("button", { class: "btn pri", onclick: actions.tryAgain }, "Try again")
      ),
    ],
  };
}

const HISTORY_HEADINGS = { name: "Player", played: "Played", goals: "Goals", potd: "POD" };
const RESULT_WORDS = { W: "Won", D: "Drawn", L: "Lost" };

/**
 * The Results / Players tabs and the open tab's content (GDA-185). ONE implementation, used by Home and the Season history
 * page, so the rows, shades, tab order (Results first) and Players table are identical on both.
 */
function seasonTabs(state, actions) {
  const onPlayers = state.historyTab === "players";
  const tab = (id, which, text) =>
    h("button", { type: "button", class: "htab", id, role: "tab", "aria-selected": String(onPlayers === (which === "players")), onclick: () => actions.setHistoryTab(which) }, text);
  const totals = seasonTotals({ games: state.games, players: state.players, eventsByGame: state.seasonEvents ?? {} });
  return [
    h("div", { class: "htabs", role: "tablist" }, tab("tabResults", "results", "Results"), tab("tabPlayers", "players", "Players")),
    onPlayers ? historyPlayers(state, actions, totals.players) : historyResults(state, actions),
  ];
}

function historyPlayers(state, actions, totals) {
  if (state.players.length === 0) {
    return h("div", { class: "empty", id: "noHistoryPlayers" }, "No players yet.");
  }
  const sort = state.historySort;
  const rows = historyRows(state.players, totals, gamesPlayed(state.games, state.players), sort);
  const heading = (column) => {
    const on = sort.column === column;
    return h(
      "th",
      { scope: "col", class: column === "name" ? "who" : "", ...(on ? { "aria-sort": sort.descending ? "descending" : "ascending" } : {}) },
      h("button", { type: "button", class: "sorter", "data-col": column, onclick: () => actions.sortHistory(column) }, HISTORY_HEADINGS[column], h("span", { class: "so", "aria-hidden": "true" }, on ? (sort.descending ? "\u25bc" : "\u25b2") : ""))
    );
  };
  const chart = (levels) =>
    levels === null
      ? h("span", { class: "hdash" }, "\u2013")
      : h("span", { class: "hchart", role: "img", "aria-label": AREAS.map((a) => `${AREA_LABELS[a]} level ${levels[a]} of 3`).join(", ") }, ...AREAS.map((a) => h("i", { class: "l" + levels[a] })));
  const row = (r) =>
    h(
      "tr",
      { class: "hrow", "data-id": String(r.id), onclick: () => actions.openHistoryProfile(r.id) },
      h("td", { class: "who" }, h("span", { class: "hname" }, r.name), h("span", { class: "chev", "aria-hidden": "true" }, "\u203a")),
      h("td", {}, String(r.played)),
      h("td", {}, String(r.goals)),
      h("td", {}, String(r.potd)),
      h("td", { class: "ch" }, chart(r.levels))
    );
  return h(
    "div",
    { role: "tabpanel" },
    h(
      "table",
      { class: "hist", id: "historyTable" },
      h("thead", {}, h("tr", {}, ...["name", "played", "goals", "potd"].map(heading), h("th", { scope: "col", class: "ch" }, "Positions"))),
      h("tbody", {}, ...rows.map(row))
    )
  );
}

/**
 * Results rows (GDA-185), the same on Home and on Season history: date, "v Opponent" with a small H or A, the W / D / L tag, the
 * score. A tap opens that finished game.
 */
function historyResults(state, actions) {
  const rows = resultRows(state.games);
  if (rows.length === 0) {
    return h("div", { class: "empty", id: "noResults", role: "tabpanel" }, "No finished games yet.");
  }
  return h(
    "ul",
    { class: "hres", id: "historyResults", role: "tabpanel" },
    ...rows.map((r) => {
      if (r.bye) {
        // GDA-219: a bye is the date and "Bye" only (no logo, letter or score). A tap opens only the Archive confirm.
        return h(
          "li",
          { "data-id": String(r.id), class: "resRow byeRow", "data-game": r.id, role: "button", tabindex: "0", onclick: () => actions.askArchive(r.id) },
          h("span", { class: "hd" }, formatShortDate(r.date)),
          h("span", { class: "rowLogo spacer" }),
          h("span", { class: "ho" }, BYE_NAME)
        );
      }
      const venueTag = state.games.find((g) => g.id === r.id)?.venueTag;
      const side = venueTag === "Home" ? "H" : venueTag === "Away" ? "A" : "";
      return h(
        "li",
        { "data-id": String(r.id), class: "resRow", "data-game": r.id, role: "button", tabindex: "0", onclick: () => actions.viewGame(r.id) },
        h("span", { class: "hd" }, formatShortDate(r.date)),
        teamLogo(r.opposition, clubLogoFor(r.opposition), "rowLogo"),
        h("span", { class: "ho" }, `v ${r.opposition}`, side ? h("span", { class: "ha" }, side) : null),
        h("span", { class: "hr " + r.letter, title: RESULT_WORDS[r.letter], "aria-label": RESULT_WORDS[r.letter] }, r.letter),
        h("span", { class: "hs" }, `${r.us}\u2013${r.them}`)
      );
    })
  );
}

/**
 * Move and zoom (GDA-119): the picked photo behind a circle, a zoom slider, Cancel and Save.
 * state.crop holds the picture and where it sits; a drag or the slider updates it and moves the
 * picture directly (no redraw), so a finger never loses the photo it is dragging.
 */
let cropReplace = null;
window.addEventListener("resize", () => cropReplace?.());
function cropScreen(state, actions) {
  const crop = state.crop;
  const { width, height } = crop.bitmap;
  const canvas = previewCanvas(crop.bitmap);
  canvas.style.width = width + "px"; // Shown at the picture's own size; the transform below scales it.
  canvas.style.height = height + "px";
  const ring = h("div", { class: "cropRing" });
  const stage = h("div", { class: "cropStage", id: "cropStage" }, canvas, ring, h("div", { class: "cropHint" }, "Drag to move"));
  const slider = h("input", { type: "range", id: "cropZoom", min: "1", max: String(MAX_ZOOM), step: "0.01", value: String(crop.zoom), "aria-label": "Zoom" });
  // Puts the picture where crop says, relative to the circle's centre.
  const place = () => {
    const scale = baseScale(width, height, crop.ring) * crop.zoom;
    // Measured from the ring itself, so the photo and the circle can never disagree about where the centre is.
    const x = ring.offsetLeft + ring.offsetWidth / 2 + crop.ox - (width * scale) / 2;
    const y = ring.offsetTop + ring.offsetHeight / 2 + crop.oy - (height * scale) / 2;
    canvas.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };
  const measure = () => {
    crop.ring = ring.offsetWidth;
    Object.assign(crop, zoomAbout(crop, crop.zoom, width, height, crop.ring));
    place();
  };
  cropReplace = place; // The phone turning or the screen resizing re-places the photo under the ring.
  slider.addEventListener("input", () => {
    Object.assign(crop, zoomAbout(crop, Number(slider.value), width, height, crop.ring));
    place();
  });
  let drag = null; // One finger only; a second finger (pinch) is ignored.
  stage.addEventListener("pointerdown", (event) => {
    if (drag) {
      return;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: { ...crop } };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) {
      return;
    }
    Object.assign(crop, dragBy(drag.from, event.clientX - drag.x, event.clientY - drag.y, width, height, crop.ring));
    place();
  });
  const end = (event) => {
    if (drag && event.pointerId === drag.id) {
      drag = null;
    }
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
  return {
    fixed: true,
    nodes: [
      header("Move and zoom", actions.cancelCrop),
      stage,
      h("div", { class: "cropZoom" }, slider),
      h("div", { class: "cropBtns" }, h("button", { class: "btn", id: "cropCancel", onclick: actions.cancelCrop }, "Cancel"), h("button", { class: "btn pri", id: "cropSave", onclick: actions.saveCrop }, "Save")),
    ],
    after: measure,
  };
}

const SCREENS = {
  home: homeScreen,
  squad: squadScreen,
  clubs: clubsScreen,
  backup: backupScreen,
  about: aboutScreen,
  opposition: oppositionScreen,
  club: clubScreen,
  add: addScreen,
  addMany: addManyScreen,
  edit: editScreen,
  createGame: createGameScreen,
  newGame: newGameScreen,
  rotCalc: rotCalcScreen,
  half1: halfScreen,
  half2: halfScreen,
  fullTime: fullTimeScreen,
  interchange: interchangeScreen,
  teamForm: teamFormScreen,
  cannotOpen: cannotOpenScreen,
};

/** Replaces what is on screen with the screen named in state.screen. */
export function drawScreen(state, actions) {
  lastActions = actions;
  const view = state.crop ? cropScreen(state, actions) : SCREENS[state.screen](state, actions); // GDA-119: Move and zoom opens over the edit screen
  document.getElementById("screen").replaceChildren(...view.nodes.filter((n) => n != null)); // GDA-79: a closed sheet is null; never print it as text
  document.getElementById("frame").className = view.fixed ? "fix" : "flow";
  document.body.classList.toggle("lock", Boolean(view.fixed));
  document.body.classList.toggle("nomove", Boolean(view.noMove));
  view.after?.(); // The game screen shows TIME at once if the half is already over time.
}

/**
 * Redraws only the bottom of the line-up. A drag starting needs this: redrawing the
 * whole screen would remove the circle under the finger and end the drag.
 */
export function drawLineUpActions() {
  document.querySelector(".acts")?.replaceChildren();
}
