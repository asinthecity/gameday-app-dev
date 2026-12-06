// GDA-260: the intro cards. "Take a tour" on the welcome opens five swipeable cards, each a small drawn picture of the real
// game screen (copied from the approved mock-up docs/mockups/gda-260, no live data). Opening or moving through them saves
// and changes nothing. Only the two buttons on the last card do anything (Set up my team / Try the Demo team first).
import { isInstalled } from "./persistence.js";

const INTRO_ID = "introCards";
const A = "demo/"; // the Demo team's drawn faces
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHEVR = CHEV.replace('M15 5l-7 7 7 7', 'M9 5l7 7-7 7');
const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>';
const STOP = '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/></svg>';
const XSVG = '<svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
const BALL = '<svg class="ic-ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8l3 2-1 4h-4l-1-4z" fill="currentColor"/></svg>';
const LIST = '<svg viewBox="0 0 24 24"><path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
const SHARE = '<svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const KEBAB = '<svg viewBox="0 0 24 24"><path d="M12 5h.01M12 12h.01M12 19h.01" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>';

const LAY = { pt: 58 }; // top of the pitch inside the picture
function av(n) { return '<div class="av pic"><img src="' + A + n.toLowerCase() + '.svg" alt=""></div>'; }
const CH = { Alex: 'l2 l2 l1 l3', Ben: 'l0 l1 l3 l1', Charlie: 'l0 l1 l1 l2', Dylan: 'l1 l2 l2 l0', Ethan: 'l0 l3 l1 l0', Finn: 'l1 l1 l2 l1', George: 'l0 l0 l3 l1', Harry: 'l1 l1 l2 l1', Isaac: 'l0 l1 l3 l0', Jack: 'l1 l1 l2 l1', Kai: 'l0 l1 l2 l1', Leo: 'l1 l0 l2 l1' };
function sch(n) { return '<span class="sch">' + CH[n].split(' ').map(function (c) { return '<i class="' + c + '"></i>'; }).join('') + '</span>'; }
// ONE rotation-count dot under each player: a number once they have had a turn on the bench, empty if not yet
// As the live game (game-rules.js dotsFor): dark = a bench turn had, light = a turn still due; a number is the bench order.
// Nobody has had a turn yet except those who started on the bench, so every pitch player starts light; a player who has just come on shows dark.
// `had` is the player's bench order number once they have had one; it stays with them for the whole game, on the pitch too (benchNumberOf in game-rules.js).
function rc(n, had) { return '<span class="dots"><i class="dot ' + (had ? 'dk turn' : 'lt') + '">' + (had || '') + '</i></span>'; }
function pl(n, x, y, extra, anim) { return '<div class="ic-pl" style="left:' + (x - 26) + 'px;top:' + (y - 26) + 'px;' + (anim ? 'animation:' + anim + ' var(--ic-loop) infinite;' : '') + '"><span class="ic-nm">' + n + '</span>' + av(n) + (extra || '') + '</div>'; }
function empty(x, y) { return '<div class="ic-empty" style="left:' + (x - 26) + 'px;top:' + (y - 26) + 'px"></div>'; }
function bp(n, cx, cy, tm, extra, anim, small) { var w = small ? 44 : 46; return '<div class="ic-bp' + (small ? ' sm' : '') + '" style="left:' + (cx - w / 2) + 'px;top:' + (cy - w / 2) + 'px;' + (anim ? 'animation:' + anim + ' var(--ic-loop) infinite;' : '') + '"><span class="ic-nm">' + n + '</span>' + av(n) + (tm ? '<span class="ic-tm">' + tm + '</span>' : '') + (extra || '') + '</div>'; }
// 3 rows: two midfielders, three defenders, the goalkeeper. The pitch is 320 tall (cards 2 to 4 have no score row).
const PH = 320;
// THE CAST (the same on every card): Alex (keeper), Finn, George, Isaac, Ethan, Harry on the pitch; Jack and Kai on the bench.
// PX = the line-up at the end of card 1 (and the start of card 2). PX3 = after card 2's swap (cards 3 and 4).
const PX = { Ethan: [123, 54], Isaac: [246, 54], Harry: [62, 160], Finn: [184, 160], George: [308, 160], Alex: [184, 268] };
const PX3 = { Kai: [123, 54], Isaac: [246, 54], Jack: [62, 160], Finn: [184, 160], George: [308, 160], Alex: [184, 268] };
const HAD = { Isaac: 1, George: 2 }; // pitch players who have already had a bench turn (a dark rotation-count dot)
const BX = { Jack: 74, Kai: 160 }; // bench of two, each under the player they replace, so both planned lines are short and clear of every other disc
const BT = 58 + PH + 6, BCY = BT + 47; // game bench: panel top, circle centre
// the live bench draws its order number in a dark rotation-count dot (class dot dk turn), as on the app's game screen
function bn(k) { return '<span class="dots"><i class="dot dk turn">' + k + '</i></span>'; }

function header(clock, half, running, slim) { return '<div class="ic-hd' + (slim ? ' slim' : '') + '" aria-hidden="true"><span class="back">' + CHEV + '</span><span class="ic-half">' + half + '</span><span class="ic-clock">' + clock + '</span><span class="ic-gb">' + (running ? STOP : PLAY) + '</span><span class="back off">' + CHEVR + '</span></div>'; }
function scoreRow(inner) { return '<div class="ic-sr" aria-hidden="true"><img src="' + A + 'logo.svg" alt=""><span>Demo team</span>' + inner + '<span>Sample FC</span><span class="ic-sa">SA</span></div>'; }
function scoreStatic(a, b) { return '<span class="score"><span class="s">' + a + '</span><span>–</span><span class="s">' + b + '</span></span>'; }
function pillCountdown(anim, sm, lg, pink) { return '<div class="pill' + (pink ? ' white' : '') + '" style="' + (pink ? '--pill-fade:1;' : '') + (anim ? 'animation-name:' + anim + ';' : '') + '"><svg class="pr" viewBox="0 0 64 64"><circle class="r1" cx="32" cy="32" r="29" fill="none" stroke-width="3" stroke-dasharray="' + (pink ? 182 : 120) + ' 182" transform="rotate(-90 32 32)"/></svg><div class="ptx"><span class="sm">' + sm + '</span><span class="lg">' + lg + '</span></div></div>'; }
function pillUndo(anim) { return '<div class="pill undo" style="' + (anim ? 'animation-name:' + anim + ';opacity:0;' : '') + '"><div class="pu"><svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>UNDO</div></div>'; }
function pitch(inner) { return '<div class="pitch ic-pitch" style="top:' + LAY.pt + 'px" aria-hidden="true">' + inner + '<span class="ic-lst">' + LIST + '</span></div>'; }
function planOv(name, bench, num, anim) {
  var p = PX[name], px = 12 + p[0], py = LAY.pt + p[1] + 26, bx = BX[bench], by = BCY - 23, pb = LAY.pt + PH;
  var t = (pb - py) / (by - py), xx = px + (bx - px) * t;
  return '<div class="ic-ov" style="' + (anim ? 'animation:' + anim + ' var(--ic-loop) infinite;' : '') + '"><svg width="393" height="600"><line x1="' + px + '" y1="' + py + '" x2="' + bx + '" y2="' + by + '"/></svg>' +
    '<span class="ic-off" style="left:' + (px - 8) + 'px;top:' + (LAY.pt + p[1] - 28) + 'px">OFF</span>' +
    '<span class="ic-x" style="left:' + (xx - 12) + 'px;top:' + (pb - 12) + 'px">' + XSVG + '</span>' +
    '<span class="ic-rg" style="left:' + (bx - 27) + 'px;top:' + (BCY - 27) + 'px"></span></div>';
}
function drag(from, to) {
  var p = PX[to], dx = (12 + p[0]) - BX[from], dy = (LAY.pt + p[1]) - BCY;
  return '<div class="ic-drag" style="left:' + (BX[from] - 23) + 'px;top:' + (BCY - 23) + 'px;--dx:' + dx + 'px;--dy:' + dy + 'px">' + av(from) + '<i></i></div>';
}
function gameBench() { return '<div class="ic-panel" style="top:' + BT + 'px;height:84px" aria-hidden="true"></div>'; }
const BN = { Jack: 3, Kai: 4 }; // bench order numbers continue after the earlier turns (Isaac 1, George 2), as the live bench numbers do
function inGame(opts) { // opts: skip{}, skipB{}, extraPitch, extraBench, pill, over
  var pitchH = '';
  Object.keys(PX).forEach(function (n) { if (!(opts.skip || {})[n]) pitchH += pl(n, PX[n][0], PX[n][1], rc(n, HAD[n])); });
  var bench = '';
  Object.keys(BX).forEach(function (n) { if (!(opts.skipB || {})[n]) bench += bp(n, BX[n], BCY, '2:15', bn(BN[n])); });
  return header('12:40', '1ST<br>HALF', true, true) + pitch(pitchH + (opts.extraPitch || '') + (opts.pill || '')) + gameBench() + '<div class="ic-lay" aria-hidden="true">' + bench + (opts.extraBench || '') + '</div>' + (opts.over || '');
}

function stage1() { // set the line-up (9 s loop): George is dragged from the bench onto the empty position, then Ethan and Harry swap places
  LAY.pt = 58;
  var G = PX.George, cy = BT + 67, T = ' var(--ic-loop) infinite;';
  var S = { Alex: PX.Alex, Isaac: PX.Isaac, Finn: PX.Finn, George: G }; // never move
  var pitchH = empty(G[0], G[1]) + pl('Alex', S.Alex[0], S.Alex[1], sch('Alex')) + pl('Isaac', S.Isaac[0], S.Isaac[1], sch('Isaac')) + pl('Finn', S.Finn[0], S.Finn[1], sch('Finn')) +
    pl('George', G[0], G[1], sch('George'), 'ic-gs') +
    pl('Harry', PX.Ethan[0], PX.Ethan[1], sch('Harry'), 'ic-b1') + pl('Ethan', PX.Harry[0], PX.Harry[1], sch('Ethan'), 'ic-b1') + // before: Harry forward, Ethan back
    pl('Ethan', PX.Ethan[0], PX.Ethan[1], sch('Ethan'), 'ic-a1') + pl('Harry', PX.Harry[0], PX.Harry[1], sch('Harry'), 'ic-a1'); // after: they have swapped places
  var bench3 = bp('George', 124, cy, '', sch('George'), 'ic-gh', true) + bp('Jack', 197, cy, '', sch('Jack'), 'ic-gh', true) + bp('Kai', 270, cy, '', sch('Kai'), 'ic-gh', true);
  var bench2 = bp('Jack', 160, cy, '', sch('Jack'), 'ic-gs', true) + bp('Kai', 233, cy, '', sch('Kai'), 'ic-gs', true); // two left, centred
  function mv(n, fx, fy, tx, ty, anim, finger) { return '<div class="ic-drag" style="animation:' + anim + ' var(--ic-loop) ease-in-out infinite;left:' + (fx - 22) + 'px;top:' + (fy - 22) + 'px;--dx:' + (tx - fx) + 'px;--dy:' + (ty - fy) + 'px;width:44px;height:44px">' + av(n) + (finger ? '<i></i>' : '') + '</div>'; }
  var drags = mv('George', 124, cy, 12 + G[0], LAY.pt + G[1], 'ic-c1', true) +
    mv('Ethan', 12 + PX.Harry[0], LAY.pt + PX.Harry[1], 12 + PX.Ethan[0], LAY.pt + PX.Ethan[1], 'ic-c2', true); // Ethan is dragged onto Harry; on the drop (52%) Harry goes to Ethan's old spot, as the line-up screen does
  var panels = '<div class="ic-panel" style="top:' + BT + 'px;height:108px"></div><span class="ic-lbl" style="top:' + (BT + 8) + 'px">BENCH</span>';
  return { h: BT + 108, loop: '9s', html: header('0:00', '1ST<br>HALF', false, true) + pitch(pitchH) + '<div aria-hidden="true">' + panels + '</div><div class="ic-lay" aria-hidden="true">' + bench3 + bench2 + drags + '</div>' };
}
function stage2() { // swaps: plan two, the Swap button counts down, pulses, is tapped, both swaps happen together (9.6 s loop)
  LAY.pt = 58;
  var skip = { Ethan: 1, Harry: 1 }, skipB = { Jack: 1, Kai: 1 };
  // from card 1's last line-up: Ethan (forward) comes off for Kai, Harry (back) comes off for Jack; the short lines run clear of every other disc
  var pitchBefore = pl('Ethan', PX.Ethan[0], PX.Ethan[1], rc('Ethan'), 'ic-bef') + pl('Harry', PX.Harry[0], PX.Harry[1], rc('Harry'), 'ic-bef');
  var pitchAfter = pl('Kai', PX.Ethan[0], PX.Ethan[1], rc('Kai', 4), 'ic-aft') + pl('Jack', PX.Harry[0], PX.Harry[1], rc('Jack', 3), 'ic-aft');
  var benchBefore = bp('Jack', BX.Jack, BCY, '2:15', bn(3), 'ic-bef') + bp('Kai', BX.Kai, BCY, '2:15', bn(4), 'ic-bef');
  var benchAfter = bp('Harry', BX.Jack, BCY, '0:00', bn(5), 'ic-aft') + bp('Ethan', BX.Kai, BCY, '0:00', bn(6), 'ic-aft'); // those who came off: a bench turn had (dark), the next order numbers
  var pills = '';
  for (var i = 0; i < 5; i++) { pills += pillCountdown('ic-w' + i, 'SWAP', '0:0' + (5 - i), false).replace('stroke-dasharray="120', 'stroke-dasharray="' + (150 - i * 30)); }
  pills += pillCountdown('ic-due9', 'DUE', '+0:00', true) + pillUndo('ic-und');
  var d1 = drag('Jack', 'Harry').replace('class="ic-drag" style="', 'class="ic-drag" style="animation:ic-d1 var(--ic-loop) ease-in-out infinite;');
  var d2 = drag('Kai', 'Ethan').replace('class="ic-drag" style="', 'class="ic-drag" style="animation:ic-d2 var(--ic-loop) ease-in-out infinite;');
  var cx = 12 + 369 - 10 - 32, cy = LAY.pt + PH - 6 - 32; // the Swap button's centre
  var finger = '<span class="ic-fing" style="left:' + (cx - 11) + 'px;top:' + (cy - 11) + 'px;animation:ic-t9 var(--ic-loop) infinite"></span>';
  var pulse = '<span class="ic-pulse" style="left:' + (cx - 35) + 'px;top:' + (cy - 35) + 'px"></span>'; // the pulse (Ben chose B); card animation only
  var over = planOv('Harry', 'Jack', 3, 'ic-o1') + planOv('Ethan', 'Kai', 4, 'ic-o2') + d1 + d2 + pulse + finger;
  return { h: BT + 84, loop: '9.6s', html: inGame({ skip: skip, skipB: skipB, extraPitch: pitchBefore + pitchAfter, extraBench: benchBefore + benchAfter, pill: pills, over: over }) };
}
const HAD3 = { Isaac: 1, George: 2, Jack: 3, Kai: 4 }; // after card 2's swap: Jack and Kai have just had their bench turn
function pitchAll() { var s = ''; Object.keys(PX3).forEach(function (n) { s += pl(n, PX3[n][0], PX3[n][1], rc(n, HAD3[n])); }); return s; }
function stage3() { // goals: tap the score, pick the scorer on "Who scored?", back to the game with 1-0 (the app's real flow)
  LAY.pt = 130;
  var A1 = '<div style="position:absolute;left:0;top:0;width:393px;height:450px;animation:ic-gA1 var(--ic-loop) infinite">' + header('18:20', '1ST<br>HALF', true) + scoreRow(scoreStatic(0, 0)) + pitch(pitchAll()) +
    '<span class="ic-fing" style="left:185px;top:92px;animation:ic-tS var(--ic-loop) infinite"></span></div>';
  var A2 = '<div style="position:absolute;left:0;top:0;width:393px;height:450px;opacity:0;animation:ic-gA2 var(--ic-loop) infinite">' + header('18:21', '1ST<br>HALF', true) + scoreRow(scoreStatic(1, 0)).replace('class="ic-sr"', 'class="ic-sr ic-fl" style="animation:ic-fl var(--ic-loop) infinite"') + pitch(pitchAll()) + '</div>'; // the score card goes light pink then fades back to white, as the live app's score flash does
  var names = ['Alex', 'Finn', 'George', 'Isaac', 'Jack', 'Kai'], tiles = '', FINN = 1; // the players on the pitch now, alphabetical as the live list is
  names.forEach(function (n, i) {
    var col = i % 3, row = Math.floor(i / 3);
    tiles += '<div class="ic-tile' + (n === 'Finn' ? ' ic-sel' : '') + '" style="left:' + (12 + col * 125) + 'px;top:' + (130 + row * 106) + 'px;' + (n === 'Finn' ? 'animation:ic-sel var(--ic-loop) infinite' : '') + '"><img src="' + A + n.toLowerCase() + '.svg" alt="">' + n + '</div>';
  });
  var W = '<div class="ic-ft" style="opacity:0;animation:ic-gW var(--ic-loop) infinite" aria-hidden="true"><div class="ic-hd"><span class="back">' + CHEV + '</span><span class="ic-title" style="text-transform:none;letter-spacing:0">Who scored?</span></div>' +
    '<div style="position:absolute;left:12px;top:84px;width:369px"><div class="ic-tabs"><span class="on">New goal</span><span>Goal list</span></div></div>' + tiles +
    '<div class="btn pri" style="position:absolute;left:12px;top:344px;width:369px;box-sizing:border-box">Opposition goal</div>' +
    '<button class="btn" disabled style="position:absolute;left:12px;top:404px;width:369px;box-sizing:border-box">Undo last goal</button>' +
    '<span class="ic-fing" style="left:' + (137 + 58 - 11) + 'px;top:' + (130 + 50 - 11) + 'px;animation:ic-tW var(--ic-loop) infinite"></span></div>';
  return { h: 450, html: A1 + W + A2 };
}
function stage4() { // Full Time: Player of the day is picked, then End game and save is tapped
  var pot = '<span class="ic-sw2"><span class="ic-muted" style="animation:ic-ch4 var(--ic-loop) infinite;opacity:1">Choose ›</span><span style="animation:ic-po4 var(--ic-loop) infinite">Alex ›</span></span>';
  return { h: 450, html: '<div class="ic-ft" aria-hidden="true">' +
    '<div class="ic-hd"><span class="back">' + CHEV + '</span><span class="ic-title">Full time</span></div>' +
    '<div class="ic-card2" style="top:84px;height:88px"><div style="display:flex;align-items:center;justify-content:space-between;padding:0 28px;height:88px"><span style="text-align:center"><img src="' + A + 'logo.svg" alt="" style="width:44px;height:44px;display:block;margin:0 auto 2px"><span style="font-size:14px">Demo team</span></span><span style="font-size:var(--fs-big);font-weight:var(--bold)">2 - 0</span><span style="text-align:center"><span class="ic-sa" style="margin:0 auto 6px;width:44px;height:44px">SA</span><span style="font-size:14px">Sample FC</span></span></div></div>' +
    '<div class="ic-card2" style="top:178px;height:106px"><div class="ic-tabs"><span class="on">Scorers</span><span>Goal list</span></div><div class="ic-row2" style="justify-content:flex-start">Finn' + BALL + '<span class="ic-muted">1st 18\'</span></div><div class="ic-row2" style="height:30px;justify-content:flex-start">Kai' + BALL + '<span class="ic-muted">2nd 9\'</span></div></div>' +
    '<div class="ic-card2" style="top:290px;height:40px"><div class="ic-row2"><span>Alex <span class="ic-muted">Great saves in the first ten minutes</span></span></div></div>' +
    '<div class="ic-card2" style="top:336px;height:40px"><div class="ic-row2"><span>Player of the day</span>' + pot + '</div></div>' +
    '<div class="btn pri" style="position:absolute;left:12px;top:386px;width:369px;box-sizing:border-box">End game and save</div>' +
    '<span class="ic-fing" style="left:330px;top:350px;animation:ic-tP4 var(--ic-loop) infinite"></span><span class="ic-fing" style="left:196px;top:408px;animation:ic-tE4 var(--ic-loop) infinite"></span></div>' };
}
function stage6() { // where to tap: iPhone (Safari) and Android (Chrome); a ring walks from step 1 to step 2
  var ip = '<div class="ic-pn" style="left:0"><span class="ic-lbl">IPHONE</span>' +
    '<div class="ic-row3" style="top:122px;animation:ic-st2 var(--ic-loop) infinite">' + PLUS + 'Add to Home Screen</div><span class="ic-rg3 sq" style="top:120px;animation:ic-st2 var(--ic-loop) infinite"></span>' +
    '<div class="ic-bar" style="top:170px"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>' + '<span class="ic-url">gameday</span>' + SHARE + '</div>' +
    '<span class="ic-rg3" style="right:8px;top:169px;animation:ic-st1 var(--ic-loop) infinite"></span></div>';
  var an = '<div class="ic-pn" style="left:207px"><span class="ic-lbl">ANDROID</span>' +
    '<div class="ic-bar" style="top:34px"><span class="ic-url" style="text-align:left">gameday</span>' + KEBAB + '</div>' +
    '<span class="ic-rg3" style="right:8px;top:33px;animation:ic-st1 var(--ic-loop) infinite"></span>' +
    '<div class="ic-row3" style="top:82px;animation:ic-st2 var(--ic-loop) infinite">' + PLUS + 'Add to Home screen</div><span class="ic-rg3 sq" style="top:80px;animation:ic-st2 var(--ic-loop) infinite"></span></div>';
  return { h: 220, w: 393, html: ip + an };
}

const ALL = [
  { h: 'Set your game day line up', ps: ['Season bars show who’s played where.', 'Drag players onto the pitch.'], st: stage1 },
  { h: 'Plan changes, then tap Swap', ps: ['Drag players onto the pitch to plan swaps.', 'Rotation counts show who’s had a turn.', 'Numbers show the order.', 'Tap Swap when you’re ready.'], st: stage2 },
  { h: 'Log goals as they happen', ps: ['Tap the score for a goal.'], st: stage3 },
  { h: 'Full Time saves your season', ps: ['Check the goals, then tap End game and save.'], st: stage4 },
  { h: 'Add Game Day to your Home Screen', ps: ['Do this first. A team set up in the browser stays in the browser.', 'iPhone: tap Share, then Add to Home Screen, then Add.', 'Android: tap ⋮, then Add to Home screen or Install app.'], home: true, st: stage6 }
];


/** The cards to show: card 5 (Home Screen) is left out when Game Day is already on the Home Screen (the welcome's own test). */
function pickCards(installed) {
  const cards = ALL.filter((c) => !(installed && c.home));
  cards.forEach((c) => { c.last = false; });
  cards[cards.length - 1].last = true;
  return cards;
}

/**
 * Draws (or removes) the cards over the welcome. Called on every draw(): when they are already showing it does nothing,
 * so the card the coach is on is never reset. Buttons: actions.setupTeam, actions.startTour (Try the Demo team first).
 */
export function drawIntro(state, actions) {
  const existing = document.getElementById(INTRO_ID);
  if (!state.introOpen || !state.welcomeOpen) {
    existing?.remove();
    return;
  }
  if (existing) {
    return;
  }
  const CARDS = pickCards(isInstalled());
  const root = document.createElement("div");
  root.className = "ic-root";
  root.id = INTRO_ID;
  let h = '<div class="ic-car" id="introCar">';
  CARDS.forEach((c, i) => {
    const s = c.st();
    h += '<section class="ic-card' + (c.last ? " last" : "") + '" aria-label="Card ' + (i + 1) + " of " + CARDS.length + '"><div class="ic-stagebox" data-h="' + s.h + '" data-w="' + (s.w || 393) + '"><div class="ic-sw"><div class="ic-st" style="height:' + s.h + "px;width:" + (s.w || 393) + "px" + (s.loop ? ";--ic-loop:" + s.loop : "") + '" aria-hidden="true">' + s.html + '</div></div></div><div class="ic-text"><h1>' + c.h + "</h1>" +
      c.ps.map((p) => "<p>" + p + "</p>").join("") + "</div></section>";
  });
  h += '</div><div class="ic-foot"><div class="ic-dots">';
  CARDS.forEach((c, i) => { h += '<button type="button" class="ic-dot" aria-label="Card ' + (i + 1) + " of " + CARDS.length + '"></button>'; });
  h += '</div><div class="ic-skiprow" id="introNav"><button type="button" class="btn ic-skip" id="introSkip">Skip</button><button type="button" class="btn pri" id="introNext" style="flex:1">Next</button></div>' +
    '<div class="ic-hide" id="introFinal"><button type="button" class="btn pri" id="introSetup" style="width:100%;margin-bottom:var(--s10)">Set up my team</button><button type="button" class="btn" id="introDemo" style="width:100%">Try the Demo team first</button></div></div>';
  root.innerHTML = h; // fixed, drawn text only: no player or team data goes in
  document.body.append(root);

  const car = root.querySelector(".ic-car");
  const dots = root.querySelectorAll(".ic-dot");
  const nav = root.querySelector("#introNav");
  const fin = root.querySelector("#introFinal");
  let cur = 0;
  const show = (i) => { // marks the current dot (longer shape + aria-current) and swaps Next/Skip for the final buttons on the last card
    cur = i;
    dots.forEach((d, k) => d.setAttribute("aria-current", k === i ? "true" : "false"));
    const last = i === CARDS.length - 1;
    nav.classList.toggle("ic-hide", last);
    fin.classList.toggle("ic-hide", !last);
  };
  const to = (i) => { // smooth, but if the browser ignores smooth scrolling land on the card anyway
    const target = i * car.clientWidth;
    car.scrollTo({ left: target, behavior: "smooth" });
    show(i);
    setTimeout(() => { if (Math.abs(car.scrollLeft - target) > 2) car.scrollTo({ left: target, behavior: "auto" }); }, 450);
  };
  car.addEventListener("scroll", () => { // a swipe moves the dots
    const i = Math.round(car.scrollLeft / car.clientWidth);
    if (i !== cur && i >= 0 && i < CARDS.length) show(i);
  });
  dots.forEach((d, k) => { d.onclick = () => to(k); });
  root.querySelector("#introNext").onclick = () => to(Math.min(cur + 1, CARDS.length - 1));
  root.querySelector("#introSkip").onclick = () => to(CARDS.length - 1);
  root.querySelector("#introSetup").onclick = () => actions.setupTeam();
  root.querySelector("#introDemo").onclick = () => actions.startTour();
  show(0);
  // scale each picture to the room its card leaves
  const fit = () => {
    root.querySelectorAll(".ic-stagebox").forEach((b) => {
      const sh = +b.dataset.h, sw0 = +b.dataset.w, sw = b.firstChild;
      const k = Math.min(b.clientWidth / sw0, b.clientHeight / sh, 1);
      sw.style.width = sw0 * k + "px";
      sw.style.height = sh * k + "px";
      sw.firstChild.style.transform = "scale(" + k + ")";
    });
  };
  fit();
  window.addEventListener("resize", () => { if (root.isConnected) fit(); });
}
