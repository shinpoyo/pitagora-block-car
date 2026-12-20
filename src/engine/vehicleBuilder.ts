import * as THREE from 'three';
import { CarConfig, DriverType, GadgetType, WheelType } from '../types/game';
import { createLegoBrick, getChromeMaterial, getPlasticMaterial, getRubberMaterial, LEGO_COLORS } from './legoFactory';

export interface VehicleVisualHandle {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  propeller?: THREE.Object3D;
  flame?: THREE.Object3D;
  bladePivot?: THREE.Group;
  ladderPivot?: THREE.Group;
  ladderExt?: THREE.Object3D;
  dumpBedPivot?: THREE.Group;
  dumpCargoMeshes?: THREE.Object3D[];
  sirens: THREE.Mesh[];
  driverGroup: THREE.Group;
  gadgetGroup: THREE.Group;
}

/** Build a chunky LEGO tire with glossy hubcap */
function createWheelMesh(radius: number, width: number, hubColor: string): THREE.Group {
  const wheel = new THREE.Group();
  const rubber = getRubberMaterial();
  const hubMat = getPlasticMaterial(hubColor, { roughness: 0.2, clearcoat: 0.7 });

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, rubber);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Outer tread bumps so wheel rotation is visibly exciting!
  const bumpCount = 8;
  const bumpGeo = new THREE.BoxGeometry(radius * 0.24, radius * 0.24, width * 0.96);
  for (let i = 0; i < bumpCount; i++) {
    const a = (i / bumpCount) * Math.PI * 2;
    const bump = new THREE.Mesh(bumpGeo, rubber);
    bump.position.set(Math.cos(a) * (radius - 0.02), Math.sin(a) * (radius - 0.02), 0);
    bump.rotation.z = a;
    wheel.add(bump);
  }

  const hubGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.04, 18);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, hubMat);
  wheel.add(hub);

  const boltGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.09, 12);
  boltGeo.rotateX(Math.PI / 2);
  const bolt = new THREE.Mesh(boltGeo, getChromeMaterial());
  wheel.add(bolt);

  return wheel;
}

/** Build adorable LEGO mini-figure style driver heads & torsos */
function buildDriver(driver: DriverType): THREE.Group {
  const g = new THREE.Group();

  if (driver === 'dino') {
    // Cute green LEGO T-Rex!
    const torso = createLegoBrick(0.46, 0.36, 0.42, LEGO_COLORS.green, { studs: false });
    torso.position.set(0, 0.18, 0);
    const head = createLegoBrick(0.62, 0.42, 0.46, LEGO_COLORS.green, { studs: true, studPitch: 0.28 });
    head.position.set(0.08, 0.56, 0);
    // Cute yellow crest stud
    const crest = createLegoBrick(0.24, 0.14, 0.18, LEGO_COLORS.yellow, { studs: false });
    crest.position.set(-0.08, 0.82, 0);
    // White shiny eyes (both sides)
    const eyeMat = getPlasticMaterial(LEGO_COLORS.white);
    const pupilMat = getPlasticMaterial(LEGO_COLORS.charcoal);
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), eyeMat);
      eye.position.set(0.2, 0.64, side * 0.21);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), pupilMat);
      pupil.position.set(0.25, 0.64, side * 0.24);
      g.add(eye, pupil);
    });
    // Smiling white LEGO teeth stripe
    const teeth = createLegoBrick(0.3, 0.08, 0.47, LEGO_COLORS.white, { studs: false });
    teeth.position.set(0.22, 0.44, 0);
    g.add(torso, head, crest, teeth);
  } else if (driver === 'bear') {
    // Adorable brown LEGO Teddy Bear!
    const torso = createLegoBrick(0.46, 0.36, 0.42, LEGO_COLORS.blue, { studs: false });
    torso.position.set(0, 0.18, 0);
    const head = createLegoBrick(0.5, 0.44, 0.46, LEGO_COLORS.brown, { studs: false });
    head.position.set(0, 0.56, 0);
    const earGeo = new THREE.SphereGeometry(0.12, 12, 12);
    const brownMat = getPlasticMaterial(LEGO_COLORS.brown);
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(earGeo, brownMat);
      ear.position.set(-0.04, 0.8, s * 0.19);
      g.add(ear);
    });
    const snout = createLegoBrick(0.18, 0.18, 0.24, LEGO_COLORS.cream, { studs: false });
    snout.position.set(0.24, 0.5, 0);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), getPlasticMaterial(LEGO_COLORS.charcoal));
    nose.position.set(0.34, 0.54, 0);
    const pupilMat = getPlasticMaterial(LEGO_COLORS.charcoal);
    [-1, 1].forEach((s) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), pupilMat);
      eye.position.set(0.25, 0.64, s * 0.12);
      g.add(eye);
    });
    g.add(torso, head, snout, nose);
  } else if (driver === 'robot') {
    // Sleek white-and-cyan LEGO Robot!
    const torso = createLegoBrick(0.48, 0.38, 0.44, LEGO_COLORS.white, { studs: false });
    torso.position.set(0, 0.19, 0);
    const chest = createLegoBrick(0.12, 0.18, 0.24, LEGO_COLORS.blue, { studs: false });
    chest.position.set(0.22, 0.22, 0);
    const head = createLegoBrick(0.48, 0.42, 0.46, LEGO_COLORS.white, { studs: false });
    head.position.set(0, 0.58, 0);
    const visor = createLegoBrick(0.12, 0.16, 0.36, LEGO_COLORS.charcoal, { studs: false });
    visor.position.set(0.22, 0.61, 0);
    const eyeGlow = getPlasticMaterial(LEGO_COLORS.cyanGlow, {
      emissive: LEGO_COLORS.cyanGlow,
      emissiveIntensity: 0.9
    });
    [-1, 1].forEach((s) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), eyeGlow);
      eye.position.set(0.28, 0.61, s * 0.09);
      g.add(eye);
    });
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), getChromeMaterial());
    stalk.position.set(0, 0.88, 0);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), getPlasticMaterial(LEGO_COLORS.red));
    tip.position.set(0, 1.0, 0);
    g.add(torso, chest, head, visor, stalk, tip);
  } else if (driver === 'panda') {
    // Adorable black-and-white LEGO Panda!
    const torso = createLegoBrick(0.46, 0.36, 0.42, LEGO_COLORS.charcoal, { studs: false });
    torso.position.set(0, 0.18, 0);
    const belly = createLegoBrick(0.14, 0.24, 0.26, LEGO_COLORS.white, { studs: false });
    belly.position.set(0.2, 0.18, 0);
    const head = createLegoBrick(0.52, 0.44, 0.48, LEGO_COLORS.white, { studs: false });
    head.position.set(0, 0.56, 0);
    const blackMat = getPlasticMaterial(LEGO_COLORS.charcoal);
    const whiteMat = getPlasticMaterial(LEGO_COLORS.white);
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), blackMat);
      ear.position.set(-0.04, 0.82, s * 0.2);
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), blackMat);
      patch.position.set(0.24, 0.61, s * 0.12);
      const eyeDot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), whiteMat);
      eyeDot.position.set(0.31, 0.63, s * 0.12);
      g.add(ear, patch, eyeDot);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), blackMat);
    nose.position.set(0.29, 0.5, 0);
    g.add(torso, belly, head, nose);
  } else if (driver === 'bunny') {
    // Cute white & pink LEGO Bunny with tall ears!
    const torso = createLegoBrick(0.46, 0.36, 0.42, '#ff69b4', { studs: false });
    torso.position.set(0, 0.18, 0);
    const head = createLegoBrick(0.48, 0.42, 0.46, LEGO_COLORS.white, { studs: false });
    head.position.set(0, 0.55, 0);
    const pupilMat = getPlasticMaterial(LEGO_COLORS.charcoal);
    const pinkMat = getPlasticMaterial('#ff7ab8');
    [-1, 1].forEach((s) => {
      const ear = createLegoBrick(0.14, 0.48, 0.14, LEGO_COLORS.white, { studs: false });
      ear.position.set(-0.04, 0.96, s * 0.14);
      ear.rotation.x = s * 0.12;
      const innerEar = createLegoBrick(0.06, 0.34, 0.08, '#ff7ab8', { studs: false });
      innerEar.position.set(0.05, 0.94, s * 0.14);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), pupilMat);
      eye.position.set(0.24, 0.6, s * 0.12);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), pinkMat);
      cheek.position.set(0.24, 0.5, s * 0.18);
      g.add(ear, innerEar, eye, cheek);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), pinkMat);
    nose.position.set(0.26, 0.52, 0);
    g.add(torso, head, nose);
  } else if (driver === 'giraffe') {
    // Cheerful yellow & orange spotted LEGO Giraffe!
    const torso = createLegoBrick(0.44, 0.46, 0.4, LEGO_COLORS.yellow, { studs: false });
    torso.position.set(0, 0.23, 0);
    const spot1 = createLegoBrick(0.14, 0.14, 0.42, LEGO_COLORS.orange, { studs: false });
    spot1.position.set(0.05, 0.24, 0);
    const head = createLegoBrick(0.54, 0.38, 0.42, LEGO_COLORS.yellow, { studs: false });
    head.position.set(0.08, 0.65, 0);
    const snout = createLegoBrick(0.22, 0.2, 0.32, LEGO_COLORS.cream, { studs: false });
    snout.position.set(0.36, 0.58, 0);
    const brownMat = getPlasticMaterial(LEGO_COLORS.brown);
    const pupilMat = getPlasticMaterial(LEGO_COLORS.charcoal);
    [-1, 1].forEach((s) => {
      const horn = createLegoBrick(0.08, 0.24, 0.08, LEGO_COLORS.orange, { studs: false });
      horn.position.set(-0.04, 0.94, s * 0.11);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), brownMat);
      tip.position.set(-0.04, 1.08, s * 0.11);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), pupilMat);
      eye.position.set(0.28, 0.72, s * 0.16);
      g.add(horn, tip, eye);
    });
    g.add(torso, spot1, head, snout);
  } else {
    // Classic yellow LEGO Hero / Firefighter!
    const torso = createLegoBrick(0.46, 0.38, 0.44, LEGO_COLORS.red, { studs: false });
    torso.position.set(0, 0.19, 0);
    const headMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.36, 18),
      getPlasticMaterial(LEGO_COLORS.yellow)
    );
    headMesh.position.set(0, 0.55, 0);
    headMesh.castShadow = true;
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      getPlasticMaterial(LEGO_COLORS.red)
    );
    helmet.position.set(0, 0.64, 0);
    const brim = createLegoBrick(0.56, 0.07, 0.52, LEGO_COLORS.red, { studs: false });
    brim.position.set(-0.02, 0.66, 0);
    const badge = createLegoBrick(0.06, 0.12, 0.12, LEGO_COLORS.gold, { studs: false });
    badge.position.set(0.24, 0.73, 0);
    const pupilMat = getPlasticMaterial(LEGO_COLORS.charcoal);
    [-1, 1].forEach((s) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), pupilMat);
      eye.position.set(0.21, 0.56, s * 0.08);
      g.add(eye);
    });
    g.add(torso, headMesh, helmet, brim, badge);
  }

  return g;
}

/** Build swappable LEGO gadgets (Rocket, Bulldozer Blade, Fire Ladder, Propeller) */
function buildGadget(gadget: GadgetType): {
  group: THREE.Group;
  propeller?: THREE.Object3D;
  flame?: THREE.Object3D;
  bladePivot?: THREE.Group;
  ladderPivot?: THREE.Group;
  ladderExt?: THREE.Object3D;
} {
  const group = new THREE.Group();
  let propeller: THREE.Object3D | undefined;
  let flame: THREE.Object3D | undefined;
  let bladePivot: THREE.Group | undefined;
  let ladderPivot: THREE.Group | undefined;
  let ladderExt: THREE.Object3D | undefined;

  if (gadget === 'rocket') {
    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(-1.38, 0.52, 0);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.78, 18),
      getPlasticMaterial(LEGO_COLORS.orange)
    );
    body.rotation.z = Math.PI / 2;
    body.castShadow = true;
    nozzleGroup.add(body);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 0.16, 18),
      getChromeMaterial()
    );
    ring.rotation.z = Math.PI / 2;
    ring.position.x = 0.2;
    nozzleGroup.add(ring);

    const finTop = createLegoBrick(0.32, 0.24, 0.08, LEGO_COLORS.red, { studs: false });
    finTop.position.set(-0.14, 0.26, 0);
    const finBot = createLegoBrick(0.32, 0.24, 0.08, LEGO_COLORS.red, { studs: false });
    finBot.position.set(-0.14, -0.26, 0);
    nozzleGroup.add(finTop, finBot);

    // Translucent glossy LEGO flame cone!
    const flameGroup = new THREE.Group();
    flameGroup.position.set(-0.44, 0, 0);
    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.85, 12),
      getPlasticMaterial(LEGO_COLORS.orange, {
        transparent: true,
        opacity: 0.86,
        emissive: '#ff6600',
        emissiveIntensity: 0.7
      })
    );
    outerFlame.rotation.z = Math.PI / 2;
    outerFlame.position.x = -0.35;
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.55, 10),
      getPlasticMaterial(LEGO_COLORS.yellow, {
        transparent: true,
        opacity: 0.92,
        emissive: '#ffee33',
        emissiveIntensity: 0.85
      })
    );
    innerFlame.rotation.z = Math.PI / 2;
    innerFlame.position.x = -0.22;
    flameGroup.add(outerFlame, innerFlame);
    nozzleGroup.add(flameGroup);

    flame = flameGroup;
    group.add(nozzleGroup);
  } else if (gadget === 'blade') {
    const pivot = new THREE.Group();
    pivot.position.set(1.12, 0.14, 0);

    // Twin hydraulic arms extending forward from pivot
    [-0.45, 0.45].forEach((z) => {
      const arm = createLegoBrick(0.55, 0.16, 0.16, LEGO_COLORS.darkGray, { studs: false });
      arm.position.set(0.12, -0.02, z);
      pivot.add(arm);
    });

    // Big curved yellow bulldozer scoop
    const back = createLegoBrick(0.18, 0.68, 1.56, LEGO_COLORS.yellow, { studs: false });
    back.position.set(0.36, 0.04, 0);
    back.rotation.z = -0.22;
    const lip = createLegoBrick(0.32, 0.14, 1.58, LEGO_COLORS.orange, { studs: false });
    lip.position.set(0.5, -0.28, 0);
    const topLip = createLegoBrick(0.24, 0.12, 1.56, LEGO_COLORS.yellow, { studs: true, studPitch: 0.36 });
    topLip.position.set(0.28, 0.38, 0);
    pivot.add(back, lip, topLip);
    bladePivot = pivot;
    group.add(pivot);
  } else if (gadget === 'ladder') {
    const basePivot = createLegoBrick(0.45, 0.22, 0.56, LEGO_COLORS.darkGray, { studs: false });
    basePivot.position.set(-0.8, 1.1, 0);
    group.add(basePivot);

    const pivot = new THREE.Group();
    pivot.position.set(-0.8, 1.18, 0);
    pivot.rotation.z = 0.16;

    [-0.24, 0.24].forEach((z) => {
      const rail = createLegoBrick(1.95, 0.12, 0.1, LEGO_COLORS.white, { studs: false });
      rail.position.set(0.75, 0, z);
      pivot.add(rail);
    });
    for (let i = 0; i < 6; i++) {
      const rung = createLegoBrick(0.09, 0.08, 0.48, LEGO_COLORS.silver, { studs: false });
      rung.position.set(-0.08 + i * 0.33, 0, 0);
      pivot.add(rung);
    }

    // Telescoping inner ladder extension!
    const ext = new THREE.Group();
    ext.position.set(0.15, 0.06, 0);
    [-0.16, 0.16].forEach((z) => {
      const eRail = createLegoBrick(1.35, 0.09, 0.07, LEGO_COLORS.silver, { studs: false });
      eRail.position.set(0.55, 0, z);
      ext.add(eRail);
    });
    for (let i = 0; i < 4; i++) {
      const eRung = createLegoBrick(0.07, 0.06, 0.34, LEGO_COLORS.yellow, { studs: false });
      eRung.position.set(0.05 + i * 0.32, 0, 0);
      ext.add(eRung);
    }
    pivot.add(ext);

    ladderPivot = pivot;
    ladderExt = ext;
    group.add(pivot);
  } else if (gadget === 'propeller') {
    const mount = new THREE.Group();
    mount.position.set(-0.1, 1.18, 0);
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 0.48, 14),
      getPlasticMaterial(LEGO_COLORS.darkGray)
    );
    mast.position.y = 0.18;
    mount.add(mast);

    const rotor = new THREE.Group();
    rotor.position.y = 0.44;
    const blade1 = createLegoBrick(2.1, 0.07, 0.24, LEGO_COLORS.blue, { studs: false });
    const blade2 = createLegoBrick(0.24, 0.07, 2.1, LEGO_COLORS.blue, { studs: false });
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.14, 16),
      getPlasticMaterial(LEGO_COLORS.yellow)
    );
    cap.position.y = 0.04;
    rotor.add(blade1, blade2, cap);
    mount.add(rotor);

    propeller = rotor;
    group.add(mount);
  }

  return { group, propeller, flame, bladePivot, ladderPivot, ladderExt };
}

/**
 * Assemble a complete 3D glossy LEGO vehicle from CarConfig.
 * Local origin (0,0,0) sits at chassis center; bottom of normal tires is around y = -0.58.
 */
export function buildLegoVehicle(config: CarConfig): VehicleVisualHandle {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const sirens: THREE.Mesh[] = [];
  let dumpBedPivot: THREE.Group | undefined;
  let dumpCargoMeshes: THREE.Object3D[] | undefined;

  // 1. Chassis & Body by Vehicle Type
  const bodyGroup = new THREE.Group();
  let driverPos = new THREE.Vector3(0.28, 0.55, 0);

  if (config.body === 'fire') {
    // Red LEGO Fire Truck (open-top cab so driver peeks out cleanly with zero clipping!)
    const base = createLegoBrick(2.5, 0.36, 1.32, LEGO_COLORS.darkGray, { studs: false });
    base.position.set(0, -0.04, 0);
    const mainRed = createLegoBrick(2.38, 0.54, 1.28, LEGO_COLORS.red, { studs: true, studPitch: 0.42 });
    mainRed.position.set(-0.02, 0.4, 0);
    const stripe = createLegoBrick(2.41, 0.14, 1.3, LEGO_COLORS.white, { studs: false });
    stripe.position.set(-0.02, 0.3, 0);
    const rearDeck = createLegoBrick(1.18, 0.38, 1.24, LEGO_COLORS.red, { studs: true, studPitch: 0.42 });
    rearDeck.position.set(-0.6, 0.86, 0);
    // Angled translucent windshield in front of open driver seat
    const windshield = createLegoBrick(0.14, 0.44, 1.12, '#9ce4ff', {
      studs: false,
      transparent: true,
      opacity: 0.62
    });
    windshield.position.set(1.04, 0.84, 0);
    windshield.rotation.z = 0.2;
    // Sleek front lightbar frame above windshield (does not block driver!)
    const lightBar = createLegoBrick(0.22, 0.12, 1.22, LEGO_COLORS.red, { studs: false });
    lightBar.position.set(0.95, 1.08, 0);

    // Chrome Grille & Headlights
    const grille = createLegoBrick(0.12, 0.32, 0.72, LEGO_COLORS.silver, { studs: false });
    grille.position.set(1.2, 0.24, 0);
    [-0.44, 0.44].forEach((z) => {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.14, 0.18),
        getPlasticMaterial(LEGO_COLORS.yellow, { emissive: '#ffe855', emissiveIntensity: 0.6 })
      );
      lamp.position.set(1.22, 0.25, z);
      bodyGroup.add(lamp);
    });

    // Red & Blue siren bricks mounted on front lightbar (cloned materials so flashing stays isolated!)
    const s1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.26),
      getPlasticMaterial(LEGO_COLORS.blue, { emissive: '#2288ff', emissiveIntensity: 0.8 }).clone()
    );
    s1.position.set(0.95, 1.21, 0.34);
    const s2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.26),
      getPlasticMaterial(LEGO_COLORS.red, { emissive: '#ff2222', emissiveIntensity: 0.8 }).clone()
    );
    s2.position.set(0.95, 1.21, -0.34);
    sirens.push(s1, s2);

    bodyGroup.add(base, mainRed, stripe, rearDeck, windshield, lightBar, grille, s1, s2);
    driverPos.set(0.42, 0.62, 0);
  } else if (config.body === 'police') {
    // Black & White LEGO Police Cruiser (open cockpit behind lightbar!)
    const lower = createLegoBrick(2.48, 0.44, 1.28, LEGO_COLORS.charcoal, { studs: true, studPitch: 0.44 });
    lower.position.set(0, 0.12, 0);
    const doorWhite = createLegoBrick(1.25, 0.46, 1.3, LEGO_COLORS.white, { studs: false });
    doorWhite.position.set(0.02, 0.14, 0);
    const rearTrunk = createLegoBrick(0.7, 0.28, 1.18, LEGO_COLORS.charcoal, { studs: true, studPitch: 0.4 });
    rearTrunk.position.set(-0.84, 0.46, 0);
    const glass = createLegoBrick(0.12, 0.4, 1.06, '#8fd8ff', {
      studs: false,
      transparent: true,
      opacity: 0.62
    });
    glass.position.set(0.62, 0.54, 0);
    glass.rotation.z = 0.32;
    const rollBar = createLegoBrick(0.22, 0.1, 1.16, LEGO_COLORS.white, { studs: false });
    rollBar.position.set(0.52, 0.76, 0);

    const sRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.17, 0.32),
      getPlasticMaterial(LEGO_COLORS.red, { emissive: '#ff2222', emissiveIntensity: 0.9 }).clone()
    );
    sRed.position.set(0.52, 0.89, 0.24);
    const sBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.17, 0.32),
      getPlasticMaterial(LEGO_COLORS.blue, { emissive: '#1e88ff', emissiveIntensity: 0.9 }).clone()
    );
    sBlue.position.set(0.52, 0.89, -0.24);
    sirens.push(sRed, sBlue);

    [-0.42, 0.42].forEach((z) => {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.13, 0.2),
        getPlasticMaterial(LEGO_COLORS.yellow, { emissive: '#ffee66', emissiveIntensity: 0.6 })
      );
      lamp.position.set(1.25, 0.16, z);
      bodyGroup.add(lamp);
    });

    bodyGroup.add(lower, doorWhite, rearTrunk, glass, rollBar, sRed, sBlue);
    driverPos.set(-0.02, 0.36, 0);
  } else if (config.body === 'racer') {
    // Sleek Cobalt-Blue LEGO Sports / Racing Car
    const floor = createLegoBrick(2.6, 0.34, 1.32, LEGO_COLORS.blue, { studs: true, studPitch: 0.44 });
    floor.position.set(0, 0.04, 0);
    const hood = createLegoBrick(1.1, 0.26, 1.24, LEGO_COLORS.blue, { studs: true, studPitch: 0.42 });
    hood.position.set(0.68, 0.3, 0);
    hood.rotation.z = -0.14;
    const stripe = createLegoBrick(2.45, 0.08, 0.34, LEGO_COLORS.yellow, { studs: false });
    stripe.position.set(0.04, 0.35, 0);
    const spoilerStalkL = createLegoBrick(0.18, 0.44, 0.12, LEGO_COLORS.blue, { studs: false });
    spoilerStalkL.position.set(-1.12, 0.42, 0.44);
    const spoilerStalkR = createLegoBrick(0.18, 0.44, 0.12, LEGO_COLORS.blue, { studs: false });
    spoilerStalkR.position.set(-1.12, 0.42, -0.44);
    const wing = createLegoBrick(0.36, 0.11, 1.36, LEGO_COLORS.yellow, { studs: true, studPitch: 0.42 });
    wing.position.set(-1.18, 0.66, 0);
    wing.rotation.z = 0.14;
    const windshield = createLegoBrick(0.12, 0.34, 1.02, '#a7e8ff', {
      studs: false,
      transparent: true,
      opacity: 0.68
    });
    windshield.position.set(0.45, 0.46, 0);
    windshield.rotation.z = 0.56;

    bodyGroup.add(floor, hood, stripe, spoilerStalkL, spoilerStalkR, wing, windshield);
    driverPos.set(-0.12, 0.22, 0);
  } else if (config.body === 'shinkansen') {
    // Iconic White & Blue LEGO Shinkansen Bullet Train with open observation seat!
    const base = createLegoBrick(2.85, 0.26, 1.26, LEGO_COLORS.darkGray, { studs: false });
    base.position.set(0, -0.06, 0);
    const rearCar = createLegoBrick(1.42, 0.72, 1.22, LEGO_COLORS.white, { studs: true, studPitch: 0.44 });
    rearCar.position.set(-0.68, 0.42, 0);
    const frontDeck = createLegoBrick(0.78, 0.42, 1.2, LEGO_COLORS.white, { studs: false });
    frontDeck.position.set(0.42, 0.27, 0);
    // Streamlined sloped nose
    const nose = createLegoBrick(0.95, 0.44, 1.16, LEGO_COLORS.white, { studs: false });
    nose.position.set(1.06, 0.24, 0);
    nose.rotation.z = -0.36;
    const noseTip = createLegoBrick(0.44, 0.24, 1.12, LEGO_COLORS.white, { studs: false });
    noseTip.position.set(1.36, 0.08, 0);
    // Iconic Blue Side Stripes
    const stripe = createLegoBrick(2.75, 0.16, 1.25, LEGO_COLORS.blue, { studs: false });
    stripe.position.set(0.02, 0.26, 0);
    // Passenger Windows on rear section
    [-1.08, -0.62, -0.18].forEach((wx) => {
      const win = createLegoBrick(0.32, 0.24, 1.25, '#2b3e58', { studs: false });
      win.position.set(wx, 0.54, 0);
      bodyGroup.add(win);
    });
    const cabGlass = createLegoBrick(0.38, 0.24, 0.96, '#8fd8ff', {
      studs: false,
      transparent: true,
      opacity: 0.65
    });
    cabGlass.position.set(0.92, 0.52, 0);
    cabGlass.rotation.z = -0.42;
    // Pantograph on rear roof
    const panto = createLegoBrick(0.55, 0.08, 0.62, LEGO_COLORS.silver, { studs: false });
    panto.position.set(-0.78, 1.04, 0);
    const pArm = createLegoBrick(0.42, 0.07, 0.07, LEGO_COLORS.darkGray, { studs: false });
    pArm.position.set(-0.78, 0.9, 0);
    pArm.rotation.z = 0.55;

    bodyGroup.add(base, rearCar, frontDeck, nose, noseTip, stripe, cabGlass, panto, pArm);
    driverPos.set(0.42, 0.46, 0);
  } else {
    // Yellow LEGO Dump Truck with open cab + colorful brick cargo!
    const base = createLegoBrick(2.45, 0.32, 1.32, LEGO_COLORS.darkGray, { studs: false });
    base.position.set(0, -0.05, 0);
    const cabLower = createLegoBrick(0.95, 0.46, 1.22, LEGO_COLORS.yellow, { studs: true, studPitch: 0.4 });
    cabLower.position.set(0.68, 0.34, 0);
    const cabGlass = createLegoBrick(0.12, 0.42, 1.04, '#9ee4ff', {
      studs: false,
      transparent: true,
      opacity: 0.65
    });
    cabGlass.position.set(1.12, 0.74, 0);
    // Articulated Dump Bed hinged at the rear so it tilts up and spills bricks!
    const bedPivot = new THREE.Group();
    bedPivot.position.set(-1.18, 0.2, 0);
    const bed = createLegoBrick(1.38, 0.56, 1.32, LEGO_COLORS.orange, { studs: true, studPitch: 0.42 });
    bed.position.set(0.62, 0.24, 0);
    bed.rotation.z = 0.08;
    // Colorful loose LEGO blocks sitting in the dump bed!
    const cargo1 = createLegoBrick(0.46, 0.32, 0.46, LEGO_COLORS.red, { studs: true, studPitch: 0.24 });
    cargo1.position.set(0.4, 0.65, 0.22);
    cargo1.rotation.set(0.18, 0.3, -0.1);
    const cargo2 = createLegoBrick(0.46, 0.32, 0.46, LEGO_COLORS.blue, { studs: true, studPitch: 0.24 });
    cargo2.position.set(0.84, 0.66, -0.2);
    cargo2.rotation.set(-0.1, -0.4, 0.22);
    const cargo3 = createLegoBrick(0.44, 0.3, 0.44, LEGO_COLORS.green, { studs: true, studPitch: 0.24 });
    cargo3.position.set(0.62, 0.74, 0.02);
    cargo3.rotation.set(0.25, 0.15, 0.15);

    bedPivot.add(bed, cargo1, cargo2, cargo3);
    dumpBedPivot = bedPivot;
    dumpCargoMeshes = [cargo1, cargo2, cargo3];

    bodyGroup.add(base, cabLower, cabGlass, bedPivot);
    driverPos.set(0.62, 0.52, 0);
  }

  // Apply special Gacha unlockable vehicle paint finish (Gold / Rainbow / Candy Pink)!
  if (config.paint && config.paint !== 'default') {
    const sirenSet = new Set<THREE.Object3D>(sirens);
    const cargoSet = new Set<THREE.Object3D>(dumpCargoMeshes ?? []);
    const rainbowPalette = [
      LEGO_COLORS.red,
      LEGO_COLORS.orange,
      LEGO_COLORS.yellow,
      LEGO_COLORS.green,
      LEGO_COLORS.skyBlue,
      LEGO_COLORS.purple
    ];
    let paintIdx = 0;
    const goldMat = getPlasticMaterial(LEGO_COLORS.gold, {
      metalness: 0.52,
      roughness: 0.14,
      clearcoat: 1.0
    });
    const pinkMat = getPlasticMaterial('#ff5fa8', {
      roughness: 0.16,
      clearcoat: 0.96
    });

    bodyGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (sirenSet.has(obj)) return;
      // Preserve dump truck's colorful cargo bricks and translucent windshields/lamps!
      let parent: THREE.Object3D | null = obj;
      while (parent) {
        if (cargoSet.has(parent)) return;
        parent = parent.parent;
      }
      const mat = obj.material as THREE.MeshPhysicalMaterial | undefined;
      if (!mat || mat.transparent) return;
      if (mat.emissiveIntensity && mat.emissiveIntensity > 0.3) return;
      // Keep dark chassis underbody slightly darker on pink/rainbow, gleaming gold on gold!
      const hex = mat.color?.getHexString();
      if (hex === '263040' || hex === '2b3e58') return;

      if (config.paint === 'gold') {
        obj.material = goldMat;
      } else if (config.paint === 'pink') {
        obj.material = pinkMat;
      } else if (config.paint === 'rainbow') {
        obj.material = getPlasticMaterial(rainbowPalette[paintIdx % rainbowPalette.length], {
          roughness: 0.18,
          clearcoat: 0.92
        });
        paintIdx++;
      }
    });
  }

  root.add(bodyGroup);

  // 2. Wheels / Tank Treads
  const wheelGroup = new THREE.Group();
  const buildWheels = (type: WheelType) => {
    if (type === 'crawler') {
      [-0.7, 0.7].forEach((z) => {
        const trackOuter = createLegoBrick(2.15, 0.68, 0.34, LEGO_COLORS.charcoal, { studs: false });
        trackOuter.position.set(0, -0.24, z);
        wheelGroup.add(trackOuter);
        [-0.72, 0, 0.72].forEach((x) => {
          const roller = createWheelMesh(0.24, 0.38, LEGO_COLORS.yellow);
          roller.position.set(x, -0.24, z);
          wheelGroup.add(roller);
          wheels.push(roller);
        });
      });
    } else {
      const rBack = type === 'big' ? 0.52 : type === 'mix' ? 0.32 : 0.4;
      const rFront = type === 'big' ? 0.52 : type === 'mix' ? 0.56 : 0.4;
      const hubCol = config.body === 'shinkansen' ? LEGO_COLORS.silver : LEGO_COLORS.yellow;
      const width = type === 'big' ? 0.34 : 0.26;
      const zOff = 0.7;

      const backY = -0.6 + rBack;
      const frontY = -0.6 + rFront;

      [-zOff, zOff].forEach((z) => {
        const wBack = createWheelMesh(rBack, width, hubCol);
        wBack.position.set(-0.76, backY, z);
        const wFront = createWheelMesh(rFront, width, hubCol);
        wFront.position.set(0.78, frontY, z);
        wheelGroup.add(wBack, wFront);
        wheels.push(wBack, wFront);
      });
    }
  };
  buildWheels(config.wheel);
  root.add(wheelGroup);

  // 3. Driver Mini-Figure
  const driverGroup = buildDriver(config.driver);
  driverGroup.position.copy(driverPos);
  root.add(driverGroup);

  // 4. Swappable Gadget
  const { group: gadgetGroup, propeller, flame, bladePivot, ladderPivot, ladderExt } = buildGadget(config.gadget);
  root.add(gadgetGroup);

  return {
    root,
    wheels,
    propeller,
    flame,
    bladePivot,
    ladderPivot,
    ladderExt,
    dumpBedPivot,
    dumpCargoMeshes,
    sirens,
    driverGroup,
    gadgetGroup
  };
}
