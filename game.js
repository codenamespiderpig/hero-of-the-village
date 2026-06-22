const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const craftPanel = document.getElementById('craft-panel');
const craftList = document.getElementById('craft-list');
const learnPanel = document.getElementById('learn-panel');
const learnList = document.getElementById('learn-list');
const tutorialPanel = document.getElementById('tutorial-panel');
const tutorialTitle = document.getElementById('tutorial-title');
const tutorialSteps = document.getElementById('tutorial-steps');
const messageToast = document.getElementById('message-toast');

const sprites = { axe: null, sword: null, house: null, sheep: null, boar: null, ironOre: null, heroAxe: null, heroSword: null };
const SHEEP_TINT = { wild: null, tamed: 'rgba(160, 190, 240, 0.28)' };

const AXE_TINT = { pix: null, stone: 'rgba(140, 140, 150, 0.35)', iron: 'rgba(210, 220, 235, 0.45)', gem: 'rgba(180, 120, 255, 0.45)' };
const SWORD_TINT = { wooden: null, stone: 'rgba(130, 130, 140, 0.35)', iron: 'rgba(220, 225, 235, 0.45)', gem: 'rgba(200, 140, 255, 0.5)' };

function loadSprite(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadSprites() {
  const [axe, sword, house, sheep, boar, ironOre, heroAxe, heroSword] = await Promise.all([
    loadSprite('sprites/axe.svg'),
    loadSprite('sprites/sword.svg'),
    loadSprite('sprites/house.svg'),
    loadSprite('sprites/sheep.svg'),
    loadSprite('sprites/boar.svg'),
    loadSprite('sprites/iron-ore.svg'),
    loadSprite('sprites/hero-axe.svg'),
    loadSprite('sprites/hero-sword.svg'),
  ]);
  sprites.axe = axe;
  sprites.sword = sword;
  sprites.house = house;
  sprites.sheep = sheep;
  sprites.boar = boar;
  sprites.ironOre = ironOre;
  sprites.heroAxe = heroAxe;
  sprites.heroSword = heroSword;
}

function drawToolSprite(img, x, y, size, tint) {
  if (!img) return false;
  ctx.drawImage(img, x, y, size, size);
  if (tint) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = tint;
    ctx.fillRect(x, y, size, size);
    ctx.restore();
  }
  return true;
}

function drawAnimalSprite(img, sx, sy, w, h, flipX, tint) {
  if (!img) return false;
  ctx.save();
  if (flipX) {
    ctx.translate(sx, sy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    if (tint) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = tint;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
  } else {
    ctx.drawImage(img, sx - w / 2, sy - h / 2, w, h);
    if (tint) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = tint;
      ctx.fillRect(sx - w / 2, sy - h / 2, w, h);
    }
  }
  ctx.restore();
  return true;
}

const hud = {
  wood: document.getElementById('wood-count'),
  stone: document.getElementById('stone-count'),
  food: document.getElementById('food-count'),
  string: document.getElementById('string-count'),
  wool: document.getElementById('wool-count'),
  iron: document.getElementById('iron-count'),
  cloth: document.getElementById('cloth-count'),
  medkits: document.getElementById('medkit-count'),
  gems: document.getElementById('gems-count'),
  seeds: document.getElementById('seeds-count'),
  bait: document.getElementById('bait-count'),
  axe: document.getElementById('axe-label'),
  sword: document.getElementById('sword-label'),
  shovel: document.getElementById('shovel-label'),
  bed: document.getElementById('bed-label'),
  sewing: document.getElementById('sewing-label'),
  boat: document.getElementById('boat-label'),
  torch: document.getElementById('torch-label'),
  village: document.getElementById('village-label'),
  skills: document.getElementById('skills-label'),
  time: document.getElementById('time-label'),
  hunger: document.querySelector('#hunger-bar .fill'),
  health: document.querySelector('#health-bar .fill'),
};

const WORLD = 2400;
const RIVER_CENTER_Y = WORLD / 2;
const RIVER_WIDTH = 100;
const CAVE_SIZE = 520;
const CAVE_ENTRANCE_RANGE = 75;
const ACTION_RANGE = 70;
const VILLAGE_RANGE = 90;
const SEWING_RANGE = 55;
const ACTION_COOLDOWN = 34;
const REBUILD_HOLD_INTERVAL = 18;
const SPRINT_MULTIPLIER = 1.85;
const HUNGER_WARN = 30;
const HEALTH_WARN = 30;
const HEALTH_CRITICAL = 15;
const DAY_DURATION_MS = 13 * 60 * 1000;
const NIGHT_DURATION_MS = 12 * 60 * 1000;
const PHASE_FADE_MS = 45000;

const AXE_TIERS = {
  pix: { label: 'Pix', level: 1, damage: 34, targets: ['tree', 'stone'] },
  stone: { label: 'Stone', level: 2, damage: 52, targets: ['tree', 'stone', 'iron'] },
  iron: { label: 'Iron', level: 3, damage: 72, targets: ['tree', 'stone', 'iron', 'crystal', 'cave_gem'] },
  gem: { label: 'Gem', level: 4, damage: 96, targets: ['tree', 'stone', 'iron', 'crystal', 'cave_gem'] },
};

const SWORD_TIERS = {
  wooden: { label: 'Wooden', damage: 28 },
  stone: { label: 'Stone', damage: 44 },
  iron: { label: 'Iron', damage: 62 },
  gem: { label: 'Gem', damage: 88 },
};

const SHOVEL_TIERS = {
  none: { label: 'None', damage: 0, targets: [] },
  wooden: { label: 'Wooden', damage: 30, targets: ['dirt'] },
  stone: { label: 'Stone', damage: 48, targets: ['dirt', 'clay'] },
  iron: { label: 'Iron', damage: 65, targets: ['dirt', 'clay', 'gravel'] },
};

const RESOURCE_UNLOCKS = {
  seeds: { skill: 'farm', label: 'Seeds' },
  bait: { skill: 'fish', label: 'Bait' },
};

const SKILL_NAMES = {
  place: 'Place',
  rebuild: 'Rebuild',
  tame: 'Tame',
  fish: 'Fish',
  farm: 'Farm',
};

const LESSONS = [
  {
    id: 'place',
    name: 'Place',
    desc: 'Place beds and items in the world.',
    cost: { wood: 3 },
  },
  {
    id: 'rebuild',
    name: 'Rebuild',
    desc: 'Restore ruined buildings — each needs different materials.',
    cost: { wood: 5, stone: 3 },
  },
  {
    id: 'tame',
    name: 'Tame',
    desc: 'Tame sheep with string so they stay in the pen.',
    cost: { string: 4, food: 2 },
  },
  {
    id: 'fish',
    name: 'Fish',
    desc: 'Catch fish from ponds for food.',
    cost: { wood: 4, string: 2 },
  },
  {
    id: 'farm',
    name: 'Farm',
    desc: 'Find seed plants in the wild and grow crops.',
    cost: { wood: 6, stone: 4 },
  },
];

const SKILL_TUTORIALS = {
  place: {
    title: 'Place — How to use',
    steps: [
      'Open crafting (C) and make a sewing machine (6 wood, 3 stone, 2 iron).',
      'Learn Place on the learning board (L), then press M to place the machine.',
      'At the machine: U turns 3 string into 1 wool.',
      'Shift+U at the machine sews 2 string + 1 wool into cloth.',
      'Craft a bed (needs cloth), press B to place it, Z at night to sleep.',
    ],
  },
  rebuild: {
    title: 'Rebuild — How to use',
    steps: [
      'Go to the ruined village in the northwest.',
      'Stand next to a gray ruined building.',
      'Hold R to donate materials (up to 3 at a time).',
      'Each building needs different items — check the label on the ruin.',
    ],
  },
  tame: {
    title: 'Tame — How to use',
    steps: [
      'Find a sheep (look for the Sheep tag above it).',
      'Collect at least 2 string (Y on string vines or from animals).',
      'Stand near the sheep and press T.',
      'Tamed sheep stay near the animal pen.',
    ],
  },
  fish: {
    title: 'Fish — How to use',
    steps: [
      'Craft bait at the craft table (C): 1 food + 1 string → 2 bait.',
      'Find a blue pond with a small orange fish in it.',
      'Stand close and press G to catch fish (+2 food).',
      'Use bait when rebuilding the village fish pond (hold R).',
    ],
  },
  farm: {
    title: 'Farm — How to use',
    steps: [
      'Golden seed plants now appear on the map.',
      'Press Y to walk to and gather seeds from them.',
      'Hold R on the farm plot in the village to rebuild it.',
      'Stand on the farm and press P to plant seeds or harvest crops.',
    ],
  },
};

const RECIPES = [
  { id: 'medkit', name: 'Medkit (+40 health)', cost: { string: 2, food: 2 }, action: (p) => { p.medkits = (p.medkits || 0) + 1; } },
  { id: 'boat', name: 'Boat (cross the river)', cost: { wood: 20 }, action: (p) => { p.hasBoat = true; }, canCraft: (p) => !p.hasBoat },
  { id: 'head_torch', name: 'Head Torch (8 Stone + 5 String + 2 Wood)', cost: { stone: 8, string: 5, wood: 2 }, action: (p) => { p.hasHeadTorch = true; }, canCraft: (p) => !p.hasHeadTorch },
  { id: 'stone_axe', name: 'Stone Axe', cost: { wood: 3, stone: 4 }, action: (p) => { p.axe = 'stone'; }, canCraft: (p) => p.axe === 'pix' },
  { id: 'iron_axe', name: 'Iron Axe', cost: { wood: 2, stone: 3, iron: 4 }, action: (p) => { p.axe = 'iron'; }, canCraft: (p) => p.axe === 'stone' },
  { id: 'gem_axe', name: 'Gem Axe level 4 (3 Gems + 2 Iron + 2 Wood)', cost: { gems: 3, iron: 2, wood: 2 }, action: (p) => { p.axe = 'gem'; }, canCraft: (p) => p.axe === 'iron' },
  { id: 'stone_sword', name: 'Stone Sword', cost: { wood: 2, stone: 3 }, action: (p) => { p.sword = 'stone'; }, canCraft: (p) => p.sword === 'wooden' },
  { id: 'iron_sword', name: 'Iron Sword', cost: { wood: 1, stone: 2, iron: 3 }, action: (p) => { p.sword = 'iron'; }, canCraft: (p) => p.sword === 'stone' },
  { id: 'gem_sword', name: 'Gem Sword (4 Gems + 2 Iron + 1 Wood)', cost: { gems: 4, iron: 2, wood: 1 }, action: (p) => { p.sword = 'gem'; }, canCraft: (p) => p.sword === 'iron' },
  { id: 'wooden_shovel', name: 'Wooden Shovel', cost: { wood: 4 }, action: (p) => { p.shovel = 'wooden'; }, canCraft: (p) => p.shovel === 'none' },
  { id: 'stone_shovel', name: 'Stone Shovel', cost: { wood: 2, stone: 3 }, action: (p) => { p.shovel = 'stone'; }, canCraft: (p) => p.shovel === 'wooden' },
  { id: 'iron_shovel', name: 'Iron Shovel', cost: { wood: 1, iron: 4 }, action: (p) => { p.shovel = 'iron'; }, canCraft: (p) => p.shovel === 'stone' },
  { id: 'sewing_machine', name: 'Sewing Machine (6 Wood + 3 Stone + 2 Iron)', cost: { wood: 6, stone: 3, iron: 2 }, action: (p) => { p.hasSewingMachineItem = true; }, canCraft: (p) => !p.hasSewingMachineItem && !p.sewingMachinePlaced },
  { id: 'bed', name: 'Craft Bed (3 Cloth + 2 Wood)', cost: { cloth: 3, wood: 2 }, action: (p) => { p.hasBedItem = true; }, canCraft: (p) => !p.hasBedItem && !p.bedPlaced },
  { id: 'bait', name: 'Craft Bait (Food + String)', cost: { food: 1, string: 1 }, action: (p) => { p.bait = (p.bait || 0) + 2; }, canCraft: (p) => p.skills.fish },
];

const keys = {};
const camera = { x: 0, y: 0 };
let toastTimer = 0;
let lastFrameTime = performance.now();
let rebuildHoldTimer = 0;
let rebuildWarned = false;
let riverBlockWarned = false;
const passOutWarn = { hunger: false, starving: false, health: false, critical: false };

const player = {
  x: 1850,
  y: 1850,
  r: 16,
  speed: 3.4,
  wood: 0,
  stone: 0,
  food: 1,
  string: 0,
  wool: 0,
  iron: 0,
  cloth: 0,
  medkits: 0,
  gems: 0,
  seeds: 0,
  bait: 0,
  axe: 'pix',
  sword: 'wooden',
  shovel: 'none',
  held: 'axe',
  hasBedItem: false,
  bedPlaced: false,
  bedX: 0,
  bedY: 0,
  hasSewingMachineItem: false,
  sewingMachinePlaced: false,
  sewingMachineX: 0,
  sewingMachineY: 0,
  hasBoat: false,
  onBoat: false,
  riverSide: 'south',
  hasHeadTorch: false,
  inCave: false,
  caveId: null,
  caveReturnX: 0,
  caveReturnY: 0,
  hunger: 70,
  health: 100,
  actionCooldown: 0,
  swingTimer: 0,
  attackTimer: 0,
  facing: 0,
  craftOpen: false,
  learnOpen: false,
  tutorialOpen: false,
  skills: { place: false, rebuild: false, tame: false, fish: false, farm: false },
  fishCooldown: 0,
  farmCooldown: 0,
  sleeping: false,
  sleepFade: 0,
  toolTarget: null,
  sprinting: false,
};

const world = {
  phase: 'day',
  phaseTime: 0,
  day: 1,
};

const village = {
  x: 420,
  y: 420,
  discovered: false,
  buildings: [
    {
      id: 'hall', name: 'Town Hall', x: 420, y: 360, w: 90, h: 70,
      cost: { wood: 18, stone: 10, iron: 4, gems: 3 }, donated: {}, rebuilt: false,
      desc: 'Wood, stone, iron, and 3 gems',
    },
    {
      id: 'house1', name: 'House', x: 310, y: 430, w: 55, h: 45,
      cost: { wood: 8, stone: 4, cloth: 2 }, donated: {}, rebuilt: false,
      desc: 'Wood, stone, and cloth',
    },
    {
      id: 'house2', name: 'House', x: 530, y: 430, w: 55, h: 45,
      cost: { wood: 8, stone: 4, cloth: 2 }, donated: {}, rebuilt: false,
      desc: 'Wood, stone, and cloth',
    },
    {
      id: 'farm', name: 'Farm Plot', x: 340, y: 510, w: 70, h: 55,
      cost: { wood: 6, stone: 3, seeds: 6 }, donated: {}, rebuilt: false, crops: [],
      requiredSkill: 'farm', desc: 'Wood, stone, and seeds (needs Farming)',
    },
    {
      id: 'pond', name: 'Fish Pond', x: 500, y: 510, w: 65, h: 50,
      cost: { wood: 5, stone: 5, string: 3, bait: 4 }, donated: {}, rebuilt: false,
      requiredSkill: 'fish', desc: 'Wood, stone, string, and bait (needs Fishing)',
    },
    {
      id: 'pen', name: 'Animal Pen', x: 280, y: 340, w: 60, h: 50,
      cost: { wood: 10, stone: 4, wool: 5, string: 3 }, donated: {}, rebuilt: false,
      requiredSkill: 'tame', desc: 'Wood, stone, wool, and string (needs Taming)',
    },
  ],
  learningBoard: { x: 420, y: 470, r: 28 },
};

const trees = [];
const nodes = [];
const animals = [];
const digSpots = [];
const ponds = [];
const tamedAnimals = [];
const seedPatches = [];
const stringPatches = [];
const caveEntrances = [
  { id: 'west', name: 'West Cave', x: 110, y: RIVER_CENTER_Y, r: 58 },
  { id: 'east', name: 'East Cave', x: WORLD - 110, y: RIVER_CENTER_Y, r: 58 },
];
let caveGems = [];

function resize() {
  canvas.width = Math.min(window.innerWidth - 24, 960);
  canvas.height = Math.min(window.innerHeight - 220, 640);
}

function showToast(msg, duration = 180) {
  messageToast.textContent = msg;
  messageToast.classList.remove('hidden');
  toastTimer = duration;
}

function riverBounds() {
  return {
    top: RIVER_CENTER_Y - RIVER_WIDTH / 2,
    bottom: RIVER_CENTER_Y + RIVER_WIDTH / 2,
  };
}

function isInRiverZone(x, y, padding = 0) {
  const { top, bottom } = riverBounds();
  return y + padding > top && y - padding < bottom;
}

function spawnCaveGems() {
  caveGems = [];
  for (let i = 0; i < 8; i++) {
    const x = 120 + Math.random() * (CAVE_SIZE - 240);
    const y = 80 + Math.random() * (CAVE_SIZE - 160);
    caveGems.push({
      kind: 'cave_gem', x, y, r: 20, hp: 110, maxHp: 110, shake: 0,
      drop: { gems: 1 },
    });
  }
}

function nearestCaveEntrance() {
  return nearestInRange(caveEntrances, CAVE_ENTRANCE_RANGE);
}

function tryCaveEnterExit() {
  if (player.inCave) {
    if (Math.hypot(player.x - 55, player.y - CAVE_SIZE / 2) > 55) {
      showToast('Go to the cave mouth (west side) and press X to exit.');
      return;
    }
    player.x = player.caveReturnX;
    player.y = player.caveReturnY;
    player.inCave = false;
    player.caveId = null;
    caveGems = [];
    showToast('Left the cave.');
    updateHud();
    return;
  }

  const entrance = nearestCaveEntrance();
  if (!entrance) {
    showToast('Find a cave at the east or west end of the river.');
    return;
  }
  if (AXE_TIERS[player.axe].level < 3) {
    showToast('Need an Iron axe (level 3) to enter the cave.');
    return;
  }
  if (!player.hasHeadTorch) {
    showToast('Need a head torch! Craft one (8 stone, 5 string, 2 wood, C).');
    return;
  }

  player.caveReturnX = player.x;
  player.caveReturnY = player.y;
  player.caveId = entrance.id;
  player.inCave = true;
  player.x = CAVE_SIZE - 90;
  player.y = CAVE_SIZE / 2;
  player.toolTarget = null;
  spawnCaveGems();
  showToast(`Entered ${entrance.name}. Mine glowing gems with Y. Press X at the exit to leave.`);
  updateHud();
}

function randomPosition(existing, minDist = 90, avoidCenter = null, avoidDist = 120) {
  const { top, bottom } = riverBounds();
  for (let attempt = 0; attempt < 50; attempt++) {
    const x = 80 + Math.random() * (WORLD - 160);
    const y = 80 + Math.random() * (WORLD - 160);
    const tooClose = existing.some((o) => Math.hypot(o.x - x, o.y - y) < minDist);
    const nearVillage = Math.hypot(village.x - x, village.y - y) < 220;
    const nearPlayerStart = Math.hypot(player.x - x, player.y - y) < avoidDist;
    const nearAvoid = avoidCenter && Math.hypot(avoidCenter.x - x, avoidCenter.y - y) < avoidDist;
    const inRiver = y > top - minDist && y < bottom + minDist;
    if (!tooClose && !nearVillage && !nearPlayerStart && !nearAvoid && !inRiver) return { x, y };
  }
  return { x: 100 + Math.random() * 400, y: 100 + Math.random() * 400 };
}

function spawnTrees(count) {
  trees.length = 0;
  for (let i = 0; i < count; i++) {
    const pos = randomPosition(trees);
    trees.push({ kind: 'tree', x: pos.x, y: pos.y, r: 28, hp: 120, maxHp: 120, shake: 0 });
  }
}

function spawnNodes() {
  nodes.length = 0;
  const types = [
    { kind: 'stone', count: 14, hp: 95, maxHp: 95, r: 22, drop: { stone: 1 } },
    { kind: 'iron', count: 6, hp: 140, maxHp: 140, r: 24, drop: { iron: 1 } },
    { kind: 'crystal', count: 3, hp: 180, maxHp: 180, r: 20, drop: { iron: 1, stone: 1 } },
  ];
  for (const type of types) {
    for (let i = 0; i < type.count; i++) {
      const pos = randomPosition([...trees, ...nodes], 70);
      nodes.push({ kind: type.kind, x: pos.x, y: pos.y, r: type.r, hp: type.hp, maxHp: type.maxHp, shake: 0, drop: type.drop });
    }
  }
}

function spawnDigSpots() {
  digSpots.length = 0;
  const types = [
    { kind: 'dirt', count: 12, hp: 60, maxHp: 60, r: 26, drop: { stone: 1 } },
    { kind: 'clay', count: 7, hp: 90, maxHp: 90, r: 24, drop: { stone: 2 } },
    { kind: 'gravel', count: 5, hp: 110, maxHp: 110, r: 22, drop: { iron: 1 } },
  ];
  for (const type of types) {
    for (let i = 0; i < type.count; i++) {
      const pos = randomPosition([...trees, ...nodes, ...digSpots], 65);
      digSpots.push({ kind: type.kind, x: pos.x, y: pos.y, r: type.r, hp: type.hp, maxHp: type.maxHp, shake: 0, drop: type.drop });
    }
  }
}

function spawnStringPatches(count = 14) {
  stringPatches.length = 0;
  for (let i = 0; i < count; i++) {
    const pos = randomPosition([...trees, ...nodes, ...digSpots, ...stringPatches], 70);
    stringPatches.push({
      kind: 'string',
      x: pos.x,
      y: pos.y,
      r: 18,
      hp: 40,
      maxHp: 40,
      shake: 0,
    });
  }
}

function spawnPonds() {
  ponds.length = 0;
  for (let i = 0; i < 5; i++) {
    const pos = randomPosition([...trees, ...ponds], 100);
    ponds.push({ x: pos.x, y: pos.y, r: 36, fishReady: true, timer: 0 });
  }
}

function spawnSeedPatches(count = 10) {
  seedPatches.length = 0;
  for (let i = 0; i < count; i++) {
    const pos = randomPosition([...trees, ...nodes, ...seedPatches], 75);
    seedPatches.push({
      x: pos.x,
      y: pos.y,
      r: 20,
      hp: 40,
      maxHp: 40,
      shake: 0,
    });
  }
}

function isResourceUnlocked(key) {
  const gate = RESOURCE_UNLOCKS[key];
  return !gate || player.skills[gate.skill];
}

function resourceDisplayName(key) {
  if (isResourceUnlocked(key)) return key;
  const gate = RESOURCE_UNLOCKS[key];
  return gate ? '???' : key;
}

function onSkillLearned(skillId) {
  if (skillId === 'farm') {
    spawnSeedPatches();
    showToast('Golden seed plants appeared! Press Y to gather them.');
  }
  updateHud();
}

function showSkillTutorial(skillId) {
  const tutorial = SKILL_TUTORIALS[skillId];
  if (!tutorial) return;

  tutorialTitle.textContent = tutorial.title;
  tutorialSteps.innerHTML = '';
  for (const step of tutorial.steps) {
    const li = document.createElement('li');
    li.textContent = step;
    tutorialSteps.appendChild(li);
  }

  player.learnOpen = false;
  learnPanel.classList.add('hidden');
  player.tutorialOpen = true;
  tutorialPanel.classList.remove('hidden');
  showToast(`Learned ${SKILL_NAMES[skillId]}! How to use it:`, 240);
}

function closeTutorial() {
  player.tutorialOpen = false;
  tutorialPanel.classList.add('hidden');
}

function spawnAnimals() {
  animals.length = 0;
  const types = [
    { kind: 'sheep', count: 6, hp: 40, speed: 1.2, r: 14, drop: { wool: 2, string: 1, food: 1 } },
    { kind: 'rabbit', count: 8, hp: 24, speed: 2.4, r: 10, drop: { food: 2, string: 1 } },
    { kind: 'boar', count: 5, hp: 65, speed: 2.0, r: 16, drop: { food: 2, string: 1 } },
  ];
  for (const type of types) {
    for (let i = 0; i < type.count; i++) {
      const pos = randomPosition([...trees, ...nodes], 80, null, 80);
      animals.push({
        kind: type.kind, x: pos.x, y: pos.y, r: type.r, hp: type.hp, maxHp: type.hp,
        speed: type.speed, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2,
        hitFlash: 0, attackCooldown: 0, drop: type.drop, tamed: false,
      });
    }
  }
}

function hasResources(cost) {
  for (const [key, amount] of Object.entries(cost)) {
    if ((player[key] || 0) < amount) return false;
  }
  return true;
}

function spendResources(cost) {
  for (const [key, amount] of Object.entries(cost)) {
    player[key] -= amount;
  }
}

function recipeAvailable(recipe) {
  if (recipe.canCraft && !recipe.canCraft(player)) return false;
  return hasResources(recipe.cost);
}

function lessonAvailable(lesson) {
  if (player.skills[lesson.id]) return false;
  return hasResources(lesson.cost);
}

function tryCraft(index) {
  const recipe = RECIPES[index];
  if (!recipe || !recipeAvailable(recipe)) return;
  spendResources(recipe.cost);
  recipe.action(player);
  if (recipe.id === 'boat') showToast('Boat built! You can now cross the river.');
  if (recipe.id === 'head_torch') showToast('Head torch crafted! Use it to explore the river caves (X).');
  if (recipe.id === 'gem_axe') showToast('Gem axe forged! Level 4 — fastest mining.');
  if (recipe.id === 'gem_sword') showToast('Gem sword forged! Your strongest weapon.');
  updateHud();
  renderCraftList();
}

function tryLearn(index) {
  const lesson = LESSONS[index];
  if (!lesson || !lessonAvailable(lesson)) return;
  spendResources(lesson.cost);
  player.skills[lesson.id] = true;
  onSkillLearned(lesson.id);
  showSkillTutorial(lesson.id);
  updateHud();
  renderLearnList();
}

function toggleCraftPanel() {
  player.learnOpen = false;
  learnPanel.classList.add('hidden');
  player.craftOpen = !player.craftOpen;
  craftPanel.classList.toggle('hidden', !player.craftOpen);
  if (player.craftOpen) renderCraftList();
}

function toggleLearnPanel() {
  player.craftOpen = false;
  craftPanel.classList.add('hidden');
  player.learnOpen = !player.learnOpen;
  learnPanel.classList.toggle('hidden', !player.learnOpen);
  if (player.learnOpen) renderLearnList();
}

function renderCraftList() {
  craftList.innerHTML = '';
  RECIPES.forEach((recipe, index) => {
    const li = document.createElement('li');
    const costText = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(', ');
    const available = recipeAvailable(recipe);
    li.textContent = `${index + 1}. ${recipe.name} (${costText})`;
    li.className = available ? 'can-craft' : 'locked';
    if (available) li.addEventListener('click', () => tryCraft(index));
    craftList.appendChild(li);
  });
}

function renderLearnList() {
  learnList.innerHTML = '';
  LESSONS.forEach((lesson, index) => {
    const li = document.createElement('li');
    const costText = Object.entries(lesson.cost).map(([k, v]) => `${v} ${k}`).join(', ');
    if (player.skills[lesson.id]) {
      li.textContent = `${index + 1}. ${lesson.name} — learned (click to review)`;
      li.className = 'learned';
      li.addEventListener('click', () => showSkillTutorial(lesson.id));
    } else {
      li.textContent = `${index + 1}. ${lesson.name}: ${lesson.desc} (${costText})`;
      li.className = lessonAvailable(lesson) ? 'can-learn' : 'locked';
      if (lessonAvailable(lesson)) li.addEventListener('click', () => tryLearn(index));
    }
    learnList.appendChild(li);
  });
}

function heldToolLabel() {
  if (player.held === 'sword') return `Sword (${SWORD_TIERS[player.sword].label})`;
  if (player.held === 'shovel') return `Shovel (${SHOVEL_TIERS[player.shovel].label})`;
  return `Axe (${AXE_TIERS[player.axe].label})`;
}

function swapHeldTool() {
  const options = ['axe', 'sword'];
  if (player.shovel !== 'none') options.push('shovel');
  const idx = Math.max(0, options.indexOf(player.held));
  player.held = options[(idx + 1) % options.length];
  showToast(`Now holding ${heldToolLabel().split(' (')[0].toLowerCase()}.`);
  updateHud();
}

function villageRebuildCount() {
  return village.buildings.filter((b) => b.rebuilt).length;
}

function updateTimeDisplay() {
  hud.time.textContent = `${getTimeLabel()} · Day ${world.day}`;
}

function updateHud() {
  hud.wood.textContent = `Wood: ${player.wood}`;
  hud.stone.textContent = `Stone: ${player.stone}`;
  hud.food.textContent = `Food: ${player.food}`;
  hud.string.textContent = `String: ${player.string}`;
  hud.wool.textContent = `Wool: ${player.wool}`;
  hud.iron.textContent = `Iron: ${player.iron}`;
  hud.cloth.textContent = `Cloth: ${player.cloth}`;
  hud.medkits.textContent = `Medkits: ${player.medkits}`;
  hud.gems.textContent = `Gems: ${player.gems}`;

  if (isResourceUnlocked('seeds')) {
    hud.seeds.classList.remove('hidden');
    hud.seeds.textContent = `Seeds: ${player.seeds}`;
  } else {
    hud.seeds.classList.add('hidden');
  }

  if (isResourceUnlocked('bait')) {
    hud.bait.classList.remove('hidden');
    hud.bait.textContent = `Bait: ${player.bait}`;
  } else {
    hud.bait.classList.add('hidden');
  }
  hud.axe.textContent = `Holding: ${heldToolLabel()}`;
  hud.sword.textContent = `Q swap · Y axe/shovel · Space sword`;
  hud.shovel.textContent = `Shovel: ${SHOVEL_TIERS[player.shovel].label}`;
  const bedStatus = player.bedPlaced ? 'Placed' : player.hasBedItem ? 'In bag' : 'Not built';
  hud.bed.textContent = `Bed: ${bedStatus}`;
  const sewStatus = player.sewingMachinePlaced ? 'Placed' : player.hasSewingMachineItem ? 'In bag' : 'Not built';
  hud.sewing.textContent = `Sewing: ${sewStatus}`;
  hud.boat.textContent = `Boat: ${player.hasBoat ? 'Built' : 'Need 20 wood (C)'}`;
  hud.torch.textContent = `Torch: ${player.hasHeadTorch ? 'Ready' : 'Need 8 stone + 5 string + 2 wood (C)'}`;

  if (!village.discovered) {
    const dist = Math.hypot(player.x - village.x, player.y - village.y);
    if (dist > 600) hud.village.textContent = 'Village: Explore northwest to find ruins';
    else hud.village.textContent = `Village: Ruins nearby (${Math.round(dist)}m)`;
  } else {
    const rebuilt = villageRebuildCount();
    hud.village.textContent = `Village: ${rebuilt}/${village.buildings.length} rebuilt`;
  }

  const learned = LESSONS.filter((l) => player.skills[l.id]).map((l) => l.name);
  hud.skills.textContent = learned.length ? `Skills: ${learned.join(', ')}` : 'Skills: visit learning board (L)';
  hud.time.textContent = `${getTimeLabel()} · Day ${world.day}`;

  hud.hunger.style.width = `${Math.max(0, player.hunger)}%`;
  hud.health.style.width = `${Math.max(0, player.health)}%`;
}

function updatePassOutWarnings() {
  const hungerBar = document.getElementById('hunger-bar');
  const healthBar = document.getElementById('health-bar');
  const dangerEl = document.getElementById('danger-warning');

  hungerBar.classList.toggle('bar-warn', player.hunger > 0 && player.hunger < HUNGER_WARN);
  hungerBar.classList.toggle('bar-critical', player.hunger <= 0);
  healthBar.classList.toggle('bar-warn', player.health > 0 && player.health < HEALTH_WARN);
  healthBar.classList.toggle('bar-critical', player.health > 0 && player.health < HEALTH_CRITICAL);

  let dangerMsg = '';
  if (player.health > 0 && player.health < HEALTH_CRITICAL) {
    dangerMsg = player.medkits > 0
      ? 'About to pass out! Press F for medkit!'
      : 'About to pass out! Craft a medkit (C) or eat (E)!';
  } else if (player.hunger <= 0) {
    dangerMsg = 'Starving! Health is dropping — press E to eat!';
  } else if (player.health > 0 && player.health < HEALTH_WARN) {
    dangerMsg = player.medkits > 0
      ? 'Low health — press F to use a medkit.'
      : 'You feel weak — craft a medkit (C) before you pass out.';
  } else if (player.hunger < HUNGER_WARN) {
    dangerMsg = 'Getting hungry — eat food (E) before you starve.';
  }

  if (dangerEl) {
    if (dangerMsg) {
      dangerEl.textContent = dangerMsg;
      dangerEl.classList.remove('hidden');
    } else {
      dangerEl.classList.add('hidden');
    }
  }

  if (player.hunger < HUNGER_WARN && player.hunger > 0 && !passOutWarn.hunger) {
    passOutWarn.hunger = true;
    showToast('Getting hungry! Press E to eat.', 200);
  }
  if (player.hunger <= 0 && !passOutWarn.starving) {
    passOutWarn.starving = true;
    showToast('You are starving! Your health is draining — eat now (E)!', 240);
  }
  if (player.health < HEALTH_WARN && player.health >= HEALTH_CRITICAL && !passOutWarn.health) {
    passOutWarn.health = true;
    showToast(
      player.medkits > 0
        ? 'You feel faint… press F for a medkit!'
        : 'You feel faint… craft a medkit (C) or you will pass out.',
      220,
    );
  }
  if (player.health < HEALTH_CRITICAL && player.health > 0 && !passOutWarn.critical) {
    passOutWarn.critical = true;
    showToast(
      player.medkits > 0
        ? 'About to pass out! Press F to use a medkit!'
        : 'About to pass out! Craft a medkit (C) fast!',
      260,
    );
  }

  if (player.hunger >= HUNGER_WARN + 5) passOutWarn.hunger = false;
  if (player.hunger > 0) passOutWarn.starving = false;
  if (player.health >= HEALTH_WARN + 5) passOutWarn.health = false;
  if (player.health >= HEALTH_CRITICAL + 5) passOutWarn.critical = false;
}

function addDrops(drop) {
  for (const [key, amount] of Object.entries(drop)) {
    player[key] = (player[key] || 0) + amount;
  }
  updateHud();
}

function nearestInRange(list, range, filter = () => true) {
  let nearest = null;
  let nearestDist = range;
  for (const obj of list) {
    if (!filter(obj)) continue;
    const dist = Math.hypot(obj.x - player.x, obj.y - player.y);
    if (dist <= range && dist < nearestDist) {
      nearest = obj;
      nearestDist = dist;
    }
  }
  return nearest;
}

function nearestGlobal(list, filter = () => true) {
  let nearest = null;
  let nearestDist = Infinity;
  for (const obj of list) {
    if (!filter(obj)) continue;
    const dist = Math.hypot(obj.x - player.x, obj.y - player.y);
    if (dist < nearestDist) {
      nearest = obj;
      nearestDist = dist;
    }
  }
  return nearest ? { obj: nearest, dist: nearestDist } : null;
}

function toolTargetLabel(obj, mode) {
  if (mode === 'dig') return obj.kind === 'dirt' ? 'dirt patch' : `${obj.kind} hole`;
  if (mode === 'seed') return 'seed plant';
  if (mode === 'cave_gem') return 'cave gem';
  if (obj.kind === 'string') return 'string vine';
  if (obj.kind === 'tree') return 'tree';
  return obj.kind === 'stone' ? 'stone' : `${obj.kind} ore`;
}

function isToolTargetValid(target) {
  if (!target) return false;
  const { obj, mode } = target;
  if (mode === 'cave_gem') return caveGems.includes(obj);
  if (mode === 'dig') return digSpots.includes(obj);
  if (mode === 'seed') return seedPatches.includes(obj);
  if (mode === 'string') return stringPatches.includes(obj);
  if (obj.kind === 'tree') return trees.includes(obj);
  return nodes.includes(obj);
}

function findClosestGatherTarget() {
  if (player.inCave) {
    let best = null;
    let bestDist = Infinity;
    for (const gem of caveGems) {
      const dist = Math.hypot(gem.x - player.x, gem.y - player.y);
      if (dist < bestDist) {
        best = { obj: gem, mode: 'cave_gem' };
        bestDist = dist;
      }
    }
    return best ? { ...best, dist: bestDist } : null;
  }

  if (player.skills.farm && seedPatches.length) {
    const inRange = nearestInRange(seedPatches, ACTION_RANGE);
    if (inRange) {
      return {
        obj: inRange,
        mode: 'seed',
        dist: Math.hypot(inRange.x - player.x, inRange.y - player.y),
      };
    }
  }

  const axe = AXE_TIERS[player.axe];
  let best = null;
  let bestDist = Infinity;

  if (player.skills.farm) {
    for (const patch of seedPatches) {
      const dist = Math.hypot(patch.x - player.x, patch.y - player.y);
      if (dist < bestDist) {
        best = { obj: patch, mode: 'seed' };
        bestDist = dist;
      }
    }
  }

  for (const patch of stringPatches) {
    const dist = Math.hypot(patch.x - player.x, patch.y - player.y);
    if (dist < bestDist) {
      best = { obj: patch, mode: 'string' };
      bestDist = dist;
    }
  }

  for (const tree of trees) {
    const dist = Math.hypot(tree.x - player.x, tree.y - player.y);
    if (dist < bestDist) {
      best = { obj: tree, mode: 'axe' };
      bestDist = dist;
    }
  }

  for (const node of nodes) {
    if (!axe.targets.includes(node.kind)) continue;
    const dist = Math.hypot(node.x - player.x, node.y - player.y);
    if (dist < bestDist) {
      best = { obj: node, mode: 'axe' };
      bestDist = dist;
    }
  }

  return best ? { ...best, dist: bestDist } : null;
}

function findClosestDigTarget() {
  if (player.shovel === 'none') return null;
  const shovel = SHOVEL_TIERS[player.shovel];
  const spots = digSpots.filter((d) => shovel.targets.includes(d.kind));
  const hit = nearestGlobal(spots);
  return hit ? { obj: hit.obj, mode: 'dig', dist: hit.dist } : null;
}

function moveToward(tx, ty, step) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (dist <= step) {
    player.x = tx;
    player.y = ty;
    return true;
  }
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.facing = Math.atan2(dy, dx);
  return false;
}

function performSeedStrike(target) {
  player.swingTimer = 14;
  player.actionCooldown = ACTION_COOLDOWN;
  player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  target.hp -= 20;
  target.shake = 6;

  if (target.hp <= 0) {
    player.seeds += 2;
    seedPatches.splice(seedPatches.indexOf(target), 1);
    const pos = randomPosition([...trees, ...nodes, ...seedPatches], 75);
    seedPatches.push({ x: pos.x, y: pos.y, r: 20, hp: 40, maxHp: 40, shake: 0 });
    showToast('Collected 2 seeds!');
    updateHud();
    return true;
  }
  return false;
}

function performStringStrike(target) {
  player.swingTimer = 14;
  player.actionCooldown = ACTION_COOLDOWN;
  player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  target.hp -= 22;
  target.shake = 6;

  if (target.hp <= 0) {
    player.string += 2;
    stringPatches.splice(stringPatches.indexOf(target), 1);
    const pos = randomPosition([...trees, ...nodes, ...stringPatches], 70);
    stringPatches.push({
      kind: 'string', x: pos.x, y: pos.y, r: 18, hp: 40, maxHp: 40, shake: 0,
    });
    updateHud();
    return true;
  }
  return false;
}

function performAxeStrike(target) {
  const axe = AXE_TIERS[player.axe];
  player.swingTimer = 14;
  player.actionCooldown = ACTION_COOLDOWN;
  player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  target.hp -= axe.damage;
  target.shake = 8;

  if (target.hp <= 0) {
    if (target.kind === 'tree') {
      player.wood += 2;
      trees.splice(trees.indexOf(target), 1);
      const pos = randomPosition(trees);
      trees.push({ kind: 'tree', x: pos.x, y: pos.y, r: 28, hp: 120, maxHp: 120, shake: 0 });
    } else if (target.kind === 'cave_gem') {
      addDrops(target.drop);
      caveGems.splice(caveGems.indexOf(target), 1);
      showToast('Mined a gem! Craft gem tools (C) or donate gems to Town Hall (R).');
    } else {
      addDrops(target.drop);
      nodes.splice(nodes.indexOf(target), 1);
      const pos = randomPosition([...trees, ...nodes]);
      nodes.push({
        kind: target.kind, x: pos.x, y: pos.y, r: target.r, hp: target.maxHp,
        maxHp: target.maxHp, shake: 0, drop: target.drop,
      });
    }
    updateHud();
    return true;
  }
  return false;
}

function performDigStrike(spot) {
  const shovel = SHOVEL_TIERS[player.shovel];
  player.swingTimer = 14;
  player.actionCooldown = ACTION_COOLDOWN;
  player.facing = Math.atan2(spot.y - player.y, spot.x - player.x);
  spot.hp -= shovel.damage;
  spot.shake = 8;

  if (spot.hp <= 0) {
    addDrops(spot.drop);
    digSpots.splice(digSpots.indexOf(spot), 1);
    const pos = randomPosition([...trees, ...nodes, ...digSpots], 65);
    digSpots.push({
      kind: spot.kind, x: pos.x, y: pos.y, r: spot.r, hp: spot.maxHp,
      maxHp: spot.maxHp, shake: 0, drop: spot.drop,
    });
    return true;
  }
  return false;
}

function updateToolAuto() {
  if (!player.toolTarget || !isToolTargetValid(player.toolTarget)) {
    player.toolTarget = null;
    return false;
  }

  const { obj, mode } = player.toolTarget;
  const dist = Math.hypot(obj.x - player.x, obj.y - player.y);

  if (dist > ACTION_RANGE) {
    moveToward(obj.x, obj.y, player.speed * 1.15);
    player.x = Math.max(player.r, Math.min(WORLD - player.r, player.x));
    player.y = Math.max(player.r, Math.min(WORLD - player.r, player.y));
    return true;
  }

  if (player.actionCooldown > 0 || player.swingTimer > 0) return true;

  const finished = mode === 'dig'
    ? performDigStrike(obj)
    : mode === 'seed'
      ? performSeedStrike(obj)
      : mode === 'string'
        ? performStringStrike(obj)
        : performAxeStrike(obj);
  if (finished) {
    player.toolTarget = null;
  }
  return true;
}

function tryUseTool(useDig) {
  const hit = useDig ? findClosestDigTarget() : findClosestGatherTarget();
  if (useDig && player.shovel === 'none') {
    showToast('Craft a shovel first (C).');
    return;
  }
  if (!hit) {
    const hint = player.skills.farm
      ? 'No trees, stone, string, or seed plants nearby.'
      : 'No trees, stone, or string nearby.';
    showToast(useDig ? 'No holes to dig nearby.' : hint);
    return;
  }

  player.toolTarget = { obj: hit.obj, mode: hit.mode };
  const label = toolTargetLabel(hit.obj, hit.mode);
  if (hit.dist > ACTION_RANGE) {
    showToast(`Heading to nearest ${label}...`);
  }

  updateToolAuto();
}

function buildingNeeds(building) {
  const need = {};
  for (const [key, total] of Object.entries(building.cost)) {
    const left = total - (building.donated[key] || 0);
    if (left > 0) need[key] = left;
  }
  return need;
}

function formatNeedList(need) {
  return Object.entries(need)
    .map(([k, v]) => `${v} ${resourceDisplayName(k)}`)
    .join(', ');
}

function getRebuildBlocker(building) {
  if (building.requiredSkill && !player.skills[building.requiredSkill]) {
    return `Learn ${SKILL_NAMES[building.requiredSkill]} (L) to rebuild the ${building.name}.`;
  }

  const need = buildingNeeds(building);
  for (const key of Object.keys(need)) {
    if (!isResourceUnlocked(key)) {
      const gate = RESOURCE_UNLOCKS[key];
      return `Learn ${SKILL_NAMES[gate.skill]} (L) to find ${gate.label.toLowerCase()} for the ${building.name}.`;
    }
  }
  return null;
}

function buildingComplete(building) {
  for (const [key, total] of Object.entries(building.cost)) {
    if ((building.donated[key] || 0) < total) return false;
  }
  return true;
}

function nearestRuin() {
  let nearest = null;
  let nearestDist = VILLAGE_RANGE + 20;
  for (const b of village.buildings) {
    if (b.rebuilt) continue;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const dist = Math.hypot(cx - player.x, cy - player.y);
    if (dist <= nearestDist) {
      nearest = b;
      nearestDist = dist;
    }
  }
  return nearest;
}

function buildingDonationProgress(building) {
  let got = 0;
  let total = 0;
  for (const [key, amount] of Object.entries(building.cost)) {
    total += amount;
    got += Math.min(amount, building.donated[key] || 0);
  }
  return total ? got / total : 0;
}

function donateRebuild() {
  if (!player.skills.rebuild) {
    return { ok: false, message: 'Learn Rebuild on the learning board first (L).' };
  }
  const building = nearestRuin();
  if (!building) {
    return { ok: false, message: 'Stand near a ruined building in the village.' };
  }

  const blocker = getRebuildBlocker(building);
  if (blocker) {
    return { ok: false, message: blocker, building };
  }

  const need = buildingNeeds(building);
  let donated = false;
  for (const [key, amount] of Object.entries(need)) {
    if (!isResourceUnlocked(key)) continue;
    const give = Math.min(amount, player[key] || 0, 2);
    if (give > 0) {
      player[key] -= give;
      building.donated[key] = (building.donated[key] || 0) + give;
      donated = true;
    }
  }

  if (!donated) {
    return {
      ok: false,
      message: `${building.name} still needs: ${formatNeedList(need)}`,
      building,
    };
  }

  if (buildingComplete(building)) {
    building.rebuilt = true;
    if (building.id === 'farm' && !building.crops) building.crops = [];
    updateHud();
    return { ok: true, completed: true, message: `${building.name} rebuilt!`, building };
  }

  const left = buildingNeeds(building);
  updateHud();
  return {
    ok: true,
    completed: false,
    message: `${building.name}: still need ${formatNeedList(left)}`,
    building,
  };
}

function updateRebuildHold() {
  if (!keys.r) {
    rebuildHoldTimer = 0;
    rebuildWarned = false;
    return;
  }

  rebuildHoldTimer++;
  if (rebuildHoldTimer !== 1 && rebuildHoldTimer % REBUILD_HOLD_INTERVAL !== 0) return;

  const result = donateRebuild();
  if (result.completed) {
    showToast(result.message);
    rebuildWarned = false;
    return;
  }
  if (result.ok) {
    rebuildWarned = false;
    return;
  }
  if (!rebuildWarned) {
    showToast(result.message);
    rebuildWarned = true;
  }
}

function tryFish() {
  if (!player.skills.fish) {
    showToast('Learn Fish on the learning board first (L).');
    return;
  }
  if (player.fishCooldown > 0) return;

  const pondBuilding = village.buildings.find((b) => b.id === 'pond');
  const villagePond = pondBuilding && pondBuilding.rebuilt
    ? { x: pondBuilding.x + pondBuilding.w / 2, y: pondBuilding.y + pondBuilding.h / 2, r: 40, fishReady: true }
    : null;

  const targets = villagePond ? [...ponds, villagePond] : ponds;
  const pond = nearestInRange(targets, ACTION_RANGE, (p) => p.fishReady);
  if (!pond) {
    showToast('Find a pond with fish (blue water).');
    return;
  }

  player.fishCooldown = 75;
  player.facing = Math.atan2(pond.y - player.y, pond.x - player.x);
  player.food += 1;
  pond.fishReady = false;
  pond.timer = 300;
  showToast('Caught 1 fish!');
  updateHud();
}

function tryTame() {
  if (!player.skills.tame) {
    showToast('Learn Tame on the learning board first (L).');
    return;
  }
  if (player.string < 2) {
    showToast('Need 2 string to tame a sheep.');
    return;
  }

  const pen = village.buildings.find((b) => b.id === 'pen');
  const nearPen = pen && Math.hypot(pen.x + pen.w / 2 - player.x, pen.y + pen.h / 2 - player.y) < 120;
  const sheep = nearestInRange(animals, ACTION_RANGE, (a) => a.kind === 'sheep' && !a.tamed);
  if (!sheep) {
    showToast('Find a sheep nearby.');
    return;
  }
  if (pen && !pen.rebuilt && !nearPen) {
    showToast('Rebuild the animal pen first, or stay close to it.');
    return;
  }

  player.string -= 2;
  sheep.tamed = true;
  tamedAnimals.push(sheep);
  showToast('Sheep tamed! It will stay near the pen.');
  updateHud();
}

function getFarmBuilding() {
  return village.buildings.find((b) => b.id === 'farm');
}

function tryFarm() {
  if (!player.skills.farm) {
    showToast('Learn Farm on the learning board first (L).');
    return;
  }
  if (player.farmCooldown > 0) return;

  const farm = getFarmBuilding();
  if (!farm || !farm.rebuilt) {
    showToast('Rebuild the farm plot in the village first.');
    return;
  }

  const cx = farm.x + farm.w / 2;
  const cy = farm.y + farm.h / 2;
  if (Math.hypot(cx - player.x, cy - player.y) > VILLAGE_RANGE) {
    showToast('Stand on the farm plot to plant or harvest.');
    return;
  }

  if (!farm.crops) farm.crops = [];

  const ready = farm.crops.filter((c) => c.growth >= 100);
  if (ready.length > 0) {
    player.farmCooldown = 30;
    farm.crops = farm.crops.filter((c) => c.growth < 100);
    player.food += ready.length;
    showToast(`Harvested ${ready.length} food!`);
    updateHud();
    return;
  }

  if (farm.crops.length >= 6) {
    showToast('Farm is full. Harvest first.');
    return;
  }
  if (player.seeds < 1) {
    showToast('Need seeds to plant. Learn Farming, then harvest wild plants with Y.');
    return;
  }

  player.seeds -= 1;
  player.farmCooldown = 20;
  farm.crops.push({ growth: 0 });
  showToast('Planted seeds!');
  updateHud();
}

function tryChopOrMine() {
  tryUseTool(false);
}

function tryDig() {
  tryUseTool(true);
}

function tryAttack() {
  if (player.actionCooldown > 0 || player.attackTimer > 0) return;
  player.held = 'sword';
  updateHud();
  const sword = SWORD_TIERS[player.sword];
  const target = nearestInRange(animals, ACTION_RANGE);
  if (!target) {
    showToast('No animal in range. Look for Sheep or Boar tags.');
    return;
  }

  player.attackTimer = 12;
  player.actionCooldown = ACTION_COOLDOWN;
  player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  target.hp -= sword.damage;
  target.hitFlash = 10;

  if (target.hp <= 0) {
    addDrops(target.drop);
    animals.splice(animals.indexOf(target), 1);
    if (target.tamed) {
      const tamedIdx = tamedAnimals.indexOf(target);
      if (tamedIdx >= 0) tamedAnimals.splice(tamedIdx, 1);
      showToast('Slaughtered your tamed sheep.');
    } else {
      const pos = randomPosition([...trees, ...animals], 80, null, 80);
      animals.push({
        kind: target.kind, x: pos.x, y: pos.y, r: target.r, hp: target.maxHp, maxHp: target.maxHp,
        speed: target.speed, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2,
        hitFlash: 0, attackCooldown: 0, drop: target.drop, tamed: false,
      });
    }
  }
}

function tryEat() {
  if (player.food <= 0) {
    showToast('No food! Press Space to hunt, G to fish, or P to farm.');
    return;
  }
  if (player.hunger >= 100) {
    showToast("You're not hungry yet. Wait for the hunger bar to drop.");
    return;
  }
  player.food -= 1;
  player.hunger = Math.min(100, player.hunger + 28);
  showToast('Ate food (+28 hunger).');
  updateHud();
}

function tryUseMedkit() {
  if (player.medkits <= 0) {
    showToast('No medkits! Open craft (C) and press 1: 2 string + 2 food.');
    return;
  }
  if (player.health >= 100) {
    showToast("You're at full health.");
    return;
  }
  player.medkits -= 1;
  player.health = Math.min(100, player.health + 40);
  showToast('Used medkit (+40 health).');
  updateHud();
}

function isNearBed() {
  return player.bedPlaced && Math.hypot(player.x - player.bedX, player.y - player.bedY) < 50;
}

function isNearSewingMachine() {
  return player.sewingMachinePlaced
    && Math.hypot(player.x - player.sewingMachineX, player.y - player.sewingMachineY) < SEWING_RANGE;
}

function tryPlaceSewingMachine() {
  if (!player.skills.place) {
    showToast('Learn Place on the learning board first (L).');
    return;
  }
  if (!player.hasSewingMachineItem || player.sewingMachinePlaced) {
    if (!player.sewingMachinePlaced) showToast('Craft a sewing machine first (C).');
    return;
  }
  player.hasSewingMachineItem = false;
  player.sewingMachinePlaced = true;
  player.sewingMachineX = player.x;
  player.sewingMachineY = player.y;
  showToast('Sewing machine placed! U = spin string to wool · Shift+U = sew cloth.');
  updateHud();
}

function trySew(useClothRecipe) {
  if (!player.sewingMachinePlaced) {
    showToast('Craft a sewing machine (C) and place it with M.');
    return;
  }
  if (!isNearSewingMachine()) {
    showToast('Stand next to your sewing machine.');
    return;
  }

  if (useClothRecipe) {
    if (!hasResources({ string: 2, wool: 1 })) {
      showToast('Need 2 string + 1 wool to sew cloth.');
      return;
    }
    spendResources({ string: 2, wool: 1 });
    player.cloth += 1;
    showToast('Sewed wool into cloth!');
  } else {
    if (!hasResources({ string: 3 })) {
      showToast('Need 3 string to spin wool.');
      return;
    }
    spendResources({ string: 3 });
    player.wool += 1;
    showToast('Spun string into wool!');
  }
  updateHud();
}

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

function isNight() {
  return world.phase === 'night';
}

function getNightDarkness() {
  if (world.phase === 'day') {
    const untilNight = DAY_DURATION_MS - world.phaseTime;
    if (untilNight < PHASE_FADE_MS) return (1 - untilNight / PHASE_FADE_MS) * 0.2;
    return 0;
  }

  if (world.phaseTime < PHASE_FADE_MS) {
    return 0.2 + (world.phaseTime / PHASE_FADE_MS) * 0.42;
  }
  const untilDawn = NIGHT_DURATION_MS - world.phaseTime;
  if (untilDawn < PHASE_FADE_MS) return 0.62 * (untilDawn / PHASE_FADE_MS);
  return 0.62;
}

function getTimeLabel() {
  if (world.phase === 'day') {
    return `Day · night in ${formatCountdown(DAY_DURATION_MS - world.phaseTime)}`;
  }
  return `Night · dawn in ${formatCountdown(NIGHT_DURATION_MS - world.phaseTime)}`;
}

function advanceWorldWhileSleeping() {
  for (const pond of ponds) {
    if (!pond.fishReady) {
      pond.timer = Math.max(0, pond.timer - 180);
      if (pond.timer <= 0) pond.fishReady = true;
    }
  }
  const farm = getFarmBuilding();
  if (farm?.rebuilt && farm.crops) {
    for (const crop of farm.crops) {
      crop.growth = Math.min(100, crop.growth + 30);
    }
  }
}

function startNewDay(fromSleep) {
  world.phase = 'day';
  world.phaseTime = 0;
  world.day += 1;
  advanceWorldWhileSleeping();
  if (fromSleep) {
    player.health = Math.min(100, player.health + 15);
    player.hunger = Math.max(0, player.hunger - 18);
    showToast(`Slept until morning. Day ${world.day} begins!`);
  } else {
    showToast(`Dawn breaks. Day ${world.day} begins.`);
  }
  updateHud();
}

function skipToMorning() {
  startNewDay(true);
}

function trySleep() {
  if (!player.bedPlaced) {
    showToast('Craft and place a bed first (C then B).');
    return;
  }
  if (!isNearBed()) {
    showToast('Stand next to your bed to sleep.');
    return;
  }
  if (!isNight()) {
    showToast('You can only sleep at night. Wait for darkness.');
    return;
  }
  if (player.sleeping) return;

  player.sleeping = true;
  player.sleepFade = 0;
  player.x = player.bedX;
  player.y = player.bedY;
  showToast('Going to sleep...');
}

function updateSleep() {
  player.sleepFade += 1;
  if (player.sleepFade === 45) skipToMorning();
  if (player.sleepFade >= 90) {
    player.sleeping = false;
    player.sleepFade = 0;
  }
}

function updateTime() {
  const now = performance.now();
  const elapsed = now - lastFrameTime;
  lastFrameTime = now;

  world.phaseTime += elapsed;

  if (world.phase === 'day') {
    if (world.phaseTime >= DAY_DURATION_MS) {
      world.phase = 'night';
      world.phaseTime = 0;
      showToast('Night falls! Sleep in bed (Z) or wait 10 minutes for dawn.');
      updateHud();
    }
  } else if (world.phaseTime >= NIGHT_DURATION_MS) {
    startNewDay(false);
  }
}

function tryUseToolKey(useDig) {
  player.toolTarget = null;
  if (useDig) {
    if (player.shovel === 'none') {
      showToast('Craft a shovel first (C).');
      return;
    }
    player.held = 'shovel';
  } else {
    player.held = 'axe';
  }
  updateHud();
  tryUseTool(useDig);
}

function tryPlaceBed() {
  if (!player.skills.place) {
    showToast('Learn Place on the learning board first (L).');
    return;
  }
  if (!player.hasBedItem || player.bedPlaced) return;
  player.hasBedItem = false;
  player.bedPlaced = true;
  player.bedX = player.x;
  player.bedY = player.y;
  player.hunger = Math.min(100, player.hunger + 10);
  showToast('Bed placed! Sleep here at night with Z.');
  updateHud();
}

function checkVillageDiscovery() {
  const dist = Math.hypot(player.x - village.x, player.y - village.y);
  if (!village.discovered && dist < 280) {
    village.discovered = true;
    showToast('You found the ruined village! Gather resources and rebuild it.');
    updateHud();
  }
}

function updateTamedAnimals() {
  const pen = village.buildings.find((b) => b.id === 'pen');
  const homeX = pen ? pen.x + pen.w / 2 : village.x;
  const homeY = pen ? pen.y + pen.h / 2 : village.y;

  for (const animal of tamedAnimals) {
    const dist = Math.hypot(animal.x - homeX, animal.y - homeY);
    if (dist > 80) {
      animal.x += (homeX - animal.x) * 0.02;
      animal.y += (homeY - animal.y) * 0.02;
    } else if (Math.random() < 0.01) {
      animal.vx = (Math.random() - 0.5) * 0.8;
      animal.vy = (Math.random() - 0.5) * 0.8;
    }
    animal.x += animal.vx * 0.5;
    animal.y += animal.vy * 0.5;
    if (animal.hitFlash > 0) animal.hitFlash--;
  }
}

function updateAnimals() {
  for (const animal of animals) {
    if (animal.tamed) continue;
    if (animal.attackCooldown > 0) animal.attackCooldown--;

    const distToPlayer = Math.hypot(animal.x - player.x, animal.y - player.y);

    if (animal.kind === 'boar' && isNight() && distToPlayer < 240) {
      const angle = Math.atan2(player.y - animal.y, player.x - animal.x);
      animal.vx = Math.cos(angle) * animal.speed * 2.8;
      animal.vy = Math.sin(angle) * animal.speed * 2.8;
    } else if (Math.random() < 0.02) {
      animal.vx = (Math.random() - 0.5) * animal.speed * 2;
      animal.vy = (Math.random() - 0.5) * animal.speed * 2;
    }

    animal.x += animal.vx;
    animal.y += animal.vy;
    animal.x = Math.max(animal.r, Math.min(WORLD - animal.r, animal.x));
    animal.y = Math.max(animal.r, Math.min(WORLD - animal.r, animal.y));

    if (animal.kind === 'boar' && isNight()) {
      const meleeDist = Math.hypot(animal.x - player.x, animal.y - player.y);
      if (meleeDist < 28 && animal.attackCooldown <= 0) {
        player.health = Math.max(0, player.health - 8);
        animal.attackCooldown = 38;
        animal.hitFlash = 6;
        updateHud();
      }
    }

    if (animal.hitFlash > 0) animal.hitFlash--;
  }
}

function updatePonds() {
  for (const pond of ponds) {
    if (!pond.fishReady) {
      pond.timer--;
      if (pond.timer <= 0) pond.fishReady = true;
    }
  }
}

function updateCave() {
  let dx = 0;
  let dy = 0;
  const toolWalking = updateToolAuto();

  if (!toolWalking) {
    if (keys.w || keys.arrowup) dy -= 1;
    if (keys.s || keys.arrowdown) dy += 1;
    if (keys.a || keys.arrowleft) dx -= 1;
    if (keys.d || keys.arrowright) dx += 1;

    if (dx !== 0 || dy !== 0) {
      player.toolTarget = null;
      const len = Math.hypot(dx, dy) || 1;
      player.x += (dx / len) * player.speed;
      player.y += (dy / len) * player.speed;
      player.facing = Math.atan2(dy, dx);
    }
  }

  player.x = Math.max(player.r, Math.min(CAVE_SIZE - player.r, player.x));
  player.y = Math.max(player.r, Math.min(CAVE_SIZE - player.r, player.y));

  if (player.actionCooldown > 0) player.actionCooldown--;
  if (player.swingTimer > 0) player.swingTimer--;
  if (toastTimer > 0) {
    toastTimer--;
    if (toastTimer <= 0) messageToast.classList.add('hidden');
  }

  player.hunger = Math.max(0, player.hunger - 0.038);
  if (player.hunger <= 0) player.health = Math.max(0, player.health - 0.06);

  hud.hunger.style.width = `${Math.max(0, player.hunger)}%`;
  hud.health.style.width = `${Math.max(0, player.health)}%`;
  updatePassOutWarnings();
  updateTime();

  updateTimeDisplay();
  for (const gem of caveGems) if (gem.shake > 0) gem.shake--;

  camera.x = player.x - canvas.width / 2;
  camera.y = player.y - canvas.height / 2;
  camera.x = Math.max(0, Math.min(CAVE_SIZE - canvas.width, camera.x));
  camera.y = Math.max(0, Math.min(CAVE_SIZE - canvas.height, camera.y));

  if (player.health <= 0) {
    player.health = 100;
    player.hunger = 45;
    player.x = player.caveReturnX;
    player.y = player.caveReturnY;
    player.inCave = false;
    player.caveId = null;
    caveGems = [];
    passOutWarn.hunger = false;
    passOutWarn.starving = false;
    passOutWarn.health = false;
    passOutWarn.critical = false;
    showToast('You passed out in the cave! Wake up outside.');
    updateHud();
  }

  lastFrameTime = performance.now();
}

function updateFarm() {
  const farm = getFarmBuilding();
  if (!farm || !farm.rebuilt || !farm.crops) return;
  for (const crop of farm.crops) {
    if (crop.growth < 100) crop.growth += 0.15;
  }
}

function update() {
  if (player.craftOpen || player.learnOpen || player.tutorialOpen) {
    lastFrameTime = performance.now();
    return;
  }

  if (player.sleeping) {
    updateSleep();
    updateTimeDisplay();
    lastFrameTime = performance.now();
    if (toastTimer > 0) {
      toastTimer--;
      if (toastTimer <= 0) messageToast.classList.add('hidden');
    }
    return;
  }

  if (player.inCave) {
    updateCave();
    return;
  }

  let dx = 0;
  let dy = 0;
  const toolWalking = updateToolAuto();

  if (!toolWalking) {
    if (keys.w || keys.arrowup) dy -= 1;
    if (keys.s || keys.arrowdown) dy += 1;
    if (keys.a || keys.arrowleft) dx -= 1;
    if (keys.d || keys.arrowright) dx += 1;

    if (dx !== 0 || dy !== 0) {
      player.toolTarget = null;
      const len = Math.hypot(dx, dy) || 1;
      const sprinting = keys.shift && !toolWalking;
      const speed = sprinting ? player.speed * SPRINT_MULTIPLIER : player.speed;
      player.x += (dx / len) * speed;
      player.y += (dy / len) * speed;
      player.facing = Math.atan2(dy, dx);
      player.sprinting = sprinting;
      if (sprinting) player.hunger = Math.max(0, player.hunger - 0.028);
    } else {
      player.sprinting = false;
    }
  } else {
    player.sprinting = false;
  }

  player.x = Math.max(player.r, Math.min(WORLD - player.r, player.x));
  player.y = Math.max(player.r, Math.min(WORLD - player.r, player.y));
  constrainRiverCrossing();

  if (player.actionCooldown > 0) player.actionCooldown--;
  if (player.swingTimer > 0) player.swingTimer--;
  if (player.attackTimer > 0) player.attackTimer--;
  if (player.fishCooldown > 0) player.fishCooldown--;
  if (player.farmCooldown > 0) player.farmCooldown--;
  if (toastTimer > 0) {
    toastTimer--;
    if (toastTimer <= 0) messageToast.classList.add('hidden');
  }

  player.hunger = Math.max(0, player.hunger - (isNight() ? 0.052 : 0.032));
  if (player.hunger <= 0) player.health = Math.max(0, player.health - 0.055);

  if (player.bedPlaced && isNearBed() && !isNight() && player.hunger < 100) {
    player.hunger = Math.min(100, player.hunger + 0.05);
  }

  hud.hunger.style.width = `${Math.max(0, player.hunger)}%`;
  hud.health.style.width = `${Math.max(0, player.health)}%`;
  updatePassOutWarnings();
  updateRebuildHold();

  updateTime();

  updateTimeDisplay();

  for (const tree of trees) if (tree.shake > 0) tree.shake--;
  for (const node of nodes) if (node.shake > 0) node.shake--;
  for (const spot of digSpots) if (spot.shake > 0) spot.shake--;
  for (const patch of seedPatches) if (patch.shake > 0) patch.shake--;
  for (const patch of stringPatches) if (patch.shake > 0) patch.shake--;

  checkVillageDiscovery();
  updateAnimals();
  updateTamedAnimals();
  updatePonds();
  updateFarm();

  camera.x = player.x - canvas.width / 2;
  camera.y = player.y - canvas.height / 2;
  camera.x = Math.max(0, Math.min(WORLD - canvas.width, camera.x));
  camera.y = Math.max(0, Math.min(WORLD - canvas.height, camera.y));

  if (player.health <= 0) {
    player.health = 100;
    player.hunger = 45;
    if (player.inCave) {
      player.x = player.caveReturnX;
      player.y = player.caveReturnY;
      player.inCave = false;
      player.caveId = null;
      caveGems = [];
    } else {
      player.x = 1850;
      player.y = 1850;
    }
    passOutWarn.hunger = false;
    passOutWarn.starving = false;
    passOutWarn.health = false;
    passOutWarn.critical = false;
    showToast('You passed out! Wake up at camp.');
    updateHud();
  }
}

function constrainRiverCrossing() {
  const { top, bottom } = riverBounds();

  if (player.hasBoat) {
    player.onBoat = isInRiverZone(player.x, player.y, player.r);
    riverBlockWarned = false;
    return;
  }

  player.onBoat = false;
  const overlapping = player.y + player.r > top && player.y - player.r < bottom;
  if (!overlapping) {
    if (player.y + player.r <= top) player.riverSide = 'north';
    if (player.y - player.r >= bottom) player.riverSide = 'south';
    return;
  }

  if (player.riverSide === 'north') player.y = top - player.r;
  else player.y = bottom + player.r;

  if (!riverBlockWarned) {
    showToast('The river blocks the way! Craft a boat (20 wood, C).');
    riverBlockWarned = true;
  }
}

function drawGround() {
  const tile = 64;
  const startX = Math.floor(camera.x / tile) * tile;
  const startY = Math.floor(camera.y / tile) * tile;
  const night = getNightDarkness();
  const { top, bottom } = riverBounds();
  for (let y = startY; y < camera.y + canvas.height + tile; y += tile) {
    for (let x = startX; x < camera.x + canvas.width + tile; x += tile) {
      const tileMidY = y + tile / 2;
      const inRiver = tileMidY > top && tileMidY < bottom;
      const nearVillage = Math.hypot(village.x - x, village.y - y) < 200;
      const alt = ((x / tile) + (y / tile)) % 2 === 0;
      let r;
      let g;
      let b;
      if (inRiver) {
        r = alt ? 0x2a : 0x24;
        g = alt ? 0x6a : 0x5e;
        b = alt ? 0x9a : 0x8a;
      } else {
        r = nearVillage ? (alt ? 0x5a : 0x4f) : (alt ? 0x4a : 0x45);
        g = nearVillage ? (alt ? 0x6a : 0x60) : (alt ? 0x7c : 0x75);
        b = nearVillage ? (alt ? 0x4a : 0x42) : (alt ? 0x3f : 0x38);
      }
      if (night > 0) {
        r = Math.floor(r * (1 - night * 0.75));
        g = Math.floor(g * (1 - night * 0.75));
        b = Math.floor(b * (1 - night * 0.5));
      }
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x - camera.x, y - camera.y, tile, tile);
    }
  }
}

function drawRiver() {
  const { top, bottom } = riverBounds();
  const sx = 0 - camera.x;
  const syTop = top - camera.y;
  const syBottom = bottom - camera.y;
  const w = WORLD;
  const shoreH = 8;

  ctx.fillStyle = 'rgba(194, 168, 110, 0.55)';
  ctx.fillRect(sx, syTop - shoreH, w, shoreH);
  ctx.fillRect(sx, syBottom, w, shoreH);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const waveY = top + 12 + i * ((bottom - top - 24) / 17);
    const offset = (world.day * 20 + i * 40) % 120;
    ctx.beginPath();
    ctx.moveTo(sx - offset, waveY - camera.y);
    ctx.lineTo(sx + w, waveY - camera.y);
    ctx.stroke();
  }
}

function drawCaveEntrance(cave) {
  const sx = cave.x - camera.x;
  const sy = cave.y - camera.y;

  ctx.fillStyle = '#3a3428';
  ctx.beginPath();
  ctx.arc(sx, sy, cave.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1814';
  ctx.beginPath();
  ctx.arc(sx, sy, cave.r - 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e8f0e4';
  ctx.font = 'bold 10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(cave.name, sx, sy - cave.r - 10);
  ctx.font = '8px system-ui';
  ctx.fillStyle = '#c8d8c0';
  ctx.fillText('Iron axe + torch · X', sx, sy - cave.r + 2);
  ctx.textAlign = 'left';
}

function drawCaveHint() {
  if (player.inCave) return;
  const entrance = nearestCaveEntrance();
  if (!entrance) return;
  const sx = entrance.x - camera.x;
  const sy = entrance.y - camera.y - 72;
  ctx.fillStyle = 'rgba(20, 28, 18, 0.88)';
  ctx.fillRect(sx - 78, sy - 10, 156, 20);
  ctx.fillStyle = '#e8f0e4';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Press X to enter cave', sx, sy + 4);
  ctx.textAlign = 'left';
}

function drawCaveInterior() {
  const tile = 48;
  const startX = Math.floor(camera.x / tile) * tile;
  const startY = Math.floor(camera.y / tile) * tile;
  for (let y = startY; y < camera.y + canvas.height + tile; y += tile) {
    for (let x = startX; x < camera.x + canvas.width + tile; x += tile) {
      const alt = ((x / tile) + (y / tile)) % 2 === 0;
      const r = alt ? 0x42 : 0x38;
      const g = alt ? 0x3a : 0x32;
      const b = alt ? 0x34 : 0x2c;
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x - camera.x, y - camera.y, tile, tile);
    }
  }
}

function drawCaveGem(gem) {
  const sx = gem.x - camera.x + (gem.shake ? (Math.random() - 0.5) * 3 : 0);
  const sy = gem.y - camera.y;
  ctx.fillStyle = '#5a2088';
  ctx.beginPath();
  ctx.moveTo(sx, sy - gem.r);
  ctx.lineTo(sx + gem.r, sy);
  ctx.lineTo(sx, sy + gem.r);
  ctx.lineTo(sx - gem.r, sy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8a0ff';
  ctx.beginPath();
  ctx.moveTo(sx, sy - gem.r + 6);
  ctx.lineTo(sx + gem.r - 6, sy);
  ctx.lineTo(sx, sy + gem.r - 6);
  ctx.lineTo(sx - gem.r + 6, sy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx - 2, sy - 6, 4, 4);
  drawHpBar(sx, sy, gem.hp, gem.maxHp, -30);
}

function drawCaveExit() {
  const sx = 55 - camera.x;
  const sy = CAVE_SIZE / 2 - camera.y;
  ctx.fillStyle = 'rgba(255, 220, 140, 0.25)';
  ctx.beginPath();
  ctx.arc(sx, sy, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f0e4';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Exit (X)', sx, sy + 4);
  ctx.textAlign = 'left';
}

function drawCaveDarkness() {
  const px = player.x - camera.x;
  const py = player.y - camera.y;
  const grad = ctx.createRadialGradient(px, py - 8, 20, px, py - 8, player.hasHeadTorch ? 160 : 50);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawCaveScene() {
  drawCaveInterior();
  drawCaveExit();
  for (const gem of caveGems) drawCaveGem(gem);
  drawPlayer();
  drawCaveDarkness();
  if (player.hasHeadTorch) {
    const px = player.x - camera.x;
    const py = player.y - camera.y;
    ctx.fillStyle = 'rgba(255, 200, 80, 0.35)';
    ctx.beginPath();
    ctx.arc(px, py - 14, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNightOverlay() {
  const darkness = getNightDarkness();
  if (darkness <= 0 && !player.sleeping) return;

  let alpha = darkness;
  if (player.sleeping) {
    const fadeIn = Math.min(1, player.sleepFade / 30);
    const fadeOut = player.sleepFade > 60 ? Math.max(0, 1 - (player.sleepFade - 60) / 30) : 1;
    alpha = Math.max(alpha, fadeIn * fadeOut * 0.85);
  }

  ctx.fillStyle = `rgba(8, 12, 32, ${alpha})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (isNight() && !player.sleeping) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 40; i++) {
      const sx = ((i * 97) % canvas.width);
      const sy = ((i * 53 + world.day * 11) % (canvas.height * 0.6));
      ctx.fillRect(sx, sy, 2, 2);
    }
  }

  if (player.sleeping && player.sleepFade > 20 && player.sleepFade < 75) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '18px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Sleeping...', canvas.width / 2, canvas.height / 2);
    ctx.textAlign = 'left';
  }
}

function drawRebuildHint() {
  if (!player.skills.rebuild || !village.discovered || keys.r) return;
  const building = nearestRuin();
  if (!building) return;

  const sx = player.x - camera.x;
  const sy = player.y - camera.y - 48;
  ctx.fillStyle = 'rgba(20, 28, 18, 0.88)';
  ctx.fillRect(sx - 58, sy - 10, 116, 20);
  ctx.fillStyle = '#e8f0e4';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Hold R to rebuild', sx, sy + 4);
  ctx.textAlign = 'left';
}

function drawRebuildProgress() {
  if (!keys.r || !player.skills.rebuild) return;
  const building = nearestRuin();
  if (!building || getRebuildBlocker(building)) return;

  const sx = building.x + building.w / 2 - camera.x;
  const sy = building.y - camera.y - 20;
  const progress = buildingDonationProgress(building);
  const barW = 64;
  const barH = 7;

  ctx.fillStyle = 'rgba(20, 20, 20, 0.85)';
  ctx.fillRect(sx - barW / 2 - 1, sy - 1, barW + 2, barH + 2);
  ctx.fillStyle = '#555';
  ctx.fillRect(sx - barW / 2, sy, barW, barH);
  ctx.fillStyle = '#6bc96b';
  ctx.fillRect(sx - barW / 2, sy, barW * progress, barH);

  ctx.fillStyle = '#e8f0e4';
  ctx.font = '9px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Rebuilding...', sx, sy - 5);
  ctx.textAlign = 'left';
}

function drawBedHint() {
  if (!player.bedPlaced || player.sleeping || !isNight() || !isNearBed()) return;
  const sx = player.bedX - camera.x;
  const sy = player.bedY - camera.y - 36;
  ctx.fillStyle = 'rgba(20, 28, 18, 0.85)';
  ctx.fillRect(sx - 52, sy - 10, 104, 20);
  ctx.fillStyle = '#e8f0e4';
  ctx.font = '11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Press Z to skip night', sx, sy + 4);
  ctx.textAlign = 'left';
}

function drawVillageMarker() {
  if (village.discovered) return;
  const sx = village.x - camera.x;
  const sy = village.y - camera.y;
  if (sx < -50 || sy < -50 || sx > canvas.width + 50 || sy > canvas.height + 50) {
    const angle = Math.atan2(village.y - player.y, village.x - player.x);
    const edgeX = canvas.width / 2 + Math.cos(angle) * (canvas.width / 2 - 30);
    const edgeY = canvas.height / 2 + Math.sin(angle) * (canvas.height / 2 - 30);
    ctx.fillStyle = '#e8b86d';
    ctx.beginPath();
    ctx.moveTo(edgeX + Math.cos(angle) * 12, edgeY + Math.sin(angle) * 12);
    ctx.lineTo(edgeX + Math.cos(angle + 2.5) * 10, edgeY + Math.sin(angle + 2.5) * 10);
    ctx.lineTo(edgeX + Math.cos(angle - 2.5) * 10, edgeY + Math.sin(angle - 2.5) * 10);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBuilding(building) {
  const sx = building.x - camera.x;
  const sy = building.y - camera.y;

  if (building.rebuilt) {
    if (sprites.house && (building.id === 'house1' || building.id === 'house2')) {
      const drawW = building.w + 10;
      const drawH = (drawW / 64) * 56;
      ctx.drawImage(sprites.house, sx - 5, sy + building.h - drawH, drawW, drawH);
    } else if (building.id === 'hall') {
      ctx.fillStyle = '#8b6914';
      ctx.fillRect(sx, sy, building.w, building.h);
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(sx + 6, sy + 8, building.w - 12, building.h - 16);
    } else if (building.id === 'pond') {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(sx, sy, building.w, building.h);
      ctx.fillStyle = '#3a7ca5';
      ctx.fillRect(sx + 4, sy + 4, building.w - 8, building.h - 8);
    } else if (building.id === 'farm') {
      ctx.fillStyle = '#6b5030';
      ctx.fillRect(sx, sy, building.w, building.h);
      if (building.crops) {
        for (let i = 0; i < building.crops.length; i++) {
          const crop = building.crops[i];
          const cx = sx + 10 + (i % 3) * 20;
          const cy = sy + 10 + Math.floor(i / 3) * 18;
          ctx.fillStyle = crop.growth >= 100 ? '#ffd700' : `rgb(${100 + crop.growth}, ${140 + crop.growth * 0.5}, 40)`;
          ctx.fillRect(cx, cy, 8, 12);
        }
      }
    } else {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(sx, sy, building.w, building.h);
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(sx + 6, sy + 8, building.w - 12, building.h - 16);
    }
    ctx.fillStyle = '#e8f0e4';
    ctx.font = '11px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(building.name, sx + building.w / 2, sy - 6);
  } else {
    if (sprites.house && (building.id === 'house1' || building.id === 'house2')) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      const drawW = building.w + 10;
      const drawH = (drawW / 64) * 56;
      ctx.filter = 'grayscale(1)';
      ctx.drawImage(sprites.house, sx - 5, sy + building.h - drawH, drawW, drawH);
      ctx.filter = 'none';
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(60, 60, 60, 0.7)';
      ctx.fillRect(sx, sy, building.w, building.h);
    }
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, building.w, building.h);
    ctx.fillStyle = '#aaa';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(`${building.name} (ruin)`, sx + building.w / 2, sy + building.h / 2);

    const need = buildingNeeds(building);
    const parts = formatNeedList(need);
    if (parts) {
      ctx.fillStyle = '#e8b86d';
      ctx.font = '9px system-ui';
      ctx.fillText(parts, sx + building.w / 2, sy + building.h + 12);
    }
    if (building.desc) {
      ctx.fillStyle = '#889880';
      ctx.font = '8px system-ui';
      ctx.fillText(building.desc, sx + building.w / 2, sy + building.h + 24);
    }
  }
  ctx.textAlign = 'left';
}

function drawLearningBoard() {
  const lb = village.learningBoard;
  const sx = lb.x - camera.x;
  const sy = lb.y - camera.y;

  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(sx - 4, sy - 20, 8, 40);
  ctx.fillStyle = '#c9a56a';
  ctx.fillRect(sx - 22, sy - 28, 44, 30);
  ctx.strokeStyle = '#5a3a1a';
  ctx.strokeRect(sx - 22, sy - 28, 44, 30);
  ctx.fillStyle = '#3a2810';
  ctx.font = '9px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('LEARN', sx, sy - 10);
  ctx.textAlign = 'left';
}

function drawHpBar(sx, sy, hp, maxHp, yOff = -52) {
  if (hp >= maxHp) return;
  const barW = 40;
  const pct = hp / maxHp;
  ctx.fillStyle = '#222';
  ctx.fillRect(sx - barW / 2, sy + yOff, barW, 6);
  ctx.fillStyle = '#c44';
  ctx.fillRect(sx - barW / 2, sy + yOff, barW * pct, 6);
}

function drawStringPatch(patch) {
  const sx = patch.x - camera.x + (patch.shake ? (Math.random() - 0.5) * 3 : 0);
  const sy = patch.y - camera.y;

  ctx.fillStyle = '#4a6b3a';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4, patch.r, patch.r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e8e8f0';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(sx + i * 5, sy - 16);
    ctx.quadraticCurveTo(sx + i * 8, sy - 4, sx + i * 3, sy + 8);
    ctx.stroke();
  }

  ctx.fillStyle = '#f0f0ff';
  ctx.beginPath();
  ctx.arc(sx - 6, sy - 10, 3, 0, Math.PI * 2);
  ctx.arc(sx + 4, sy - 14, 3, 0, Math.PI * 2);
  ctx.arc(sx + 10, sy - 6, 3, 0, Math.PI * 2);
  ctx.fill();

  drawHpBar(sx, sy, patch.hp, patch.maxHp, -26);
}

function drawTree(tree) {
  const sx = tree.x - camera.x + (tree.shake ? (Math.random() - 0.5) * 4 : 0);
  const sy = tree.y - camera.y;
  ctx.fillStyle = '#5c3d1e';
  ctx.fillRect(sx - 8, sy - 6, 16, 34);
  ctx.fillStyle = '#2d6b2d';
  ctx.beginPath();
  ctx.arc(sx, sy - 18, tree.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d8f3d';
  ctx.beginPath();
  ctx.arc(sx - 10, sy - 24, tree.r * 0.65, 0, Math.PI * 2);
  ctx.arc(sx + 12, sy - 20, tree.r * 0.6, 0, Math.PI * 2);
  ctx.fill();
  drawHpBar(sx, sy, tree.hp, tree.maxHp);
}

function drawNode(node) {
  const sx = node.x - camera.x + (node.shake ? (Math.random() - 0.5) * 4 : 0);
  const sy = node.y - camera.y;
  if (node.kind === 'stone') {
    ctx.fillStyle = '#7a7a7a';
    ctx.beginPath();
    ctx.moveTo(sx - 18, sy + 8);
    ctx.lineTo(sx - 10, sy - 14);
    ctx.lineTo(sx + 12, sy - 16);
    ctx.lineTo(sx + 20, sy + 6);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === 'iron') {
    if (!drawAnimalSprite(sprites.ironOre, sx, sy + 2, 46, 42, false, null)) {
      ctx.fillStyle = '#5a4a3a';
      ctx.fillRect(sx - 16, sy - 12, 32, 24);
      ctx.fillStyle = '#8a7060';
      ctx.fillRect(sx - 10, sy - 8, 8, 8);
      ctx.fillRect(sx + 2, sy - 4, 10, 6);
    }
  } else {
    ctx.fillStyle = '#9a6bff';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 18);
    ctx.lineTo(sx + 14, sy);
    ctx.lineTo(sx, sy + 16);
    ctx.lineTo(sx - 14, sy);
    ctx.closePath();
    ctx.fill();
  }
  drawHpBar(sx, sy, node.hp, node.maxHp, -36);
}

function drawDigSpot(spot) {
  const sx = spot.x - camera.x + (spot.shake ? (Math.random() - 0.5) * 3 : 0);
  const sy = spot.y - camera.y;
  const colors = { dirt: '#6b4e2a', clay: '#a06840', gravel: '#888' };
  ctx.fillStyle = colors[spot.kind] || '#6b4e2a';
  ctx.beginPath();
  ctx.ellipse(sx, sy, spot.r, spot.r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  drawHpBar(sx, sy, spot.hp, spot.maxHp, -30);
}

function drawPond(pond) {
  const sx = pond.x - camera.x;
  const sy = pond.y - camera.y;
  ctx.fillStyle = pond.fishReady ? '#3a8ab5' : '#2a6a8a';
  ctx.beginPath();
  ctx.ellipse(sx, sy, pond.r, pond.r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (pond.fishReady) {
    ctx.fillStyle = '#ff8866';
    ctx.fillRect(sx - 4, sy - 2, 8, 4);
  }
}

function drawSeedPatch(patch) {
  const sx = patch.x - camera.x + (patch.shake ? (Math.random() - 0.5) * 3 : 0);
  const sy = patch.y - camera.y;

  drawEntityTag(sx, sy, -patch.r - 28, 'Seed plant', '#4a5018', '#ffe880');

  ctx.fillStyle = '#6b8c2a';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4, patch.r, patch.r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d4c040';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(sx + i * 6, sy + 6);
    ctx.lineTo(sx + i * 4, sy - 14);
    ctx.stroke();
  }

  ctx.fillStyle = '#e8d040';
  ctx.beginPath();
  ctx.arc(sx, sy - 10, 5, 0, Math.PI * 2);
  ctx.arc(sx - 8, sy - 4, 4, 0, Math.PI * 2);
  ctx.arc(sx + 8, sy - 4, 4, 0, Math.PI * 2);
  ctx.fill();

  drawHpBar(sx, sy, patch.hp, patch.maxHp, -28);
}

function drawEntityTag(sx, sy, yOff, text, bg, fg) {
  ctx.font = 'bold 11px system-ui';
  ctx.textAlign = 'center';
  const pad = 8;
  const w = ctx.measureText(text).width + pad * 2;
  const h = 18;
  const x = sx - w / 2;
  const y = sy + yOff;

  ctx.strokeStyle = fg;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx, sy + yOff + h);
  ctx.lineTo(sx, sy - 4);
  ctx.stroke();

  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = fg;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = fg;
  ctx.fillText(text, sx, y + 13);
  ctx.textAlign = 'left';
}

function drawAnimal(animal) {
  const sx = animal.x - camera.x;
  const sy = animal.y - camera.y;
  if (animal.hitFlash > 0 && animal.hitFlash % 4 < 2) ctx.globalAlpha = 0.5;

  if (animal.kind === 'sheep') {
    drawEntityTag(sx, sy, -animal.r - 30, animal.tamed ? 'Sheep (tamed)' : 'Sheep', '#2a3a28', '#eef');
    const flip = animal.vx < 0;
    const tint = animal.tamed ? SHEEP_TINT.tamed : SHEEP_TINT.wild;
    if (!drawAnimalSprite(sprites.sheep, sx, sy + 2, 38, 26, flip, tint)) {
      ctx.fillStyle = animal.tamed ? '#cce' : '#eee';
      ctx.beginPath();
      ctx.arc(sx, sy, animal.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#333';
      ctx.fillRect(sx + 4, sy - 4, 4, 4);
    }
  } else if (animal.kind === 'rabbit') {
    ctx.fillStyle = '#c98';
    ctx.beginPath();
    ctx.ellipse(sx, sy, animal.r, animal.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawEntityTag(sx, sy, -animal.r - 32, 'Boar', '#3a2010', '#ffb070');
    const flip = animal.vx < 0;
    if (!drawAnimalSprite(sprites.boar, sx, sy + 2, 42, 26, flip, null)) {
      ctx.fillStyle = '#654';
      ctx.beginPath();
      ctx.ellipse(sx, sy, animal.r + 4, animal.r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  if (!animal.tamed || animal.hp < animal.maxHp) {
    drawHpBar(sx, sy, animal.hp, animal.maxHp, -28);
  }
}

function drawBed() {
  if (!player.bedPlaced) return;
  const sx = player.bedX - camera.x;
  const sy = player.bedY - camera.y;
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(sx - 24, sy - 8, 48, 20);
  ctx.fillStyle = '#e8e0f0';
  ctx.fillRect(sx - 20, sy - 6, 40, 14);
}

function drawSewingMachine() {
  if (!player.sewingMachinePlaced) return;
  const sx = player.sewingMachineX - camera.x;
  const sy = player.sewingMachineY - camera.y;

  ctx.fillStyle = '#666';
  ctx.fillRect(sx - 22, sy - 4, 44, 28);
  ctx.fillStyle = '#888';
  ctx.fillRect(sx - 18, sy, 36, 18);
  ctx.fillStyle = '#c9a56a';
  ctx.beginPath();
  ctx.arc(sx + 14, sy + 8, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#444';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy - 8);
  ctx.lineTo(sx + 6, sy + 16);
  ctx.stroke();

  ctx.fillStyle = '#e8f0e4';
  ctx.font = '9px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('SEW', sx, sy - 10);
  ctx.textAlign = 'left';
}

function drawSewHint() {
  if (!player.sewingMachinePlaced || !isNearSewingMachine()) return;
  const sx = player.sewingMachineX - camera.x;
  const sy = player.sewingMachineY - camera.y - 42;
  ctx.fillStyle = 'rgba(20, 28, 18, 0.88)';
  ctx.fillRect(sx - 88, sy - 10, 176, 20);
  ctx.fillStyle = '#e8f0e4';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('U: string→wool · Shift+U: sew cloth', sx, sy + 4);
  ctx.textAlign = 'left';
}

function drawHeroSprite(img, size, tint) {
  if (!img) return false;
  const half = size / 2;
  ctx.drawImage(img, -half, -half, size, size);
  if (tint) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = tint;
    ctx.fillRect(-half, -half, size, size);
    ctx.restore();
  }
  return true;
}

function drawPlayerFallback(tool, swing, attack) {
  ctx.fillStyle = player.sprinting ? '#6ab0ff' : '#4a90d9';
  ctx.beginPath();
  ctx.arc(0, 0, player.r, 0, Math.PI * 2);
  ctx.fill();
  if (player.sprinting) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(-18, -4, 10, 8);
    ctx.fillRect(-24, -2, 8, 4);
  }
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(6, -2, 8, 0, Math.PI * 2);
  ctx.fill();

  if (tool === 'sword') {
    ctx.save();
    ctx.rotate(0.6 - attack * 1.2);
    if (!drawToolSprite(sprites.sword, -18, 0, 32, SWORD_TINT[player.sword])) {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(-8, 12, 6, 18);
      ctx.fillStyle = player.sword === 'gem' ? '#c8a0ff' : player.sword === 'iron' ? '#ccc' : player.sword === 'stone' ? '#999' : '#c9a56a';
      ctx.fillRect(-10, 28, 10, 4);
      ctx.fillRect(-12, 24, 14, 6);
    }
    ctx.restore();
  } else if (tool === 'shovel') {
    ctx.save();
    ctx.rotate(-0.4 + swing * 1.4);
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(8, -2, 4, 20);
    ctx.fillStyle = player.shovel === 'iron' ? '#aaa' : '#777';
    ctx.fillRect(4, 16, 14, 6);
    ctx.restore();
  } else {
    ctx.save();
    ctx.rotate(-0.4 + swing * 1.4);
    if (!drawToolSprite(sprites.axe, 6, -18, 36, AXE_TINT[player.axe])) {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(10, -3, 22, 6);
      ctx.fillStyle = player.axe === 'gem' ? '#c8a0ff' : player.axe === 'iron' ? '#aaa' : player.axe === 'stone' ? '#888' : '#bbb';
      ctx.beginPath();
      ctx.moveTo(32, -8);
      ctx.lineTo(38, 0);
      ctx.lineTo(32, 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPlayer() {
  const sx = player.x - camera.x;
  const sy = player.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(player.facing);

  const swing = player.swingTimer > 0 ? (14 - player.swingTimer) / 14 : 0;
  const attack = player.attackTimer > 0 ? (12 - player.attackTimer) / 12 : 0;
  const tool = player.attackTimer > 0 ? 'sword' : player.held;

  if (tool === 'shovel') {
    drawPlayerFallback(tool, swing, attack);
    ctx.restore();
    return;
  }

  const heroSprite = tool === 'sword' ? sprites.heroSword : sprites.heroAxe;
  const heroTint = tool === 'sword' ? SWORD_TINT[player.sword] : AXE_TINT[player.axe];
  const heroSwing = tool === 'sword' ? 0.6 - attack * 1.2 : -0.4 + swing * 1.4;

  ctx.save();
  ctx.rotate(heroSwing);
  if (!drawHeroSprite(heroSprite, 40, heroTint)) {
    ctx.restore();
    drawPlayerFallback(tool, swing, attack);
  } else {
    if (player.onBoat) {
      ctx.save();
      ctx.rotate(-heroSwing);
      ctx.fillStyle = '#6b4a2a';
      ctx.fillRect(-22, 8, 44, 10);
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(-18, 4, 36, 6);
      ctx.restore();
    }
    if (player.sprinting) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(106, 176, 255, 0.35)';
      ctx.fillRect(-20, -20, 40, 40);
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (player.inCave) {
    drawCaveScene();
    return;
  }

  drawGround();
  drawRiver();
  for (const cave of caveEntrances) drawCaveEntrance(cave);
  for (const pond of ponds) drawPond(pond);
  for (const patch of seedPatches) drawSeedPatch(patch);
  for (const patch of stringPatches) drawStringPatch(patch);
  for (const spot of digSpots) drawDigSpot(spot);
  for (const node of nodes) drawNode(node);
  for (const tree of trees) drawTree(tree);

  if (village.discovered) {
    for (const building of village.buildings) drawBuilding(building);
    drawLearningBoard();
  }

  drawBed();
  drawSewingMachine();
  drawBedHint();
  drawSewHint();
  drawRebuildHint();
  drawRebuildProgress();
  drawCaveHint();
  for (const animal of animals) drawAnimal(animal);
  drawPlayer();
  drawVillageMarker();
  drawNightOverlay();
}

function handlePanelKey(key, panel) {
  const num = parseInt(key, 10);
  if (num >= 1 && num <= 9 && panel === 'craft') {
    tryCraft(num - 1);
    return true;
  }
  if (num >= 1 && num <= 5 && panel === 'learn') {
    tryLearn(num - 1);
    return true;
  }
  return false;
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener('resize', resize);
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys[key] = true;
  keys.shift = e.shiftKey;

  if (player.tutorialOpen) {
    e.preventDefault();
    closeTutorial();
    return;
  }

  if (player.learnOpen) {
    if (handlePanelKey(key, 'learn') || key === 'l') {
      e.preventDefault();
      if (key === 'l') toggleLearnPanel();
    }
    return;
  }
  if (player.craftOpen) {
    if (handlePanelKey(key, 'craft') || key === 'c') {
      e.preventDefault();
      if (key === 'c') toggleCraftPanel();
    }
    return;
  }

  if (key === 'q') { e.preventDefault(); swapHeldTool(); }
  if (key === 'y') {
    e.preventDefault();
    tryUseToolKey(e.shiftKey);
  }
  if (key === ' ') { e.preventDefault(); tryAttack(); }
  if (key === 'e') { e.preventDefault(); tryEat(); }
  if (key === 'f') { e.preventDefault(); tryUseMedkit(); }
  if (key === 'c') { e.preventDefault(); toggleCraftPanel(); }
  if (key === 'l') { e.preventDefault(); toggleLearnPanel(); }
  if (key === 'b') { e.preventDefault(); tryPlaceBed(); }
  if (key === 'm') { e.preventDefault(); tryPlaceSewingMachine(); }
  if (key === 'u') { e.preventDefault(); trySew(e.shiftKey); }
  if (key === 'z') { e.preventDefault(); trySleep(); }
  if (key === 'g') { e.preventDefault(); tryFish(); }
  if (key === 't') { e.preventDefault(); tryTame(); }
  if (key === 'p') { e.preventDefault(); tryFarm(); }
  if (key === 'x') { e.preventDefault(); tryCaveEnterExit(); }
});
window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
  keys.shift = e.shiftKey;
});

tutorialPanel.addEventListener('click', closeTutorial);

tutorialPanel.addEventListener('click', closeTutorial);

resize();
spawnTrees(20);
spawnNodes();
spawnDigSpots();
spawnStringPatches();
spawnPonds();
spawnAnimals();
showToast('A river splits the land — caves lie at each end. Craft a boat and head torch to explore!');
loadSprites().then(() => {
  updateHud();
  loop();
});
