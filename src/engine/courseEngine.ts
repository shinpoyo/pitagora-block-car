import * as THREE from 'three';
import Matter from 'matter-js';
import {
  BuilderToolType,
  CarConfig,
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
  snapAnimProgress: number;
  slotDominoes?: {
    mesh: THREE.Object3D;
    fallen: boolean;
    fallAngle: number;
  }[];
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

export interface CourseCallbacks {
  onRunStateChange: (state: CourseRunState) => void;
  onSlotsChange: (slots: Record<string, SlotPartType | null>) => void;
  onGoalReached: (stageId: number) => void;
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
  private goalKusudamaLeft: THREE.Object3D | null = null;
  private goalKusudamaRight: THREE.Object3D | null = null;
  private goalFlagMesh: THREE.Object3D | null = null;
  private goalReached = false;
  private goalCelebrationTime = 0;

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
    this.camera = new THREE.PerspectiveCamera(35, aspect, 0.5, 140);

    this.matterEngine = Matter.Engine.create({
      gravity: { x: 0, y: 1.55, scale: 0.001 }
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

  /** Friendly helper for 4-year-olds: tapping a part in non-sandbox stages with only 1 empty required slot auto-fills it */
  public quickSelectOrPlace(tool: BuilderToolType) {
    this.selectedTool = tool;
    if (this.runState !== 'editing' || tool === 'eraser') return;
    if (this.stage.isSandbox) return; // In sandbox, kids paint directly on the 12-slot board!

    const recommendedEmpty = this.slots.filter((s) => s.def.recommended && !s.placedPart);
    if (recommendedEmpty.length === 1) {
      this.placePartInSlot(recommendedEmpty[0], tool, true);
    }
  }

  /** Apply a full preset layout (used by Sandbox Random Dice button!) */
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

  /** Clear all buildable slots in Sandbox */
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
    this.callbacks.onRunStateChange(next);
  }

  private emitSlots() {
    const map: Record<string, SlotPartType | null> = {};
    this.slots.forEach((s) => {
      map[s.def.id] = s.placedPart;
    });
    this.callbacks.onSlotsChange(map);
  }

  private getResponsiveCameraZ(): number {
    const aspectFactor = Math.max(1.0, 1.62 / Math.max(0.55, this.camera.aspect));
    return (this.stage.cameraDistance - 1.0) * aspectFactor;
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
    this.carBody = null;
    this.carVisual = null;
    this.goalKusudamaLeft = null;
    this.goalKusudamaRight = null;
    this.goalFlagMesh = null;
    this.goalReached = false;
    this.goalCelebrationTime = 0;
  }

  private buildStage(stage: StageDefinition, savedSlots?: Record<string, SlotPartType | null>) {
    this.clearStage();
    this.setRunState('editing');
    this.rocketSoundPlayed = false;
    this.lastCrashSoundAt = -1;

    this.camera.position.set(
      stage.cameraCenter.x - 2.2,
      stage.cameraCenter.y + 8.0,
      this.getResponsiveCameraZ()
    );
    this.camera.lookAt(stage.cameraCenter.x + 0.3, stage.cameraCenter.y + 0.2, 0);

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
        friction: 0.06,
        restitution: 0.05,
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

    // 2. Buildable Snap-Grid Hologram Slots (1st Floor & 2nd Floor!)
    stage.slots.forEach((slotDef) => {
      const isUpper = (slotDef.row ?? 0) > 0;
      const holo = new THREE.Group();
      holo.position.set(slotDef.x, slotDef.y, 0);

      const ghostBrick = createLegoBrick(slotDef.width * 0.94, 0.44, 2.0, LEGO_COLORS.cyanGlow, {
        studs: !isUpper,
        studPitch: 0.5,
        transparent: true,
        opacity: isUpper ? 0.2 : 0.48,
        emissive: '#00bfff',
        emissiveIntensity: isUpper ? 0.35 : 0.75,
        castShadow: false
      });
      holo.add(ghostBrick);

      const holoEdgeMat = new THREE.LineBasicMaterial({
        color: isUpper ? '#38bdf8' : '#0077dd',
        transparent: true,
        opacity: isUpper ? 0.55 : 0.95
      });
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(slotDef.width * 0.96, 0.48, 2.06)),
        holoEdgeMat
      );
      holo.add(edges);

      if (slotDef.recommended) {
        const starGeo = new THREE.OctahedronGeometry(0.3, 0);
        const starMat = getPlasticMaterial(LEGO_COLORS.orange, {
          emissive: '#ffaa00',
          emissiveIntensity: 0.85
        });
        const star = new THREE.Mesh(starGeo, starMat);
        star.position.set(0, 0.9, 0);
        star.name = 'slotStar';
        holo.add(star);
      }

      // Generous raycast hitbox for effortless touch & click painting
      const hitH = isUpper ? 1.3 : 1.35;
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(slotDef.width, hitH, 2.5),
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

      // Populate saved or default pre-placed parts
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

      const base = createLegoBrick(0.95, 0.16, 1.1, LEGO_COLORS.darkGray, { studs: false });
      base.position.y = 0.08;
      swGroup.add(base);

      const cap = new THREE.Group();
      const capCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.42, 0.24, 20),
        getPlasticMaterial(sw.color)
      );
      capCyl.castShadow = true;
      cap.add(capCyl);
      cap.position.y = 0.28;
      swGroup.add(cap);
      this.stageRoot.add(swGroup);

      const pts = sw.cablePoints.map(([cx, cy]) => new THREE.Vector3(cx, cy, -0.75));
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const segLen = a.distanceTo(b);
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.085, segLen, 10),
          getPlasticMaterial(sw.color)
        );
        seg.position.copy(a).lerp(b, 0.5);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        this.stageRoot.add(seg);

        const joint = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), getPlasticMaterial(sw.color));
        joint.position.copy(a);
        this.stageRoot.add(joint);
      }

      const pulses: THREE.Mesh[] = [];
      for (let k = 0; k < 3; k++) {
        const pMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 12, 12),
          getPlasticMaterial('#fff066', { emissive: '#ffee33', emissiveIntensity: 1.4 })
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
        const domMesh = createLegoBrick(0.18, 1.08, 0.56, dominoColors[i % dominoColors.length], {
          studs: false
        });
        domMesh.position.y = 0.54;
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
        const ballStartY = row.y + 0.3;
        const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 24), getChromeMaterial());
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

    // 6. Fixed Stage Towers (if any)
    stage.towers.forEach((tw) => {
      this.spawnTowerBricks(tw.x, tw.baseY, tw.cols, tw.rows);
    });

    // 7. Fixed Stage Xylophone (if any)
    if (stage.xylophone) {
      this.spawnXylophoneKeys(stage.xylophone.x, stage.xylophone.y, stage.xylophone.keys, 0.39);
    }

    // 8. Checkered Flag Arch & Golden Kusudama Goal
    this.buildGoalArch(stage.goal.x, stage.goal.y);

    // 9. Build Player's Custom 3D LEGO Vehicle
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
    const hemiL = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 14, Math.PI / 2, Math.PI), kusuMat);
    hemiL.castShadow = true;
    leftHalf.add(hemiL);

    const rightHalf = new THREE.Group();
    rightHalf.position.set(0.2, 2.55, 0);
    const hemiR = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 14, -Math.PI / 2, Math.PI), kusuMat);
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
      friction: 0.012,
      frictionAir: 0.003,
      restitution: 0.14,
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

    // Remove slot-owned 3D tower bricks
    for (let i = this.towerBricks.length - 1; i >= 0; i--) {
      if (this.towerBricks[i].slotId === slot.def.id) {
        this.stageRoot.remove(this.towerBricks[i].mesh);
        this.towerBricks.splice(i, 1);
      }
    }
    // Remove slot-owned xylophone keys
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

  /** Place any of the 8 glossy 3D LEGO contraption parts into a grid slot! */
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
      // Smooth flush-aligned uphill LEGO ramp connecting Floor 0 -> Floor 1 (+SANDBOX_CELL_H)!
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
      // Smooth flush-aligned downhill LEGO roller-coaster slope connecting Floor 1 -> Floor 0!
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
    } else if (part === 'booster') {
      // Glowing Cyan Turbo Booster Track!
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
      // Road Deck + Smashable Colorful 3D LEGO Block Tower!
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
      // Musical Rainbow Xylophone Road!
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
      this.emitSlots();
    }
  }

  public launch() {
    soundEngine.unlock();
    if (this.runState === 'running' || this.runState === 'rewinding') return;
    if (this.runState === 'goal') {
      this.rewind();
      return;
    }
    if (!this.carBody) return;

    this.setRunState('running');
    soundEngine.playLaunch();

    // Hide empty slot holograms during launch so the 3D LEGO course looks clean like a movie!
    this.slots.forEach((s) => {
      if (!s.placedPart) s.hologramGroup.visible = false;
    });

    const startSpeed = this.carConfig.body === 'racer' || this.carConfig.body === 'shinkansen' ? 7.6 : 6.4;
    Matter.Body.setVelocity(this.carBody, { x: startSpeed, y: 0 });
    Matter.Body.setAngularVelocity(this.carBody, 0);

    if (this.carConfig.gadget === 'rocket' && this.carVisual?.flame) {
      this.carVisual.flame.visible = true;
      if (!this.rocketSoundPlayed) {
        this.rocketSoundPlayed = true;
        setTimeout(() => soundEngine.playRocket(), 220);
      }
    }
  }

  public rewind() {
    soundEngine.unlock();
    if (this.runState === 'editing' || this.runState === 'rewinding') return;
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
    }

    this.switches.forEach((sw) => {
      sw.triggered = false;
      sw.capMesh.position.y = 0.28;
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
      slot.slotDominoes?.forEach((sd) => {
        sd.fallen = false;
        sd.fallAngle = 0;
        sd.mesh.rotation.z = 0;
      });
    });

    this.xylophoneKeys.forEach((k) => {
      k.played = false;
      k.bounce = 0;
      k.mesh.position.y = k.baseY;
    });

    this.confetti.forEach((c) => this.stageRoot.remove(c.mesh));
    this.confetti = [];

    if (this.goalKusudamaLeft && this.goalKusudamaRight) {
      this.goalKusudamaLeft.position.set(0.2, 2.55, 0);
      this.goalKusudamaLeft.rotation.set(0, 0, 0);
      this.goalKusudamaRight.position.set(0.2, 2.55, 0);
      this.goalKusudamaRight.rotation.set(0, 0, 0);
    }

    this.goalReached = false;
    this.goalCelebrationTime = 0;
    this.rocketSoundPlayed = false;
    this.lastCrashSoundAt = -1;
    this.setRunState('editing');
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
    for (let i = 0; i < 42; i++) {
      const col = colors[i % colors.length];
      const geo = i % 3 === 0 ? new THREE.OctahedronGeometry(0.14, 0) : new THREE.BoxGeometry(0.22, 0.14, 0.22);
      const mesh = new THREE.Mesh(geo, getPlasticMaterial(col, { clearcoat: 0.9 }));
      mesh.position.set(gx + 0.2, gy + 2.5, (Math.random() - 0.5) * 0.6);
      this.stageRoot.add(mesh);
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6.5,
          2.2 + Math.random() * 4.2,
          (Math.random() - 0.5) * 5.2
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12
        ),
        life: 3.5
      });
    }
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
    // Tapping a slot that already has the SAME part toggles it off cleanly (great for kids!)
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
    if (this.runState !== 'editing') return;
    const slot = this.raycastSlot(e.clientX, e.clientY);
    if (slot) {
      this.isPainting = true;
      this.lastPaintedSlotId = slot.def.id;
      this.applyToolToSlot(slot, true);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.runState !== 'editing') {
      this.hoveredSlotId = null;
      return;
    }
    const slot = this.raycastSlot(e.clientX, e.clientY);
    this.hoveredSlotId = slot ? slot.def.id : null;
    this.renderer.domElement.style.cursor = slot ? 'pointer' : 'default';

    // Drag-paint across LEGO slots smoothly!
    if (this.isPainting && slot && slot.def.id !== this.lastPaintedSlotId) {
      this.lastPaintedSlotId = slot.def.id;
      this.applyToolToSlot(slot, false);
    }
  };

  private handlePointerUp = () => {
    this.isPainting = false;
    this.lastPaintedSlotId = null;
  };

  private handleResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.position.z = this.getResponsiveCameraZ();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private updateRunningPhysics(dt: number) {
    if (!this.carBody || !this.carVisual) return;

    const pos = fromPhy(this.carBody.position.x, this.carBody.position.y);
    const vel = this.carBody.velocity;

    if (!this.goalReached) {
      let targetSpeed = 6.2;
      if (this.carConfig.body === 'racer' || this.carConfig.body === 'shinkansen') targetSpeed = 7.4;
      if (this.carConfig.gadget === 'rocket') targetSpeed += 1.65;
      if (this.carConfig.wheel === 'crawler') targetSpeed += 0.4;

      if (vel.x < targetSpeed && pos.y > FLOOR_Y + 0.8) {
        // Extra uphill torque when climbing ramps to Floor 2!
        const uphillBoost = this.carBody.angle < -0.1 ? 0.048 : 0;
        const accel = (this.carConfig.gadget === 'rocket' ? 0.056 : 0.042) + uphillBoost;
        Matter.Body.applyForce(this.carBody, this.carBody.position, { x: accel, y: -uphillBoost * 0.45 });
      }

      if (this.carConfig.gadget === 'propeller' && vel.y > 0.6) {
        Matter.Body.applyForce(this.carBody, this.carBody.position, { x: 0.004, y: -0.016 });
      }

      const angle = this.carBody.angle;
      if (Math.abs(angle) > 0.42) {
        Matter.Body.setAngularVelocity(this.carBody, this.carBody.angularVelocity * 0.82 - angle * 0.055);
      }
    } else {
      Matter.Body.setVelocity(this.carBody, { x: vel.x * 0.9, y: vel.y });
    }

    const stepMs = Math.min(dt, 0.033) * 1000;
    if (stepMs > 16.66) {
      Matter.Engine.update(this.matterEngine, stepMs / 2);
      Matter.Engine.update(this.matterEngine, stepMs / 2);
    } else {
      Matter.Engine.update(this.matterEngine, stepMs);
    }

    const newPos = fromPhy(this.carBody.position.x, this.carBody.position.y);
    this.carVisual.root.position.set(newPos.x, newPos.y, 0);
    this.carVisual.root.rotation.z = -this.carBody.angle;

    const wheelSpin = this.carBody.velocity.x * dt * 1.9;
    this.carVisual.wheels.forEach((w) => {
      w.rotation.z -= wheelSpin;
    });

    this.carVisual.driverGroup.position.y =
      this.baseDriverY + Math.abs(Math.sin(this.elapsed * 14)) * 0.06;

    // 1. Check Red Switches
    this.switches.forEach((sw) => {
      if (!sw.triggered && Math.abs(newPos.x - sw.x) < 1.15 && Math.abs(newPos.y - sw.y) < 1.35) {
        sw.triggered = true;
        sw.capMesh.position.y = 0.16;
        soundEngine.playSwitch();
        this.dominoRows.forEach((row) => {
          if (row.triggerBySwitchId === sw.id) {
            row.triggered = true;
          }
        });
      }
      if (sw.triggered) {
        sw.pulseProgress += dt * 1.8;
        sw.cablePulses.forEach((p, idx) => {
          const t = (sw.pulseProgress - idx * 0.22) % 1.2;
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
          slot.springBounceTimer = 0.45;
          soundEngine.playSpring();
          const jumpY = this.carConfig.gadget === 'propeller' ? -8.8 : -8.1;
          const boostX = this.carConfig.gadget === 'rocket' ? 6.9 : 6.0;
          Matter.Body.setVelocity(this.carBody!, { x: Math.max(vel.x * 0.85, boostX), y: jumpY });
        }
        if (slot.springBounceTimer > 0) {
          slot.springBounceTimer = Math.max(0, slot.springBounceTimer - dt);
          if (slot.springPadMesh) {
            const p = slot.springBounceTimer / 0.45;
            slot.springPadMesh.position.y = 0.52 + Math.sin(p * Math.PI * 3) * 0.34 * p;
          }
        }
      }

      if (slot.placedPart === 'booster') {
        if (slot.boosterCooldown > 0) slot.boosterCooldown = Math.max(0, slot.boosterCooldown - dt);
        if (
          slot.boosterCooldown <= 0 &&
          Math.abs(newPos.x - slot.def.x) < slot.def.width * 0.48 &&
          Math.abs(newPos.y - (slot.def.y + 0.85)) < 1.1
        ) {
          slot.boosterCooldown = 0.5;
          soundEngine.playBoost();
          Matter.Body.setVelocity(this.carBody!, { x: Math.max(vel.x, 9.8), y: Math.min(vel.y, -0.4) });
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
            sd.fallAngle = Math.max(-1.35, sd.fallAngle - dt * 6.5);
            sd.mesh.rotation.z = sd.fallAngle;
          }
        });
      }
    });

    // 3. Upper Domino Chains & Rolling Steel Marbles
    this.dominoRows.forEach((row) => {
      if (!row.triggered) return;
      row.elapsed += dt;
      row.armPivot.rotation.z = Math.max(-0.95, -row.elapsed * 8.0);

      row.dominoes.forEach((d, idx) => {
        const triggerTime = 0.05 + idx * 0.055;
        if (row.elapsed >= triggerTime) {
          if (!d.soundPlayed) {
            d.soundPlayed = true;
            soundEngine.playDomino(idx);
          }
          d.fallen = true;
          const targetAngle = idx === row.dominoes.length - 1 ? -1.35 : -1.12;
          d.fallAngle = Math.max(targetAngle, d.fallAngle - dt * 8.5);
          d.mesh.rotation.z = d.fallAngle;
        }
      });

      if (row.ball && row.elapsed >= 0.05 + row.dominoes.length * 0.055) {
        row.ball.rolling = true;
      }
      if (row.ball && row.ball.rolling) {
        row.ball.progress = Math.min(1, row.ball.progress + dt * 2.2);
        const wps = row.ball.waypoints;
        if (row.ball.progress < 0.65) {
          const t = row.ball.progress / 0.65;
          row.ball.mesh.position.lerpVectors(wps[0], wps[1], t * t);
        } else {
          const t = (row.ball.progress - 0.65) / 0.35;
          row.ball.mesh.position.lerpVectors(wps[1], wps[2], t);
          if (!row.ball.bridgeTriggered && row.ball.opensDrawbridgeId) {
            row.ball.bridgeTriggered = true;
            const bridge = this.drawbridges.find((b) => b.id === row.ball!.opensDrawbridgeId);
            if (bridge) {
              bridge.opening = true;
              soundEngine.playSwitch();
            }
          }
        }
        row.ball.mesh.rotation.z -= dt * 10;
      }
    });

    // 4. Lower Drawbridges smoothly
    this.drawbridges.forEach((db) => {
      if (db.opening && db.currentAngle > db.openAngle) {
        db.currentAngle = Math.max(db.openAngle, db.currentAngle - dt * 5.8);
        this.syncDrawbridgePhysics(db);
      }
    });

    // 5. 3D Slapstick LEGO Tower Crashes (supports multiple user-placed towers!)
    const crashReach = this.carConfig.gadget === 'blade' ? 1.85 : 1.45;
    const powerMult = this.carConfig.gadget === 'blade' ? 1.45 : this.carConfig.wheel === 'crawler' ? 1.25 : 1.0;

    this.towerBricks.forEach((tb) => {
      if (!tb.scattered) {
        const dx = tb.mesh.position.x - newPos.x;
        const dy = tb.mesh.position.y - newPos.y;
        if (Math.abs(dx) < crashReach && Math.abs(dy) < 1.9) {
          if (this.elapsed - this.lastCrashSoundAt > 0.16) {
            this.lastCrashSoundAt = this.elapsed;
            soundEngine.playCrash();
          }
          const clusterX = tb.mesh.position.x;
          const clusterY = tb.mesh.position.y;
          this.towerBricks.forEach((b) => {
            if (!b.scattered && Math.abs(b.mesh.position.x - clusterX) < 1.45 && Math.abs(b.mesh.position.y - clusterY) < 2.2) {
              b.scattered = true;
              b.vel3D.set(
                (3.6 + Math.random() * 5.2) * powerMult,
                (3.2 + Math.random() * 4.8) * powerMult,
                (Math.random() - 0.5) * 6.8 * powerMult
              );
              b.angVel3D.set(
                (Math.random() - 0.5) * 12,
                (Math.random() - 0.5) * 12,
                (Math.random() - 0.5) * 14
              );
            }
          });
        }
      } else {
        tb.vel3D.y -= 16.5 * dt;
        tb.mesh.position.addScaledVector(tb.vel3D, dt);
        tb.mesh.rotation.x += tb.angVel3D.x * dt;
        tb.mesh.rotation.y += tb.angVel3D.y * dt;
        tb.mesh.rotation.z += tb.angVel3D.z * dt;
        if (tb.mesh.position.y < FLOOR_Y + 0.26) {
          tb.mesh.position.y = FLOOR_Y + 0.26;
          tb.vel3D.y = Math.abs(tb.vel3D.y) * 0.42;
          tb.vel3D.x *= 0.78;
          tb.vel3D.z *= 0.78;
          tb.angVel3D.multiplyScalar(0.75);
        }
      }
    });

    // 6. Rainbow Xylophone Musical Notes
    this.xylophoneKeys.forEach((k) => {
      if (!k.played && Math.abs(newPos.x - k.x) < 0.75 && Math.abs(newPos.y - k.y) < 1.35) {
        k.played = true;
        k.bounce = 1;
        soundEngine.playXylophone(k.index);
      }
      if (k.bounce > 0) {
        k.bounce = Math.max(0, k.bounce - dt * 4.5);
        k.mesh.position.y = k.baseY - Math.sin(k.bounce * Math.PI) * 0.14;
      }
    });

    // 7. Goal Detection & Kusudama Celebration
    if (!this.goalReached && newPos.x >= this.stage.goal.x - 0.7 && newPos.y > FLOOR_Y + 1.0) {
      this.goalReached = true;
      this.setRunState('goal');
      soundEngine.playGoalJingle();
      this.spawnGoalConfetti(this.stage.goal.x, this.stage.goal.y);
      this.callbacks.onGoalReached(this.stage.id);
    }

    // 8. Playful Floor Trampoline Bounce if car falls into a gap
    if (newPos.y < FLOOR_Y + 0.75 && !this.goalReached) {
      if (Math.abs(vel.y) > 2.2) {
        soundEngine.playSpring();
      }
      Matter.Body.setVelocity(this.carBody, { x: Math.max(vel.x * 0.92, 4.5), y: Math.min(vel.y, -4.5) });
    }
  }

  private updateAnimations(dt: number) {
    if (this.carVisual) {
      if (this.carVisual.propeller) {
        const spinSpeed = this.runState === 'running' ? 24 : 5;
        this.carVisual.propeller.rotation.y += dt * spinSpeed;
      }
      if (this.carVisual.flame && this.carVisual.flame.visible) {
        const s = 0.85 + Math.sin(this.elapsed * 38) * 0.28;
        this.carVisual.flame.scale.set(s, 0.9 + Math.cos(this.elapsed * 30) * 0.12, 0.9);
      }
      this.carVisual.sirens.forEach((sMesh, idx) => {
        const mat = sMesh.material as THREE.MeshPhysicalMaterial;
        mat.emissiveIntensity = Math.sin(this.elapsed * 12 + idx * Math.PI) > 0 ? 1.4 : 0.15;
      });
    }

    this.slots.forEach((slot) => {
      if (slot.hologramGroup.visible) {
        const isHovered = this.hoveredSlotId === slot.def.id;
        slot.holoEdgeMat.color.set(isHovered ? '#ffdd00' : (slot.def.row ?? 0) > 0 ? '#38bdf8' : '#0077dd');
        slot.holoEdgeMat.opacity = isHovered ? 1 : (slot.def.row ?? 0) > 0 ? 0.55 : 0.95;

        const star = slot.hologramGroup.getObjectByName('slotStar');
        if (star) {
          star.rotation.y += dt * 2.2;
          star.position.y = 0.9 + Math.sin(this.elapsed * 3.5) * 0.14;
        }
        const s = isHovered ? 1.05 : 1 + Math.sin(this.elapsed * 4) * 0.02;
        slot.hologramGroup.scale.set(s, s, s);
      }

      if (slot.boosterArrows) {
        slot.boosterArrows.forEach((arr, idx) => {
          const pulse = Math.sin(this.elapsed * 10 - idx * 1.4);
          arr.scale.setScalar(0.92 + Math.max(0, pulse) * 0.25);
        });
      }

      if (slot.snapAnimProgress < 1) {
        slot.snapAnimProgress = Math.min(1, slot.snapAnimProgress + dt * 5.2);
        const t = Math.max(0, slot.snapAnimProgress);
        const dropY = (1 - t) * (1 - t) * 2.0;
        const squash = t < 0.7 ? 1 : 1 + Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.12;
        slot.placedGroup.position.y = slot.def.y + dropY;
        slot.placedGroup.scale.set(squash, 2 - squash, squash);
      }
    });

    if (this.goalFlagMesh) {
      this.goalFlagMesh.rotation.y = Math.sin(this.elapsed * 3.4) * 0.18;
    }

    if (this.goalReached) {
      this.goalCelebrationTime += dt;
      const openT = Math.min(1, this.goalCelebrationTime * 3.5);
      if (this.goalKusudamaLeft && this.goalKusudamaRight) {
        this.goalKusudamaLeft.position.x = 0.2 - openT * 0.45;
        this.goalKusudamaLeft.rotation.z = openT * 0.65;
        this.goalKusudamaRight.position.x = 0.2 + openT * 0.45;
        this.goalKusudamaRight.rotation.z = -openT * 0.65;
      }
    }

    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.vel.y -= 8.5 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
      if (c.mesh.position.y < FLOOR_Y + 0.12) {
        c.mesh.position.y = FLOOR_Y + 0.12;
        c.vel.multiplyScalar(0.4);
      }
    }

    if (this.runState === 'rewinding') {
      this.rewindProgress = Math.min(1, this.rewindProgress + dt * 2.1);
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

    const carX =
      this.carVisual && Number.isFinite(this.carVisual.root.position.x)
        ? this.carVisual.root.position.x
        : this.stage.cameraCenter.x;
    const isFollowing = this.runState === 'running' || this.runState === 'goal';
    const desiredCamX =
      isFollowing && this.carVisual
        ? THREE.MathUtils.clamp(carX * 0.32 + this.stage.cameraCenter.x * 0.68 - 0.8, -3.5, 4.8)
        : this.stage.cameraCenter.x - 2.2;
    if (Number.isFinite(desiredCamX)) {
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, desiredCamX, dt * 3.0);
    }
    this.camera.lookAt(
      THREE.MathUtils.lerp(this.stage.cameraCenter.x + 0.3, desiredCamX + 1.8, 0.38),
      this.stage.cameraCenter.y + 0.2,
      0
    );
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
