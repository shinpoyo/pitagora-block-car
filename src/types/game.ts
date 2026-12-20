export type ScreenMode = 'title' | 'course' | 'garage';

export type CarBodyType = 'fire' | 'police' | 'racer' | 'shinkansen' | 'dump';
export type WheelType = 'normal' | 'big' | 'crawler' | 'mix';
export type GadgetType = 'rocket' | 'blade' | 'ladder' | 'propeller';
export type DriverType = 'dino' | 'bear' | 'robot' | 'hero' | 'panda' | 'bunny' | 'giraffe';
export type CarPaintType = 'default' | 'gold' | 'rainbow' | 'pink';

export interface CarConfig {
  body: CarBodyType;
  wheel: WheelType;
  gadget: GadgetType;
  driver: DriverType;
  paint?: CarPaintType;
}

export type GachaRewardId =
  | 'driver:panda'
  | 'paint:gold'
  | 'driver:bunny'
  | 'paint:rainbow'
  | 'driver:giraffe'
  | 'paint:pink';

export interface GachaReward {
  id: GachaRewardId;
  kind: 'driver' | 'paint';
  driver?: DriverType;
  paint?: CarPaintType;
  capsuleTopColor: string;
}

export type SlotPartType =
  | 'bridge'
  | 'spring'
  | 'ramp'
  | 'slope_down'
  | 'elevator'
  | 'seesaw'
  | 'windmill'
  | 'booster'
  | 'domino'
  | 'tower'
  | 'xylophone';

export type BuilderToolType = SlotPartType | 'eraser';

export interface StageSlotDef {
  id: string;
  x: number;
  y: number;
  width: number;
  row?: number; // 0 = ground level, 1 = upper deck (2nd floor!)
  col?: number;
  recommended?: SlotPartType;
  defaultPart?: SlotPartType;
}

export interface StagePlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  color: string;
  pillar?: boolean;
  pillarColor?: string;
}

export interface StageDominoRowDef {
  id: string;
  startX: number;
  y: number;
  count: number;
  spacing: number;
  shelfW: number;
  triggerBySwitchId?: string;
  hasEndBall?: boolean;
  ballChuteEndX?: number;
  ballChuteEndY?: number;
  opensDrawbridgeId?: string;
}

export interface StageSwitchDef {
  id: string;
  x: number;
  y: number;
  color: string;
  cablePoints: [number, number][];
}

export interface StageDrawbridgeDef {
  id: string;
  hingeX: number;
  hingeY: number;
  length: number;
  color: string;
  startAngle: number;
  openAngle: number;
}

export interface StageTowerDef {
  x: number;
  baseY: number;
  cols: number;
  rows: number;
}

export interface StageDefinition {
  id: number;
  isSandbox?: boolean;
  stars: number;
  themeColor: string;
  carStart: { x: number; y: number };
  platforms: StagePlatformDef[];
  slots: StageSlotDef[];
  switches: StageSwitchDef[];
  dominoRows: StageDominoRowDef[];
  drawbridges: StageDrawbridgeDef[];
  towers: StageTowerDef[];
  xylophone?: { x: number; y: number; keys: number };
  goal: { x: number; y: number };
  cameraCenter: { x: number; y: number };
  cameraDistance: number;
}

export type CourseRunState = 'editing' | 'running' | 'rewinding' | 'rescuing' | 'goal';

export interface CourseHudTelemetry {
  panNorm: number;
  viewportSpanNorm: number;
  carNorm: number;
  slots: {
    id: string;
    norm: number;
    row: number;
    filled: boolean;
    recommended: boolean;
  }[];
}
