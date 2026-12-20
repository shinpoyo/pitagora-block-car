import * as THREE from 'three';
import Matter from 'matter-js';
import {
  BuilderToolType,
  CarConfig,
  CourseHudTelemetry,
  CourseRunState,
  SlotPartType,
  StageDefinition,
  StageSlotDef
} from '../types/game';
import {
  createLegoBrick,
  createLegoPlayroom,
  getChromeMaterial,
  getPlasticMaterial,
  isMobileViewport,
  LEGO_COLORS,
  setupLegoStudio
} from './legoFactory';
import { buildLegoVehicle, VehicleVisualHandle } from './vehicleBuilder';
import { soundEngine } from '../audio/soundEngine';
import { SANDBOX_CELL_H } from '../data/stages';

const FLOOR_Y = -3.8;
const PHY_SCALE = 50;

const toPhy = (x: number, y: number) => ({ x: x * PHY_SCALE, y: -y * PHY_SCALE });
const fromPhy = (px: number, py: number) => ({ x: px / PHY_SCALE, y: -py / PHY_SCALE });

interface DynamicPiece {
  mesh: THREE.Object3D;
  slotId?: string;
  initPos: THREE.Vector3;
  initRot: THREE.Euler;
  scattered: boolean;
  vel3D: THREE.Vector3;
  angVel3D: THREE.Vector3;
  rewindingFromPos?: THREE.Vector3;
  rewindingFromRot?: THREE.Euler;
}

interface SwitchRuntime {
  id: string;
  x: number;
  y: number;
  capMesh: THREE.Object3D;
  triggered: boolean;
  cablePulses: THREE.Mesh[];
  cablePath: THREE.Vector3[];
  pulseProgress: number;
}

interface DominoRowRuntime {
  id: string;
  triggerBySwitchId?: string;
  triggered: boolean;
  elapsed: number;
  armPivot: THREE.Group;
  shelfCenterX: number;
  shelfY: number;
  dominoes: {
    mesh: THREE.Object3D;
    initPos: THREE.Vector3;
    fallen: boolean;
    fallAngle: number;
    soundPlayed: boolean;
  }[];
  ball?: {
    mesh: THREE.Object3D;
    initPos: THREE.Vector3;
    rolling: boolean;
    progress: number;
    waypoints: THREE.Vector3[];
    opensDrawbridgeId?: string;
    bridgeTriggered: boolean;
  };
}

interface DrawbridgeRuntime {
  id: string;
  pivot: THREE.Group;
  body: Matter.Body;
  hingeX: number;
  hingeY: number;
  length: number;
  startAngle: number;
  openAngle: number;
  currentAngle: number;
  opening: boolean;
}

interface XylophoneKeyRuntime {
  slotId?: string;
  x: number;
  y: number;
  index: number;
  mesh: THREE.Object3D;
  baseY: number;
  bounce: number;
  played: boolean;
}

interface SlotRuntime {
  def: StageSlotDef;
  hologramGroup: THREE.Group;
  holoEdgeMat: THREE.LineBasicMaterial;
  hitboxMesh: THREE.Mesh;
  placedPart: SlotPartType | null;
  placedGroup: THREE.Group;
  placedBodies: Matter.Body[];
  springPadMesh?: THREE.Object3D;
  springBounceTimer: number;
  boosterCooldown: number;
  boosterArrows?: THREE.Object3D[];
  // Elevator runtime
  elevatorDeckMesh?: THREE.Object3D;
  elevatorBody?: Matter.Body;
  elevatorState?: 'idle' | 'rising' | 'top';
  elevatorProgress?: number;
  elevatorRiseHeight?: number;
  // Seesaw runtime
  seesawPivot?: THREE.Group;
  seesawBallMesh?: THREE.Object3D;
  seesawBody?: Matter.Body;
  seesawTriggered?: boolean;
  seesawTipProgress?: number;
  // Windmill runtime
  windmillRotor?: THREE.Group;
  windmillTriggered?: boolean;
  windmillSpinVel?: number;
  snapAnimProgress: number;
  slotDominoes?: {
    mesh: THREE.Object3D;
    fallen: boolean;
    fallAngle: number;
  }[];
}

interface SeesawProjectile {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  age: number;
  hitChecked: boolean;
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

interface FxParticle {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  gravity: number;
  age: number;
  maxLife: number;
  bounceFloor: boolean;
  scaleEnd?: number;
  initScale: number;
}

export interface CourseCallbacks {
  onRunStateChange: (state: CourseRunState) => void;
  onSlotsChange: (slots: Record<string, SlotPartType | null>) => void;
  onGoalReached: (stageId: number) => void;
  onGoalUiReady?: () => void;
  onHudUpdate?: (telemetry: CourseHudTelemetry) => void;
}

export class CourseEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private stageRoot = new THREE.Group();

  private matterEngine: Matter.Engine;
  private carBody: Matter.Body | null = null;
  private carVisual: VehicleVisualHandle | null = null;
  private baseDriverY = 0;
  private carConfig: CarConfig;

  private stage: StageDefinition;
  private runState: CourseRunState = 'editing';
  private callbacks: CourseCallbacks;

  private slots: SlotRuntime[] = [];
  private switches: SwitchRuntime[] = [];
  private dominoRows: DominoRowRuntime[] = [];
  private drawbridges: DrawbridgeRuntime[] = [];
  private towerBricks: DynamicPiece[] = [];
  private xylophoneKeys: XylophoneKeyRuntime[] = [];
  private confetti: ConfettiPiece[] = [];
  private fxParticles: FxParticle[] = [];
  private seesawProjectiles: SeesawProjectile[] = [];
  private activeElevatorSlot: SlotRuntime | null = null;
  private routePreviewGroup = new THREE.Group();
  private routeDots: { mesh: THREE.Mesh; isGap: boolean; index: number }[] = [];

  // Tap-to-Action & Distinct Vehicle Animation States!
  private actionCooldown = 0;
  private sirenBoostTimer = 0;
  private bladeSwingTimer = 0;
  private dumpTiltTimer = 0;
  private dumpGoalSpilled = false;
  private ladderTarget = 0;
  private ladderExtendAmount = 0;
  private propellerBoostTimer = 0;
  private rocketTrailAccum = 0;
  private carHappyHopTimer = 0;

  // Cheerful Balloon Rescue States!
  private stuckOrFallenTimer = 0;
  private oopsPlayed = false;
  private rescueProgress = 0;
  private rescueStartPos = new THREE.Vector3();
  private rescueStartRot = 0;
  private rescueBalloonsGroup: THREE.Group | null = null;
  private rescueFallX: number | null = null;

  // Minimap HUD telemetry throttle
  private lastHudEmitKey = '';

  private goalKusudamaLeft: THREE.Object3D | null = null;
  private goalKusudamaRight: THREE.Object3D | null = null;
  private goalFlagMesh: THREE.Object3D | null = null;
  private goalReached = false;
  private goalCelebrationTime = 0;
  private goalUiNotified = false;

  // 4-year-old pacing & dramatic focus states!
  private waitForContraptionTimer = 0; // Car politely pauses at switch while child watches dominoes -> marble -> drawbridge!
  private focusPoint: THREE.Vector3 | null = null;
  private crashSlowMoTimer = 0; // Brief playful slow-motion pop when smashing LEGO tower!

  // Camera pan & smooth follow (keeps bricks BIG even on portrait smartphones!)
  private editPanX = 0;
  private isPanningCamera = false;
  private panLastClientX = 0;
  private cameraTargetPos = new THREE.Vector3();
  private cameraLookTarget = new THREE.Vector3();

  private rewindProgress = 0;
  private rewindCarStartPos = new THREE.Vector3();
  private rewindCarStartRot = 0;

  private animFrameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private rocketSoundPlayed = false;
  private lastCrashSoundAt = -1;
  private selectedTool: BuilderToolType = 'bridge';
  private isPainting = false;
  private lastPaintedSlotId: string | null = null;
  private hoveredSlotId: string | null = null;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialStage: StageDefinition,
    initialCar: CarConfig,
    callbacks: CourseCallbacks,
    initialSavedSlots?: Record<string, SlotPartType | null>
  ) {
    this.container = container;
    this.stage = initialStage;
    this.carConfig = { ...initialCar };
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileViewport() ? 1.5 : 2));
    this.renderer.setSize(container.clientWidth || 960, container.clientHeight || 540);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    setupLegoStudio(this.renderer, this.scene);
    createLegoPlayroom(this.scene, FLOOR_Y);
    this.scene.add(this.stageRoot);

    const aspect = (container.clientWidth || 16) / (container.clientHeight || 9);
    this.camera = new THREE.PerspectiveCamera(36, aspect, 0.5, 140);

    // Gentle toy gravity so every jump, ramp, and cascade is slow, floaty, and crystal clear for a 4-year-old!
    this.matterEngine = Matter.Engine.create({
      gravity: { x: 0, y: 0.82, scale: 0.001 }
    });

    this.buildStage(this.stage, initialSavedSlots);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.clock.start();
    this.loop();
  }

  public setSelectedTool(tool: BuilderToolType) {
    this.selectedTool = tool;
  }

  public panCamera(deltaX: number) {
    if (this.runState !== 'editing') return;
    this.editPanX = THREE.MathUtils.clamp(this.editPanX + deltaX, -7.8, 10.6);
    this.emitHudTelemetry(true);
  }

  /** Jump edit camera directly from the portrait minimap scrubber (0..1 across course span) */
  public setPanNormalized(norm: number) {
    if (this.runState !== 'editing') return;
    const clamped = THREE.MathUtils.clamp(norm, 0, 1);
    const minX = -7.8;
    const maxX = 10.6;
    this.editPanX = minX + clamped * (maxX - minX);
    this.emitHudTelemetry(true);
  }

  /**
   * 4-Year-Old Tap-to-Action while running!
   * Tapping anywhere on the 3D scene triggers the chosen car & gadget's playful special move + sound!
   */
  public triggerTapAction() {
    soundEngine.unlock();
    if (this.runState !== 'running' || !this.carBody || !this.carVisual) return;
    if (this.actionCooldown > 0) return;

    this.actionCooldown = 0.42;
    const carPos = this.carVisual.root.position.clone();
    const canApplyPhysics = this.waitForContraptionTimer <= 0 && !this.goalReached;
    const vel = this.carBody.velocity;

    // 1. Playful glowing tap ring bursting from the car so the child immediately sees their tap worked!
    this.spawnTapRing(carPos.x, carPos.y + 0.5, LEGO_COLORS.yellow);

    // 2. Vehicle Body Signature Action!
    if (this.carConfig.body === 'fire') {
      soundEngine.playFireWater();
      this.sirenBoostTimer = 1.1;
      this.spawnWaterSpray(carPos.x + 1.05, carPos.y + 0.95);
      if (canApplyPhysics) {
        Matter.Body.setVelocity(this.carBody, { x: Math.max(vel.x, 3.8), y: Math.min(vel.y, -0.6) });
      }
    } else if (this.carConfig.body === 'police') {
      soundEngine.playPoliceSiren();
      this.sirenBoostTimer = 1.4;
      this.spawnStarBurst(carPos.x, carPos.y + 1.1, [LEGO_COLORS.red, LEGO_COLORS.blue, LEGO_COLORS.white], 10);
      if (canApplyPhysics) {
        Matter.Body.setVelocity(this.carBody, { x: Math.max(vel.x + 0.8, 4.3), y: vel.y });
      }
    } else if (this.carConfig.body === 'racer') {
      soundEngine.playBoost();
      this.spawnStarBurst(carPos.x - 1.2, carPos.y + 0.4, [LEGO_COLORS.yellow, LEGO_COLORS.orange, LEGO_COLORS.cyanGlow], 12);
      if (canApplyPhysics) {
        Matter.Body.setVelocity(this.carBody, { x: Math.max(vel.x + 1.1, 4.9), y: vel.y });
      }
    } else if (this.carConfig.body === 'shinkansen') {
      soundEngine.playShinkansenHorn();
      this.spawnSpeedWaves(carPos.x - 1.1, carPos.y + 0.45);
      if (canApplyPhysics) {
        Matter.Body.setVelocity(this.carBody, { x: Math.max(vel.x + 0.9, 4.8), y: vel.y });
      }
    } else if (this.carConfig.body === 'dump') {
      soundEngine.playDumpTip();
      this.dumpTiltTimer = 0.85;
      this.spawnDumpBricks(carPos.x - 1.15, carPos.y + 0.85, 6);
    }

    // 3. Swappable Gadget Bonus Action!
    if (this.carConfig.gadget === 'rocket') {
      soundEngine.playRocket();
      this.spawnFlameBurst(carPos.x - 1.65, carPos.y + 0.5, 10);
      if (canApplyPhysics) {
        Matter.Body.setVelocity(this.carBody, { x: Math.max(vel.x + 0.85, 4.8), y: vel.y });
      }
    } else if (this.carConfig.gadget === 'propeller') {
      soundEngine.playPropellerHover();
      this.propellerBoostTimer = 0.8;
      this.spawnStarBurst(carPos.x, carPos.y + 1.55, [LEGO_COLORS.cyanGlow, LEGO_COLORS.white], 8);
      if (canApplyPhysics) {
        Matter.Body.setVelocity(this.carBody, { x: Math.max(vel.x, 3.6), y: Math.min(vel.y, -4.1) });
      }
    } else if (this.carConfig.gadget === 'blade') {
      soundEngine.playBladeSmash();
      this.bladeSwingTimer = 0.55;
      this.spawnStarBurst(carPos.x + 1.55, carPos.y + 0.25, [LEGO_COLORS.yellow, LEGO_COLORS.orange], 9);
      this.scatterTowersNear(carPos.x + 1.4, carPos.y, 2.8, 1.8);
    } else if (this.carConfig.gadget === 'ladder') {
      soundEngine.playLadderExtend();
      this.ladderTarget = this.ladderTarget > 0.5 ? 0 : 1;
      this.spawnStarBurst(carPos.x + 0.2, carPos.y + 1.7, [LEGO_COLORS.yellow, LEGO_COLORS.white], 8);
    }

    // Playful wheelie tilt for mix wheels!
    if (this.carConfig.wheel === 'mix' && canApplyPhysics) {
      Matter.Body.setAngularVelocity(this.carBody, -0.09);
    }
  }

  /** Friendly helper for 4-year-olds: tapping a part in non-sandbox stages with only 1 empty required slot auto-fills it */
  public quickSelectOrPlace(tool: BuilderToolType) {
    this.selectedTool = tool;
    if (this.runState !== 'editing' || tool === 'eraser') return;
    if (this.stage.isSandbox) return;

    const recommendedEmpty = this.slots.filter((s) => s.def.recommended && !s.placedPart);
    if (recommendedEmpty.length === 1) {
      this.placePartInSlot(recommendedEmpty[0], tool, true);
      this.editPanX = THREE.MathUtils.clamp(recommendedEmpty[0].def.x, -7.8, 9.2);
    }
  }

  public applySlotLayout(layout: Record<string, SlotPartType | null>) {
    if (this.runState !== 'editing') {
      this.finishRewind();
    }
    let step = 0;
    this.slots.forEach((slot) => {
      const part = layout[slot.def.id] ?? null;
      if (part) {
        this.placePartInSlot(slot, part, false);
        slot.snapAnimProgress = Math.max(0, -step * 0.08);
        step++;
      } else {
        this.clearSlot(slot, false);
      }
    });
    soundEngine.playSnap(3);
    this.emitSlots();
  }

  public clearAllSlots() {
    if (this.runState !== 'editing') {
      this.finishRewind();
    }
    this.slots.forEach((slot) => this.clearSlot(slot, false));
    soundEngine.playRemove();
    this.emitSlots();
  }

  public setCarConfig(config: CarConfig) {
    this.carConfig = { ...config };
    this.rebuildCar();
  }

  public loadStage(stage: StageDefinition, savedSlots?: Record<string, SlotPartType | null>) {
    this.stage = stage;
    this.buildStage(stage, savedSlots);
  }

  private setRunState(next: CourseRunState) {
    this.runState = next;
    soundEngine.setBgmMode(next === 'running' ? 'running' : 'calm');
    this.callbacks.onRunStateChange(next);
  }

  private emitSlots() {
    const map: Record<string, SlotPartType | null> = {};
    this.slots.forEach((s) => {
      map[s.def.id] = s.placedPart;
    });
    this.callbacks.onSlotsChange(map);
    this.rebuildRoutePreview();
    this.emitHudTelemetry(true);
  }

  private emitHudTelemetry(force = false) {
    if (!this.callbacks.onHudUpdate) return;
    const minX = this.stage.carStart.x - 1.0;
    const maxX = this.stage.goal.x + 1.0;
    const span = Math.max(1, maxX - minX);
    const toNorm = (x: number) => THREE.MathUtils.clamp((x - minX) / span, 0, 1);

    const focusX =
      this.runState === 'editing'
        ? this.editPanX
        : this.cameraLookTarget.x;
    const panNorm = toNorm(focusX);
    const carX = this.carVisual ? this.carVisual.root.position.x : this.stage.carStart.x;
    const carNorm = toNorm(carX);
    const viewportSpanNorm = this.isPortraitMode() ? 0.34 : 0.72;

    const slotSig = this.slots.map((s) => (s.placedPart ? '1' : '0')).join('');
    const key = `${Math.round(panNorm * 80)}|${Math.round(carNorm * 80)}|${slotSig}|${this.runState}`;
    if (!force && key === this.lastHudEmitKey) return;
    this.lastHudEmitKey = key;

    this.callbacks.onHudUpdate({
      panNorm,
      viewportSpanNorm,
      carNorm,
      slots: this.slots
        .filter((s) => (s.def.row ?? 0) === 0 || Boolean(s.placedPart) || Boolean(s.def.recommended))
        .map((s) => ({
          id: s.def.id,
          norm: toNorm(s.def.x),
          row: s.def.row ?? 0,
          filled: Boolean(s.placedPart),
          recommended: Boolean(s.def.recommended)
        }))
    });
  }

  private isPortraitMode(): boolean {
    return this.camera.aspect < 1.05;
  }

  /**
   * Compute close-up, crystal-clear camera framing!
   * On portrait smartphones, instead of zooming way out into tiny ants, we keep the camera CLOSE
   * so LEGO bricks are big enough for a 4-year-old's fingers, and pan/follow smoothly!
   */
  private computeCameraPose(
    focusX: number,
    focusY: number,
    mode: 'edit' | 'run' | 'contraption' | 'goal'
  ): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const portrait = this.isPortraitMode();

    if (portrait) {
      // Portrait phone: BIG, zoomed-in, super readable bricks!
      const z =
        mode === 'contraption' ? 16.5 : mode === 'goal' ? 15.5 : mode === 'run' ? 18.0 : 21.5;
      const yOff = mode === 'edit' ? 5.6 : 5.0;
      return {
        pos: new THREE.Vector3(focusX - 0.8, focusY + yOff, z),
        look: new THREE.Vector3(focusX + 0.2, focusY + 0.2, 0)
      };
    }

    // Landscape phone / tablet / PC / TV: panoramic miniature diorama while editing, gentle close-up follow while running!
    const aspectBoost = Math.max(1.0, 1.58 / Math.max(1.05, this.camera.aspect));
    if (mode === 'edit') {
      const z = (this.stage.cameraDistance - 1.4) * aspectBoost;
      return {
        pos: new THREE.Vector3(this.stage.cameraCenter.x - 2.0, this.stage.cameraCenter.y + 7.4, z),
        look: new THREE.Vector3(this.stage.cameraCenter.x + 0.3, this.stage.cameraCenter.y + 0.2, 0)
      };
    }

    if (mode === 'contraption') {
      const z = 16.2 * aspectBoost;
      return {
        pos: new THREE.Vector3(focusX - 1.2, focusY + 5.2, z),
        look: new THREE.Vector3(focusX + 0.4, focusY + 0.2, 0)
      };
    }

    if (mode === 'goal') {
      const z = 15.5 * aspectBoost;
      return {
        pos: new THREE.Vector3(focusX - 1.6, focusY + 5.0, z),
        look: new THREE.Vector3(focusX, focusY + 0.6, 0)
      };
    }

    // Running on landscape: gently zoom in so every bump, domino, and crash feels thrilling and clear!
    const z = 18.8 * aspectBoost;
    return {
      pos: new THREE.Vector3(focusX - 1.2, focusY + 5.8, z),
      look: new THREE.Vector3(focusX + 0.8, focusY + 0.3, 0)
    };
  }

  private clearStage() {
    while (this.stageRoot.children.length > 0) {
      this.stageRoot.remove(this.stageRoot.children[0]);
    }
    Matter.Composite.clear(this.matterEngine.world, false);
    this.slots = [];
    this.switches = [];
    this.dominoRows = [];
    this.drawbridges = [];
    this.towerBricks = [];
    this.xylophoneKeys = [];
    this.confetti = [];
    this.fxParticles = [];
    this.seesawProjectiles = [];
    this.activeElevatorSlot = null;
    this.routeDots = [];
    while (this.routePreviewGroup.children.length > 0) {
      this.routePreviewGroup.remove(this.routePreviewGroup.children[0]);
    }
    this.rescueBalloonsGroup = null;
    this.carBody = null;
    this.carVisual = null;
    this.goalKusudamaLeft = null;
    this.goalKusudamaRight = null;
    this.goalFlagMesh = null;
    this.goalReached = false;
    this.goalCelebrationTime = 0;
    this.goalUiNotified = false;
    this.waitForContraptionTimer = 0;
    this.focusPoint = null;
    this.crashSlowMoTimer = 0;
    this.actionCooldown = 0;
    this.sirenBoostTimer = 0;
    this.bladeSwingTimer = 0;
    this.dumpTiltTimer = 0;
    this.dumpGoalSpilled = false;
    this.ladderTarget = 0;
    this.ladderExtendAmount = 0;
    this.propellerBoostTimer = 0;
    this.rocketTrailAccum = 0;
    this.carHappyHopTimer = 0;
    this.stuckOrFallenTimer = 0;
    this.oopsPlayed = false;
    this.rescueProgress = 0;
    this.rescueFallX = null;
    this.lastHudEmitKey = '';
  }

  private buildStage(stage: StageDefinition, savedSlots?: Record<string, SlotPartType | null>) {
    this.clearStage();
    this.setRunState('editing');
    this.rocketSoundPlayed = false;
    this.lastCrashSoundAt = -1;

    // Default edit focus on portrait phones: center right on the first empty slot so the child immediately sees what to tap!
    const firstSlot = stage.slots.find((s) => s.recommended) ?? stage.slots[0];
    this.editPanX = firstSlot ? firstSlot.x : stage.cameraCenter.x;

    const initialPose = this.computeCameraPose(this.editPanX, stage.cameraCenter.y, 'edit');
    this.camera.position.copy(initialPose.pos);
    this.cameraTargetPos.copy(initialPose.pos);
    this.cameraLookTarget.copy(initialPose.look);
    this.camera.lookAt(this.cameraLookTarget);

    // Safety baseplate physics floor
    const floorPhy = toPhy(0, FLOOR_Y - 0.3);
    const floorBody = Matter.Bodies.rectangle(floorPhy.x, floorPhy.y, 64 * PHY_SCALE, 0.6 * PHY_SCALE, {
      isStatic: true,
      restitution: 0.45,
      friction: 0.5
    });
    Matter.Composite.add(this.matterEngine.world, floorBody);

    // 1. Static LEGO Platforms & Ramps
    stage.platforms.forEach((p) => {
      const ang = p.angle ?? 0;
      const phyPos = toPhy(p.x, p.y);
      const body = Matter.Bodies.rectangle(phyPos.x, phyPos.y, p.w * PHY_SCALE, p.h * PHY_SCALE, {
        isStatic: true,
        angle: -ang,
        friction: 0.05,
        restitution: 0.04,
        chamfer: { radius: 8 }
      });
      Matter.Composite.add(this.matterEngine.world, body);

      const deck = createLegoBrick(p.w, p.h, 2.2, p.color, { studs: true, studPitch: 0.52 });
      deck.position.set(p.x, p.y, 0);
      deck.rotation.z = ang;
      this.stageRoot.add(deck);

      if (Math.abs(ang) > 0.1) {
        const stripe = createLegoBrick(p.w * 0.94, 0.06, 0.45, LEGO_COLORS.yellow, { studs: false });
        stripe.position.set(0, p.h / 2 + 0.03, 0);
        deck.add(stripe);
      }

      if (p.pillar) {
        const pillarTop = p.y - p.h / 2;
        const pillarH = Math.max(0.6, pillarTop - FLOOR_Y);
        const layers = Math.max(1, Math.round(pillarH / 0.65));
        const actualLayerH = pillarH / layers;
        const baseCol = p.pillarColor ?? p.color;
        for (let l = 0; l < layers; l++) {
          const col = l === 0 ? LEGO_COLORS.tan : baseCol;
          const layerBrick = createLegoBrick(p.w * 0.88, actualLayerH - 0.025, 2.0, col, {
            studs: false
          });
          layerBrick.position.set(p.x, FLOOR_Y + actualLayerH * (l + 0.5), 0);
          this.stageRoot.add(layerBrick);
        }
      }
    });

    // 2. Buildable Snap-Grid Hologram Slots (1st Floor & 2nd Floor)
    stage.slots.forEach((slotDef) => {
      const isUpper = (slotDef.row ?? 0) > 0;
      const isBonusUpper = isUpper && !slotDef.recommended && !slotDef.defaultPart;
      const holo = new THREE.Group();
      holo.position.set(slotDef.x, slotDef.y, 0);

      const ghostBrick = createLegoBrick(slotDef.width * 0.94, 0.44, 2.0, LEGO_COLORS.cyanGlow, {
        studs: !isBonusUpper,
        studPitch: 0.5,
        transparent: true,
        opacity: isBonusUpper ? 0.22 : 0.52,
        emissive: '#00bfff',
        emissiveIntensity: isBonusUpper ? 0.35 : 0.82,
        castShadow: false
      });
      holo.add(ghostBrick);

      const holoEdgeMat = new THREE.LineBasicMaterial({
        color: isBonusUpper ? '#38bdf8' : '#0077dd',
        transparent: true,
        opacity: isBonusUpper ? 0.58 : 0.95
      });
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(slotDef.width * 0.96, 0.48, 2.06)),
        holoEdgeMat
      );
      holo.add(edges);

      // Bouncing golden arrow/star pointer above empty recommended slots so a 4-year-old knows "Tap here!"
      if (slotDef.recommended || (stage.isSandbox && !isUpper)) {
        const starGeo = new THREE.OctahedronGeometry(slotDef.recommended ? 0.34 : 0.22, 0);
        const starMat = getPlasticMaterial(LEGO_COLORS.orange, {
          emissive: '#ffaa00',
          emissiveIntensity: 0.9
        });
        const star = new THREE.Mesh(starGeo, starMat);
        star.position.set(0, 0.92, 0);
        star.name = 'slotStar';
        holo.add(star);
      }

      // Extra-generous touch hitbox for little fingers!
      const hitH = isUpper ? 1.25 : 1.45;
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(slotDef.width * 1.04, hitH, 2.6),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.set(slotDef.x, slotDef.y + 0.12, 0);
      hitMesh.userData.slotId = slotDef.id;
      this.stageRoot.add(holo, hitMesh);

      const placedGroup = new THREE.Group();
      placedGroup.position.set(slotDef.x, slotDef.y, 0);
      this.stageRoot.add(placedGroup);

      const runtime: SlotRuntime = {
        def: slotDef,
        hologramGroup: holo,
        holoEdgeMat,
        hitboxMesh: hitMesh,
        placedPart: null,
        placedGroup,
        placedBodies: [],
        springBounceTimer: 0,
        boosterCooldown: 0,
        snapAnimProgress: 1
      };
      this.slots.push(runtime);

      const initialPart =
        savedSlots && slotDef.id in savedSlots
          ? savedSlots[slotDef.id]
          : slotDef.defaultPart ?? null;
      if (initialPart) {
        this.placePartInSlot(runtime, initialPart, false);
        runtime.snapAnimProgress = 1;
      }
    });

    // 3. Red Switches & Glowing Brick Cables
    stage.switches.forEach((sw) => {
      const swGroup = new THREE.Group();
      swGroup.position.set(sw.x, sw.y, 0);

      const base = createLegoBrick(1.05, 0.16, 1.15, LEGO_COLORS.darkGray, { studs: false });
      base.position.y = 0.08;
      swGroup.add(base);

      const cap = new THREE.Group();
      const capCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.46, 0.26, 20),
        getPlasticMaterial(sw.color, { emissive: '#ff2222', emissiveIntensity: 0.25 })
      );
      capCyl.castShadow = true;
      cap.add(capCyl);
      cap.position.y = 0.29;
      swGroup.add(cap);
      this.stageRoot.add(swGroup);

      const pts = sw.cablePoints.map(([cx, cy]) => new THREE.Vector3(cx, cy, -0.75));
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const segLen = a.distanceTo(b);
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, segLen, 10),
          getPlasticMaterial(sw.color)
        );
        seg.position.copy(a).lerp(b, 0.5);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        this.stageRoot.add(seg);

        const joint = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), getPlasticMaterial(sw.color));
        joint.position.copy(a);
        this.stageRoot.add(joint);
      }

      // Bright big glowing signal orbs that travel slowly along the cable!
      const pulses: THREE.Mesh[] = [];
      for (let k = 0; k < 3; k++) {
        const pMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 12, 12),
          getPlasticMaterial('#fff066', { emissive: '#ffee33', emissiveIntensity: 1.8 })
        );
        pMesh.visible = false;
        this.stageRoot.add(pMesh);
        pulses.push(pMesh);
      }

      this.switches.push({
        id: sw.id,
        x: sw.x,
        y: sw.y,
        capMesh: cap,
        triggered: false,
        cablePulses: pulses,
        cablePath: pts,
        pulseProgress: 0
      });
    });

    // 4. Upper Pythagora Domino Shelves & Rolling Silver Steel Marbles
    const dominoColors = [
      LEGO_COLORS.red,
      LEGO_COLORS.orange,
      LEGO_COLORS.yellow,
      LEGO_COLORS.green,
      LEGO_COLORS.blue,
      LEGO_COLORS.purple
    ];

    stage.dominoRows.forEach((row) => {
      const shelfZ = -1.25;
      const shelfCenterX = row.startX + (row.count * row.spacing) / 2 - 0.15;
      const shelf = createLegoBrick(row.shelfW, 0.3, 1.35, LEGO_COLORS.woodTan, {
        studs: true,
        studPitch: 0.45
      });
      shelf.position.set(shelfCenterX, row.y - 0.15, shelfZ);
      this.stageRoot.add(shelf);

      [-row.shelfW * 0.42, row.shelfW * 0.42].forEach((lx) => {
        const legH = row.y - 0.3 - FLOOR_Y;
        const leg = createLegoBrick(0.28, legH, 0.28, LEGO_COLORS.tan, { studs: false });
        leg.position.set(shelfCenterX + lx, FLOOR_Y + legH / 2, shelfZ);
        this.stageRoot.add(leg);
      });

      const armPivot = new THREE.Group();
      armPivot.position.set(row.startX - 0.45, row.y, shelfZ);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.35, 16),
        getPlasticMaterial(LEGO_COLORS.red)
      );
      hub.rotation.x = Math.PI / 2;
      const armBar = createLegoBrick(0.2, 1.05, 0.22, LEGO_COLORS.red, { studs: false });
      armBar.position.set(0, 0.52, 0);
      armPivot.add(hub, armBar);
      this.stageRoot.add(armPivot);

      const dominoes: DominoRowRuntime['dominoes'] = [];
      for (let i = 0; i < row.count; i++) {
        const dx = row.startX + i * row.spacing;
        const domPivot = new THREE.Group();
        domPivot.position.set(dx, row.y, shelfZ);
        const domMesh = createLegoBrick(0.2, 1.12, 0.58, dominoColors[i % dominoColors.length], {
          studs: false
        });
        domMesh.position.y = 0.56;
        domPivot.add(domMesh);
        this.stageRoot.add(domPivot);
        dominoes.push({
          mesh: domPivot,
          initPos: domPivot.position.clone(),
          fallen: false,
          fallAngle: 0,
          soundPlayed: false
        });
      }

      let ballRuntime: DominoRowRuntime['ball'];
      if (row.hasEndBall) {
        const ballStartX = row.startX + row.count * row.spacing + 0.15;
        const ballStartY = row.y + 0.34;
        const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 24), getChromeMaterial());
        ballMesh.castShadow = true;
        ballMesh.position.set(ballStartX, ballStartY, shelfZ);
        this.stageRoot.add(ballMesh);

        const chuteEndX = row.ballChuteEndX ?? ballStartX + 2.8;
        const chuteEndY = row.ballChuteEndY ?? row.y - 1.4;
        const chuteMid = new THREE.Vector3((ballStartX + chuteEndX) / 2, (row.y + chuteEndY) / 2 - 0.15, shelfZ);
        const chuteLen = Math.hypot(chuteEndX - ballStartX, chuteEndY - row.y) + 0.3;
        const chuteAngle = Math.atan2(chuteEndY - row.y, chuteEndX - ballStartX);
        const chute = createLegoBrick(chuteLen, 0.22, 0.85, LEGO_COLORS.cream, { studs: false });
        chute.position.copy(chuteMid);
        chute.rotation.z = chuteAngle;
        this.stageRoot.add(chute);

        ballRuntime = {
          mesh: ballMesh,
          initPos: ballMesh.position.clone(),
          rolling: false,
          progress: 0,
          waypoints: [
            new THREE.Vector3(ballStartX, ballStartY, shelfZ),
            new THREE.Vector3(chuteEndX, chuteEndY + 0.25, shelfZ),
            new THREE.Vector3(chuteEndX + 0.45, Math.max(FLOOR_Y + 0.35, chuteEndY - 1.3), shelfZ + 0.45)
          ],
          opensDrawbridgeId: row.opensDrawbridgeId,
          bridgeTriggered: false
        };
      }

      this.dominoRows.push({
        id: row.id,
        triggerBySwitchId: row.triggerBySwitchId,
        triggered: false,
        elapsed: 0,
        armPivot,
        shelfCenterX,
        shelfY: row.y,
        dominoes,
        ball: ballRuntime
      });
    });

    // 5. Red Drawbridges
    stage.drawbridges.forEach((db) => {
      const pivot = new THREE.Group();
      pivot.position.set(db.hingeX, db.hingeY, 0);

      const deck = createLegoBrick(db.length, 0.36, 2.05, db.color, { studs: true, studPitch: 0.5 });
      deck.position.set(db.length / 2, 0, 0);
      pivot.add(deck);

      const hingeCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 2.25, 16),
        getPlasticMaterial(LEGO_COLORS.yellow)
      );
      hingeCyl.rotation.x = Math.PI / 2;
      pivot.add(hingeCyl);

      pivot.rotation.z = db.startAngle;
      this.stageRoot.add(pivot);

      const midX = db.hingeX + Math.cos(db.startAngle) * (db.length / 2);
      const midY = db.hingeY + Math.sin(db.startAngle) * (db.length / 2);
      const phy = toPhy(midX, midY);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, db.length * PHY_SCALE, 0.36 * PHY_SCALE, {
        isStatic: true,
        angle: -db.startAngle,
        friction: 0.08
      });
      Matter.Composite.add(this.matterEngine.world, body);

      this.drawbridges.push({
        id: db.id,
        pivot,
        body,
        hingeX: db.hingeX,
        hingeY: db.hingeY,
        length: db.length,
        startAngle: db.startAngle,
        openAngle: db.openAngle,
        currentAngle: db.startAngle,
        opening: false
      });
    });

    // 6. Fixed Stage Towers
    stage.towers.forEach((tw) => {
      this.spawnTowerBricks(tw.x, tw.baseY, tw.cols, tw.rows);
    });

    // 7. Fixed Stage Xylophone
    if (stage.xylophone) {
      this.spawnXylophoneKeys(stage.xylophone.x, stage.xylophone.y, stage.xylophone.keys, 0.39);
    }

    // 8. Checkered Flag Arch & Golden Kusudama Goal
    this.buildGoalArch(stage.goal.x, stage.goal.y);

    // 9. Predicted Route Dotted Preview Group (visible while editing!)
    this.stageRoot.add(this.routePreviewGroup);

    // 10. Build Player's Custom 3D LEGO Vehicle
    this.rebuildCar();
    this.emitSlots();
  }

  private spawnTowerBricks(centerX: number, baseY: number, cols: number, rows: number, slotId?: string) {
    const towerPalette = [
      LEGO_COLORS.red,
      LEGO_COLORS.yellow,
      LEGO_COLORS.blue,
      LEGO_COLORS.green,
      LEGO_COLORS.orange,
      LEGO_COLORS.purple
    ];
    const bw = 0.68;
    const bh = 0.46;
    const bd = 0.82;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const offsetX = (c - (cols - 1) / 2) * (bw + 0.03) + (r % 2 === 1 ? 0.06 : -0.06);
        const bx = centerX + offsetX;
        const by = baseY + bh / 2 + r * bh;
        const col = towerPalette[(r * cols + c) % towerPalette.length];
        const brickMesh = createLegoBrick(bw, bh, bd, col, { studs: true, studPitch: 0.34 });
        brickMesh.position.set(bx, by, 0);
        this.stageRoot.add(brickMesh);

        this.towerBricks.push({
          mesh: brickMesh,
          slotId,
          initPos: brickMesh.position.clone(),
          initRot: brickMesh.rotation.clone(),
          scattered: false,
          vel3D: new THREE.Vector3(),
          angVel3D: new THREE.Vector3()
        });
      }
    }
  }

  private spawnXylophoneKeys(startX: number, topY: number, count: number, spacing: number, slotId?: string, noteOffset = 0) {
    const xyloColors = [
      LEGO_COLORS.red,
      LEGO_COLORS.orange,
      LEGO_COLORS.yellow,
      LEGO_COLORS.green,
      '#22c8e8',
      LEGO_COLORS.blue,
      LEGO_COLORS.purple
    ];
    for (let i = 0; i < count; i++) {
      const kx = startX + i * spacing;
      const ky = topY + 0.09;
      const bar = createLegoBrick(spacing * 0.82, 0.16, 1.95 - (i % 7) * 0.05, xyloColors[(i + noteOffset) % xyloColors.length], {
        studs: false
      });
      bar.position.set(kx, ky, 0);
      this.stageRoot.add(bar);
      this.xylophoneKeys.push({
        slotId,
        x: kx,
        y: ky,
        index: (i + noteOffset) % 8,
        mesh: bar,
        baseY: ky,
        bounce: 0,
        played: false
      });
    }
  }

  private buildGoalArch(gx: number, gy: number) {
    const goalGroup = new THREE.Group();
    goalGroup.position.set(gx, gy, 0);

    const poleL = createLegoBrick(0.24, 3.3, 0.24, LEGO_COLORS.white, { studs: false });
    poleL.position.set(0.6, 1.65, -0.95);
    const poleR = createLegoBrick(0.24, 3.3, 0.24, LEGO_COLORS.white, { studs: false });
    poleR.position.set(0.6, 1.65, 0.95);
    const crossBar = createLegoBrick(0.32, 0.28, 2.35, LEGO_COLORS.red, { studs: true, studPitch: 0.4 });
    crossBar.position.set(0.6, 3.3, 0);
    goalGroup.add(poleL, poleR, crossBar);

    const flagGroup = new THREE.Group();
    flagGroup.position.set(0.6, 3.9, 0);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const col = (r + c) % 2 === 0 ? LEGO_COLORS.charcoal : LEGO_COLORS.white;
        const tile = createLegoBrick(0.28, 0.28, 0.09, col, { studs: false });
        tile.position.set((c - 2) * 0.28, (r - 1) * 0.28, 0);
        flagGroup.add(tile);
      }
    }
    goalGroup.add(flagGroup);
    this.goalFlagMesh = flagGroup;

    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.65, 8),
      getPlasticMaterial(LEGO_COLORS.yellow)
    );
    string.position.set(0.2, 2.95, 0);
    goalGroup.add(string);

    const kusuMat = getPlasticMaterial(LEGO_COLORS.gold, { roughness: 0.16, metalness: 0.35, clearcoat: 0.85 });
    const leftHalf = new THREE.Group();
    leftHalf.position.set(0.2, 2.55, 0);
    const hemiL = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 14, Math.PI / 2, Math.PI), kusuMat);
    hemiL.castShadow = true;
    leftHalf.add(hemiL);

    const rightHalf = new THREE.Group();
    rightHalf.position.set(0.2, 2.55, 0);
    const hemiR = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 14, -Math.PI / 2, Math.PI), kusuMat);
    hemiR.castShadow = true;
    rightHalf.add(hemiR);

    goalGroup.add(leftHalf, rightHalf);
    this.goalKusudamaLeft = leftHalf;
    this.goalKusudamaRight = rightHalf;

    [-0.85, 0.85].forEach((tz) => {
      const trophy = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.46, 12), kusuMat);
      trophy.position.set(-0.35, 0.23, tz);
      trophy.castShadow = true;
      goalGroup.add(trophy);
    });

    this.stageRoot.add(goalGroup);
  }

  private rebuildCar() {
    if (this.carVisual) {
      this.stageRoot.remove(this.carVisual.root);
    }
    if (this.carBody) {
      Matter.Composite.remove(this.matterEngine.world, this.carBody);
    }

    this.carVisual = buildLegoVehicle(this.carConfig);
    this.baseDriverY = this.carVisual.driverGroup.position.y;
    this.carVisual.root.position.set(this.stage.carStart.x, this.stage.carStart.y, 0);
    this.stageRoot.add(this.carVisual.root);

    const phy = toPhy(this.stage.carStart.x, this.stage.carStart.y);
    const carH = this.carConfig.wheel === 'big' ? 1.25 : 1.18;
    const carW = this.carConfig.body === 'shinkansen' ? 2.6 : 2.25;
    this.carBody = Matter.Bodies.rectangle(phy.x, phy.y, carW * PHY_SCALE, carH * PHY_SCALE, {
      isStatic: false,
      chamfer: { radius: 22 },
      friction: 0.01,
      frictionStatic: 0.01,
      frictionAir: 0.005,
      restitution: 0.1,
      density: this.carConfig.body === 'dump' ? 0.0042 : 0.003
    });
    Matter.Composite.add(this.matterEngine.world, this.carBody);

    if (this.carVisual.flame) {
      this.carVisual.flame.visible = false;
    }
  }

  private clearSlot(slot: SlotRuntime, playSound = true) {
    while (slot.placedGroup.children.length > 0) {
      slot.placedGroup.remove(slot.placedGroup.children[0]);
    }
    slot.placedBodies.forEach((b) => Matter.Composite.remove(this.matterEngine.world, b));
    slot.placedBodies = [];
    slot.springPadMesh = undefined;
    slot.slotDominoes = undefined;
    slot.boosterArrows = undefined;
    slot.elevatorDeckMesh = undefined;
    slot.elevatorBody = undefined;
    slot.elevatorState = undefined;
    slot.elevatorProgress = undefined;
    slot.elevatorRiseHeight = undefined;
    slot.seesawPivot = undefined;
    slot.seesawBallMesh = undefined;
    slot.seesawBody = undefined;
    slot.seesawTriggered = undefined;
    slot.seesawTipProgress = undefined;
    slot.windmillRotor = undefined;
    slot.windmillTriggered = undefined;
    slot.windmillSpinVel = undefined;
    if (this.activeElevatorSlot === slot) this.activeElevatorSlot = null;

    for (let i = this.towerBricks.length - 1; i >= 0; i--) {
      if (this.towerBricks[i].slotId === slot.def.id) {
        this.stageRoot.remove(this.towerBricks[i].mesh);
        this.towerBricks.splice(i, 1);
      }
    }
    for (let i = this.xylophoneKeys.length - 1; i >= 0; i--) {
      if (this.xylophoneKeys[i].slotId === slot.def.id) {
        this.stageRoot.remove(this.xylophoneKeys[i].mesh);
        this.xylophoneKeys.splice(i, 1);
      }
    }

    const hadPart = slot.placedPart !== null;
    slot.placedPart = null;
    slot.hologramGroup.visible = true;
    if (playSound && hadPart) {
      soundEngine.playRemove();
    }
  }

  private placePartInSlot(slot: SlotRuntime, part: SlotPartType, withFeedback = true) {
    this.clearSlot(slot, false);

    slot.placedPart = part;
    slot.hologramGroup.visible = false;
    slot.snapAnimProgress = withFeedback ? 0 : 1;

    const w = slot.def.width;
    const cx = slot.def.x;
    const cy = slot.def.y;
    const deckTopY = cy + 0.24;

    if (part === 'bridge') {
      const bridge = createLegoBrick(w + 0.08, 0.48, 2.15, LEGO_COLORS.yellow, {
        studs: true,
        studPitch: 0.5
      });
      slot.placedGroup.add(bridge);

      const phy = toPhy(cx, cy);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.08) * PHY_SCALE, 0.48 * PHY_SCALE, {
        isStatic: true,
        friction: 0.05,
        chamfer: { radius: 6 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
    } else if (part === 'spring') {
      const base = createLegoBrick(w + 0.06, 0.34, 2.1, LEGO_COLORS.darkGray, { studs: false });
      base.position.y = -0.08;
      slot.placedGroup.add(base);

      for (let i = 0; i < 3; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 10, 20), getChromeMaterial());
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.14 + i * 0.15;
        slot.placedGroup.add(coil);
      }

      const pad = createLegoBrick(w * 0.76, 0.22, 1.85, LEGO_COLORS.red, { studs: true, studPitch: 0.46 });
      pad.position.y = 0.52;
      slot.placedGroup.add(pad);
      slot.springPadMesh = pad;

      const phy = toPhy(cx, cy - 0.02);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.06) * PHY_SCALE, 0.42 * PHY_SCALE, {
        isStatic: true,
        friction: 0.05
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
    } else if (part === 'ramp') {
      const rise = SANDBOX_CELL_H + 0.04;
      const rampAngle = Math.atan2(rise, w);
      const rampLen = Math.hypot(w, rise) + 0.24;
      const thickness = 0.36;
      const topMidY = 0.24 + rise / 2;
      const offsetX = (thickness / 2) * Math.sin(rampAngle);
      const offsetY = topMidY - (thickness / 2) * Math.cos(rampAngle);

      const rampDeck = createLegoBrick(rampLen, thickness, 2.12, LEGO_COLORS.orange, {
        studs: true,
        studPitch: 0.5
      });
      rampDeck.position.set(offsetX, offsetY, 0);
      rampDeck.rotation.z = rampAngle;

      const stripe = createLegoBrick(rampLen * 0.9, 0.05, 0.4, LEGO_COLORS.yellow, { studs: false });
      stripe.position.set(0, thickness / 2 + 0.025, 0);
      rampDeck.add(stripe);

      const support = createLegoBrick(0.55, rise + 0.2, 1.9, LEGO_COLORS.yellow, { studs: false });
      support.position.set(w * 0.38, rise / 2 - 0.14, 0);
      slot.placedGroup.add(rampDeck, support);

      const phy = toPhy(cx + offsetX, cy + offsetY);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, rampLen * PHY_SCALE, thickness * PHY_SCALE, {
        isStatic: true,
        angle: -rampAngle,
        friction: 0.01,
        chamfer: { radius: 8 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
    } else if (part === 'slope_down') {
      const rise = SANDBOX_CELL_H + 0.04;
      const absAngle = Math.atan2(rise, w);
      const rampAngle = -absAngle;
      const rampLen = Math.hypot(w, rise) + 0.24;
      const thickness = 0.36;
      const topMidY = 0.24 + rise / 2;
      const offsetX = -(thickness / 2) * Math.sin(absAngle);
      const offsetY = topMidY - (thickness / 2) * Math.cos(absAngle);

      const rampDeck = createLegoBrick(rampLen, thickness, 2.12, LEGO_COLORS.lime, {
        studs: true,
        studPitch: 0.5
      });
      rampDeck.position.set(offsetX, offsetY, 0);
      rampDeck.rotation.z = rampAngle;

      const stripe = createLegoBrick(rampLen * 0.9, 0.05, 0.4, LEGO_COLORS.white, { studs: false });
      stripe.position.set(0, thickness / 2 + 0.025, 0);
      rampDeck.add(stripe);

      const support = createLegoBrick(0.55, rise + 0.2, 1.9, LEGO_COLORS.green, { studs: false });
      support.position.set(-w * 0.38, rise / 2 - 0.14, 0);
      slot.placedGroup.add(rampDeck, support);

      const phy = toPhy(cx + offsetX, cy + offsetY);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, rampLen * PHY_SCALE, thickness * PHY_SCALE, {
        isStatic: true,
        angle: -rampAngle,
        friction: 0.01,
        chamfer: { radius: 8 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
    } else if (part === 'elevator') {
      const riseH = (slot.def.row ?? 0) === 0 ? SANDBOX_CELL_H : 0.85;
      const shaftH = riseH + 1.15;

      // Twin rear guide rails behind the car so the car never visually clips!
      [-w * 0.4, w * 0.4].forEach((lx) => {
        const rail = createLegoBrick(0.24, shaftH, 0.28, LEGO_COLORS.darkGray, { studs: false });
        rail.position.set(lx, shaftH / 2 - 0.18, -1.06);
        slot.placedGroup.add(rail);
      });
      // Overhead yellow lift header + glowing upward arrow chevron!
      const header = createLegoBrick(w + 0.14, 0.26, 0.4, LEGO_COLORS.yellow, { studs: true, studPitch: 0.44 });
      header.position.set(0, shaftH - 0.14, -1.06);
      const upArrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.44, 3),
        getPlasticMaterial(LEGO_COLORS.lime, { emissive: '#4ade80', emissiveIntensity: 0.9 })
      );
      upArrow.scale.set(1, 1, 0.35);
      upArrow.position.set(0, riseH * 0.55 + 0.55, -1.02);
      slot.placedGroup.add(header, upArrow);

      // Chunky green studded lifting platform!
      const liftDeck = createLegoBrick(w + 0.14, 0.42, 2.15, LEGO_COLORS.green, {
        studs: true,
        studPitch: 0.48
      });
      const liftStripe = createLegoBrick(w * 0.92, 0.1, 2.18, LEGO_COLORS.yellow, { studs: false });
      liftStripe.position.y = -0.14;
      liftDeck.add(liftStripe);
      slot.placedGroup.add(liftDeck);

      const phy = toPhy(cx, cy);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.14) * PHY_SCALE, 0.42 * PHY_SCALE, {
        isStatic: true,
        friction: 0.04,
        chamfer: { radius: 6 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
      slot.elevatorDeckMesh = liftDeck;
      slot.elevatorBody = body;
      slot.elevatorState = 'idle';
      slot.elevatorProgress = 0;
      slot.elevatorRiseHeight = riseH;
    } else if (part === 'seesaw') {
      // Blue triangular fulcrum + yellow axle pin!
      const fulcrumGeo = new THREE.ConeGeometry(0.46, 0.54, 3);
      const fulcrum = new THREE.Mesh(fulcrumGeo, getPlasticMaterial(LEGO_COLORS.blue));
      fulcrum.rotation.y = Math.PI / 6;
      fulcrum.position.set(0, -0.22, 0);
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 2.26, 14),
        getPlasticMaterial(LEGO_COLORS.yellow)
      );
      axle.rotation.x = Math.PI / 2;
      axle.position.set(0, 0.02, 0);
      slot.placedGroup.add(fulcrum, axle);

      // Pivoting red/yellow LEGO seesaw plank + golden catapult ball on the right end!
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.06, 0);
      pivot.rotation.z = 0.15;

      const plank = createLegoBrick(w + 0.14, 0.34, 2.08, LEGO_COLORS.red, {
        studs: true,
        studPitch: 0.48
      });
      const trim = createLegoBrick(w * 0.92, 0.06, 0.36, LEGO_COLORS.yellow, { studs: false });
      trim.position.y = 0.19;
      plank.add(trim);

      const cup = createLegoBrick(0.48, 0.14, 0.56, LEGO_COLORS.yellow, { studs: false });
      cup.position.set(w * 0.4, 0.24, -0.58);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 18, 16),
        getPlasticMaterial(LEGO_COLORS.gold, { clearcoat: 1.0, metalness: 0.35, roughness: 0.14 })
      );
      ball.castShadow = true;
      ball.position.set(w * 0.4, 0.52, -0.58);
      pivot.add(plank, cup, ball);
      slot.placedGroup.add(pivot);

      const phy = toPhy(cx, cy + 0.02);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.14) * PHY_SCALE, 0.36 * PHY_SCALE, {
        isStatic: true,
        angle: -0.1,
        friction: 0.03,
        chamfer: { radius: 8 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
      slot.seesawPivot = pivot;
      slot.seesawBallMesh = ball;
      slot.seesawBody = body;
      slot.seesawTriggered = false;
      slot.seesawTipProgress = 0;
    } else if (part === 'windmill') {
      // Smooth studded road deck + twin rear white archway + huge 4-blade rainbow LEGO pinwheel!
      const deck = createLegoBrick(w + 0.08, 0.48, 2.15, LEGO_COLORS.white, {
        studs: true,
        studPitch: 0.5
      });
      slot.placedGroup.add(deck);

      const post = createLegoBrick(0.28, 2.15, 0.28, LEGO_COLORS.white, { studs: false });
      post.position.set(0, 1.25, -1.04);
      const hubBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.24, 0.55, 16),
        getPlasticMaterial(LEGO_COLORS.darkGray)
      );
      hubBase.rotation.x = Math.PI / 2;
      hubBase.position.set(0, 2.15, -0.82);
      slot.placedGroup.add(post, hubBase);

      const rotor = new THREE.Group();
      rotor.position.set(0, 2.15, -0.58);
      const bladeCols = [LEGO_COLORS.red, LEGO_COLORS.yellow, LEGO_COLORS.green, LEGO_COLORS.blue];
      bladeCols.forEach((col, bi) => {
        const arm = new THREE.Group();
        arm.rotation.z = (bi * Math.PI) / 2;
        const paddle = createLegoBrick(0.32, 1.02, 0.14, col, { studs: false });
        paddle.position.set(0, 0.62, 0);
        const studTip = createLegoBrick(0.22, 0.22, 0.18, LEGO_COLORS.white, { studs: false });
        studTip.position.set(0, 0.92, 0.04);
        arm.add(paddle, studTip);
        rotor.add(arm);
      });
      const centerCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.22, 16),
        getPlasticMaterial(LEGO_COLORS.orange)
      );
      centerCap.rotation.x = Math.PI / 2;
      rotor.add(centerCap);
      slot.placedGroup.add(rotor);

      const phy = toPhy(cx, cy);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.08) * PHY_SCALE, 0.48 * PHY_SCALE, {
        isStatic: true,
        friction: 0.04,
        chamfer: { radius: 6 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
      slot.windmillRotor = rotor;
      slot.windmillTriggered = false;
      slot.windmillSpinVel = 0.65;
    } else if (part === 'booster') {
      const deck = createLegoBrick(w + 0.08, 0.48, 2.15, LEGO_COLORS.blue, { studs: false });
      slot.placedGroup.add(deck);

      const arrows: THREE.Object3D[] = [];
      for (let i = 0; i < 3; i++) {
        const chevron = new THREE.Mesh(
          new THREE.ConeGeometry(0.26, 0.46, 3),
          getPlasticMaterial(LEGO_COLORS.cyanGlow, {
            emissive: '#00e5ff',
            emissiveIntensity: 1.1
          })
        );
        chevron.rotation.z = -Math.PI / 2;
        chevron.scale.set(1, 1, 0.35);
        chevron.position.set(-w * 0.3 + i * (w * 0.3), 0.28, 0);
        slot.placedGroup.add(chevron);
        arrows.push(chevron);
      }
      slot.boosterArrows = arrows;

      const phy = toPhy(cx, cy);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.08) * PHY_SCALE, 0.48 * PHY_SCALE, {
        isStatic: true,
        friction: 0.02,
        chamfer: { radius: 6 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
    } else if (part === 'domino') {
      const bridge = createLegoBrick(w + 0.08, 0.48, 2.15, LEGO_COLORS.purple, {
        studs: true,
        studPitch: 0.5
      });
      slot.placedGroup.add(bridge);

      const domCols = [LEGO_COLORS.red, LEGO_COLORS.yellow, LEGO_COLORS.green, LEGO_COLORS.blue];
      const slotDoms: NonNullable<SlotRuntime['slotDominoes']> = [];
      for (let i = 0; i < 4; i++) {
        const dp = new THREE.Group();
        dp.position.set(-w * 0.34 + i * (w * 0.22), 0.24, 0);
        const dm = createLegoBrick(0.17, 0.96, 1.2, domCols[i], { studs: false });
        dm.position.y = 0.48;
        dp.add(dm);
        slot.placedGroup.add(dp);
        slotDoms.push({ mesh: dp, fallen: false, fallAngle: 0 });
      }
      slot.slotDominoes = slotDoms;

      const phy = toPhy(cx, cy);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.08) * PHY_SCALE, 0.48 * PHY_SCALE, {
        isStatic: true,
        friction: 0.05,
        chamfer: { radius: 6 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
    } else if (part === 'tower') {
      const bridge = createLegoBrick(w + 0.08, 0.48, 2.15, LEGO_COLORS.tan, {
        studs: true,
        studPitch: 0.5
      });
      slot.placedGroup.add(bridge);

      this.spawnTowerBricks(cx, deckTopY, 2, 4, slot.def.id);

      const phy = toPhy(cx, cy);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.08) * PHY_SCALE, 0.48 * PHY_SCALE, {
        isStatic: true,
        friction: 0.05,
        chamfer: { radius: 6 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
    } else if (part === 'xylophone') {
      const bridge = createLegoBrick(w + 0.08, 0.48, 2.15, LEGO_COLORS.white, { studs: false });
      slot.placedGroup.add(bridge);

      const keyCount = 5;
      const spacing = w / keyCount;
      const colIdx = slot.def.col ?? 0;
      this.spawnXylophoneKeys(cx - w / 2 + spacing / 2, deckTopY, keyCount, spacing, slot.def.id, (colIdx * 2) % 7);

      const phy = toPhy(cx, cy);
      const body = Matter.Bodies.rectangle(phy.x, phy.y, (w + 0.08) * PHY_SCALE, 0.48 * PHY_SCALE, {
        isStatic: true,
        friction: 0.05,
        chamfer: { radius: 6 }
      });
      Matter.Composite.add(this.matterEngine.world, body);
      slot.placedBodies.push(body);
    }

    if (withFeedback) {
      soundEngine.playSnap((slot.def.col ?? 0) + (slot.def.row ?? 0) * 3);
      this.spawnStarBurst(slot.def.x, slot.def.y + 0.65, [LEGO_COLORS.yellow, LEGO_COLORS.orange, LEGO_COLORS.cyanGlow, LEGO_COLORS.lime], 9);
      this.carHappyHopTimer = 0.52;
      this.emitSlots();
    }
  }

  public launch() {
    soundEngine.unlock();
    if (this.runState === 'running' || this.runState === 'rewinding' || this.runState === 'rescuing') return;
    if (this.runState === 'goal') {
      this.rewind();
      return;
    }
    if (!this.carBody) return;

    this.setRunState('running');
    this.routePreviewGroup.visible = false;
    this.stuckOrFallenTimer = 0;
    this.oopsPlayed = false;
    this.dumpGoalSpilled = false;
    this.ladderTarget = 0;
    this.sirenBoostTimer = this.carConfig.body === 'police' || this.carConfig.body === 'fire' ? 0.9 : 0;
    soundEngine.playVehicleLaunch(this.carConfig.body);

    this.slots.forEach((s) => {
      if (!s.placedPart) s.hologramGroup.visible = false;
    });

    // Calm, easy-to-follow starting speed for 4-year-olds!
    const startSpeed = this.carConfig.body === 'racer' || this.carConfig.body === 'shinkansen' ? 3.2 : 2.6;
    Matter.Body.setVelocity(this.carBody, { x: startSpeed, y: 0 });
    Matter.Body.setAngularVelocity(this.carBody, 0);

    if (this.carConfig.gadget === 'rocket' && this.carVisual?.flame) {
      this.carVisual.flame.visible = true;
      this.spawnFlameBurst(this.stage.carStart.x - 1.5, this.stage.carStart.y + 0.4, 8);
      if (!this.rocketSoundPlayed) {
        this.rocketSoundPlayed = true;
        setTimeout(() => soundEngine.playRocket(), 350);
      }
    }
  }

  public rewind() {
    soundEngine.unlock();
    if (this.runState === 'editing' || this.runState === 'rewinding' || this.runState === 'rescuing') return;
    soundEngine.playRewind();

    if (this.carBody && this.carVisual) {
      Matter.Body.setVelocity(this.carBody, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(this.carBody, 0);
      this.rewindCarStartPos.copy(this.carVisual.root.position);
      this.rewindCarStartRot = this.carVisual.root.rotation.z;
    }

    this.towerBricks.forEach((tb) => {
      tb.rewindingFromPos = tb.mesh.position.clone();
      tb.rewindingFromRot = tb.mesh.rotation.clone();
    });

    this.waitForContraptionTimer = 0;
    this.focusPoint = null;
    this.crashSlowMoTimer = 0;
    this.rewindProgress = 0;
    this.setRunState('rewinding');
  }

  private finishRewind() {
    if (this.carBody && this.carVisual) {
      const phy = toPhy(this.stage.carStart.x, this.stage.carStart.y);
      Matter.Body.setPosition(this.carBody, phy);
      Matter.Body.setAngle(this.carBody, 0);
      Matter.Body.setVelocity(this.carBody, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(this.carBody, 0);
      this.carVisual.root.position.set(this.stage.carStart.x, this.stage.carStart.y, 0);
      this.carVisual.root.rotation.set(0, 0, 0);
      if (this.carVisual.flame) this.carVisual.flame.visible = false;
      if (this.carVisual.dumpBedPivot) this.carVisual.dumpBedPivot.rotation.z = 0;
      if (this.carVisual.dumpCargoMeshes) {
        this.carVisual.dumpCargoMeshes.forEach((m) => (m.visible = true));
      }
      if (this.carVisual.bladePivot) this.carVisual.bladePivot.rotation.z = 0;
      if (this.carVisual.ladderPivot) this.carVisual.ladderPivot.rotation.z = 0.16;
      if (this.carVisual.ladderExt) this.carVisual.ladderExt.position.x = 0.15;
    }

    if (this.rescueBalloonsGroup) {
      this.stageRoot.remove(this.rescueBalloonsGroup);
      this.rescueBalloonsGroup = null;
    }

    this.switches.forEach((sw) => {
      sw.triggered = false;
      sw.capMesh.position.y = 0.29;
      sw.pulseProgress = 0;
      sw.cablePulses.forEach((p) => (p.visible = false));
    });

    this.dominoRows.forEach((row) => {
      row.triggered = false;
      row.elapsed = 0;
      row.armPivot.rotation.z = 0;
      row.dominoes.forEach((d) => {
        d.fallen = false;
        d.fallAngle = 0;
        d.soundPlayed = false;
        d.mesh.rotation.z = 0;
      });
      if (row.ball) {
        row.ball.rolling = false;
        row.ball.progress = 0;
        row.ball.bridgeTriggered = false;
        row.ball.mesh.position.copy(row.ball.initPos);
      }
    });

    this.drawbridges.forEach((db) => {
      db.opening = false;
      db.currentAngle = db.startAngle;
      this.syncDrawbridgePhysics(db);
    });

    this.towerBricks.forEach((tb) => {
      tb.scattered = false;
      tb.mesh.position.copy(tb.initPos);
      tb.mesh.rotation.copy(tb.initRot);
      tb.vel3D.set(0, 0, 0);
      tb.angVel3D.set(0, 0, 0);
    });

    this.slots.forEach((slot) => {
      if (!slot.placedPart) slot.hologramGroup.visible = true;
      slot.springBounceTimer = 0;
      slot.boosterCooldown = 0;
      if (slot.springPadMesh) slot.springPadMesh.position.y = 0.52;
      if (slot.elevatorDeckMesh && slot.elevatorBody) {
        slot.elevatorState = 'idle';
        slot.elevatorProgress = 0;
        slot.elevatorDeckMesh.position.y = 0;
        Matter.Body.setPosition(slot.elevatorBody, toPhy(slot.def.x, slot.def.y));
      }
      if (slot.seesawPivot && slot.seesawBody) {
        slot.seesawTriggered = false;
        slot.seesawTipProgress = 0;
        slot.seesawPivot.rotation.z = 0.15;
        if (slot.seesawBallMesh) slot.seesawBallMesh.visible = true;
        Matter.Body.setAngle(slot.seesawBody, -0.1);
      }
      if (slot.windmillRotor) {
        slot.windmillTriggered = false;
        slot.windmillSpinVel = 0.65;
      }
      slot.slotDominoes?.forEach((sd) => {
        sd.fallen = false;
        sd.fallAngle = 0;
        sd.mesh.rotation.z = 0;
      });
    });

    this.activeElevatorSlot = null;
    this.seesawProjectiles.forEach((sp) => this.stageRoot.remove(sp.mesh));
    this.seesawProjectiles = [];

    this.xylophoneKeys.forEach((k) => {
      k.played = false;
      k.bounce = 0;
      k.mesh.position.y = k.baseY;
    });

    this.confetti.forEach((c) => this.stageRoot.remove(c.mesh));
    this.confetti = [];
    this.fxParticles.forEach((p) => this.stageRoot.remove(p.mesh));
    this.fxParticles = [];

    if (this.goalKusudamaLeft && this.goalKusudamaRight) {
      this.goalKusudamaLeft.position.set(0.2, 2.55, 0);
      this.goalKusudamaLeft.rotation.set(0, 0, 0);
      this.goalKusudamaRight.position.set(0.2, 2.55, 0);
      this.goalKusudamaRight.rotation.set(0, 0, 0);
    }

    this.goalReached = false;
    this.goalCelebrationTime = 0;
    this.goalUiNotified = false;
    this.waitForContraptionTimer = 0;
    this.focusPoint = null;
    this.crashSlowMoTimer = 0;
    this.rocketSoundPlayed = false;
    this.lastCrashSoundAt = -1;
    this.actionCooldown = 0;
    this.sirenBoostTimer = 0;
    this.bladeSwingTimer = 0;
    this.dumpTiltTimer = 0;
    this.dumpGoalSpilled = false;
    this.ladderTarget = 0;
    this.ladderExtendAmount = 0;
    this.propellerBoostTimer = 0;
    this.stuckOrFallenTimer = 0;
    this.oopsPlayed = false;
    this.rescueProgress = 0;
    this.routePreviewGroup.visible = true;
    this.setRunState('editing');

    // If returning from a Balloon Rescue, gently focus camera on the nearest empty slot where the car fell!
    if (this.rescueFallX !== null) {
      const nearestEmpty = this.slots
        .filter((s) => !s.placedPart && (s.def.row ?? 0) === 0)
        .sort((a, b) => Math.abs(a.def.x - this.rescueFallX!) - Math.abs(b.def.x - this.rescueFallX!))[0];
      if (nearestEmpty) {
        this.editPanX = THREE.MathUtils.clamp(nearestEmpty.def.x, -7.8, 9.2);
      }
      this.rescueFallX = null;
    }
    this.emitHudTelemetry(true);
  }

  private syncDrawbridgePhysics(db: DrawbridgeRuntime) {
    db.pivot.rotation.z = db.currentAngle;
    const midX = db.hingeX + Math.cos(db.currentAngle) * (db.length / 2);
    const midY = db.hingeY + Math.sin(db.currentAngle) * (db.length / 2);
    const phy = toPhy(midX, midY);
    Matter.Body.setPosition(db.body, phy);
    Matter.Body.setAngle(db.body, -db.currentAngle);
  }

  private spawnGoalConfetti(gx: number, gy: number) {
    const colors = [
      LEGO_COLORS.red,
      LEGO_COLORS.yellow,
      LEGO_COLORS.blue,
      LEGO_COLORS.green,
      LEGO_COLORS.orange,
      LEGO_COLORS.purple
    ];
    for (let i = 0; i < 48; i++) {
      const col = colors[i % colors.length];
      const geo = i % 3 === 0 ? new THREE.OctahedronGeometry(0.15, 0) : new THREE.BoxGeometry(0.22, 0.14, 0.22);
      const mesh = new THREE.Mesh(geo, getPlasticMaterial(col, { clearcoat: 0.9 }));
      mesh.position.set(gx + 0.2, gy + 2.5, (Math.random() - 0.5) * 0.6);
      this.stageRoot.add(mesh);
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 5.2,
          2.0 + Math.random() * 3.8,
          (Math.random() - 0.5) * 4.5
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9
        ),
        life: 4.5
      });
    }
  }

  private spawnFx(
    mesh: THREE.Object3D,
    vel: THREE.Vector3,
    rotVel: THREE.Vector3,
    gravity: number,
    maxLife: number,
    bounceFloor = false,
    scaleEnd?: number
  ) {
    this.stageRoot.add(mesh);
    this.fxParticles.push({
      mesh,
      vel,
      rotVel,
      gravity,
      age: 0,
      maxLife,
      bounceFloor,
      scaleEnd,
      initScale: mesh.scale.x
    });
  }

  private spawnTapRing(x: number, y: number, color: string) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.08, 10, 24),
      getPlasticMaterial(color, {
        transparent: true,
        opacity: 0.85,
        emissive: color,
        emissiveIntensity: 1.1
      })
    );
    ring.position.set(x, y, 0.55);
    this.spawnFx(ring, new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, 0, 2.5), 0, 0.42, false, 3.2);
  }

  private spawnWaterSpray(x: number, y: number) {
    const mat = getPlasticMaterial(LEGO_COLORS.cyanGlow, {
      transparent: true,
      opacity: 0.9,
      emissive: '#38bdf8',
      emissiveIntensity: 0.55
    });
    for (let i = 0; i < 14; i++) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.12 + (i % 3) * 0.03, 10, 10), mat);
      drop.position.set(x + (Math.random() - 0.5) * 0.2, y + (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.35);
      this.spawnFx(
        drop,
        new THREE.Vector3(4.2 + Math.random() * 3.8, 1.8 + Math.random() * 2.4, (Math.random() - 0.5) * 1.4),
        new THREE.Vector3(0, 0, 0),
        10.5,
        0.95,
        true,
        0.3
      );
    }
  }

  private spawnFlameBurst(x: number, y: number, count: number) {
    const cols = [LEGO_COLORS.orange, LEGO_COLORS.yellow, LEGO_COLORS.red];
    for (let i = 0; i < count; i++) {
      const col = cols[i % cols.length];
      const cube = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18 + Math.random() * 0.08, 0),
        getPlasticMaterial(col, {
          emissive: col,
          emissiveIntensity: 1.1
        })
      );
      cube.position.set(x, y + (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.4);
      this.spawnFx(
        cube,
        new THREE.Vector3(-2.6 - Math.random() * 3.2, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.2),
        new THREE.Vector3(6, 7, 5),
        -1.2,
        0.52,
        false,
        0.15
      );
    }
  }

  private spawnSpeedWaves(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.45 + i * 0.15, 0.06, 10, 20),
        getPlasticMaterial(i % 2 === 0 ? LEGO_COLORS.white : LEGO_COLORS.cyanGlow, {
          emissive: '#7dd3fc',
          emissiveIntensity: 0.9
        })
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.set(x - i * 0.4, y, 0);
      this.spawnFx(ring, new THREE.Vector3(-3.2, 0, 0), new THREE.Vector3(0, 0, 0), 0, 0.45 + i * 0.06, false, 2.2);
    }
  }

  private spawnDumpBricks(x: number, y: number, count: number) {
    const cols = [LEGO_COLORS.red, LEGO_COLORS.blue, LEGO_COLORS.green, LEGO_COLORS.yellow, LEGO_COLORS.purple];
    for (let i = 0; i < count; i++) {
      const brick = createLegoBrick(0.42, 0.28, 0.42, cols[i % cols.length], { studs: true, studPitch: 0.22 });
      brick.position.set(x + (Math.random() - 0.5) * 0.35, y + Math.random() * 0.3, (Math.random() - 0.5) * 0.5);
      this.spawnFx(
        brick,
        new THREE.Vector3(-1.4 - Math.random() * 2.2, 2.0 + Math.random() * 2.0, (Math.random() - 0.5) * 2.8),
        new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9),
        11.2,
        2.4,
        true
      );
    }
  }

  private spawnStarBurst(x: number, y: number, colors: string[], count: number) {
    for (let i = 0; i < count; i++) {
      const col = colors[i % colors.length];
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        getPlasticMaterial(col, {
          emissive: col,
          emissiveIntensity: 0.75
        })
      );
      star.position.set(x, y, 0.2);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.0 + Math.random() * 2.6;
      this.spawnFx(
        star,
        new THREE.Vector3(Math.cos(ang) * spd, Math.sin(ang) * spd + 1.4, (Math.random() - 0.5) * 2.2),
        new THREE.Vector3(7, 8, 6),
        6.5,
        0.78,
        false,
        0.15
      );
    }
  }

  private scatterTowersNear(originX: number, originY: number, reachX: number, powerMult: number) {
    let hitAny = false;
    this.towerBricks.forEach((tb) => {
      if (!tb.scattered) {
        const dx = tb.mesh.position.x - originX;
        const dy = tb.mesh.position.y - originY;
        if (Math.abs(dx) < reachX && Math.abs(dy) < 2.1) {
          hitAny = true;
          const clusterX = tb.mesh.position.x;
          const clusterY = tb.mesh.position.y;
          this.towerBricks.forEach((b) => {
            if (
              !b.scattered &&
              Math.abs(b.mesh.position.x - clusterX) < 1.5 &&
              Math.abs(b.mesh.position.y - clusterY) < 2.3
            ) {
              b.scattered = true;
              b.vel3D.set(
                (3.0 + Math.random() * 4.4) * powerMult,
                (3.2 + Math.random() * 4.4) * powerMult,
                (Math.random() - 0.5) * 6.0 * powerMult
              );
              b.angVel3D.set(
                (Math.random() - 0.5) * 9,
                (Math.random() - 0.5) * 9,
                (Math.random() - 0.5) * 11
              );
            }
          });
        }
      }
    });
    if (hitAny && this.elapsed - this.lastCrashSoundAt > 0.25) {
      this.lastCrashSoundAt = this.elapsed;
      soundEngine.playCrash();
      if (this.carConfig.gadget === 'blade') {
        this.bladeSwingTimer = 0.55;
      }
      this.crashSlowMoTimer = 0.32;
    }
  }

  /** Build 3 cheerful glossy colorful LEGO balloons to gently rescue the car back to Start! */
  private startBalloonRescue(fallX: number) {
    if (!this.carVisual || !this.carBody) return;
    if (this.runState === 'rescuing' || this.runState === 'rewinding') return;

    this.rescueFallX = fallX;
    this.rescueProgress = 0;
    this.rescueStartPos.copy(this.carVisual.root.position);
    this.rescueStartRot = this.carVisual.root.rotation.z;
    Matter.Body.setVelocity(this.carBody, { x: 0, y: 0 });
    Matter.Body.setAngularVelocity(this.carBody, 0);

    this.towerBricks.forEach((tb) => {
      tb.rewindingFromPos = tb.mesh.position.clone();
      tb.rewindingFromRot = tb.mesh.rotation.clone();
    });

    if (this.rescueBalloonsGroup) {
      this.stageRoot.remove(this.rescueBalloonsGroup);
    }

    const group = new THREE.Group();
    const balloonSpecs: [number, number, number, string][] = [
      [-0.78, 2.85, 0.12, LEGO_COLORS.red],
      [0.0, 3.25, -0.08, LEGO_COLORS.yellow],
      [0.78, 2.8, 0.14, LEGO_COLORS.cyanGlow]
    ];
    const stringMat = getPlasticMaterial(LEGO_COLORS.white);
    balloonSpecs.forEach(([bx, by, bz, col]) => {
      const bMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 18, 16),
        getPlasticMaterial(col, { clearcoat: 1.0, roughness: 0.12 })
      );
      bMesh.scale.set(0.92, 1.12, 0.92);
      bMesh.position.set(bx, by, bz);

      // Cute balloon knot
      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 8), getPlasticMaterial(col));
      knot.position.set(bx, by - 0.72, bz);

      // String connecting balloon down to car roof
      const startPt = new THREE.Vector3(0, 0.75, 0);
      const endPt = new THREE.Vector3(bx, by - 0.72, bz);
      const len = startPt.distanceTo(endPt);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 6), stringMat);
      str.position.copy(startPt).lerp(endPt, 0.5);
      str.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), endPt.clone().sub(startPt).normalize());

      group.add(bMesh, knot, str);
    });
    group.position.copy(this.rescueStartPos);
    this.stageRoot.add(group);
    this.rescueBalloonsGroup = group;

    soundEngine.playRescueFloat();
    this.waitForContraptionTimer = 0;
    this.focusPoint = null;
    this.crashSlowMoTimer = 0;
    this.setRunState('rescuing');
  }

  /**
   * Build 3D glowing dotted route preview while editing!
   * Traces the car's expected path from Start -> Platforms -> Placed Parts -> Goal.
   * Stops with soft pulsing amber dots at the first empty gap so a 4-year-old immediately sees where to snap a brick!
   */
  private rebuildRoutePreview() {
    while (this.routePreviewGroup.children.length > 0) {
      this.routePreviewGroup.remove(this.routePreviewGroup.children[0]);
    }
    this.routeDots = [];

    const waypoints: { x: number; y: number; gap?: boolean }[] = [];
    const baseDeckY = this.stage.slots[0]?.y ?? -0.25;
    const carOffsetY = 0.78;

    // 1. Start deck -> down initial ramp
    waypoints.push({ x: this.stage.carStart.x + 1.15, y: this.stage.carStart.y + 0.05 });

    const firstSlotX = this.slots.length > 0 ? Math.min(...this.slots.map((s) => s.def.x - s.def.width / 2)) : this.stage.goal.x;
    const preSlots = this.stage.platforms
      .filter((p) => p.x > this.stage.carStart.x && p.x < firstSlotX)
      .sort((a, b) => a.x - b.x);
    preSlots.forEach((p) => {
      waypoints.push({ x: p.x, y: p.y + 0.25 + carOffsetY });
    });

    // 2. Group slots by X column left-to-right
    const colXs = Array.from(new Set(this.slots.map((s) => Number(s.def.x.toFixed(2))))).sort((a, b) => a - b);
    let curFloor = 0; // 0 = ground, 1 = 2nd floor
    let routeBroken = false;
    let cursorX = preSlots.length > 0 ? preSlots[preSlots.length - 1].x : this.stage.carStart.x + 2.5;

    for (const cx of colXs) {
      if (routeBroken) break;

      // Include any intermediate fixed platforms or drawbridges between cursorX and this slot column
      const midPlatforms = this.stage.platforms
        .filter((p) => p.x > cursorX + 0.5 && p.x < cx - 0.8)
        .sort((a, b) => a.x - b.x);
      midPlatforms.forEach((p) => {
        waypoints.push({ x: p.x, y: p.y + 0.25 + carOffsetY });
      });
      this.stage.drawbridges.forEach((db) => {
        const dbMid = db.hingeX + db.length / 2;
        if (dbMid > cursorX + 0.3 && dbMid < cx - 0.5) {
          waypoints.push({ x: dbMid, y: db.hingeY + 0.18 + carOffsetY });
        }
      });

      const colSlots = this.slots.filter((s) => Math.abs(s.def.x - cx) < 0.05);
      const groundSlot = colSlots.find((s) => (s.def.row ?? 0) === 0);
      const upperSlot = colSlots.find((s) => (s.def.row ?? 0) === 1);
      const w = (groundSlot ?? upperSlot)?.def.width ?? 2.15;
      const gY = (groundSlot?.def.y ?? baseDeckY) + 0.24 + carOffsetY;
      const uY = (upperSlot?.def.y ?? baseDeckY + SANDBOX_CELL_H) + 0.24 + carOffsetY;

      let activeSlot: SlotRuntime | undefined;
      if (curFloor === 1) {
        if (upperSlot?.placedPart) {
          activeSlot = upperSlot;
        } else if (groundSlot?.placedPart === 'slope_down') {
          activeSlot = groundSlot;
        } else if (groundSlot?.placedPart) {
          // Drop gracefully back to ground slot!
          curFloor = 0;
          activeSlot = groundSlot;
        }
      } else {
        if (groundSlot?.placedPart) {
          activeSlot = groundSlot;
        }
      }

      if (!activeSlot || !activeSlot.placedPart) {
        // Empty gap! Add soft amber curve drooping gently into the missing slot so child knows right where to build!
        const yNow = curFloor === 1 ? uY : gY;
        waypoints.push({ x: cx - w * 0.35, y: yNow, gap: true });
        waypoints.push({ x: cx, y: yNow - 0.35, gap: true });
        waypoints.push({ x: cx + w * 0.25, y: yNow - 0.85, gap: true });
        routeBroken = true;
        break;
      }

      const part = activeSlot.placedPart;
      if (part === 'ramp') {
        waypoints.push({ x: cx - w * 0.42, y: gY });
        waypoints.push({ x: cx + w * 0.42, y: uY });
        curFloor = 1;
      } else if (part === 'elevator') {
        const riseH = (activeSlot.def.row ?? 0) === 0 ? SANDBOX_CELL_H : 0.85;
        const yStart = (activeSlot.def.row ?? 0) === 0 ? gY : uY;
        waypoints.push({ x: cx - w * 0.35, y: yStart });
        waypoints.push({ x: cx, y: yStart });
        waypoints.push({ x: cx, y: yStart + riseH });
        waypoints.push({ x: cx + w * 0.4, y: yStart + riseH });
        if ((activeSlot.def.row ?? 0) === 0) curFloor = 1;
      } else if (part === 'slope_down') {
        waypoints.push({ x: cx - w * 0.42, y: uY });
        waypoints.push({ x: cx + w * 0.42, y: gY });
        curFloor = 0;
      } else if (part === 'spring') {
        const yBase = curFloor === 1 ? uY : gY;
        waypoints.push({ x: cx - w * 0.35, y: yBase });
        waypoints.push({ x: cx + w * 0.12, y: yBase + 1.35 });
        waypoints.push({ x: cx + w * 0.55, y: yBase + 0.85 });
      } else {
        const yBase = curFloor === 1 ? uY : gY;
        waypoints.push({ x: cx - w * 0.35, y: yBase });
        waypoints.push({ x: cx + w * 0.35, y: yBase });
      }
      cursorX = cx;
    }

    // 3. Connect cleanly to Goal if no gaps broke the path!
    if (!routeBroken) {
      const postPlatforms = this.stage.platforms
        .filter((p) => p.x > cursorX + 0.5 && p.x < this.stage.goal.x)
        .sort((a, b) => a.x - b.x);
      postPlatforms.forEach((p) => {
        waypoints.push({ x: p.x, y: p.y + 0.25 + carOffsetY });
      });
      waypoints.push({ x: this.stage.goal.x - 0.1, y: this.stage.goal.y + carOffsetY + 0.1 });
    }

    // 4. Sample evenly-spaced glowing pearls along the polyline!
    const dotGeo = new THREE.SphereGeometry(0.115, 10, 10);
    const gapGeo = new THREE.OctahedronGeometry(0.16, 0);
    const spacing = 0.72;
    let dotIdx = 0;

    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      const isGap = Boolean(a.gap || b.gap);
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.round(dist / spacing));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const px = THREE.MathUtils.lerp(a.x, b.x, t);
        const py = THREE.MathUtils.lerp(a.y, b.y, t);
        const mat = new THREE.MeshStandardMaterial({
          color: isGap ? '#fb923c' : routeBroken ? '#ffffff' : '#fde047',
          emissive: isGap ? '#f97316' : routeBroken ? '#38bdf8' : '#facc15',
          emissiveIntensity: isGap ? 0.95 : 0.7,
          roughness: 0.2,
          transparent: true,
          opacity: isGap ? 0.92 : 0.85
        });
        const mesh = new THREE.Mesh(isGap ? gapGeo : dotGeo, mat);
        mesh.position.set(px, py, 0.72);
        this.routePreviewGroup.add(mesh);
        this.routeDots.push({ mesh, isGap, index: dotIdx++ });
      }
    }
    this.routePreviewGroup.visible = this.runState === 'editing';
  }

  private raycastSlot(clientX: number, clientY: number): SlotRuntime | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hitMeshes = this.slots.map((s) => s.hitboxMesh);
    const hits = this.raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return null;
    const slotId = hits[0].object.userData.slotId as string;
    return this.slots.find((s) => s.def.id === slotId) ?? null;
  }

  private applyToolToSlot(slot: SlotRuntime, isSingleClick: boolean) {
    if (this.selectedTool === 'eraser') {
      this.clearSlot(slot, true);
      this.emitSlots();
      return;
    }
    if (isSingleClick && slot.placedPart === this.selectedTool) {
      this.clearSlot(slot, true);
      this.emitSlots();
      return;
    }
    if (slot.placedPart !== this.selectedTool) {
      this.placePartInSlot(slot, this.selectedTool, true);
    }
  }

  private handlePointerDown = (e: PointerEvent) => {
    soundEngine.unlock();
    if (this.runState === 'running') {
      // 4-Year-Old Interactive Tap-to-Action while watching the car run!
      this.triggerTapAction();
      return;
    }
    if (this.runState !== 'editing') return;
    const slot = this.raycastSlot(e.clientX, e.clientY);
    if (slot) {
      this.isPainting = true;
      this.lastPaintedSlotId = slot.def.id;
      this.applyToolToSlot(slot, true);
    } else if (this.isPortraitMode()) {
      // Touch-drag empty sky/floor background on portrait phones to pan smoothly across the course!
      this.isPanningCamera = true;
      this.panLastClientX = e.clientX;
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.runState !== 'editing') {
      this.hoveredSlotId = null;
      return;
    }
    if (this.isPanningCamera) {
      const dx = e.clientX - this.panLastClientX;
      this.panLastClientX = e.clientX;
      this.editPanX = THREE.MathUtils.clamp(this.editPanX - dx * 0.032, -7.8, 10.6);
      this.emitHudTelemetry();
      return;
    }

    const slot = this.raycastSlot(e.clientX, e.clientY);
    this.hoveredSlotId = slot ? slot.def.id : null;
    this.renderer.domElement.style.cursor = slot ? 'pointer' : 'default';

    if (this.isPainting && slot && slot.def.id !== this.lastPaintedSlotId) {
      this.lastPaintedSlotId = slot.def.id;
      this.applyToolToSlot(slot, false);
    }
  };

  private handlePointerUp = () => {
    this.isPainting = false;
    this.lastPaintedSlotId = null;
    this.isPanningCamera = false;
  };

  private handleResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private updateRunningPhysics(rawDt: number) {
    if (!this.carBody || !this.carVisual) return;

    // Playful slow-motion pop right when smashing a LEGO tower so a 4-year-old sees every brick fly!
    let timeScale = 1.0;
    if (this.crashSlowMoTimer > 0) {
      this.crashSlowMoTimer = Math.max(0, this.crashSlowMoTimer - rawDt);
      timeScale = 0.36;
    }
    const dt = rawDt * timeScale;

    const pos = fromPhy(this.carBody.position.x, this.carBody.position.y);
    const vel = this.carBody.velocity;

    // Dramatic NHK PythagoraSwitch pause: while watching the domino -> marble -> drawbridge chain
    // OR while riding a smooth vertical LEGO Elevator up to the 2nd floor!
    const isWatchingContraption = this.waitForContraptionTimer > 0;
    const isRidingElevator = Boolean(this.activeElevatorSlot && this.activeElevatorSlot.elevatorState === 'rising');

    if (isRidingElevator && this.activeElevatorSlot) {
      const es = this.activeElevatorSlot;
      const riseH = es.elevatorRiseHeight ?? SANDBOX_CELL_H;
      es.elevatorProgress = Math.min(1, (es.elevatorProgress ?? 0) + rawDt / 1.05);
      const p = es.elevatorProgress;
      const smooth = p * p * (3 - 2 * p);
      const liftY = smooth * riseH;

      if (es.elevatorDeckMesh) es.elevatorDeckMesh.position.y = liftY;
      if (es.elevatorBody) {
        Matter.Body.setPosition(es.elevatorBody, toPhy(es.def.x, es.def.y + liftY));
      }

      const carHalfH = this.carConfig.wheel === 'big' ? 0.625 : 0.59;
      const nextX = THREE.MathUtils.lerp(pos.x, es.def.x, Math.min(1, rawDt * 6.5));
      const nextY = es.def.y + liftY + 0.21 + carHalfH;
      Matter.Body.setPosition(this.carBody, toPhy(nextX, nextY));
      Matter.Body.setVelocity(this.carBody, { x: 0, y: 0 });
      Matter.Body.setAngle(this.carBody, this.carBody.angle * 0.8);
      Matter.Body.setAngularVelocity(this.carBody, 0);

      if (p >= 1) {
        es.elevatorState = 'top';
        this.activeElevatorSlot = null;
        soundEngine.playElevatorArrive();
        this.spawnStarBurst(es.def.x, es.def.y + liftY + 1.0, [LEGO_COLORS.yellow, LEGO_COLORS.lime, LEGO_COLORS.white], 10);
        Matter.Body.setVelocity(this.carBody, { x: 3.45, y: -0.12 });
      }
    } else if (isWatchingContraption) {
      this.waitForContraptionTimer = Math.max(0, this.waitForContraptionTimer - rawDt);
      Matter.Body.setVelocity(this.carBody, { x: vel.x * 0.8, y: vel.y });
      if (this.waitForContraptionTimer <= 0) {
        this.focusPoint = null;
        soundEngine.playLaunch();
        Matter.Body.setVelocity(this.carBody, { x: 3.1, y: 0 });
      }
    } else if (!this.goalReached) {
      // Friendly, calm 4-year-old cruise-control pace (~6-8 seconds per stage, NEVER stalls on static friction!)
      let targetSpeed = 3.35;
      if (this.carConfig.body === 'racer') targetSpeed = 3.8;
      else if (this.carConfig.body === 'shinkansen') targetSpeed = 3.9;
      else if (this.carConfig.body === 'dump') targetSpeed = 3.3;
      if (this.carConfig.gadget === 'rocket') targetSpeed += 0.4;
      if (this.carConfig.wheel === 'crawler') targetSpeed += 0.3;

      if (pos.y > FLOOR_Y + 0.95) {
        if (vel.x < targetSpeed) {
          // Smooth cruise motor smoothly overcomes slopes and static friction after switch pauses!
          const isClimbing = this.carBody.angle < -0.1;
          const climbBoost = isClimbing ? (this.carConfig.wheel === 'crawler' ? 1.0 : 0.7) : 0;
          const nextVx = THREE.MathUtils.lerp(vel.x, targetSpeed + climbBoost, Math.min(1, rawDt * 7.5));
          const nextVy = isClimbing ? Math.min(vel.y, -0.38) : vel.y;
          Matter.Body.setVelocity(this.carBody, { x: nextVx, y: nextVy });
        } else if (vel.x > targetSpeed + 2.5) {
          // Soft top-speed cap so downhill slopes & boosters stay exciting yet easy to follow!
          Matter.Body.setVelocity(this.carBody, { x: vel.x * 0.96, y: vel.y });
        }
      }

      // Propeller gentle glide across wide gaps!
      if (this.carConfig.gadget === 'propeller' && vel.y > 0.35) {
        Matter.Body.applyForce(this.carBody, this.carBody.position, { x: 0.0024, y: -0.0095 });
      }

      // Rocket continuous playful flame trail while cruising!
      if (this.carConfig.gadget === 'rocket') {
        this.rocketTrailAccum += rawDt;
        if (this.rocketTrailAccum > 0.14) {
          this.rocketTrailAccum = 0;
          this.spawnFlameBurst(pos.x - 1.55, pos.y + 0.48, 2);
        }
      }

      const angle = this.carBody.angle;
      if (Math.abs(angle) > 0.42 && Math.abs(angle) < 1.65) {
        Matter.Body.setAngularVelocity(this.carBody, this.carBody.angularVelocity * 0.82 - angle * 0.05);
      }
    } else {
      // Gentle stop right under the bursting golden kusudama!
      Matter.Body.setVelocity(this.carBody, { x: vel.x * 0.86, y: vel.y });
    }

    if (!isRidingElevator) {
      const stepMs = Math.min(dt, 0.033) * 1000;
      if (stepMs > 16.66) {
        Matter.Engine.update(this.matterEngine, stepMs / 2);
        Matter.Engine.update(this.matterEngine, stepMs / 2);
      } else if (stepMs > 0.5) {
        Matter.Engine.update(this.matterEngine, stepMs);
      }
    }

    const newPos = fromPhy(this.carBody.position.x, this.carBody.position.y);
    this.carVisual.root.position.set(newPos.x, newPos.y, 0);
    this.carVisual.root.rotation.z = -this.carBody.angle;

    const wheelSpin = this.carBody.velocity.x * dt * 2.1;
    this.carVisual.wheels.forEach((w) => {
      w.rotation.z -= wheelSpin;
    });

    this.carVisual.driverGroup.position.y =
      this.baseDriverY + Math.abs(Math.sin(this.elapsed * 10)) * 0.06;

    // 1. Check Red Switches -> Start clear, watchable Pythagora chain!
    this.switches.forEach((sw) => {
      if (!sw.triggered && Math.abs(newPos.x - sw.x) < 1.15 && Math.abs(newPos.y - sw.y) < 1.4) {
        sw.triggered = true;
        sw.capMesh.position.y = 0.16;
        soundEngine.playSwitch();

        this.dominoRows.forEach((row) => {
          if (row.triggerBySwitchId === sw.id) {
            row.triggered = true;
            // Pause the car briefly & swing the camera smoothly to watch the domino -> marble -> drawbridge chain!
            const hasBridge = Boolean(row.ball?.opensDrawbridgeId);
            this.waitForContraptionTimer = hasBridge ? 2.55 : 1.75;
            this.focusPoint = new THREE.Vector3(row.shelfCenterX, row.shelfY - 0.5, 0);
          }
        });
      }
      if (sw.triggered) {
        sw.pulseProgress += rawDt * 1.15;
        sw.cablePulses.forEach((p, idx) => {
          const t = (sw.pulseProgress - idx * 0.25) % 1.3;
          if (t >= 0 && t <= 1 && sw.cablePath.length >= 2) {
            p.visible = true;
            const totalSegs = sw.cablePath.length - 1;
            const scaled = t * totalSegs;
            const segIdx = Math.min(totalSegs - 1, Math.floor(scaled));
            const localT = scaled - segIdx;
            p.position.lerpVectors(sw.cablePath[segIdx], sw.cablePath[segIdx + 1], localT);
          } else {
            p.visible = false;
          }
        });
      }
    });

    // 2. Check Interactive Placed Slots (Spring, Booster, Dominoes)
    this.slots.forEach((slot) => {
      if (slot.placedPart === 'spring') {
        if (
          slot.springBounceTimer <= 0 &&
          Math.abs(newPos.x - slot.def.x) < slot.def.width * 0.45 &&
          Math.abs(newPos.y - (slot.def.y + 0.8)) < 1.15
        ) {
          slot.springBounceTimer = 0.6;
          soundEngine.playSpring();
          // Floaty, readable big jump arc tuned for gentle 0.82 gravity!
          let jumpY = -5.75;
          if (this.carConfig.wheel === 'big') jumpY -= 0.45;
          if (this.carConfig.gadget === 'propeller') jumpY -= 0.55;
          const boostX = this.carConfig.gadget === 'rocket' ? 4.35 : 3.8;
          Matter.Body.setVelocity(this.carBody!, { x: Math.max(vel.x * 0.9, boostX), y: jumpY });
        }
        if (slot.springBounceTimer > 0) {
          slot.springBounceTimer = Math.max(0, slot.springBounceTimer - rawDt);
          if (slot.springPadMesh) {
            const p = slot.springBounceTimer / 0.6;
            slot.springPadMesh.position.y = 0.52 + Math.sin(p * Math.PI * 3) * 0.36 * p;
          }
        }
      }

      if (slot.placedPart === 'booster') {
        if (slot.boosterCooldown > 0) slot.boosterCooldown = Math.max(0, slot.boosterCooldown - rawDt);
        if (
          slot.boosterCooldown <= 0 &&
          Math.abs(newPos.x - slot.def.x) < slot.def.width * 0.48 &&
          Math.abs(newPos.y - (slot.def.y + 0.85)) < 1.1
        ) {
          slot.boosterCooldown = 0.7;
          soundEngine.playBoost();
          Matter.Body.setVelocity(this.carBody!, { x: Math.max(vel.x, 5.4), y: Math.min(vel.y, -0.3) });
        }
      }

      if (slot.placedPart === 'domino' && slot.slotDominoes) {
        slot.slotDominoes.forEach((sd, idx) => {
          const worldX = slot.def.x + sd.mesh.position.x;
          if (!sd.fallen && newPos.x + 1.1 >= worldX && Math.abs(newPos.y - (slot.def.y + 0.8)) < 1.45) {
            sd.fallen = true;
            soundEngine.playDomino(idx);
          }
          if (sd.fallen && sd.fallAngle > -1.35) {
            sd.fallAngle = Math.max(-1.35, sd.fallAngle - dt * 5.2);
            sd.mesh.rotation.z = sd.fallAngle;
          }
        });
      }

      // NEW PART 1: Vertical LEGO Elevator Lift!
      if (slot.placedPart === 'elevator' && slot.elevatorState === 'idle') {
        if (
          Math.abs(newPos.x - slot.def.x) < slot.def.width * 0.32 &&
          Math.abs(newPos.y - (slot.def.y + 0.85)) < 1.2
        ) {
          slot.elevatorState = 'rising';
          slot.elevatorProgress = 0;
          this.activeElevatorSlot = slot;
          soundEngine.playElevatorLift();
        }
      }

      // NEW PART 2: PythagoraSwitch Seesaw Catapult!
      if (slot.placedPart === 'seesaw') {
        if (
          !slot.seesawTriggered &&
          newPos.x >= slot.def.x - 0.15 &&
          Math.abs(newPos.x - slot.def.x) < slot.def.width * 0.5 &&
          Math.abs(newPos.y - (slot.def.y + 0.85)) < 1.35
        ) {
          slot.seesawTriggered = true;
          slot.seesawTipProgress = 0;
          soundEngine.playSeesawTip();
          if (slot.seesawBallMesh) {
            slot.seesawBallMesh.visible = false;
          }
          // Launch shiny golden LEGO ball in a dramatic catapult arc toward the next contraption!
          const ball = new THREE.Mesh(
            new THREE.SphereGeometry(0.3, 18, 16),
            getPlasticMaterial(LEGO_COLORS.gold, { clearcoat: 1.0, metalness: 0.35, roughness: 0.14 })
          );
          ball.castShadow = true;
          ball.position.set(slot.def.x + slot.def.width * 0.4, slot.def.y + 0.72, -0.4);
          this.stageRoot.add(ball);
          this.seesawProjectiles.push({
            mesh: ball,
            vel: new THREE.Vector3(5.6, 5.4, 0.25),
            age: 0,
            hitChecked: false
          });
          this.spawnStarBurst(slot.def.x + slot.def.width * 0.4, slot.def.y + 0.75, [LEGO_COLORS.yellow, LEGO_COLORS.orange], 7);
        }
        if (slot.seesawTriggered && slot.seesawPivot && slot.seesawBody) {
          slot.seesawTipProgress = Math.min(1, (slot.seesawTipProgress ?? 0) + rawDt * 4.2);
          const tp = slot.seesawTipProgress;
          const visualAngle = THREE.MathUtils.lerp(0.15, -0.14, Math.min(1, tp * 1.4));
          const settledAngle = tp > 0.7 ? THREE.MathUtils.lerp(-0.14, -0.02, (tp - 0.7) / 0.3) : visualAngle;
          slot.seesawPivot.rotation.z = settledAngle;
          Matter.Body.setAngle(slot.seesawBody, -settledAngle * 0.65);
        }
      }

      // NEW PART 3: Rainbow Pinwheel Windmill Gate!
      if (slot.placedPart === 'windmill') {
        if (
          !slot.windmillTriggered &&
          Math.abs(newPos.x - slot.def.x) < slot.def.width * 0.44 &&
          Math.abs(newPos.y - (slot.def.y + 0.85)) < 1.5
        ) {
          slot.windmillTriggered = true;
          slot.windmillSpinVel = 17.5;
          soundEngine.playWindmillSpin();
          this.spawnStarBurst(
            slot.def.x,
            slot.def.y + 2.15,
            [LEGO_COLORS.red, LEGO_COLORS.yellow, LEGO_COLORS.green, LEGO_COLORS.blue],
            12
          );
          // Gentle joyful tailwind push!
          Matter.Body.setVelocity(this.carBody!, { x: Math.max(vel.x, 4.15), y: vel.y });

          // Chain-react any dominoes placed in the slot immediately to the right!
          const rightSlot = this.slots.find(
            (s) => s.placedPart === 'domino' && Math.abs(s.def.x - (slot.def.x + slot.def.width)) < 0.7 && Math.abs(s.def.y - slot.def.y) < 0.4
          );
          rightSlot?.slotDominoes?.forEach((sd, i) => {
            if (!sd.fallen) {
              sd.fallen = true;
              soundEngine.playDomino(i);
            }
          });
        }
      }
    });

    // Update flying Seesaw catapult golden balls — they can smash towers & tip dominoes ahead of the car!
    for (let i = this.seesawProjectiles.length - 1; i >= 0; i--) {
      const sp = this.seesawProjectiles[i];
      sp.age += rawDt;
      sp.vel.y -= 11.5 * rawDt;
      sp.mesh.position.addScaledVector(sp.vel, rawDt);
      sp.mesh.rotation.z -= rawDt * 8;

      // Knock down any LEGO tower bricks or dominoes the flying golden ball hits!
      this.scatterTowersNear(sp.mesh.position.x, sp.mesh.position.y, 1.15, 1.35);
      this.slots.forEach((sl) => {
        if (sl.placedPart === 'domino' && sl.slotDominoes) {
          sl.slotDominoes.forEach((sd, idx) => {
            const wx = sl.def.x + sd.mesh.position.x;
            if (!sd.fallen && Math.abs(sp.mesh.position.x - wx) < 0.9 && Math.abs(sp.mesh.position.y - (sl.def.y + 0.75)) < 1.3) {
              sd.fallen = true;
              soundEngine.playDomino(idx);
            }
          });
        }
      });

      if (sp.mesh.position.y < FLOOR_Y + 0.3) {
        sp.mesh.position.y = FLOOR_Y + 0.3;
        sp.vel.y = Math.abs(sp.vel.y) * 0.52;
        sp.vel.x *= 0.82;
      }
      if (sp.age > 4.5) {
        this.stageRoot.remove(sp.mesh);
        this.seesawProjectiles.splice(i, 1);
      }
    }

    // 3. Upper Domino Chains & Rolling Silver Steel Marbles (Clear, rhythmic 4-year-old tempo!)
    this.dominoRows.forEach((row) => {
      if (!row.triggered) return;
      row.elapsed += rawDt;
      row.armPivot.rotation.z = Math.max(-0.95, -row.elapsed * 3.8);

      // Each domino tips every 0.19s — "Pata, pata, pata, pata, pata, pata!"
      row.dominoes.forEach((d, idx) => {
        const triggerTime = 0.28 + idx * 0.19;
        if (row.elapsed >= triggerTime) {
          if (!d.soundPlayed) {
            d.soundPlayed = true;
            soundEngine.playDomino(idx);
          }
          d.fallen = true;
          const targetAngle = idx === row.dominoes.length - 1 ? -1.35 : -1.12;
          d.fallAngle = Math.max(targetAngle, d.fallAngle - rawDt * 4.5);
          d.mesh.rotation.z = d.fallAngle;
        }
      });

      // Silver steel marble rolls steadily down the chute!
      const ballStartAt = 0.28 + row.dominoes.length * 0.19;
      if (row.ball && row.elapsed >= ballStartAt) {
        row.ball.rolling = true;
      }
      if (row.ball && row.ball.rolling) {
        row.ball.progress = Math.min(1, row.ball.progress + rawDt * 0.92);
        const wps = row.ball.waypoints;
        if (row.ball.progress < 0.68) {
          const t = row.ball.progress / 0.68;
          row.ball.mesh.position.lerpVectors(wps[0], wps[1], t * t);
        } else {
          const t = (row.ball.progress - 0.68) / 0.32;
          row.ball.mesh.position.lerpVectors(wps[1], wps[2], t);
          if (!row.ball.bridgeTriggered && row.ball.opensDrawbridgeId) {
            row.ball.bridgeTriggered = true;
            const bridge = this.drawbridges.find((b) => b.id === row.ball!.opensDrawbridgeId);
            if (bridge) {
              bridge.opening = true;
              soundEngine.playSwitch();
              // Pan focus down onto the drawbridge lowering!
              this.focusPoint = new THREE.Vector3(bridge.hingeX + bridge.length / 2, bridge.hingeY + 0.5, 0);
            }
          }
        }
        row.ball.mesh.rotation.z -= rawDt * 6;
      }
    });

    // 4. Lower Drawbridges smoothly (visible, satisfying "Gatan!" drop)
    this.drawbridges.forEach((db) => {
      if (db.opening && db.currentAngle > db.openAngle) {
        db.currentAngle = Math.max(db.openAngle, db.currentAngle - rawDt * 2.2);
        this.syncDrawbridgePhysics(db);
      }
    });

    // 5. 3D Slapstick LEGO Tower Crashes with brief slow-motion pop!
    const crashReach = this.carConfig.gadget === 'blade' ? 2.1 : 1.45;
    const powerMult =
      this.carConfig.gadget === 'blade' ? 1.75 : this.carConfig.wheel === 'crawler' ? 1.2 : 0.98;
    this.scatterTowersNear(newPos.x, newPos.y, crashReach, powerMult);

    this.towerBricks.forEach((tb) => {
      if (tb.scattered) {
        tb.vel3D.y -= 11.5 * dt;
        tb.mesh.position.addScaledVector(tb.vel3D, dt);
        tb.mesh.rotation.x += tb.angVel3D.x * dt;
        tb.mesh.rotation.y += tb.angVel3D.y * dt;
        tb.mesh.rotation.z += tb.angVel3D.z * dt;
        if (tb.mesh.position.y < FLOOR_Y + 0.26) {
          tb.mesh.position.y = FLOOR_Y + 0.26;
          tb.vel3D.y = Math.abs(tb.vel3D.y) * 0.45;
          tb.vel3D.x *= 0.8;
          tb.vel3D.z *= 0.8;
          tb.angVel3D.multiplyScalar(0.78);
        }
      }
    });

    // 6. Rainbow Xylophone Musical Notes (Every note rings clearly!)
    this.xylophoneKeys.forEach((k) => {
      if (!k.played && Math.abs(newPos.x - k.x) < 0.72 && Math.abs(newPos.y - k.y) < 1.35) {
        k.played = true;
        k.bounce = 1;
        soundEngine.playXylophone(k.index);
      }
      if (k.bounce > 0) {
        k.bounce = Math.max(0, k.bounce - rawDt * 3.5);
        k.mesh.position.y = k.baseY - Math.sin(k.bounce * Math.PI) * 0.18;
      }
    });

    // 7. Goal Detection & Dramatic Kusudama Celebration (+ Vehicle Signature Celebration!)
    if (!this.goalReached && newPos.x >= this.stage.goal.x - 0.65 && newPos.y > FLOOR_Y + 1.0) {
      this.goalReached = true;
      this.goalCelebrationTime = 0;
      this.goalUiNotified = false;
      this.setRunState('goal');
      soundEngine.playGoalJingle();
      this.spawnGoalConfetti(this.stage.goal.x, this.stage.goal.y);

      // Vehicle-specific goal celebrations!
      if (this.carConfig.body === 'dump' && !this.dumpGoalSpilled) {
        this.dumpGoalSpilled = true;
        this.dumpTiltTimer = 1.6;
        this.spawnDumpBricks(newPos.x - 1.1, newPos.y + 0.9, 9);
      }
      if (this.carConfig.gadget === 'ladder') {
        this.ladderTarget = 1;
      }
      if (this.carConfig.body === 'fire' || this.carConfig.body === 'police') {
        this.sirenBoostTimer = 2.0;
      }
      this.callbacks.onGoalReached(this.stage.id);
    }

    // 8. Cheerful Balloon Rescue if the car falls into a gap, flips over, or stalls!
    if (!this.goalReached && !isWatchingContraption && !isRidingElevator) {
      const fallenToFloor = newPos.y < FLOOR_Y + 1.05;
      const pastGoalRight = newPos.x > this.stage.goal.x + 4.0;
      const flippedOrStuck =
        Math.abs(this.carBody.angle) > 1.7 ||
        (Math.abs(vel.x) < 0.22 && Math.abs(vel.y) < 0.22);

      if (fallenToFloor && !this.oopsPlayed) {
        this.oopsPlayed = true;
        soundEngine.playOops();
        // One soft cartoon bounce on the blue baseplate so the child sees "Oops!"
        Matter.Body.setVelocity(this.carBody, { x: vel.x * 0.45, y: -2.0 });
      }

      if (this.oopsPlayed) {
        // Once fallen onto the floor, rescue smoothly after ~0.8s even during the cute little floor bounce!
        this.stuckOrFallenTimer += rawDt * 1.55;
      } else if (pastGoalRight) {
        this.stuckOrFallenTimer += rawDt * 2.5;
      } else if (flippedOrStuck) {
        this.stuckOrFallenTimer += rawDt;
      } else {
        this.stuckOrFallenTimer = Math.max(0, this.stuckOrFallenTimer - rawDt * 2);
      }

      if (this.stuckOrFallenTimer >= 1.25) {
        this.startBalloonRescue(newPos.x);
      }
    }
  }

  private updateAnimations(dt: number) {
    if (this.actionCooldown > 0) this.actionCooldown = Math.max(0, this.actionCooldown - dt);
    if (this.sirenBoostTimer > 0) this.sirenBoostTimer = Math.max(0, this.sirenBoostTimer - dt);
    if (this.propellerBoostTimer > 0) this.propellerBoostTimer = Math.max(0, this.propellerBoostTimer - dt);

    if (this.carVisual) {
      if (this.carVisual.propeller) {
        const spinSpeed =
          this.propellerBoostTimer > 0 ? 34 : this.runState === 'running' ? 18 : 4;
        this.carVisual.propeller.rotation.y += dt * spinSpeed;
      }
      if (this.carVisual.flame && this.carVisual.flame.visible) {
        const s = 0.85 + Math.sin(this.elapsed * 32) * 0.25;
        this.carVisual.flame.scale.set(s, 0.9 + Math.cos(this.elapsed * 24) * 0.12, 0.9);
      }
      const sirenFreq = this.sirenBoostTimer > 0 ? 22 : this.runState === 'running' ? 13 : 5;
      this.carVisual.sirens.forEach((sMesh, idx) => {
        const mat = sMesh.material as THREE.MeshPhysicalMaterial;
        const on = Math.sin(this.elapsed * sirenFreq + idx * Math.PI) > 0;
        mat.emissiveIntensity = on ? (this.sirenBoostTimer > 0 ? 2.2 : 1.4) : 0.12;
      });

      // Articulated Bulldozer Blade scoop swing!
      if (this.carVisual.bladePivot) {
        if (this.bladeSwingTimer > 0) {
          this.bladeSwingTimer = Math.max(0, this.bladeSwingTimer - dt);
          const p = 1 - this.bladeSwingTimer / 0.55;
          this.carVisual.bladePivot.rotation.z = Math.sin(p * Math.PI) * 0.52;
        } else {
          this.carVisual.bladePivot.rotation.z = THREE.MathUtils.lerp(this.carVisual.bladePivot.rotation.z, 0, Math.min(1, dt * 10));
        }
      }

      // Articulated Fire Ladder raise & telescoping extension!
      if (this.carVisual.ladderPivot) {
        this.ladderExtendAmount = THREE.MathUtils.lerp(
          this.ladderExtendAmount,
          this.ladderTarget,
          Math.min(1, dt * 6)
        );
        this.carVisual.ladderPivot.rotation.z = 0.16 + this.ladderExtendAmount * 0.62;
        if (this.carVisual.ladderExt) {
          this.carVisual.ladderExt.position.x = 0.15 + this.ladderExtendAmount * 0.95;
        }
      }

      // Articulated Dump Truck tilting bed!
      if (this.carVisual.dumpBedPivot) {
        if (this.dumpTiltTimer > 0) {
          this.dumpTiltTimer = Math.max(0, this.dumpTiltTimer - dt);
          const peak = this.dumpTiltTimer > 0.25 ? 0.72 : 0;
          this.carVisual.dumpBedPivot.rotation.z = THREE.MathUtils.lerp(
            this.carVisual.dumpBedPivot.rotation.z,
            peak,
            Math.min(1, dt * 11)
          );
          if (this.carVisual.dumpCargoMeshes) {
            const showCargo = this.dumpTiltTimer < 0.22;
            this.carVisual.dumpCargoMeshes.forEach((m) => (m.visible = showCargo));
          }
        } else {
          this.carVisual.dumpBedPivot.rotation.z = THREE.MathUtils.lerp(
            this.carVisual.dumpBedPivot.rotation.z,
            0,
            Math.min(1, dt * 8)
          );
          if (this.carVisual.dumpCargoMeshes && !this.dumpGoalSpilled) {
            this.carVisual.dumpCargoMeshes.forEach((m) => (m.visible = true));
          }
        }
      }

      // Cute happy hop on the waiting car whenever the child snaps a brick while editing!
      if (this.runState === 'editing') {
        if (this.carHappyHopTimer > 0) {
          this.carHappyHopTimer = Math.max(0, this.carHappyHopTimer - dt);
          const p = 1 - this.carHappyHopTimer / 0.52;
          const hop = Math.sin(p * Math.PI) * 0.34;
          this.carVisual.root.position.y = this.stage.carStart.y + hop;
          this.carVisual.root.rotation.z = Math.sin(p * Math.PI * 2) * 0.07;
          this.carVisual.driverGroup.position.y = this.baseDriverY + hop * 0.5;
        } else {
          this.carVisual.root.position.y = this.stage.carStart.y;
          this.carVisual.root.rotation.z = 0;
          this.carVisual.driverGroup.position.y = this.baseDriverY;
        }
      }
    }

    // Animate 3D predicted route glowing dots while editing!
    if (this.routePreviewGroup.visible && this.routeDots.length > 0) {
      this.routeDots.forEach((rd) => {
        if (rd.isGap) {
          const pulse = 0.85 + Math.sin(this.elapsed * 7 + rd.index) * 0.35;
          rd.mesh.scale.setScalar(pulse);
          rd.mesh.rotation.y += dt * 3;
        } else {
          const wave = Math.sin(this.elapsed * 5.2 - rd.index * 0.55);
          const s = 0.82 + Math.max(0, wave) * 0.45;
          rd.mesh.scale.setScalar(s);
        }
      });
    }

    // Update FX particles (water spray, flames, speed waves, dump bricks, stars, tap rings!)
    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const p = this.fxParticles[i];
      p.age += dt;
      if (p.age >= p.maxLife) {
        this.stageRoot.remove(p.mesh);
        this.fxParticles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;

      if (p.bounceFloor && p.mesh.position.y < FLOOR_Y + 0.2) {
        p.mesh.position.y = FLOOR_Y + 0.2;
        p.vel.y = Math.abs(p.vel.y) * 0.42;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }

      if (p.scaleEnd !== undefined) {
        const t = p.age / p.maxLife;
        const sc = THREE.MathUtils.lerp(p.initScale, p.scaleEnd, t);
        p.mesh.scale.setScalar(Math.max(0.05, sc));
      }
    }

    this.slots.forEach((slot) => {
      if (slot.hologramGroup.visible) {
        const isHovered = this.hoveredSlotId === slot.def.id;
        slot.holoEdgeMat.color.set(isHovered ? '#ffdd00' : (slot.def.row ?? 0) > 0 ? '#38bdf8' : '#0077dd');
        slot.holoEdgeMat.opacity = isHovered ? 1 : (slot.def.row ?? 0) > 0 ? 0.58 : 0.95;

        const star = slot.hologramGroup.getObjectByName('slotStar');
        if (star) {
          star.rotation.y += dt * 2.2;
          star.position.y = 0.95 + Math.sin(this.elapsed * 4.2) * 0.18;
        }
        const s = isHovered ? 1.06 : 1 + Math.sin(this.elapsed * 4) * 0.025;
        slot.hologramGroup.scale.set(s, s, s);
      }

      if (slot.boosterArrows) {
        slot.boosterArrows.forEach((arr, idx) => {
          const pulse = Math.sin(this.elapsed * 8 - idx * 1.4);
          arr.scale.setScalar(0.92 + Math.max(0, pulse) * 0.25);
        });
      }

      if (slot.windmillRotor) {
        const spin = slot.windmillSpinVel ?? 0.65;
        slot.windmillRotor.rotation.z -= dt * spin;
        if (spin > 0.65) {
          slot.windmillSpinVel = Math.max(0.65, spin - dt * 4.5);
        }
      }

      if (slot.snapAnimProgress < 1) {
        slot.snapAnimProgress = Math.min(1, slot.snapAnimProgress + dt * 5.0);
        const t = Math.max(0, slot.snapAnimProgress);
        const dropY = (1 - t) * (1 - t) * 2.0;
        const squash = t < 0.7 ? 1 : 1 + Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.12;
        slot.placedGroup.position.y = slot.def.y + dropY;
        slot.placedGroup.scale.set(squash, 2 - squash, squash);
      }
    });

    if (this.goalFlagMesh) {
      this.goalFlagMesh.rotation.y = Math.sin(this.elapsed * 3.0) * 0.18;
    }

    if (this.goalReached) {
      this.goalCelebrationTime += dt;
      const openT = Math.min(1, this.goalCelebrationTime * 2.6);
      if (this.goalKusudamaLeft && this.goalKusudamaRight) {
        this.goalKusudamaLeft.position.x = 0.2 - openT * 0.52;
        this.goalKusudamaLeft.rotation.z = openT * 0.72;
        this.goalKusudamaRight.position.x = 0.2 + openT * 0.52;
        this.goalKusudamaRight.rotation.z = -openT * 0.72;
      }
      // Let the child watch the kusudama burst & confetti for 0.85s before showing the big celebration buttons!
      if (!this.goalUiNotified && this.goalCelebrationTime >= 0.85) {
        this.goalUiNotified = true;
        this.callbacks.onGoalUiReady?.();
      }
    }

    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.vel.y -= 5.8 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
      if (c.mesh.position.y < FLOOR_Y + 0.12) {
        c.mesh.position.y = FLOOR_Y + 0.12;
        c.vel.multiplyScalar(0.4);
      }
    }

    if (this.runState === 'rescuing') {
      this.rescueProgress = Math.min(1, this.rescueProgress + dt / 2.1);
      const p = this.rescueProgress;
      const peakY = Math.max(this.stage.carStart.y + 3.0, 4.8);
      const targetPos = new THREE.Vector3();

      if (p < 0.32) {
        // Phase 1: Lift smoothly up into the sky!
        const t = 1 - Math.pow(1 - p / 0.32, 2);
        targetPos.set(
          this.rescueStartPos.x,
          THREE.MathUtils.lerp(this.rescueStartPos.y, peakY, t),
          0
        );
      } else if (p < 0.82) {
        // Phase 2: Float cheerfully across the sky back to Start!
        const t = (p - 0.32) / 0.5;
        const smoothT = t * t * (3 - 2 * t);
        targetPos.set(
          THREE.MathUtils.lerp(this.rescueStartPos.x, this.stage.carStart.x, smoothT),
          peakY + Math.sin(t * Math.PI * 2) * 0.32,
          0
        );
      } else {
        // Phase 3: Gently touch down onto the Start deck!
        const t = (p - 0.82) / 0.18;
        const smoothT = t * t * (3 - 2 * t);
        targetPos.set(
          this.stage.carStart.x,
          THREE.MathUtils.lerp(peakY, this.stage.carStart.y, smoothT),
          0
        );
      }

      if (this.carVisual) {
        this.carVisual.root.position.copy(targetPos);
        const sway = Math.sin(p * Math.PI * 5) * 0.08 * (1 - p);
        this.carVisual.root.rotation.z = this.rescueStartRot * Math.max(0, 1 - p * 4) + sway;
      }
      if (this.rescueBalloonsGroup) {
        this.rescueBalloonsGroup.position.copy(targetPos);
        this.rescueBalloonsGroup.rotation.z = Math.sin(this.elapsed * 6) * 0.07;
      }

      // Gently return any scattered tower bricks too!
      const brickT = Math.min(1, p * 1.4);
      this.towerBricks.forEach((tb) => {
        if (tb.rewindingFromPos && tb.rewindingFromRot) {
          tb.mesh.position.lerpVectors(tb.rewindingFromPos, tb.initPos, brickT);
          tb.mesh.rotation.set(
            tb.rewindingFromRot.x * (1 - brickT),
            tb.rewindingFromRot.y * (1 - brickT),
            tb.rewindingFromRot.z * (1 - brickT)
          );
        }
      });

      if (this.rescueProgress >= 1) {
        soundEngine.playBalloonPop();
        this.finishRewind();
        // Pop confetti right above Start where the balloons popped!
        this.spawnStarBurst(
          this.stage.carStart.x,
          this.stage.carStart.y + 2.8,
          [LEGO_COLORS.red, LEGO_COLORS.yellow, LEGO_COLORS.cyanGlow],
          14
        );
      }
    }

    if (this.runState === 'rewinding') {
      this.rewindProgress = Math.min(1, this.rewindProgress + dt * 1.8);
      const t = 1 - Math.pow(1 - this.rewindProgress, 3);

      if (this.carVisual) {
        this.carVisual.root.position.lerpVectors(
          this.rewindCarStartPos,
          new THREE.Vector3(this.stage.carStart.x, this.stage.carStart.y, 0),
          t
        );
        this.carVisual.root.rotation.z = this.rewindCarStartRot * (1 - t);
      }

      this.towerBricks.forEach((tb) => {
        if (tb.rewindingFromPos && tb.rewindingFromRot) {
          tb.mesh.position.lerpVectors(tb.rewindingFromPos, tb.initPos, t);
          tb.mesh.rotation.set(
            tb.rewindingFromRot.x * (1 - t),
            tb.rewindingFromRot.y * (1 - t),
            tb.rewindingFromRot.z * (1 - t)
          );
        }
      });

      if (this.rewindProgress >= 1) {
        this.finishRewind();
      }
    }

    // Dynamic NHK-PythagoraSwitch Camera Director!
    let targetPose: { pos: THREE.Vector3; look: THREE.Vector3 };
    if (this.runState === 'goal') {
      targetPose = this.computeCameraPose(this.stage.goal.x, this.stage.goal.y + 0.8, 'goal');
    } else if (this.runState === 'rescuing') {
      const rx = this.carVisual ? this.carVisual.root.position.x : this.stage.carStart.x;
      const ry = this.carVisual ? this.carVisual.root.position.y : this.stage.carStart.y;
      targetPose = this.computeCameraPose(rx, Math.max(0.6, ry * 0.65), 'run');
    } else if (this.runState === 'running') {
      if (this.focusPoint) {
        targetPose = this.computeCameraPose(this.focusPoint.x, this.focusPoint.y, 'contraption');
      } else {
        const carX =
          this.carVisual && Number.isFinite(this.carVisual.root.position.x)
            ? this.carVisual.root.position.x
            : this.stage.cameraCenter.x;
        const carY =
          this.carVisual && Number.isFinite(this.carVisual.root.position.y)
            ? THREE.MathUtils.clamp(this.carVisual.root.position.y, -0.5, 3.0)
            : this.stage.cameraCenter.y;
        targetPose = this.computeCameraPose(carX + 1.0, carY * 0.55 + 0.4, 'run');
      }
    } else {
      targetPose = this.computeCameraPose(this.editPanX, this.stage.cameraCenter.y, 'edit');
    }

    const lerpSpeed = this.runState === 'editing' ? 6.5 : 3.6;
    if (Number.isFinite(targetPose.pos.x) && Number.isFinite(targetPose.pos.y) && Number.isFinite(targetPose.pos.z)) {
      this.camera.position.lerp(targetPose.pos, Math.min(1, dt * lerpSpeed));
      this.cameraLookTarget.lerp(targetPose.look, Math.min(1, dt * lerpSpeed));
    }
    this.camera.lookAt(this.cameraLookTarget);
    this.emitHudTelemetry();
  }

  private loop = () => {
    this.animFrameId = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    if (this.runState === 'running' || this.runState === 'goal') {
      this.updateRunningPhysics(dt);
    }
    this.updateAnimations(dt);

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.clearStage();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
