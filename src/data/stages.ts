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

/** Fun preset courses for the Sandbox Dice button (Random / Surprise Course!) */
export const SANDBOX_PRESETS: Record<string, SlotPartType>[] = [
  // Preset 1: Roller Coaster (Ramp up -> 2nd floor Bridge & Tower -> Slope down -> Booster -> Xylophone)
  {
    'sb-0-0': 'ramp',
    'sb-1-1': 'booster',
    'sb-1-2': 'tower',
    'sb-0-3': 'slope_down',
    'sb-0-4': 'domino',
    'sb-0-5': 'xylophone'
  },
  // Preset 2: Mega Smash Demolition (Booster -> Tower -> Tower -> Spring -> Bridge -> Xylophone)
  {
    'sb-0-0': 'booster',
    'sb-0-1': 'tower',
    'sb-0-2': 'domino',
    'sb-0-3': 'spring',
    'sb-0-4': 'tower',
    'sb-0-5': 'xylophone'
  },
  // Preset 3: Bouncy Hopping Skyway (Spring -> 2nd floor Bridge -> Spring/Bridge -> Slope -> Xylophone)
  {
    'sb-0-0': 'spring',
    'sb-0-1': 'bridge',
    'sb-0-2': 'spring',
    'sb-0-3': 'bridge',
    'sb-0-4': 'tower',
    'sb-0-5': 'xylophone'
  },
  // Preset 4: Musical Domino Symphony
  {
    'sb-0-0': 'booster',
    'sb-0-1': 'domino',
    'sb-0-2': 'xylophone',
    'sb-0-3': 'domino',
    'sb-0-4': 'xylophone',
    'sb-0-5': 'tower'
  }
];

export const SANDBOX_STAGE: StageDefinition = {
  id: 99,
  isSandbox: true,
  stars: 3,
  themeColor: LEGO_COLORS.green,
  carStart: { x: -8.6, y: 2.35 },
  platforms: [
    // Start deck (x: -10.1 .. -6.9, top y: 1.6)
    { x: -8.5, y: 1.35, w: 3.2, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.orange },
    // Smooth downhill ramp (-6.9, 1.6) -> (-4.53, 0.0)
    { x: -5.82, y: 0.61, w: 2.95, h: 0.45, angle: -0.59, color: LEGO_COLORS.red },
    // Goal deck right after column 5 (col 5 right edge = -3.45 + 5*2.15 + 1.075 = 8.375)
    { x: 9.75, y: -0.25, w: 2.8, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
  ],
  slots: createSandboxSlots(),
  switches: [],
  dominoRows: [],
  drawbridges: [],
  towers: [],
  goal: { x: 9.65, y: 0.0 },
  cameraCenter: { x: 0.1, y: 0.7 },
  cameraDistance: 25.0
};

export const STAGES: StageDefinition[] = [
  // ==================== STAGE 1: DOMINO & CRASH HILL (now with 3 buildable slots!) ====================
  {
    id: 1,
    stars: 1,
    themeColor: LEGO_COLORS.green,
    carStart: { x: -8.1, y: 2.35 },
    platforms: [
      { x: -7.6, y: 1.35, w: 3.6, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.tan },
      { x: -4.19, y: 0.60, w: 3.85, h: 0.45, angle: -0.44, color: LEGO_COLORS.orange },
      { x: -1.45, y: -0.25, w: 1.9, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      { x: 7.45, y: -0.25, w: 2.7, h: 0.5, color: LEGO_COLORS.white },
      { x: 10.1, y: -0.25, w: 2.6, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
    ],
    slots: [
      { id: 's1-slot1', x: 0.65, y: -0.25, width: 2.3, row: 0, col: 0, recommended: 'bridge' },
      { id: 's1-slot2', x: 2.95, y: -0.25, width: 2.3, row: 0, col: 1, defaultPart: 'bridge' },
      { id: 's1-slot3', x: 5.1, y: -0.25, width: 2.05, row: 0, col: 2, defaultPart: 'tower' }
    ],
    switches: [
      {
        id: 's1-sw1',
        x: -1.4,
        y: 0.0,
        color: LEGO_COLORS.red,
        cablePoints: [
          [-1.4, -0.05],
          [-1.4, -1.2],
          [2.5, -1.2],
          [2.5, 2.7]
        ]
      }
    ],
    dominoRows: [
      {
        id: 's1-dom1',
        startX: 2.9,
        y: 2.75,
        count: 6,
        spacing: 0.52,
        shelfW: 4.2,
        triggerBySwitchId: 's1-sw1',
        hasEndBall: true,
        ballChuteEndX: 7.0,
        ballChuteEndY: 1.4
      }
    ],
    drawbridges: [],
    towers: [],
    xylophone: { x: 6.25, y: 0.0, keys: 7 },
    goal: { x: 9.8, y: 0.0 },
    cameraCenter: { x: 1.0, y: 0.5 },
    cameraDistance: 23.8
  },

  // ==================== STAGE 2: RED SWITCH & PYTHAGORA DRAWBRIDGE ====================
  {
    id: 2,
    stars: 2,
    themeColor: LEGO_COLORS.blue,
    carStart: { x: -8.3, y: 2.55 },
    platforms: [
      { x: -8.0, y: 1.55, w: 3.6, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.red },
      { x: -4.71, y: 0.70, w: 3.78, h: 0.45, angle: -0.512, color: LEGO_COLORS.orange },
      { x: -1.7, y: -0.25, w: 2.6, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      { x: 2.9, y: -0.25, w: 1.4, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.green },
      { x: 8.35, y: -0.25, w: 2.5, h: 0.5, color: LEGO_COLORS.white },
      { x: 10.8, y: -0.25, w: 2.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
    ],
    slots: [
      { id: 's2-slot1', x: 0.9, y: -0.25, width: 2.6, row: 0, col: 0, recommended: 'bridge' },
      { id: 's2-slot2', x: 6.4, y: -0.25, width: 1.5, row: 0, col: 1, defaultPart: 'tower' }
    ],
    switches: [
      {
        id: 's2-sw1',
        x: -1.8,
        y: 0.0,
        color: LEGO_COLORS.red,
        cablePoints: [
          [-1.8, -0.05],
          [-1.8, -1.3],
          [0.3, -1.3],
          [0.3, 2.8]
        ]
      }
    ],
    dominoRows: [
      {
        id: 's2-dom1',
        startX: 0.8,
        y: 2.85,
        count: 6,
        spacing: 0.5,
        shelfW: 4.1,
        triggerBySwitchId: 's2-sw1',
        hasEndBall: true,
        ballChuteEndX: 5.0,
        ballChuteEndY: 1.3,
        opensDrawbridgeId: 's2-bridge1'
      }
    ],
    drawbridges: [
      {
        id: 's2-bridge1',
        hingeX: 3.6,
        hingeY: -0.18,
        length: 2.15,
        color: LEGO_COLORS.red,
        startAngle: 0.92,
        openAngle: 0
      }
    ],
    towers: [],
    xylophone: { x: 7.25, y: 0.0, keys: 6 },
    goal: { x: 10.5, y: 0.0 },
    cameraCenter: { x: 1.2, y: 0.6 },
    cameraDistance: 24.5
  },

  // ==================== STAGE 3: SKYWAY & DOUBLE CONTRAPTION (with 2nd floor slots!) ====================
  {
    id: 3,
    stars: 3,
    themeColor: LEGO_COLORS.orange,
    carStart: { x: -8.6, y: 2.85 },
    platforms: [
      { x: -8.4, y: 1.85, w: 3.2, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.orange },
      { x: -5.47, y: 0.96, w: 3.58, h: 0.45, angle: -0.58, color: LEGO_COLORS.red },
      { x: -2.75, y: -0.05, w: 2.3, h: 0.5, color: LEGO_COLORS.tan, pillar: true, pillarColor: LEGO_COLORS.blue },
      { x: 8.35, y: -0.05, w: 2.5, h: 0.5, color: LEGO_COLORS.white },
      { x: 10.8, y: -0.05, w: 2.4, h: 0.5, color: LEGO_COLORS.yellow, pillar: true, pillarColor: LEGO_COLORS.yellow }
    ],
    slots: [
      { id: 's3-slot1', x: -0.35, y: -0.05, width: 2.5, row: 0, col: 0, recommended: 'spring' },
      { id: 's3-slot2', x: 2.15, y: -0.05, width: 2.5, row: 0, col: 1, defaultPart: 'tower' },
      { id: 's3-slot3', x: 4.65, y: -0.05, width: 2.5, row: 0, col: 2, recommended: 'bridge' },
      { id: 's3-slot4', x: 6.45, y: -0.05, width: 1.35, row: 0, col: 3, defaultPart: 'booster' },
      // Bonus 2nd-floor aerial slot above center!
      { id: 's3-upper1', x: 2.15, y: 1.1, width: 2.5, row: 1, col: 1 }
    ],
    switches: [
      {
        id: 's3-sw1',
        x: -2.8,
        y: 0.2,
        color: LEGO_COLORS.red,
        cablePoints: [
          [-2.8, 0.15],
          [-2.8, -1.25],
          [0.9, -1.25],
          [0.9, 3.35]
        ]
      }
    ],
    dominoRows: [
      {
        id: 's3-dom1',
        startX: 1.4,
        y: 3.4,
        count: 6,
        spacing: 0.5,
        shelfW: 4.1,
        triggerBySwitchId: 's3-sw1',
        hasEndBall: true,
        ballChuteEndX: 5.5,
        ballChuteEndY: 1.9
      }
    ],
    drawbridges: [],
    towers: [],
    xylophone: { x: 7.25, y: 0.2, keys: 6 },
    goal: { x: 10.5, y: 0.2 },
    cameraCenter: { x: 1.1, y: 0.8 },
    cameraDistance: 25.0
  }
];
