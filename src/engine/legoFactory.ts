import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const LEGO_COLORS = {
  red: '#d91e18',
  darkRed: '#9e1310',
  yellow: '#f8be00',
  orange: '#f26508',
  blue: '#1064d6',
  skyBlue: '#3ea4ec',
  lightBlueWall: '#5cb5f2',
  green: '#169e38',
  lime: '#5bc236',
  purple: '#7a2ed9',
  white: '#f4f7fb',
  cream: '#ebd6a7',
  tan: '#c89b62',
  woodTan: '#b8864b',
  darkGray: '#263040',
  charcoal: '#171c26',
  silver: '#b8c4d4',
  gold: '#e6a30b',
  brown: '#85461e',
  cyanGlow: '#00c8ff'
} as const;

const materialCache = new Map<string, THREE.MeshPhysicalMaterial>();

/** Glossy ABS LEGO plastic material with subtle clearcoat specular reflections */
export function getPlasticMaterial(
  color: string,
  options?: {
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    transparent?: boolean;
    opacity?: number;
    emissive?: string;
    emissiveIntensity?: number;
  }
): THREE.MeshPhysicalMaterial {
  const key = JSON.stringify({ color, ...options });
  const existing = materialCache.get(key);
  if (existing) return existing;

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: options?.roughness ?? 0.22,
    metalness: options?.metalness ?? 0.02,
    clearcoat: options?.clearcoat ?? 0.72,
    clearcoatRoughness: 0.14,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    emissive: options?.emissive ? new THREE.Color(options.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: options?.emissiveIntensity ?? 0
  });
  materialCache.set(key, mat);
  return mat;
}

export function getRubberMaterial(): THREE.MeshStandardMaterial {
  const key = '__rubber__';
  const existing = materialCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#222730'),
    roughness: 0.78,
    metalness: 0.04,
    clearcoat: 0.08
  });
  materialCache.set(key, mat);
  return mat;
}

export function getChromeMaterial(): THREE.MeshPhysicalMaterial {
  const key = '__chrome__';
  const existing = materialCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e8eef5'),
    roughness: 0.08,
    metalness: 0.94,
    clearcoat: 0.9
  });
  materialCache.set(key, mat);
  return mat;
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    Math.min(window.innerWidth, window.innerHeight) <= 600
  );
}

/** Shared studio lighting & environment map matching Style A (LEGO Movie miniature diorama) */
export function setupLegoStudio(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const mobile = isMobileViewport();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  scene.background = new THREE.Color('#7ec8f8');

  // Balanced sky / warm wood bounce hemisphere light (keeps shadows rich, prevents washout!)
  const hemi = new THREE.HemisphereLight('#e6f4ff', '#d4a36a', 0.42);
  hemi.position.set(0, 20, 0);
  scene.add(hemi);

  // Warm sunny studio key light with crisp-soft miniature diorama shadows (auto-tuned for mobile GPU!)
  const keyLight = new THREE.DirectionalLight('#fff4de', 1.85);
  keyLight.position.set(11, 22, 13);
  keyLight.castShadow = true;
  const shadowSize = mobile ? 1024 : 2048;
  keyLight.shadow.mapSize.width = shadowSize;
  keyLight.shadow.mapSize.height = shadowSize;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 55;
  const d = 18;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  // Subtle cool fill light from left-front
  const fillLight = new THREE.DirectionalLight('#9ad4ff', 0.32);
  fillLight.position.set(-14, 7, 10);
  scene.add(fillLight);

  // Warm rim light from behind to accentuate glossy brick edges
  const rimLight = new THREE.DirectionalLight('#ffdca0', 0.48);
  rimLight.position.set(-4, 12, -12);
  scene.add(rimLight);
}

const STUD_RADIUS = 0.14;
const STUD_HEIGHT = 0.095;
const STUD_PITCH = 0.46;
const sharedStudGeo = new THREE.CylinderGeometry(STUD_RADIUS, STUD_RADIUS * 1.03, STUD_HEIGHT, 16);

/**
 * Create a glossy 3D LEGO brick with rounded beveled edges and molded top studs.
 */
export function createLegoBrick(
  w: number,
  h: number,
  d: number,
  color: string,
  options?: {
    studs?: boolean;
    studPitch?: number;
    transparent?: boolean;
    opacity?: number;
    emissive?: string;
    emissiveIntensity?: number;
    castShadow?: boolean;
  }
): THREE.Group {
  const group = new THREE.Group();
  const mat = getPlasticMaterial(color, {
    transparent: options?.transparent,
    opacity: options?.opacity,
    emissive: options?.emissive,
    emissiveIntensity: options?.emissiveIntensity
  });

  const bevel = Math.min(0.038, w * 0.12, h * 0.18, d * 0.12);
  const bodyGeo = new RoundedBoxGeometry(w, h, d, 3, bevel);
  const bodyMesh = new THREE.Mesh(bodyGeo, mat);
  bodyMesh.castShadow = options?.castShadow ?? true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const showStuds = options?.studs ?? true;
  if (showStuds) {
    const pitch = options?.studPitch ?? STUD_PITCH;
    const cols = Math.max(1, Math.floor((w - 0.06) / pitch));
    const rows = Math.max(1, Math.floor((d - 0.06) / pitch));
    const total = cols * rows;
    if (total <= 60) {
      const inst = new THREE.InstancedMesh(sharedStudGeo, mat, total);
      inst.castShadow = options?.castShadow ?? true;
      inst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      let idx = 0;
      const startX = -((cols - 1) * pitch) / 2;
      const startZ = -((rows - 1) * pitch) / 2;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          dummy.position.set(startX + c * pitch, h / 2 + STUD_HEIGHT / 2 - 0.008, startZ + r * pitch);
          dummy.updateMatrix();
          inst.setMatrixAt(idx++, dummy.matrix);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }
  }

  return group;
}

/**
 * Create the bright sky-blue studded LEGO playroom diorama environment (matching Style A art).
 */
export function createLegoPlayroom(scene: THREE.Scene, floorY = -3.8): THREE.Group {
  const room = new THREE.Group();

  // 1. Giant Sky-Blue LEGO Baseplate Floor (extra deep so tall/mobile viewports never see the edge)
  const floorW = 54;
  const floorD = 44;
  const baseMat = getPlasticMaterial(LEGO_COLORS.skyBlue, { roughness: 0.24, clearcoat: 0.68 });
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.5, floorD), baseMat);
  floorMesh.position.set(0, floorY - 0.25, 4);
  floorMesh.receiveShadow = true;
  room.add(floorMesh);

  // Instanced floor studs (hundreds of crisp LEGO studs in 1 draw call; skip stud castShadow for smooth 60fps on phones!)
  const studPitch = 0.64;
  const cols = 62;
  const rows = 44;
  const floorStudGeo = new THREE.CylinderGeometry(0.18, 0.19, 0.12, 10);
  const floorStuds = new THREE.InstancedMesh(floorStudGeo, baseMat, cols * rows);
  floorStuds.castShadow = false;
  floorStuds.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const sx = (c - (cols - 1) / 2) * studPitch;
      const sz = (r - (rows - 1) / 2) * studPitch + 4;
      dummy.position.set(sx, floorY + 0.045, sz);
      dummy.updateMatrix();
      floorStuds.setMatrixAt(idx++, dummy.matrix);
    }
  }
  floorStuds.instanceMatrix.needsUpdate = true;
  room.add(floorStuds);

  // 2. Tall Back Pastel Sky-Blue Brick Wall & Cozy Yellow Lower Trim
  const wallMat = getPlasticMaterial(LEGO_COLORS.lightBlueWall, { roughness: 0.34, clearcoat: 0.35 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(54, 26, 0.8), wallMat);
  backWall.position.set(0, floorY + 13, -7.2);
  backWall.receiveShadow = true;
  room.add(backWall);

  // Warm cream/yellow brick band along lower wall
  const trimMat = getPlasticMaterial('#fce59b', { roughness: 0.32, clearcoat: 0.35 });
  const trimWall = new THREE.Mesh(new THREE.BoxGeometry(54, 2.2, 0.9), trimMat);
  trimWall.position.set(0, floorY + 1.1, -7.12);
  trimWall.receiveShadow = true;
  room.add(trimWall);

  // 3. Cute Brick-Built White Clouds mounted on back wall
  const cloudPositions: [number, number, number][] = [
    [-8.5, floorY + 7.2, -6.65],
    [-2.0, floorY + 8.0, -6.65],
    [5.8, floorY + 7.4, -6.65],
    [11.5, floorY + 6.8, -6.65]
  ];
  cloudPositions.forEach(([cx, cy, cz]) => {
    const cloud = new THREE.Group();
    const c1 = createLegoBrick(2.1, 0.65, 0.35, LEGO_COLORS.white, { studs: false });
    const c2 = createLegoBrick(1.2, 0.55, 0.35, LEGO_COLORS.white, { studs: false });
    c2.position.set(0, 0.48, 0);
    cloud.add(c1, c2);
    cloud.position.set(cx, cy, cz);
    room.add(cloud);
  });

  // 4. Decorative LEGO Trees on Left & Back Right (from Style A!)
  const makeLegoTree = (x: number, z: number, scale = 1) => {
    const tree = new THREE.Group();
    const trunk = createLegoBrick(0.75, 2.2, 0.75, LEGO_COLORS.brown, { studs: false });
    trunk.position.y = 1.1;
    const crown1 = createLegoBrick(2.0, 0.95, 2.0, LEGO_COLORS.green, { studs: true });
    crown1.position.y = 2.6;
    const crown2 = createLegoBrick(1.3, 0.75, 1.3, LEGO_COLORS.lime, { studs: true });
    crown2.position.y = 3.45;
    tree.add(trunk, crown1, crown2);
    tree.position.set(x, floorY, z);
    tree.scale.setScalar(scale);
    return tree;
  };
  room.add(makeLegoTree(-11.8, -4.4, 1.05));
  room.add(makeLegoTree(5.2, -5.6, 0.82));

  // 5. Decorative Toy Box & Rainbow Brick Arch in Background
  const toyBox = new THREE.Group();
  const boxBody = createLegoBrick(2.8, 1.6, 1.8, LEGO_COLORS.yellow, { studs: false });
  boxBody.position.y = 0.8;
  const boxRim = createLegoBrick(3.0, 0.25, 2.0, LEGO_COLORS.blue, { studs: true });
  boxRim.position.y = 1.7;
  const loose1 = createLegoBrick(0.7, 0.5, 0.7, LEGO_COLORS.red, { studs: true });
  loose1.position.set(-0.5, 1.9, 0.1);
  loose1.rotation.set(0.2, 0.4, 0.15);
  const loose2 = createLegoBrick(0.7, 0.5, 0.7, LEGO_COLORS.green, { studs: true });
  loose2.position.set(0.4, 1.95, -0.1);
  loose2.rotation.set(-0.15, -0.3, 0.2);
  toyBox.add(boxBody, boxRim, loose1, loose2);
  toyBox.position.set(-7.6, floorY, -5.4);
  room.add(toyBox);

  // Rainbow Archway in background center
  const arch = new THREE.Group();
  const archColors = [LEGO_COLORS.red, LEGO_COLORS.orange, LEGO_COLORS.yellow, LEGO_COLORS.green];
  archColors.forEach((col, i) => {
    const leftP = createLegoBrick(0.7, 0.65, 0.7, col, { studs: false });
    leftP.position.set(-1.1, 0.325 + i * 0.65, 0);
    const rightP = createLegoBrick(0.7, 0.65, 0.7, col, { studs: false });
    rightP.position.set(1.1, 0.325 + i * 0.65, 0);
    arch.add(leftP, rightP);
  });
  const archTop = createLegoBrick(3.0, 0.7, 0.75, LEGO_COLORS.yellow, { studs: true });
  archTop.position.set(0, 2.95, 0);
  arch.add(archTop);
  arch.position.set(-1.8, floorY, -5.6);
  room.add(arch);

  // Small colorful loose bricks in foreground corners for diorama charm
  const fg1 = createLegoBrick(0.92, 0.55, 0.62, LEGO_COLORS.orange, { studs: true });
  fg1.position.set(-8.6, floorY + 0.275, 4.4);
  fg1.rotation.y = 0.38;
  room.add(fg1);

  const fg2 = createLegoBrick(0.95, 0.6, 0.95, LEGO_COLORS.red, { studs: true });
  fg2.position.set(-10.4, floorY + 0.3, 3.7);
  fg2.rotation.y = -0.22;
  const fg3 = createLegoBrick(0.95, 0.55, 0.95, LEGO_COLORS.yellow, { studs: true });
  fg3.position.set(-10.4, floorY + 0.87, 3.7);
  fg3.rotation.y = -0.22;
  room.add(fg2, fg3);

  const fg4 = createLegoBrick(0.92, 0.52, 0.58, LEGO_COLORS.lime, { studs: true });
  fg4.position.set(10.8, floorY + 0.26, 2.8);
  fg4.rotation.y = -0.5;
  room.add(fg4);

  scene.add(room);
  return room;
}
