/* ============================================================
   MAPS — the world, drawn with letters!

   Built-in letters:  . grass   t tree   w water   p path
                      # wall    f floor  r rock
   Everything else is defined in each map's own legend below.

   Ben: try editing the overworld! Add a pond, a maze of trees,
   more slimes... just keep every row the SAME LENGTH, and keep
   the border solid so nobody walks off the edge of the world.
   ============================================================ */

"use strict";

function makeGreenfieldTiles() {
  const W = 120;
  const H = 80;
  const rows = Array.from({ length: H }, () => Array(W).fill("."));
  const put = (x, y, ch) => { if (x >= 0 && y >= 0 && x < W && y < H) rows[y][x] = ch; };
  const box = (x0, y0, x1, y1, ch) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, ch);
  };

  for (let x = 0; x < W; x++) { put(x, 0, "t"); put(x, H - 1, "t"); }
  for (let y = 0; y < H; y++) { put(0, y, "t"); put(W - 1, y, "t"); }

  // Roads.
  for (let y = 1; y < H - 1; y++) put(60, y, "p");
  for (let x = 1; x < W - 1; x++) put(x, 40, "p");
  for (let y = 40; y <= 58; y++) put(32, y, "p");
  for (let x = 32; x <= 60; x++) put(x, 58, "p");

  // Forests and water.
  box(6, 3, 28, 13, "t");
  box(82, 4, 113, 16, "t");
  box(5, 61, 28, 76, "t");
  box(90, 61, 114, 76, "t");
  box(7, 25, 24, 34, "w");
  box(12, 23, 20, 36, "w");
  box(83, 28, 101, 35, "w");
  box(88, 25, 96, 38, "w");

  // Clear paths through big terrain chunks.
  for (let y = 3; y <= 13; y++) put(20, y, ".");
  for (let y = 4; y <= 16; y++) put(100, y, ".");
  for (let y = 61; y <= 76; y++) put(18, y, ".");
  for (let y = 61; y <= 76; y++) put(102, y, ".");
  for (let x = 7; x <= 24; x++) put(x, 30, ".");
  for (let x = 83; x <= 101; x++) put(x, 32, ".");

  // Side entrances: gaps in the outer wall.
  put(20, 0, "M"); put(20, 1, ".");
  put(60, 0, "D"); put(60, 1, ".");
  put(0, 30, "S"); put(1, 30, ".");
  put(W - 1, 45, "E"); put(W - 2, 45, ".");
  put(90, H - 1, "V"); put(90, H - 2, ".");
  put(30, H - 1, "W"); put(30, H - 2, ".");
  put(W - 1, 18, "R"); put(W - 2, 18, ".");
  put(40, 0, "L"); put(40, 1, ".");
  put(50, H - 1, "U"); put(50, H - 2, ".");
  put(W - 1, 60, "F"); put(W - 2, 60, ".");
  put(110, 0, "Y"); put(110, 1, ".");
  put(114, 0, "Q"); put(114, 1, ".");
  put(0, 65, "Z"); put(1, 65, ".");
  put(W - 1, 70, "P"); put(W - 2, 70, "p");

  // Landmarks.
  put(57, 44, "s");
  put(64, 48, "1"); // one roomy first practice fight beside the starting crossroads
  put(25, 57, "C");
  put(79, 13, "G");
  put(74, 18, "r");
  put(76, 18, "r");
  put(34, 47, "r");
  put(92, 47, "r");
  put(99, 58, "r");

  // Enemy pockets spread across the larger overworld.
  [
    [42, 35, "1"], [48, 50, "1"], [25, 45, "1"], [20, 56, "1"], [72, 50, "1"], [108, 54, "1"],
    [36, 30, "2"], [52, 27, "2"], [70, 35, "2"], [86, 43, "2"], [105, 24, "2"], [18, 67, "2"],
    [75, 20, "3"], [78, 22, "3"], [94, 50, "3"], [101, 52, "3"], [45, 66, "3"],
    [86, 11, "4"], [90, 13, "4"], [98, 17, "4"], [90, 34, "4"], [99, 33, "4"], [111, 67, "4"],
  ].forEach(([x, y, ch]) => put(x, y, ch));

  return rows.map((row) => row.join(""));
}

/* ================== THE OVERWORLD (120 x 80) ================== */

registerMap({
  id: "overworld",
  name: "Greenfield",
  playerStart: { x: 60, y: 45 },

  legend: {
    "1": { tile: "grass", enemy: "slime" },
    "2": { tile: "grass", enemy: "bat" },
    "3": { tile: "grass", enemy: "bones" },
    "4": { tile: "grass", enemy: "wisp" },
    "s": { tile: "grass", message: "Gold motes follow the main story. If you lose the road, hold 🧭 and Patchling will look around." },
    "G": { tile: "grass", message: "Beware the wisp grove... wisps only fear the LIGHT." },
    "D": { tile: "tree", portal: { map: "dungeon", x: 15, y: 14 }, stars: 3 },
    "M": { tile: "grass", portal: { map: "mistwood", x: 15, y: 17 }, stars: 1, portalStyle: "gap" },
    "S": { tile: "grass", portal: { map: "sunkenMarsh", x: 27, y: 9 }, stars: 4, portalStyle: "gap" },
    "E": { tile: "grass", portal: { map: "emberRidge", x: 2, y: 9 }, stars: 7, portalStyle: "gap" },
    "V": { tile: "grass", portal: { map: "starfallRuins", x: 15, y: 1 }, stars: 10, portalStyle: "gap" },
    "W": { tile: "grass", portal: { map: "whispering-grove", x: 20, y: 1 }, stars: 0, portalStyle: "gap" },
    "R": { tile: "grass", portal: { map: "riftbladeTrial", x: 2, y: 8 }, stars: 18, portalStyle: "trial", portalTheme: "riftblade" },
    "L": { tile: "grass", portal: { map: "moleTrial", x: 3, y: 8 }, stars: 20, portalStyle: "trial", portalTheme: "mole" },
    "U": { tile: "grass", portal: { map: "vampireTrial", x: 3, y: 8 }, stars: 22, portalStyle: "trial", portalTheme: "vampire" },
    "F": { tile: "grass", portal: { map: "jesterTrial", x: 3, y: 8 }, stars: 24, portalStyle: "trial", portalTheme: "jester" },
    "Y": { tile: "grass", portal: { map: "godTrial", x: 3, y: 8 }, stars: 0, masteryPortfolio: true, allWorldMarks: true, portalStyle: "trial", portalTheme: "god" },
    "Q": { tile: "grass", portal: { map: "titanGrave", x: 23, y: 27 }, mark: "heart", portalStyle: "gap", seamless: true },
    "Z": { tile: "grass", portal: { map: "shattercoast", x: 45, y: 14 }, stars: G.PACING.coastStars, portalStyle: "gap" },
    "P": { tile: "path", portal: { map: "sunstepPrairie", x: 2, y: 14 }, stars: G.PACING.worldwakeStars, portalStyle: "gap", seamless: true },
    "C": { tile: "grass", chest: { heal: true, name: "a giant cookie" } },
  },

  tiles: makeGreenfieldTiles(),
});

/* ================== RIFTBLADE TRIAL (28 x 17) ================== */

registerMap({
  id: "riftbladeTrial",
  name: "Wayglass Court",
  visualTheme: "riftblade",
  playerStart: { x: 2, y: 8 },
  bossTrial: { onlyEngaged: true, exit: { map: "overworld", x: 118, y: 18 }, delay: 1.5 },

  legend: {
    "x": { tile: "floor", portal: { map: "overworld", x: 118, y: 18 } },
    "B": { tile: "floor", enemy: "riftbladeAdept" },
    "m": { tile: "floor", message: "Sharp attacks break Mira's ward. Raise a reflector, then dodge the outgoing blades. It sends one returning blade back at her!" },
    "H": { tile: "floor", chest: { heal: true, name: "a perfectly folded star-cookie" } },
    "R": { tile: "rock", on: "floor" },
    "F": { tile: "floor", rest: true, restText: "Mira's fire restores every heart and all mana." },
  },

  tiles: [
    "############################",
    "#ffffffffffffffffffffffffff#",
    "#fffRffffffffffffffffffRfff#",
    "#ffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#",
    "#ffffffffffffRfffffffffffff#",
    "#ffffffffffffffffffffffffff#",
    "#ffffHfffffffffffffffffffff#",
    "xffmfffffffffffffffffBfffff#",
    "#ffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#",
    "#ffFfffffffffRfffffffffffff#",
    "#ffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#",
    "#fffRffffffffffffffffffRfff#",
    "#ffffffffffffffffffffffffff#",
    "############################",
  ],
});

/* ================== FORM TRIALS (28 x 17) ================== */

function makeFormTrialArena(variant) {
  const w = 28, h = 17;
  const rows = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1) ? "#" : "f"));
  const put = (x, y, ch) => { rows[y][x] = ch; };
  put(0, 8, "x"); put(4, 8, "m"); put(6, variant % 2 ? 5 : 11, "H"); put(22, 8, "B");
  const rocks = [
    [[8,3],[17,4],[13,12],[23,14]],
    [[10,3],[19,3],[14,13],[23,11]],
    [[8,4],[16,3],[12,13],[21,13]],
    [[9,3],[18,3],[9,13],[18,13]],
  ][variant % 4];
  rocks.forEach(([x, y]) => put(x, y, "R"));
  return rows.map((row) => row.join(""));
}

registerMap({
  id: "moleTrial", name: "The Royal Burrow", playerStart: { x: 3, y: 8 },
  visualTheme: "mole",
  bossTrial: { onlyEngaged: true, exit: { map: "overworld", x: 40, y: 1 }, delay: 1.5 },
  legend: {
    "x": { tile: "floor", portal: { map: "overworld", x: 40, y: 1 } },
    "B": { tile: "floor", enemy: "moleMonarch" },
    "m": { tile: "floor", message: "Loosen a cracked root, lead Bram through it, then walk into an opening for a shortcut under his stomp. Blunt attacks break his ward." },
    "H": { tile: "floor", chest: { heal: true, name: "an underground shortbread" } },
    "R": { tile: "rock", on: "floor" },
    "F": { tile: "floor", rest: true, restText: "Bram’s fire restores every heart and all mana." },
  },
  tiles: makeFormTrialArena(0).map((row,y)=>y===11?row.slice(0,3)+'F'+row.slice(4):row),
});

registerMap({
  id: "vampireTrial", name: "The Dusk Court", playerStart: { x: 3, y: 8 },
  visualTheme: "vampire",
  bossTrial: { onlyEngaged: true, exit: { map: "overworld", x: 50, y: 78 }, delay: 1.5 },
  legend: {
    "x": { tile: "floor", portal: { map: "overworld", x: 50, y: 78 } },
    "B": { tile: "floor", enemy: "countessCarmine" },
    "m": { tile: "floor", message: "Uncover a moon lamp, then step aside. Strike Vesper’s shadow in the light. Hit a covered lamp to choose the next step. Dark attacks break her ward." },
    "H": { tile: "floor", chest: { heal: true, name: "a suspiciously red velvet cookie" } },
    "F": { tile: "floor", rest: true, restText: "Vesper’s fire restores every heart and all mana." },
    "R": { tile: "rock", on: "floor" },
  },
  tiles: makeFormTrialArena(1).map((row,y)=>y===11?row.slice(0,3)+'F'+row.slice(4):row),
});

registerMap({
  id: "jesterTrial", name: "The Wayward Stage", playerStart: { x: 3, y: 8 },
  visualTheme: "jester",
  bossTrial: { onlyEngaged: true, exit: { map: "overworld", x: 118, y: 60 }, delay: 1.5 },
  legend: {
    "x": { tile: "floor", portal: { map: "overworld", x: 118, y: 60 } },
    "B": { tile: "floor", enemy: "royalFool" },
    "m": { tile: "floor", message: "Splash a landed custard pie before it pops, then follow the crumbs through Tansy’s cards. Sharp attacks break her ward." },
    "H": { tile: "floor", chest: { heal: true, name: "a custard-proof cookie" } },
    "R": { tile: "rock", on: "floor" },
    "F": { tile: "floor", rest: true, restText: "Tansy’s fire restores every heart and all mana." },
  },
  tiles: makeFormTrialArena(2).map((row,y)=>y===11?row.slice(0,3)+'F'+row.slice(4):row),
});

registerMap({
  id: "godTrial", name: "The Final Firmament", playerStart: { x: 3, y: 8 },
  visualTheme: "god",
  bossTrial: { exit: { map: "overworld", x: 110, y: 1 }, delay: 1.7 },
  legend: {
    "x": { tile: "floor", portal: { map: "overworld", x: 110, y: 1 } },
    "B": { tile: "floor", enemy: "godAvatar" },
    "m": { tile: "floor", message: `You've learned ${G.PACING.finalBreadth} shapes and mastered ${G.PACING.finalSpecialists} favorites. Now use what you've learned to reach Meridian. Unhook a silk knot to guide the bead onto one road, rebuild a bridge stone to cross the other, and break his Light or Dark ward.` },
    "H": { tile: "floor", chest: { heal: true, name: "the last cookie (allegedly)" } },
    "R": { tile: "rock", on: "floor" },
  },
  tiles: makeFormTrialArena(3),
});

/* ================== SHATTERCOAST EXPANSION ================== */

function makeShattercoastTiles() {
  const w = 48, h = 30;
  const rows = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1) ? "r" : "."));
  const put = (x, y, ch) => { rows[y][x] = ch; };
  // A broad crossroad keeps the five landmarks readable on a phone while
  // tide pools and stone shelves make movement visually measurable.
  for (let x = 1; x < w - 1; x++) for (let y = 13; y <= 15; y++) put(x, y, "p");
  for (let y = 1; y < h - 1; y++) for (let x = 22; x <= 24; x++) put(x, y, "p");
  // Four weathered approaches radiate from the coliseum. Salt shelves and
  // tidal fingers break up the old empty lawn without sealing any trial.
  for (const [left, top, bottom] of [[10, 5, 13], [35, 5, 13], [10, 15, 24], [35, 15, 24]])
    for (let y = top; y <= bottom; y++) for (let x = left; x <= left + 2; x++) put(x, y, "p");
  for (let y = 3; y <= 9; y++) for (let x = 4; x <= 9; x++) put(x, y, "w");
  for (let y = 20; y <= 26; y++) for (let x = 38; x <= 43; x++) put(x, y, "w");
  for (const [left, right, y] of [[14,19,4],[16,20,5],[27,32,4],[28,33,6],
    [14,19,24],[15,20,26],[27,32,23],[29,34,25]])
    for (let x = left; x <= right; x++) put(x, y, "r");
  for (const [left, right, y] of [[2,7,10],[3,8,11],[39,44,18],[38,43,19]])
    for (let x = left; x <= right; x++) put(x, y, "w");
  [[17,8],[37,10],[9,20],[31,22],[35,26]].forEach(([x,y]) => put(x,y,"r"));
  [[8,12,"9"],[14,17,"8"],[19,7,"6"],[32,8,"0"],[35,17,"4"],[40,12,"9"],[25,22,"0"],[7,25,"6"]]
    .forEach(([x,y,ch]) => put(x,y,ch));
  put(w - 1, 14, "x");
  put(23, 0, "F");
  put(11, 5, "T"); put(36, 5, "K"); put(11, 24, "A"); put(36, 24, "D");
  put(23, 14, "G"); put(19, 14, "m"); put(27, 14, "H");
  put(11, 9, "a"); put(36, 9, "b"); put(11, 20, "c"); put(36, 20, "d");
  put(25, 10, "p"); put(26, 10, "p");
  return rows.map((row) => row.join(""));
}

registerMap({
  id: "shattercoast", name: "Shattercoast", playerStart: { x: 45, y: 14 },
  fences: [
    { x: 19, y: 12, length: 5, dir: "v", style: "arena" },
    { x: 28, y: 12, length: 5, dir: "v", style: "arena" },
  ],
  legend: {
    "x": { tile: "path", portal: { map: "overworld", x: 1, y: 65 }, portalStyle: "gap", seamless: true },
    "F": { tile: "path", portal: { map: "frostbellTundra", x: 23, y: 27 }, portalStyle: "gap", seamless: true },
    "4": { tile: "grass", enemy: "wisp" }, "5": { tile: "grass", enemy: "brute" },
    "6": { tile: "grass", enemy: "thornling" }, "7": { tile: "grass", enemy: "pebblebeast" },
    "8": { tile: "grass", enemy: "shade" },
    "9": { tile: "grass", enemy: "tideCrab" }, "0": { tile: "grass", enemy: "starMote" },
    "T": { tile: "path", portal: { map: "turtleTrial", x: 3, y: 8 }, portalStyle: "trial", portalTheme: "turtle" },
    "K": { tile: "path", portal: { map: "samuraiTrial", x: 3, y: 8 }, portalStyle: "trial", portalTheme: "samurai" },
    "A": { tile: "path", portal: { map: "astronomerTrial", x: 3, y: 8 }, portalStyle: "trial", portalTheme: "astronomer" },
    "D": { tile: "path", portal: { map: "druidTrial", x: 3, y: 8 }, portalStyle: "trial", portalTheme: "druid" },
    "G": { tile: "path", portal: { map: "gauntletArena", x: 3, y: 8 }, portalStyle: "trial", portalTheme: "god" },
    "m": { tile: "path", message: "Four guardians teach four new forms. The central coliseum remixes every guardian you have already defeated." },
    "a": { tile: "path", message: "BREAKWATER BASTION · Marlo, Breakwater Keeper, guards a shell that yields to blunt force. Follow the marked channel through his tide." },
    "b": { tile: "path", message: "FOLDROAD HALL · Sharp attacks break Sumi’s ward. Strike the loose fold, then step away to open the paper." },
    "c": { tile: "path", message: "STARPATH OBSERVATORY · Light breaks Nell's ward. The quiet band between her bright orbits is safe." },
    "d": { tile: "path", message: "WALKING GARDEN · Dark breaks Grandmother Briar's ward. Her flowerbeds leave a path and a clear center." },
    "H": { tile: "path", chest: { heal: true, name: "a salt-spark cookie" } },
  },
  tiles: makeShattercoastTiles(),
});

function makeExpansionTrialArena(variant) {
  const rows = makeFormTrialArena(variant).map((row) => row.split(""));
  rows[8][0] = "x"; rows[8][4] = "m"; rows[8][22] = "B";
  return rows.map((row) => row.join(""));
}

[
  { id: "turtleTrial", name: "The Breakwater Bastion", theme: "turtle", boss: "admiralTortoise", variant: 0,
    exit: { x: 11, y: 5 }, sign: "Blunt opens Marlo’s ward. Open a driftwood gate, then walk with its current for a quick approach. The marked safe channel is another way through." },
  { id: "samuraiTrial", name: "The Foldroad Hall", theme: "samurai", boss: "paperRonin", variant: 1,
    exit: { x: 36, y: 5 }, sign: "Sharp breaks Sumi’s ward. Strike a paper flap, then step away to unfold a road through her continuing cuts." },
  { id: "astronomerTrial", name: "The Starpath Observatory", theme: "astronomer", boss: "professorPerihelion", variant: 2,
    exit: { x: 11, y: 24 }, sign: "Light breaks Nell’s ward. Stay between her circles to collect little planets. Carry them close; each catches one of her stars." },
  { id: "druidTrial", name: "The Walking Garden", theme: "druid", boss: "grandmotherBriar", variant: 3,
    exit: { x: 36, y: 24 }, sign: "Dark opens Briar’s ward. Clip a pink bud to keep that path through later blooms. Other flowers continue; the middle stays clear." },
].forEach((trial) => registerMap({
  id: trial.id, name: trial.name, visualTheme: trial.theme, playerStart: { x: 3, y: 8 },
  bossTrial: { onlyEngaged:true, exit: { map: "shattercoast", x: trial.exit.x, y: trial.exit.y }, delay: 1.7 },
  legend: {
    "x": { tile: "floor", portal: { map: "shattercoast", x: trial.exit.x, y: trial.exit.y } },
    "B": { tile: "floor", enemy: trial.boss }, "m": { tile: "floor", message: trial.sign },
    "H": { tile: "floor", chest: { heal: true, name: "a guardian's travel biscuit" } },
    "R": { tile: "rock", on: "floor" },
    "F":{tile:"floor",rest:true,restText:(trial.id==='turtleTrial'?'Marlo’s':trial.id==='samuraiTrial'?'Sumi’s':trial.id==='druidTrial'?'Briar’s':'Nell’s')+' fire restores every heart and all mana.'},
  },
  tiles: makeExpansionTrialArena(trial.variant).map((row,y)=>y===11?row.slice(0,3)+'F'+row.slice(4):row),
}));

registerMap({
  id: "gauntletArena", name: "The Manyfold Coliseum", visualTheme: "god", playerStart: { x: 3, y: 8 },
  bossTrial: { exit: { map: "shattercoast", x: 23, y: 14 }, delay: 1.7 },
  legend: {
    "x": { tile: "floor", portal: { map: "shattercoast", x: 23, y: 14 } },
    "m": { tile: "floor", message: "Choose your procession from the Gauntlet page. A recovery fire restores every heart and three mana between duels." },
    "R": { tile: "rock", on: "floor" },
  },
  tiles: [
    "############################", "#ffffffffffffffffffffffffff#", "#fffRffffffffffffffffffRfff#",
    "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#", "xffmfffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#", "#fffRffffffffffffffffffRfff#",
    "#ffffffffffffffffffffffffff#", "############################",
  ],
});

registerMap({
  id: "manyfoldExpedition", name: "The Shifting Path", visualTheme: "riftblade", playerStart: { x: 6, y: 8 },
  legend: {
    "m": { tile: "floor", message: "The Manyfold rearranges after every chamber. Every borrowed form, art, and blessing fades when you return home." },
    "R": { tile: "rock", on: "floor" },
  },
  tiles: [
    "############################", "#ffffffffffffffffffffffffff#", "#fffRffffffffffffffffffRfff#",
    "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#", "#fffffmffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffff#", "#ffffffffffffffffffffffffff#", "#fffRffffffffffffffffffRfff#",
    "#ffffffffffffffffffffffffff#", "############################",
  ],
});

/* ================== THE OLD DUNGEON (30 x 18) ================== */

registerMap({
  id: "dungeon",
  name: "The Old Dungeon",
  playerStart: { x: 15, y: 14 },
  wayfinderPost: { x: 13, y: 15 },

  legend: {
    "2": { tile: "floor", enemy: "bat" },
    "3": { tile: "floor", enemy: "bones" },
    "4": { tile: "floor", enemy: "wisp" },
    "5": { tile: "floor", enemy: "brute" },
    "m": { tile: "floor", message: "A rumble echoes... the Brute guarding the treasure HATES sharp things." },
    "x": { tile: "floor", portal: { map: "overworld", x: 60, y: 1 } },
    "K": { tile: "floor", chest: { item: "knights-crest", name: "the Knight's Crest" } },
    "H": { tile: "floor", chest: { heal: true, name: "a dusty (but delicious) cookie" } },
    "R": { tile: "rock", on: "floor" },
  },

  tiles: [
    "#############################",
    "#KffffffH############fff4fff#",
    "#ffffffff############ff2ffff#",
    "#ffffffff############fffff2f#",
    "#ffffffff############ffffff##",
    "####f################f#######",
    "#fff5fffffffffffffffffffffff#",
    "#ffffff3ffffffffffffff3fffff#",
    "#ffffffffffff2ffffffffffffff#",
    "#ffRffffffffffffffffffffRfff#",
    "#ffffffffffff3ffffffffffffff#",
    "#ffffffffffffffffff2ffffffff#",
    "#fff3ffffffffffffffffff3ffff#",
    "#ffffffmffffffffffffffffffff#",
    "###########fffffffff#########",
    "###########fffffffff#########",
    "###########ffffxffff#########",
    "#############################",
  ],
});

/* ================== YOUR TOWN (30 x 18) ================== */

registerMap({
  id: "town",
  name: "Your Town",
  playerStart: { x: 15, y: 14 },
  fences: [
    { x: 4, y: 3, length: 3, dir: "h", style: "town" },
    { x: 21, y: 3, length: 3, dir: "h", style: "town" },
    { x: 4, y: 7, length: 3, dir: "h", style: "town" },
    { x: 21, y: 7, length: 3, dir: "h", style: "town" },
    { x: 4, y: 11, length: 3, dir: "h", style: "town" },
    { x: 21, y: 11, length: 3, dir: "h", style: "town" },
    { x: 4, y: 15, length: 3, dir: "h", style: "town" },
    { x: 21, y: 15, length: 3, dir: "h", style: "town" },
  ],

  legend: {
    "a": { tile: "grass", townPlot: "a" },
    "b": { tile: "grass", townPlot: "b" },
    "c": { tile: "grass", townPlot: "c" },
    "d": { tile: "grass", townPlot: "d" },
    "e": { tile: "grass", townPlot: "e" },
    "f": { tile: "grass", townPlot: "f" },
    "g": { tile: "grass", townPlot: "g" },
    "h": { tile: "grass", townPlot: "h" },
    "P": { tile: "grass", playerHouse: true },
    "H": { tile: "path", portal: { map: "playerHouse", x: 7, y: 7 } },
    "s": { tile: "grass", message: "Walk onto an empty plot to build a house. Houses cost town spirit." },
    "B": { tile: "grass", message: "Requests from across the world gather on the Hero Board. Choose one whenever the road calls again." },
    "x": { tile: "grass", portal: { map: "overworld", x: 60, y: 45 } },
  },

  tiles: [
    "tttttttttttttttttttttttttttttt",
    "t............PPPP............t",
    "t....a.......PPPP....b.......t",
    "t.............H..............t",
    "t..tttt......p......tttt.....t",
    "t............p...............t",
    "t....c.......p.......d.......t",
    "t............p...............t",
    "tppppppppppppppppppppppppppppt",
    "t............B...............t",
    "t....e.......p.......f.......t",
    "t............p...............t",
    "t..tttt......p......tttt.....t",
    "t............p...............t",
    "t....g.......p.......h.......t",
    "t............p...............t",
    "t.............x..............t",
    "tttttttttttttttttttttttttttttt",
  ],
});

/* ================== PLAYER HOUSE (15 x 10) ================== */

registerMap({
  id: "playerHouse",
  name: "Your House",
  playerStart: { x: 7, y: 6 },

  legend: {
    "x": { tile: "floor", portal: { map: "town", x: 14, y: 4 } },
    "b": { tile: "floor", rest: true, restText: "Rested at home. HP and mana restored." },
    "c": { tile: "floor", chest: { heal: true, name: "your emergency cookie stash" } },
    "r": { tile: "rock", on: "floor" },
  },

  tiles: [
    "###############",
    "#fffffffffffff#",
    "#ffbfffffffcff#",
    "#fffffffffffff#",
    "#ffffrffffrfff#",
    "#fffffffffffff#",
    "#ffffffxffffff#",
    "#fffffffffffff#",
    "#fffffffffffff#",
    "###############",
  ],
});

/* ================== MISTWOOD (30 x 19) ================== */
function makeMistwoodTiles() {
  const rows=Array.from({length:19},(_,y)=>Array.from({length:30},(_,x)=>x===0||y===0||x===29||y===18?"t":"."));
  const put=(x,y,c)=>rows[y][x]=c;
  // A long root ridge divides the wood; north and south loops stay open.
  for(let y=2;y<=16;y++)if(![5,6,15,16].includes(y))put(14,y,"t");
  for(const [x,y]of [[3,3],[4,3],[9,3],[10,3],[5,8],[6,8],[9,9],[10,9],[3,11],[4,11],[10,12],[11,12],[5,16],[6,16],
    [18,3],[19,3],[25,3],[26,3],[18,8],[19,8],[24,8],[25,8],[18,11],[19,11],[26,11],[27,11],[19,16],[20,16]])put(x,y,"t");
  // Three distinct clearings lead away from the southern entrance.
  for(const [x,y,c]of [[14,18,"x"],[15,17,"m"],[6,5,"."],[23,5,"."],[7,13,"."],[4,7,"H"],
    [8,4,"1"],[4,5,"2"],[21,4,"3"],[25,6,"2"],[5,13,"1"],[9,14,"3"],[18,13,"1"],[23,15,"A"]])put(x,y,c);
  return rows.map(row=>row.join(""));
}
registerMap({
  id: "mistwood", name: "Mistwood", playerStart: { x: 15, y: 17 },
  legend: {
    "1": { tile: "grass", enemy: "slime" },
    "2": { tile: "grass", enemy: "bat" },
    "3": { tile: "grass", enemy: "bones" },
    "A": { tile: "grass", enemy: "ancientTreant" },
    "m": { tile: "grass", message: "Three old trail bells wait in the northwest, northeast, and southwest clearings. Wake their voices and the roots may remember the middle road. The Treant keeps the southeast clearing." },
    "x": { tile: "grass", portal: { map: "overworld", x: 20, y: 1 }, portalStyle: "gap", seamless: true },
    "H": { tile: "grass", chest: { heal: true, name: "a berry pie hidden under leaves" } },
  },
  tiles: makeMistwoodTiles(),
});

/* ================== SUNKEN MARSH (30 x 19) ================== */

function makeSunkenMarshTiles() {
  const w = 30, h = 19;
  const rows = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1) ? "t" : "."));
  const put = (x, y, ch) => { rows[y][x] = ch; };
  const pond = (cx, cy, rx, ry) => {
    for (let y = cy - ry; y <= cy + ry; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        const wobble = G.util.hash2(x + 31, y + 19) * 0.22;
        if (((x - cx) ** 2) / (rx * rx) + ((y - cy) ** 2) / (ry * ry) < 0.72 + wobble) put(x, y, "w");
      }
    }
  };

  // Broad ponds give the marsh a shape without enclosing walkable pockets.
  pond(7, 4, 4, 2);
  pond(22, 4, 4, 2);
  pond(7, 14, 4, 2);
  pond(23, 14, 4, 2);

  // A three-tile causeway and crossing keep every bank connected and make
  // the intended route readable even when enemies crowd it.
  for (let x = 0; x < w - 1; x++) for (let y = 8; y <= 10; y++) put(x, y, "p");
  for (let y = 1; y < h - 1; y++) for (let x = 14; x <= 16; x++) put(x, y, "p");

  // The court occupies the far bank. Arrival has space to read the routes.
  for(let y=6;y<=12;y++)for(let x=2;x<=12;x++)put(x,y,".");
  for(let x=2;x<=28;x++)put(x,9,"p");
  // Hold the banks outside attention range. The ferry is a quiet rest spot,
  // and the side-route creatures give the court room for its own phrase.
  [[20,2,"4"],[20,5,"1"],[17,3,"2"],[19,16,"8"],
   [20,13,"1"],[17,16,"2"],[12,2,"4"],[11,16,"1"]].forEach(([x,y,ch])=>put(x,y,ch));
  put(w-1,9,"x");put(26,9,"m");put(28,9,"F");put(12,15,"H");put(6,9,"Q");
  put(15,3,"n");put(15,15,"s");put(3,3,"r");
  return rows.map((row) => row.join(""));
}

registerMap({
  id: "sunkenMarsh",
  name: "Sunken Marsh",
  bossTrial: {worldBoss:true,onlyEngaged:true,exit:{map:"sunkenMarsh",x:27,y:9},delay:1.2},
  playerStart: { x: 27, y: 9 },
  fences: [
    { x: 2, y: 7, length: 10, dir: "h", style: "marsh" },
    { x: 18, y: 7, length: 10, dir: "h", style: "marsh" },
    { x: 2, y: 11, length: 10, dir: "h", style: "marsh" },
    { x: 18, y: 11, length: 10, dir: "h", style: "marsh" },
  ],

  legend: {
    "1": { tile: "grass", enemy: "slime", guardPost: true },
    "2": { tile: "grass", enemy: "bat", guardPost: true },
    "4": { tile: "grass", enemy: "wisp", guardPost: true },
    "8": { tile: "grass", enemy: "shade", guardPost: true },
    "Q": { tile: "grass", enemy: "mireQueen", guardPost: true },
    "F": { tile: "path", rest: true },
    "m": { tile: "path", message: "FERRY NOTICE: The Queen is on the west bank. Open the north and south sluices to weaken her veil. Dark magic breaks what remains. A Rat can reach the little salvage hatch in the northwest wreck." },
    "n": { tile: "path" }, "s": { tile: "path" }, "r": { tile: "grass" },
    "x": { tile: "path", portal: { map: "overworld", x: 1, y: 30 }, portalStyle: "gap", seamless: true },
    "H": { tile: "grass", chest: { heal: true, name: "a soggy-but-magical cookie" } },
  },

  tiles: makeSunkenMarshTiles(),
});

/* ================== EMBER RIDGE (30 x 19) ================== */

registerMap({
  id: "emberRidge",
  bossTrial: {worldBoss:true,onlyEngaged:true,exit:{map:"emberRidge",x:3,y:11},delay:1.2},
  name: "Ember Ridge",
  visualTheme: "ember",
  playerStart: { x: 2, y: 9 },

  legend: {
    "2": { tile: "floor", enemy: "bat", guardPost:true },
    "3": { tile: "floor", enemy: "bones", guardPost:true },
    "5": { tile: "floor", enemy: "brute", guardPost: true },
    "8": { tile: "floor", enemy: "shade", guardPost: true },
    "N": { tile: "floor", enemy: "eclipseKnight", guardPost:true },
    "F": { tile: "floor", rest:true },
    "m": { tile: "floor", message: "The Eclipse Knight waits in the eastern court. DARK breaks his ward. North and south, two watchfires remember their guards: awaken them for a fight, recovery, and town spirit. The direct road is yours too." },
    "c": { tile: "floor", message: "COAL WATCH: Wake the fire, defeat its guards, and carry its warmth onward. One brute, one rattling assistant. Neither has taken a break in years." },
    "a": { tile: "floor", message: "ASH WATCH: A shade and a skeleton kept the last watch. Light their fire when you are ready to fight. Every road deserves someone waiting with a lantern." },
    "x": { tile: "floor", portal: { map: "overworld", x: 118, y: 45 }, portalStyle: "gap", seamless: true },
    "H": { tile: "floor", chest: { heal: true, name: "a warm cinnamon cookie" } },
    "R": { tile: "rock", on: "floor" },
  },

  tiles: [
    "##############################",
    "#ffffffffffffffffffffffffffff#",
    "#fffRffffffffffffRffffRfffRff#",
    "#ffffRffffffffffffRf2ffffffff#",
    "#ffffffcffffffff3ffffffffffff#",
    "#ffffffffffffffffffffffffffff#",
    "#ffffRRRffRRRRffRRRffffffffff#",
    "#ffffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffffff#",
    "xfffmfffffff5ff8ffHfffffNffff#",
    "#ffffffffffffffffffffffffffff#",
    "#ffFfffffffffffffffffffffffff#",
    "#ffffRRRffRRRRffRRRffffffffff#",
    "#ffffffffffffffffffffffffffff#",
    "#ffffffffffafffffff5fffffffff#",
    "#ffffRffffffffffffRf2ffffffff#",
    "#fffRffffffffffffffRffRfffRff#",
    "#ffffffffffffffffffffffffffff#",
    "##############################",
  ],
});

/* ================== STARFALL RUINS (30 x 19) ================== */

registerMap({
  id: "starfallRuins",
  name: "Starfall Ruins",
  visualTheme: "astronomer",
  playerStart: { x: 15, y: 1 },

  legend: {
    "2": { tile: "floor", enemy: "bat" },
    "3": { tile: "floor", enemy: "bones" },
    "4": { tile: "floor", enemy: "wisp" },
    "5": { tile: "floor", enemy: "brute" },
    "8": { tile: "floor", enemy: "shade" },
    "s": { tile: "floor", message: "THE OBSERVATORY: Restore Dawn in the northwest, Dusk in the northeast, and Midnight in the southeast. Then return to the star instrument at the south end of the central hall. The watchkeepers still wear their colored wards." },
    "m": { tile: "floor", message: "The astronomers spun starlight into a thread to guide lost travelers. Three lenses must look home before the instrument can weave again." },
    "x": { tile: "floor", portal: { map: "overworld", x: 90, y: 78 }, portalStyle: "gap", seamless: true },
    "H": { tile: "floor", chest: { heal: true, name: "an astronomer’s mooncake" } },
    "R": { tile: "rock", on: "floor" },
  },

  tiles: [
    "###############x##############",
    "#ffffffffffffffffffffffffffff#",
    "#ffffffffffffffffffffffffffff#",
    "#ffRfffRff#fffsffff#ffRfffRff#",
    "#fffffffff#ffffffff#fffffffff#",
    "#fffffff2f#ffffffff#ff3ffffff#",
    "#fffffffff#ffffffff#fffffffff#",
    "#ffff4ffffffffffffffffff8ffff#",
    "#ffffffffffff3fffffffffffffff#",
    "#ffffffffffffffff2fffffffffff#",
    "#####ff#######fff#######ff####",
    "#fffffffff#ffffffff#fffffffff#",
    "#fffffffff#fRfffffR#ffff5ffff#",
    "#ffffffffffffffmfffffffffffff#",
    "#ffffHffffffffffffffffffff4ff#",
    "#ffRfffRff#ffffffff#fffffffff#",
    "#fffffffff#ffffffff#ffRfffRff#",
    "#ffffffffffffffffffffffffffff#",
    "##############################",
  ],
});


/* ================== WHISPERING GROVE (30 x 18) ================== */

registerMap({
  id: "whispering-grove",
  name: "Whispering Grove",
  playerStart: { x: 20, y: 1 },

  legend: {
    "x": { tile: "grass", portal: { map: "overworld", x: 30, y: 77 }, portalStyle: "gap", seamless: true },
    "s": { tile: "grass", message: "A seed still sleeps in the southeast clearing. Carry it to the old stump in the southwest and the grove may remember its way home. The root curtain has a northern passage." },
    "m": { tile: "grass", message: "The oldest tree sheltered travelers here. Its roots still reach across the grove. Bring the Whispering Seed to the stump west of this sign." },
    "2": { tile: "grass", enemy: "bat" },
    "3": { tile: "grass", enemy: "bones" },
    "6": { tile: "grass", enemy: "thornling" },
    "7": { tile: "grass", enemy: "pebblebeast" },
    "C": { tile: "grass", chest: { heal: true, name: "a moonberry pie" } },
    "T": { tile: "grass", chest: { item: "whispering-seed", name: "the Whispering Seed" } },
  },

  tiles: [
    "ttttttttttttttttttttxttttttttt",
    "t...................pp.......t",
    "t.............t.....pp.......t",
    "t..wwww.......t.....sp.......t",
    "t..wwww.......p.....pp.......t",
    "t..wwww...7...p.....pp.......t",
    "t..wwww.......t.....pp.6.....t",
    "t.............t.....pp.......t",
    "t....ppppppppptpp3pppppppp...t",
    "t....ppppppppptppppppppppp...t",
    "t...Cp..6.....t..............t",
    "t....p........t....wwww..7...t",
    "t....p........t....wwww......t",
    "t....p.m......t....wwww......t",
    "t....p........t....wwww..T...t",
    "t.............t..............t",
    "t.............t.........2....t",
    "tttttttttttttttttttttttttttttt",
  ],
});

/* ================== WORLDWAKE EXPANSION ==================
   These broad regions share a reusable layout grammar: readable three-tile
   trails, open combat pockets, memorable camps, and several connections.
   Boundary portals slide directly into the neighboring landscape.          */

function makeWorldwakeRegionTiles(variant, hasGuardian, portals) {
  const w = 46, h = 29;
  const edge = variant === 2 || variant === 5 ? "r" : "t";
  const rows = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1) ? edge : "."));
  const put = (x, y, ch) => { if (x >= 0 && y >= 0 && x < w && y < h) rows[y][x] = ch; };

  // A winding but unmistakable main road. The wide middle crossing keeps
  // touch play from becoming a collision puzzle when several enemies gather.
  for (let x = 1; x < w - 1; x++) for (let y = 13; y <= 15; y++) put(x, y, "p");
  for (let y = 1; y < h - 1; y++) for (let x = 22; x <= 24; x++) put(x, y, "p");
  for (let x = 7; x <= 38; x++) put(x, 7 + Math.round(Math.sin((x + variant) * 0.32) * 2), "p");

  // Large terrain patches establish speed and direction without closing off
  // any destination. Water for lush/cold lands, rock shelves for dry ones.
  const patchChar = ["t", "r", "w", "t", "r", "w", "r", "r"][variant];
  const patches = [[7,4,4,2], [37,5,4,2], [8,23,5,2], [37,23,4,2]];
  for (const [cx, cy, rx, ry] of patches) {
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      const shape = ((x - cx) ** 2) / (rx * rx) + ((y - cy) ** 2) / (ry * ry);
      if (shape < 0.82 + G.util.hash2(x + variant * 17, y + 8) * 0.18) put(x, y, patchChar);
    }
  }

  // Re-open guaranteed loops around every patch.
  for (let x = 3; x <= 42; x++) { put(x, 3, "."); put(x, 25, "."); }
  for (let y = 3; y <= 25; y++) { put(3, y, "."); put(42, y, "."); }

  const enemySets = [
    ["1", "2", "6"], ["2", "3", "7"], ["4", "6", "7"], ["2", "6", "8"],
    ["3", "7", "0"], ["4", "8", "9"], ["2", "5", "0"], ["3", "5", "8"],
  ];
  [[12,5],[31,5],[8,11],[37,11],[10,19],[34,19],[17,24],[29,24]].forEach(([x, y], i) =>
    put(x, y, enemySets[variant][i % 3]));
  put(19, 18, ["a", "a", "b", "b", "c", "d", "d", "e"][variant]);

  // Only cut openings for real connections. The earlier four-exit template
  // left every region looking identical and made a few non-reciprocal exits
  // chain into other zones. A deliberate route is easier to read and escape.
  if (portals.x) put(0, 14, "x");
  if (portals.y) put(w - 1, 14, "y");
  if (portals.n) put(23, 0, "n");
  if (portals.s) put(23, h - 1, "s");
  if (hasGuardian) put(35, 8, "B");
  put(10, 14, "m"); put(27, 14, "H"); put(7, 20, "C");
  return rows.map((row) => row.join(""));
}

// Windscar's shelves create two approaches, with the caravan road between them.
function makeWindscarTiles(){
  const w=46,h=29,rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>x===0||y===0||x===w-1||y===h-1?"r":"."));
  const put=(x,y,c)=>rows[y][x]=c;
  for(let y=3;y<=11;y++)for(let x=12;x<=19;x++)if(!(x===12&&y<5)&&!(x===19&&y>9))put(x,y,"r");
  for(let y=17;y<=25;y++)for(let x=25;x<=30;x++)if(!(x===25&&y>23))put(x,y,"r");
  for(let y=3;y<=5;y++)for(let x=32;x<=40;x++)put(x,y,"r");
  for(let x=1;x<45;x++)for(let y=13;y<=15;y++)put(x,y,"p");
  // The upper traverse cuts through the first shelf and approaches the boss from the west.
  for(let x=7;x<=38;x++)for(const y of [7,8])put(x,y,"p");
  for(let y=7;y<=20;y++)for(const x of [7,8,33,34])put(x,y,"p");
  for(let x=7;x<=38;x++)put(x,21,"p");
  for(let y=15;y<=24;y++)put(38,y,"p");
  for(const [x,y,c]of [[0,14,"x"],[45,14,"y"],[35,8,"B"],[10,14,"m"],[37,22,"H"],[7,20,"C"],
    [10,6,"2"],[23,7,"7"],[24,10,"3"],[37,12,"2"],[17,19,"a"],[21,23,"7"],[34,23,"3"],[40,19,"2"]])put(x,y,c);
  return rows.map(row=>row.join(""));
}

function makeHangingGardensTiles(){
  const rows=Array.from({length:29},(_,y)=>Array.from({length:46},(_,x)=>x===0||y===0||x===45||y===28?"r":"."));
  const put=(x,y,c)=>rows[y][x]=c;
  // Two planted terraces drain into long channels; generous bridges join them.
  for(const y of [10,11,18,19])for(let x=12;x<=40;x++)put(x,y,"w");
  for(let x=1;x<45;x++)for(const y of [13,14,15])put(x,y,"p");
  for(let y=5;y<=25;y++)for(const x of [7,8,22,23,24,33,34,35])put(x,y,"p");
  for(let x=7;x<=39;x++)for(const y of [6,7,23,24])put(x,y,"p");
  for(const [x,y]of [[12,4],[13,4],[17,4],[18,4],[28,4],[29,4],[39,4],[40,4],[13,25],[14,25],[18,25],[19,25],[28,26],[29,26]])put(x,y,"t");
  for(const [x,y,c]of [[0,14,"x"],[45,14,"y"],[35,8,"B"],[10,14,"m"],[38,24,"H"],[7,20,"C"],
    [12,7,"6"],[19,8,"4"],[28,7,"7"],[40,14,"4"],[15,21,"6"],[29,22,"7"],[37,21,"b"]])put(x,y,c);
  return rows.map(row=>row.join(""));
}

function makeRootdeepTiles(){
  const rows=Array.from({length:29},(_,y)=>Array.from({length:46},(_,x)=>x===0||y===0||x===45||y===28?"t":"."));
  const put=(x,y,c)=>rows[y][x]=c;
  // Root walls divide the hollow into chambers, with broad woven doorways.
  for(let y=3;y<=25;y++)for(const x of [15,16,28,29])if(![6,7,8,13,14,15,22,23,24].includes(y))put(x,y,"t");
  for(let x=3;x<=42;x++)for(const y of [13,14,15,23])put(x,y,"p");
  for(let x=7;x<=38;x++)for(const y of [7,8])put(x,y,"p");
  for(let y=7;y<=24;y++)for(const x of [7,8,22,23,34,35])put(x,y,"p");
  for(const [x,y]of [[4,3],[5,3],[10,4],[11,4],[20,3],[21,3],[25,4],[26,4],[38,3],[39,3],[40,11],[41,11],[10,25],[11,25],[20,26],[21,26],[39,25],[40,25]])put(x,y,"t");
  for(const [x,y,c]of [[0,14,"x"],[45,14,"y"],[43,14,"q"],[35,8,"B"],[10,14,"m"],[37,23,"H"],[7,20,"C"],
    [10,7,"b"],[20,9,"6"],[25,7,"2"],[39,14,"8"],[12,20,"6"],[23,20,"b"],[33,24,"8"]])put(x,y,c);
  return rows.map(row=>row.join(""));
}

function makeGlasswaterTiles(){
  const rows=Array.from({length:29},(_,y)=>Array.from({length:46},(_,x)=>x===0||y===0||x===45||y===28?"r":"."));
  const put=(x,y,c)=>rows[y][x]=c;
  for(let y=3;y<=10;y++)for(let x=12;x<=17;x++)if(y!==7&&y!==8)put(x,y,"r");
  for(let y=4;y<=11;y++)for(let x=29;x<=32;x++)if(y!==7&&y!==8)put(x,y,"r");
  // A low shelf interrupts the meridian; the eastern loop reaches the south gate first.
  for(const y of [19,20])for(let x=16;x<=29;x++)put(x,y,"r");
  for(let x=1;x<=40;x++)for(const y of [13,14,15])put(x,y,"p");
  for(let x=7;x<=38;x++)for(const y of [7,8])put(x,y,"p");
  for(let y=6;y<=18;y++)for(const x of [22,23,24])put(x,y,"p");
  for(let y=8;y<=25;y++)for(const x of [35,36])put(x,y,"p");
  for(let x=22;x<=36;x++)for(const y of [24,25])put(x,y,"p");
  for(let y=21;y<=27;y++)for(const x of [22,23,24])put(x,y,"p");
  for(const [x,y,c]of [[0,14,"x"],[23,28,"s"],[10,14,"m"],[37,9,"H"],[7,20,"C"],
    [10,6,"0"],[20,9,"7"],[34,6,"c"],[39,11,"3"],[13,18,"c"],[31,22,"7"],[20,25,"0"]])put(x,y,c);
  return rows.map(row=>row.join(""));
}

function makeFrostbellTiles(){
  const rows=Array.from({length:29},(_,y)=>Array.from({length:46},(_,x)=>x===0||y===0||x===45||y===28?"r":"."));
  const put=(x,y,c)=>rows[y][x]=c;
  // Three frozen basins leave a broad eastern belfry and a southern arrival road.
  for(const [left,top,right,bottom]of [[5,3,18,10],[12,18,19,25],[27,18,40,24]])
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)put(x,y,"w");
  for(let x=3;x<45;x++)for(const y of [13,14,15])put(x,y,"p");
  for(let y=6;y<28;y++)for(const x of [22,23,24])put(x,y,"p");
  for(let x=7;x<=38;x++)for(const y of [7,8,21,22])put(x,y,"p");
  for(let y=7;y<=24;y++)for(const x of [7,8,34,35,36])put(x,y,"p");
  for(const [x,y,c]of [[23,28,"s"],[45,14,"y"],[35,8,"B"],[23,17,"m"],[38,22,"H"],[7,20,"C"],
    [10,8,"d"],[21,5,"4"],[26,10,"8"],[40,15,"9"],[10,17,"4"],[18,22,"d"],[30,26,"8"]])put(x,y,c);
  return rows.map(row=>row.join(""));
}

function makeStormspineTiles(){
  const rows=Array.from({length:29},(_,y)=>Array.from({length:46},(_,x)=>x===0||y===0||x===45||y===28?"r":"."));
  const put=(x,y,c)=>rows[y][x]=c;
  // Staggered ridges frame a wide caravan road and a southern lantern trail.
  for(const [left,top,right,bottom]of [[11,3,17,11],[24,3,28,10],[13,18,18,25],[27,18,31,25]])
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)put(x,y,"r");
  for(let x=1;x<45;x++)for(const y of [13,14,15])put(x,y,"p");
  for(let x=7;x<=38;x++)for(const y of [7,8,22,23])put(x,y,"p");
  for(let y=7;y<=24;y++)for(const x of [7,8,21,22,35,36])put(x,y,"p");
  for(const [x,y,c]of [[0,14,"x"],[45,14,"y"],[35,8,"B"],[10,14,"m"],[38,23,"H"],[7,20,"C"],
    [10,7,"d"],[20,5,"0"],[22,10,"2"],[40,15,"5"],[11,23,"d"],[24,24,"0"],[35,19,"5"]])put(x,y,c);
  return rows.map(row=>row.join(""));
}

function makeTitanGraveTiles(){
  const rows=Array.from({length:29},(_,y)=>Array.from({length:46},(_,x)=>x===0||y===0||x===45||y===28?"r":"."));
  const put=(x,y,c)=>rows[y][x]=c;
  // Broken ribs frame the pilgrim roads, leaving the northeast heart chamber open.
  for(const [left,top,right,bottom]of [[8,3,11,11],[17,3,19,10],[13,18,16,26],[27,18,30,26],[37,18,40,21]])
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)put(x,y,"r");
  for(let x=1;x<=42;x++)for(const y of [13,14,15])put(x,y,"p");
  for(let y=1;y<=25;y++)for(const x of [22,23,24])put(x,y,"p");
  for(let x=6;x<=39;x++)for(const y of [7,8,23,24])put(x,y,"p");
  for(let y=7;y<=24;y++)for(const x of [6,7,34,35])put(x,y,"p");
  for(const [x,y,c]of [[0,14,"x"],[23,0,"n"],[23,28,"q"],[35,8,"B"],[23,12,"m"],[38,24,"H"],[7,20,"C"],
    [6,5,"e"],[15,9,"3"],[25,5,"8"],[39,15,"5"],[11,22,"e"],[22,26,"8"],[34,21,"3"]])put(x,y,c);
  return rows.map(row=>row.join(""));
}

const WORLDWAKE_COMMON_ENEMIES = {
  "1": { tile: "grass", enemy: "slime" }, "2": { tile: "grass", enemy: "bat" },
  "3": { tile: "grass", enemy: "bones" }, "4": { tile: "grass", enemy: "wisp" },
  "5": { tile: "grass", enemy: "brute" }, "6": { tile: "grass", enemy: "thornling" },
  "7": { tile: "grass", enemy: "pebblebeast" }, "8": { tile: "grass", enemy: "shade" },
  "9": { tile: "grass", enemy: "tideCrab" }, "0": { tile: "grass", enemy: "starMote" },
  "a": { tile: "grass", enemy: "sunHopper" }, "b": { tile: "grass", enemy: "loomling" },
  "c": { tile: "grass", enemy: "mirageSkater" }, "d": { tile: "grass", enemy: "bellMoth" },
  "e": { tile: "grass", enemy: "cairnWalker" },
  "C": { tile: "path", rest: true, restText: "The caravan campfire restores every heart and all mana." },
};

function worldwakeLegend(extra) {
  const common = {};
  for (const [key, cell] of Object.entries(WORLDWAKE_COMMON_ENEMIES)) common[key] = Object.assign({}, cell);
  return Object.assign(common, extra);
}

function caravanFenceLayout() {
  // A broad south opening keeps the camp visually welcoming and makes the
  // fence read as a rest area rather than another obstacle to navigate.
  return [
    { x: 5, y: 18, length: 5, dir: "h", style: "camp" },
    { x: 5, y: 18, length: 4, dir: "v", style: "camp" },
    { x: 9, y: 18, length: 4, dir: "v", style: "camp" },
  ];
}

[
  {
    id: "sunstepPrairie", name: "Sunstep Prairie", biome: "sunstep", variant: 0,
    message: "The land ahead has no doors. Keep walking and the horizon will carry you into the next region.",
    portals: {
      x: { map: "overworld", x: 118, y: 70 }, y: { map: "windscarCanyon", x: 2, y: 14 },
    },
    cache: { item: "sunstep-ribbon", name: "the Sunstep Ribbon" },
  },
  {
    id: "windscarCanyon", name: "Windscar Canyon", biome: "windscar", variant: 1,
    message: "Aurelia circles the northeast shelf. Choose a feather with a free attack, then step out of the marked flight. Its wind helps you approach; Sharp opens her ward. The south road reaches a feather cache; the caravan fire waits southwest.",
    portals: {
      x: { map: "sunstepPrairie", x: 43, y: 14 }, y: { map: "hangingGardens", x: 2, y: 14 },
    },
    guardian: { id: "skySovereign", retreat: { x: 8, y: 20 } },
    cache: { item: "windscar-feather", name: "a Windscar Feather" },
  },
  {
    id: "hangingGardens", name: "Hanging Gardens", biome: "gardens", variant: 2,
    message: "Pillar tends the northeast terrace. Strike a brass handle to slide its stone: shelter one lane and open an approach. Blunt opens his ward. The southern promenade reaches his singing keystone.",
    portals: {
      x: { map: "windscarCanyon", x: 43, y: 14 }, y: { map: "rootdeepHollow", x: 2, y: 14 },
    },
    guardian: { id: "oldMason", retreat: { x: 8, y: 20 } },
    cache: { item: "garden-keystone", name: "a singing Garden Keystone" },
  },
  {
    id: "rootdeepHollow", name: "Rootdeep Hollow", biome: "rootdeep", variant: 3,
    message: "Silver roads join the root chambers. Tess waits in the northeast loom; the southern thread leads to her silk cache. Follow the traveling bead. Unhook a thread before its knot to send the bead the other way; walk the slack route. Dark opens her ward.",
    portals: {
      x: { map: "hangingGardens", x: 43, y: 14 }, y: { map: "glasswaterDesert", x: 2, y: 14 },
    },
    guardian: { id: "silkMatriarch", retreat: { x: 8, y: 20 } },
    cache: { item: "rootdeep-silk", name: "the unbreakable Rootdeep Silk" },
  },
  {
    id: "glasswaterDesert", name: "Glasswater Desert", biome: "glasswater", variant: 4,
    message: "An old sundial stands north of the crossroads. The eastern shelf hides its missing prism. The long eastern loop reaches Titan Grave; the southern gate still demands the Lantern Mark.",
    portals: {
      x: { map: "rootdeepHollow", x: 43, y: 14 },
      s: { map: "titanGrave", x: 23, y: 1, mark: "light" },
    },
    cache: { item: "glasswater-prism", name: "the Glasswater Prism" },
  },
  {
    id: "frostbellTundra", name: "Frostbell Tundra", biome: "frostbell", variant: 5,
    message: "Bell arches mark the causeways across the frozen lakes. Bongle waits at the northeast belfry; a chime rests across the southern lake. Watch a little bell fill. A free tap while it shines rests that one echo; the other rings keep moving. Step between the waves. Light opens his ward.",
    portals: {
      s: { map: "shattercoast", x: 23, y: 2 }, y: { map: "stormspinePeaks", x: 2, y: 14 },
    },
    guardian: { id: "bellTitan", retreat: { x: 8, y: 20 } },
    cache: { item: "frostbell-chime", name: "a Frostbell Chime" },
  },
  {
    id: "stormspinePeaks", name: "Stormspine Peaks", biome: "stormspine", variant: 6,
    message: "Lanterns trace the passes through the ridges. Mallow waits on the northeast summit; the southern trail reaches a Stormglass Lantern. Dark attacks break his ward. Tap a destination peg and walk with its moving warm light through the fixed lightning lanes. The clear gaps also work. The eastern gate requires Bongle's Echo Mark.",
    portals: {
      x: { map: "frostbellTundra", x: 43, y: 14 },
      y: { map: "titanGrave", x: 2, y: 14, mark: "echo" },
    },
    guardian: { id: "lanternKeeper", retreat: { x: 8, y: 20 } },
    cache: { item: "stormglass-lantern", name: "the Stormglass Lantern" },
  },
  {
    id: "titanGrave", name: "Titan Grave", biome: "titan", variant: 7,
    message: "Broken ribs shelter the pilgrim roads. The northern spine returns to Glasswater; the southern memorial road holds the Titan's Smallest Memory. The Last Worldbearer waits northeast. Tap a loose stone to rebuild a crossing over a crack, or walk around its ends. Your bridges stay when the next crack turns. Step out of each falling stone’s fixed circle. Blunt opens his ward.",
    portals: {
      x: { map: "stormspinePeaks", x: 43, y: 14 },
      n: { map: "glasswaterDesert", x: 23, y: 27 },
      q: { map: "overworld", x: 114, y: 1, mark: "heart" },
    },
    guardian: { id: "lastWorldbearer", retreat: { x: 8, y: 20 } },
    cache: { item: "titan-memory", name: "the Titan's Smallest Memory" },
  },
].forEach((region) => {
  const p = region.portals;
  const guardian = region.guardian;
  const portalLegend = {};
  for (const key of ["x", "y", "n", "s", "q"]) {
    if (!p[key]) continue;
    portalLegend[key] = { tile: "path", portal: p[key], portalStyle: "gap", seamless: true, mark: p[key].mark };
  }
  registerMap({
    id: region.id, name: region.name, biome: region.biome, worldwake: true,
    fences: caravanFenceLayout(),
    worldBoss: guardian ? { enemy: guardian.id, region: region.name } : null,
    // Losing an open-world guardian fight returns Nobody to that region's
    // caravan fire and reloads the whole living landscape. The guardian and
    // ordinary creatures therefore begin the next attempt at full strength.
    bossTrial: guardian ? {
      worldBoss: true,
      exit: { map: region.id, x: guardian.retreat.x, y: guardian.retreat.y },
      delay: 2.1,
    } : null,
    playerStart: { x: 3, y: 14 },
    legend: worldwakeLegend(Object.assign(portalLegend, {
      // The Worldbearer is part of the same simulation as the roads, terrain,
      // caches, and ordinary enemies. There is deliberately no trial door.
      "B": guardian ? { tile: "path", enemy: guardian.id } : { tile: "path" },
      "m": { tile: "path", message: region.message },
      ...(region.id === "rootdeepHollow" ? { "q": { tile: "path", message: "EAST · GLASSWATER DESERT. The missing prism can wake an old sundial. This road is a detour; Shattercoast leads to Frostbell's Worldbearer. Glasswater's southern gate opens only with the Lantern Mark." } } : {}),
      "H": { tile: "path", chest: Object.assign({ heal: true }, region.cache) },
    })),
    tiles: region.id === "windscarCanyon" ? makeWindscarTiles() : region.id === "hangingGardens" ? makeHangingGardensTiles() : region.id === "rootdeepHollow" ? makeRootdeepTiles() : region.id === "glasswaterDesert" ? makeGlasswaterTiles() : region.id === "frostbellTundra" ? makeFrostbellTiles() : region.id === "stormspinePeaks" ? makeStormspineTiles() : region.id === "titanGrave" ? makeTitanGraveTiles() : makeWorldwakeRegionTiles(region.variant, !!guardian, p),
  });
});

function makeWorldbearerArena(variant) {
  const w = 38, h = 23;
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) =>
    (x === 0 || y === 0 || x === w - 1 || y === h - 1) ? "#" : "f"));
  const put = (x, y, ch) => { rows[y][x] = ch; };
  put(0, 11, "x"); put(4, 11, "m"); put(31, 11, "B"); put(8, 18, "H");
  const shapes = [
    [[13,4],[21,5],[16,17],[27,17]], [[12,5],[24,4],[15,17],[26,16]],
    [[14,4],[24,7],[12,16],[23,18]], [[11,4],[20,6],[28,5],[18,18]],
    [[14,5],[25,4],[11,17],[27,17]], [[11,5],[19,4],[27,6],[14,17],[25,18]],
  ][variant];
  shapes.forEach(([x, y]) => put(x, y, "R"));
  return rows.map((row) => row.join(""));
}

[
  { id: "griffinWorldback", name: "The Sky Sovereign's Back", theme: "griffin", boss: "skySovereign", exitMap: "windscarCanyon",
    sign: "The canyon drops away. What looked like an island opens one enormous golden eye." },
  { id: "golemWorldback", name: "The Old Mason's Crown", theme: "golem", boss: "oldMason", exitMap: "hangingGardens",
    sign: "The terraces rise beneath you. You were never climbing a garden; you were climbing its gardener." },
  { id: "weaverWorldback", name: "The Loom Below", theme: "weaver", boss: "silkMatriarch", exitMap: "rootdeepHollow",
    sign: "Each bridge tightens into a silver string. Somewhere in the dark, eight hands begin to applaud." },
  { id: "bellWorldback", name: "The Walking Belfry", theme: "bellkeeper", boss: "bellTitan", exitMap: "frostbellTundra",
    sign: "Snow falls upward as the frozen cathedral takes its first step in a thousand years." },
  { id: "lanternWorldback", name: "The Storm Lantern", theme: "lantern", boss: "lanternKeeper", exitMap: "stormspinePeaks",
    sign: "A warm light moves inside the storm. It turns toward you, hopeful and hungry." },
  { id: "colossusWorldback", name: "The Heart Under Stone", theme: "colossus", boss: "lastWorldbearer", exitMap: "titanGrave",
    sign: "The mountain kneels. Its heartbeat is slow enough to count between thunderclaps." },
].forEach((trial, variant) => registerMap({
  id: trial.id, name: trial.name, visualTheme: trial.theme, worldbearer: true, playerStart: { x: 3, y: 11 },
  // Kept as a safe migration route for saves made inside the old arenas.
  // Their masters now live visibly in the regions outside.
  legend: {
    "x": { tile: "floor", portal: { map: trial.exitMap, x: 34, y: 9 } },
    "B": { tile: "floor" },
    "m": { tile: "floor", message: `${trial.sign} Its master now walks the open region outside.` },
    "H": { tile: "floor", rest: true, restText: "The Worldbearer's quiet breath restores every heart and all mana." },
    "R": { tile: "rock", on: "floor" },
  },
  tiles: makeWorldbearerArena(variant),
}));
