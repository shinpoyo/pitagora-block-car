import { SlotPartType, StageDefinition, StageSlotDef } from '../types/game';
import { LEGO_COLORS } from '../engine/legoFactory';

export const SANDBOX_CELL_W = 2.15;
export const SANDBOX_CELL_H = 1.15;
export const SANDBOX_COLS = 6;
export const SANDBOX_START_X = -3.45;
export const SANDBOX_BASE_Y = -0.25;

/** Build a 6-column x 2-floor snap-grid for the Free Build Sandbox! */
function createSandboxSlots(): StageSlotDef[] {
  const slots: StageSlotDef[] = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < SANDBOX_COLS; col++) {
      slots.push({
        id: `sb-${row}-${col}`,
        col,
        row,
        x: SANDBOX_START_X + col * SANDBOX_CELL_W,
        y: SANDBOX_BASE_Y + row * SANDBOX_CELL_H,
        width: SANDBOX_CELL_W
      });
    }
  }
  return slots;
}

/** Fun preset courses for the Sandbox Dice button (Random / Surprise Action Course!) */
export const SANDBOX_PRESETS: Record<string, SlotPartType>[] = [
  // Preset 1: 2nd-Floor Roller Coaster!
  {
    'sb-0-0': 'ramp',
    'sb-1-1': 'booster',
    'sb-1-2': 'tower',
    'sb-0-3': 'slope_down',
    'sb-0-4': 'domino',
    'sb-0-5': 'xylophone'
  },
  // Preset 2: Mega Smash Demolition!
  {
    'sb-0-0': 'booster',
    'sb-0-1': 'tower',
    'sb-0-2': 'domino',
    'sb-0-3': 'spring',
    'sb-0-4': 'tower',
    'sb-0-5': 'xylophone'
  },
  // Preset 3: Bouncy Hopping Skyway!
  {
    'sb-0-0': 'spring',
    'sb-0-1': 'bridge',
    'sb-0-2': 'spring',
    'sb-0-3': 'bridge',
    'sb-0-4': 'tower',
    'sb-0-5': 'xylophone'
  },
  // Preset 4: Musical Domino Symphony!
  {
    'sb-0-0': 'booster',
    'sb-0-1': 'domino',
    'sb-0-2': 'xylophone',
    'sb-0-3': 'domino',
    'sb-0-4': 'xylophone',
    'sb-0-5': 'tower'
  },
  // Preset 5: 2nd-Floor Elevator Sky Station!
  {
    'sb-0-0': 'elevator',
    'sb-1-1': 'windmill',
    'sb-1-2': 'tower',
    'sb-0-3': 'slope_down',
    'sb-0-4': 'seesaw',
    'sb-0-5': 'xylophone'
  },
  // Preset 6: Seesaw & Windmill Turbo Dash!
  {
    'sb-0-0': 'seesaw',
    'sb-0-1': 'tower',
    'sb-0-2': 'windmill',
    'sb-0-3': 'domino',
    'sb-0-4': 'booster',
    'sb-0-5': 'xylophone'
  }
];

export const SANDBOX_STAGE: StageDefinition = {
  id: 99,
  isSandbox: true,
  stars: 3,
  themeColor: LEGO_COLORS.green,
  carStart: { x: -8.6, y: 2.35 },
  platforms: [
    { x: -8.5, y: 1.35, w: 3.2, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.orange },
    { x: -5.82, y: 0.61, w: 2.95, h: 0.45, angle: -0.59, color: LEGO_COLORS.red },
    { x: 9.75, y: -0.25, w: 2.8, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
  ],
  slots: createSandboxSlots(),
  towers: [],
  goal: { x: 9.65, y: 0.0 },
  cameraCenter: { x: 0.1, y: 0.7 },
  cameraDistance: 25.0
};

export const STAGES: StageDefinition[] = [
  // ==================== STAGE 1: CRASH HILL (Build Big Bridge & Smash Towers Non-Stop!) ====================
  {
    id: 1,
    stars: 1,
    themeColor: LEGO_COLORS.green,
    carStart: { x: -8.3, y: 2.35 },
    platforms: [
      { x: -8.0, y: 1.35, w: 3.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.tan },
      { x: -4.65, y: 0.60, w: 3.6, h: 0.45, angle: -0.46, color: LEGO_COLORS.orange },
      { x: -2.25, y: -0.25, w: 1.5, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      { x: 8.2, y: -0.25, w: 2.6, h: 0.5, color: LEGO_COLORS.white },
      { x: 10.8, y: -0.25, w: 2.6, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
    ],
    slots: [
      { id: 's1-slot1', x: 0.4, y: -0.25, width: 3.8, row: 0, col: 0, recommended: 'bridge' },
      { id: 's1-slot2', x: 3.45, y: -0.25, width: 2.3, row: 0, col: 1, defaultPart: 'tower' },
      { id: 's1-slot3', x: 5.75, y: -0.25, width: 2.3, row: 0, col: 2, defaultPart: 'domino' },
      { id: 's1-upper1', x: 3.45, y: 0.90, width: 2.3, row: 1, col: 1 }
    ],
    towers: [],
    xylophone: { x: 7.05, y: 0.0, keys: 6 },
    goal: { x: 10.55, y: 0.0 },
    cameraCenter: { x: 1.3, y: 0.5 },
    cameraDistance: 25.0
  },

  // ==================== STAGE 2: BIG JUMP CANYON (Vault Over Valley + Turbo Smash!) ====================
  {
    id: 2,
    stars: 2,
    themeColor: LEGO_COLORS.blue,
    carStart: { x: -8.4, y: 2.55 },
    platforms: [
      { x: -8.2, y: 1.55, w: 3.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.red },
      { x: -4.85, y: 0.70, w: 3.78, h: 0.45, angle: -0.512, color: LEGO_COLORS.orange },
      { x: -2.2, y: -0.25, w: 1.8, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      { x: 9.15, y: -0.25, w: 2.5, h: 0.5, color: LEGO_COLORS.white },
      { x: 11.6, y: -0.25, w: 2.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
    ],
    slots: [
      { id: 's2-slot1', x: -0.15, y: -0.25, width: 2.3, row: 0, col: 0, recommended: 'spring' },
      // Open canyon gap — vault right over with the spring, OR fill it freely!
      { id: 's2-slot2', x: 2.15, y: -0.25, width: 2.3, row: 0, col: 1 },
      { id: 's2-slot3', x: 4.45, y: -0.25, width: 2.3, row: 0, col: 2, defaultPart: 'booster' },
      { id: 's2-slot4', x: 6.75, y: -0.25, width: 2.3, row: 0, col: 3, defaultPart: 'tower' },
      { id: 's2-upper1', x: 2.15, y: 0.90, width: 2.3, row: 1, col: 1 }
    ],
    towers: [],
    xylophone: { x: 8.1, y: 0.0, keys: 6 },
    goal: { x: 11.35, y: 0.0 },
    cameraCenter: { x: 1.5, y: 0.65 },
    cameraDistance: 25.5
  },

  // ==================== STAGE 3: 2-FLOOR ROLLER COASTER (Ramp Up -> 2F Turbo -> Slope Down!) ====================
  {
    id: 3,
    stars: 3,
    themeColor: LEGO_COLORS.orange,
    carStart: { x: -8.5, y: 2.35 },
    platforms: [
      { x: -8.3, y: 1.35, w: 3.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.orange },
      { x: -5.1, y: 0.61, w: 3.45, h: 0.45, angle: -0.49, color: LEGO_COLORS.red },
      { x: -2.6, y: -0.25, w: 1.7, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      { x: 8.3, y: -0.25, w: 2.5, h: 0.5, color: LEGO_COLORS.white },
      { x: 10.75, y: -0.25, w: 2.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
    ],
    slots: [
      { id: 's3-slot1', x: -0.65, y: -0.25, width: 2.2, row: 0, col: 0, recommended: 'ramp' },
      { id: 's3-upper1', x: 1.55, y: 0.90, width: 2.2, row: 1, col: 1, defaultPart: 'booster' },
      { id: 's3-upper2', x: 3.75, y: 0.90, width: 2.2, row: 1, col: 2, defaultPart: 'tower' },
      { id: 's3-slot4', x: 5.95, y: -0.25, width: 2.2, row: 0, col: 3, recommended: 'slope_down' },
      // Extra optional ground slots for creative custom remixes!
      { id: 's3-low1', x: 1.55, y: -0.25, width: 2.2, row: 0, col: 1 },
      { id: 's3-low2', x: 3.75, y: -0.25, width: 2.2, row: 0, col: 2 }
    ],
    towers: [],
    xylophone: { x: 7.25, y: 0.0, keys: 6 },
    goal: { x: 10.5, y: 0.0 },
    cameraCenter: { x: 1.1, y: 0.7 },
    cameraDistance: 25.0
  },

  // ==================== STAGE 4: SEESAW DOUBLE-SMASH PLAZA ====================
  {
    id: 4,
    stars: 3,
    themeColor: LEGO_COLORS.red,
    carStart: { x: -8.4, y: 2.55 },
    platforms: [
      { x: -8.2, y: 1.55, w: 3.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.purple },
      { x: -4.85, y: 0.70, w: 3.78, h: 0.45, angle: -0.512, color: LEGO_COLORS.orange },
      { x: -2.2, y: -0.25, w: 1.8, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      { x: 9.15, y: -0.25, w: 2.5, h: 0.5, color: LEGO_COLORS.white },
      { x: 11.6, y: -0.25, w: 2.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
    ],
    slots: [
      { id: 's4-slot1', x: -0.15, y: -0.25, width: 2.3, row: 0, col: 0, recommended: 'seesaw' },
      { id: 's4-slot2', x: 2.15, y: -0.25, width: 2.3, row: 0, col: 1, defaultPart: 'tower' },
      { id: 's4-slot3', x: 4.45, y: -0.25, width: 2.3, row: 0, col: 2, defaultPart: 'tower' },
      { id: 's4-slot4', x: 6.75, y: -0.25, width: 2.3, row: 0, col: 3, defaultPart: 'booster' }
    ],
    towers: [],
    xylophone: { x: 8.1, y: 0.0, keys: 6 },
    goal: { x: 11.35, y: 0.0 },
    cameraCenter: { x: 1.5, y: 0.6 },
    cameraDistance: 25.5
  },

  // ==================== STAGE 5: 2ND-FLOOR ELEVATOR SKY STATION ====================
  {
    id: 5,
    stars: 3,
    themeColor: LEGO_COLORS.lime,
    carStart: { x: -8.3, y: 2.55 },
    platforms: [
      { x: -8.0, y: 1.55, w: 3.6, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.green },
      { x: -4.71, y: 0.70, w: 3.78, h: 0.45, angle: -0.512, color: LEGO_COLORS.red },
      { x: -1.95, y: -0.25, w: 2.1, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      // Elevated 2nd-Floor Sky Station Goal Platforms!
      { x: 9.1, y: 0.90, w: 2.4, h: 0.5, color: LEGO_COLORS.white },
      { x: 11.4, y: 0.90, w: 2.2, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.orange }
    ],
    slots: [
      { id: 's5-slot1', x: 0.2, y: -0.25, width: 2.2, row: 0, col: 0, recommended: 'elevator' },
      { id: 's5-slot2', x: 2.4, y: 0.90, width: 2.2, row: 1, col: 1, defaultPart: 'windmill' },
      { id: 's5-slot3', x: 4.6, y: 0.90, width: 2.2, row: 1, col: 2, defaultPart: 'tower' },
      { id: 's5-slot4', x: 6.8, y: 0.90, width: 2.2, row: 1, col: 3, defaultPart: 'booster' }
    ],
    towers: [],
    xylophone: { x: 8.05, y: 1.15, keys: 6 },
    goal: { x: 11.1, y: 1.15 },
    cameraCenter: { x: 1.5, y: 0.95 },
    cameraDistance: 25.8
  },

  // ==================== STAGE 6: MEGA ACTION DREAM COURSE (All Gimmicks Non-Stop Finale!) ====================
  {
    id: 6,
    stars: 3,
    themeColor: LEGO_COLORS.purple,
    carStart: { x: -8.7, y: 2.85 },
    platforms: [
      { x: -8.5, y: 1.85, w: 3.2, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.purple },
      { x: -5.57, y: 0.96, w: 3.58, h: 0.45, angle: -0.58, color: LEGO_COLORS.orange },
      { x: -3.2, y: -0.05, w: 1.5, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      { x: 9.85, y: -0.05, w: 2.6, h: 0.5, color: LEGO_COLORS.white },
      { x: 12.25, y: -0.05, w: 2.2, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
    ],
    slots: [
      { id: 's6-slot1', x: -1.35, y: -0.05, width: 2.2, row: 0, col: 0, recommended: 'windmill' },
      { id: 's6-slot2', x: 0.85, y: -0.05, width: 2.2, row: 0, col: 1, defaultPart: 'seesaw' },
      { id: 's6-slot3', x: 3.05, y: -0.05, width: 2.2, row: 0, col: 2, defaultPart: 'tower' },
      { id: 's6-slot4', x: 5.25, y: -0.05, width: 2.2, row: 0, col: 3, recommended: 'spring' },
      { id: 's6-slot5', x: 7.45, y: -0.05, width: 2.2, row: 0, col: 4, defaultPart: 'domino' },
      { id: 's6-upper1', x: 5.25, y: 1.10, width: 2.2, row: 1, col: 3 }
    ],
    towers: [],
    xylophone: { x: 8.75, y: 0.2, keys: 7 },
    goal: { x: 11.95, y: 0.2 },
    cameraCenter: { x: 1.6, y: 0.85 },
    cameraDistance: 26.8
  }
];
