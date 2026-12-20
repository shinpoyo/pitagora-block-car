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

/** Tag primary body bricks so Gacha special paints (gold/rainbow/pink) repaint ONLY body panels while keeping grilles, windows, bumpers & badges crisp! */
function markPaintable<T extends THREE.Object3D>(obj: T): T {
  obj.userData.paintable = true;
  obj.traverse((child) => {
    child.userData.paintable = true;
  });
  return obj;
}

/** Build a detailed LEGO tire with sculpted tread lugs & 5-spoke metallic alloy rim! */
function createWheelMesh(radius: number, width: number, hubColor: string): THREE.Group {
  const wheel = new THREE.Group();
  const rubber = getRubberMaterial();
  const hubMat = getPlasticMaterial(hubColor, { roughness: 0.18, metalness: 0.12, clearcoat: 0.8 });
  const rimDark = getPlasticMaterial(LEGO_COLORS.darkGray, { roughness: 0.35 });
  const chrome = getChromeMaterial();

  // Main rubber tire cylinder
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 28);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, rubber);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Inner tire sidewall ring for realistic LEGO depth
  const sideGeo = new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, width + 0.025, 22);
  sideGeo.rotateX(Math.PI / 2);
  const sideRecess = new THREE.Mesh(sideGeo, rimDark);
  wheel.add(sideRecess);

  // Outer chunky tread lugs so wheel spin is visibly exciting
  const bumpCount = 10;
  const bumpGeo = new THREE.BoxGeometry(radius * 0.22, radius * 0.2, width * 0.94);
  for (let i = 0; i < bumpCount; i++) {
    const a = (i / bumpCount) * Math.PI * 2;
    const bump = new THREE.Mesh(bumpGeo, rubber);
    bump.position.set(Math.cos(a) * (radius - 0.015), Math.sin(a) * (radius - 0.015), 0);
    bump.rotation.z = a;
    wheel.add(bump);
  }

  // Glossy metallic rim ring on both sides
  [-1, 1].forEach((side) => {
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.56, radius * 0.08, 10, 22), hubMat);
    rimRing.position.z = side * (width / 2 + 0.01);
    wheel.add(rimRing);

    // 5-spoke star alloy spokes!
    const spokeGeo = new THREE.BoxGeometry(radius * 0.14, radius * 0.56, 0.05);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, hubMat);
      spoke.position.set(
        Math.cos(ang) * radius * 0.28,
        Math.sin(ang) * radius * 0.28,
        side * (width / 2 + 0.015)
      );
      spoke.rotation.z = ang - Math.PI / 2;
      wheel.add(spoke);
    }
  });

  // Chrome center hub cap
  const boltGeo = new THREE.CylinderGeometry(radius * 0.21, radius * 0.21, width + 0.08, 14);
  boltGeo.rotateX(Math.PI / 2);
  const bolt = new THREE.Mesh(boltGeo, chrome);
  wheel.add(bolt);

  return wheel;
}

/** Build adorable LEGO mini-figure drivers with cute arms gripping a mini steering wheel! */
function buildDriver(driver: DriverType): THREE.Group {
  const g = new THREE.Group();

  // Mini dark steering wheel in front of driver!
  const wheelStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8),
    getPlasticMaterial(LEGO_COLORS.darkGray)
  );
  wheelStem.position.set(0.34, 0.24, 0);
  wheelStem.rotation.z = -0.55;
  const steerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.032, 8, 16),
    getPlasticMaterial(LEGO_COLORS.charcoal)
  );
  steerRing.position.set(0.26, 0.34, 0);
  steerRing.rotation.y = Math.PI / 2;
  steerRing.rotation.x = 0.55;
  g.add(wheelStem, steerRing);

  const addArms = (sleeveColor: string, handColor: string) => {
    const sleeveMat = getPlasticMaterial(sleeveColor);
    const handMat = getPlasticMaterial(handColor);
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.11), sleeveMat);
      arm.position.set(0.12, 0.28, s * 0.24);
      arm.rotation.z = 0.2;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), handMat);
      hand.position.set(0.25, 0.32, s * 0.16);
      g.add(arm, hand);
    });
  };

  if (driver === 'dino') {
    const torso = createLegoBrick(0.46, 0.36, 0.42, LEGO_COLORS.green, { studs: false });
    torso.position.set(0, 0.18, 0);
    const belly = createLegoBrick(0.08, 0.24, 0.24, LEGO_COLORS.lime, { studs: false });
    belly.position.set(0.21, 0.18, 0);
    const head = createLegoBrick(0.62, 0.42, 0.46, LEGO_COLORS.green, { studs: true, studPitch: 0.28 });
    head.position.set(0.08, 0.56, 0);
    const crest = createLegoBrick(0.24, 0.14, 0.18, LEGO_COLORS.yellow, { studs: false });
    crest.position.set(-0.08, 0.82, 0);
    const eyeMat = getPlasticMaterial(LEGO_COLORS.white);
    const pupilMat = getPlasticMaterial(LEGO_COLORS.charcoal);
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), eyeMat);
      eye.position.set(0.2, 0.64, side * 0.21);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), pupilMat);
      pupil.position.set(0.25, 0.64, side * 0.24);
      g.add(eye, pupil);
    });
    const teeth = createLegoBrick(0.3, 0.08, 0.47, LEGO_COLORS.white, { studs: false });
    teeth.position.set(0.22, 0.44, 0);
    addArms(LEGO_COLORS.green, LEGO_COLORS.lime);
    g.add(torso, belly, head, crest, teeth);
  } else if (driver === 'bear') {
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
    addArms(LEGO_COLORS.blue, LEGO_COLORS.brown);
    g.add(torso, head, snout, nose);
  } else if (driver === 'robot') {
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
    addArms(LEGO_COLORS.silver, LEGO_COLORS.blue);
    g.add(torso, chest, head, visor, stalk, tip);
  } else if (driver === 'panda') {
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
    addArms(LEGO_COLORS.charcoal, LEGO_COLORS.charcoal);
    g.add(torso, belly, head, nose);
  } else if (driver === 'bunny') {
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
    addArms('#ff69b4', LEGO_COLORS.white);
    g.add(torso, head, nose);
  } else if (driver === 'giraffe') {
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
    addArms(LEGO_COLORS.yellow, LEGO_COLORS.orange);
    g.add(torso, spot1, head, snout);
  } else {
    const torso = createLegoBrick(0.46, 0.38, 0.44, LEGO_COLORS.red, { studs: false });
    torso.position.set(0, 0.19, 0);
    const vest = createLegoBrick(0.48, 0.1, 0.46, LEGO_COLORS.yellow, { studs: false });
    vest.position.set(0, 0.18, 0);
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
    addArms(LEGO_COLORS.red, LEGO_COLORS.yellow);
    g.add(torso, vest, headMesh, helmet, brim, badge);
  }

  return g;
}

/** Build swappable LEGO gadgets (Rocket, Bulldozer Blade, Fire Ladder, Propeller) */
function buildGadget(gadget: GadgetType, bodyType: CarConfig['body']): {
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
    const rx = bodyType === 'shinkansen' ? -1.56 : -1.48;
    const ry = bodyType === 'racer' ? 0.5 : 0.62;
    nozzleGroup.position.set(rx, ry, 0);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.27, 0.78, 18),
      getPlasticMaterial(LEGO_COLORS.orange)
    );
    body.rotation.z = Math.PI / 2;
    body.castShadow = true;
    nozzleGroup.add(body);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.16, 18),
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
    const bx = bodyType === 'shinkansen' ? 1.48 : 1.24;
    pivot.position.set(bx, 0.12, 0);

    [-0.46, 0.46].forEach((z) => {
      const arm = createLegoBrick(0.52, 0.16, 0.16, LEGO_COLORS.darkGray, { studs: false });
      arm.position.set(0.12, -0.02, z);
      pivot.add(arm);
    });

    const back = createLegoBrick(0.18, 0.7, 1.62, LEGO_COLORS.yellow, { studs: false });
    back.position.set(0.36, 0.04, 0);
    back.rotation.z = -0.22;
    const lip = createLegoBrick(0.32, 0.14, 1.64, LEGO_COLORS.orange, { studs: false });
    lip.position.set(0.5, -0.28, 0);
    const topLip = createLegoBrick(0.24, 0.12, 1.62, LEGO_COLORS.yellow, { studs: true, studPitch: 0.36 });
    topLip.position.set(0.28, 0.38, 0);
    pivot.add(back, lip, topLip);
    bladePivot = pivot;
    group.add(pivot);
  } else if (gadget === 'ladder') {
    const ly = bodyType === 'fire' || bodyType === 'dump' ? 1.24 : 1.08;
    const basePivot = createLegoBrick(0.45, 0.22, 0.56, LEGO_COLORS.darkGray, { studs: false });
    basePivot.position.set(-0.82, ly, 0);
    group.add(basePivot);

    const pivot = new THREE.Group();
    pivot.position.set(-0.82, ly + 0.08, 0);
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
    const py = bodyType === 'fire' || bodyType === 'dump' ? 1.28 : 1.14;
    const mount = new THREE.Group();
    mount.position.set(-0.22, py, 0);
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 0.5, 14),
      getPlasticMaterial(LEGO_COLORS.darkGray)
    );
    mast.position.y = 0.2;
    mount.add(mast);

    const rotor = new THREE.Group();
    rotor.position.y = 0.46;
    const blade1 = createLegoBrick(2.15, 0.07, 0.24, LEGO_COLORS.blue, { studs: false });
    const blade2 = createLegoBrick(0.24, 0.07, 2.15, LEGO_COLORS.blue, { studs: false });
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
 * Assemble a highly detailed, instantly recognizable 3D glossy LEGO vehicle from CarConfig!
 * Local origin (0,0,0) sits at chassis center; bottom of tires is around y = -0.60.
 */
export function buildLegoVehicle(config: CarConfig): VehicleVisualHandle {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const sirens: THREE.Mesh[] = [];
  let dumpBedPivot: THREE.Group | undefined;
  let dumpCargoMeshes: THREE.Object3D[] | undefined;

  const bodyGroup = new THREE.Group();
  let driverPos = new THREE.Vector3(0.28, 0.55, 0);

  const glassMat = getPlasticMaterial('#9ce4ff', {
    transparent: true,
    opacity: 0.58,
    roughness: 0.08,
    clearcoat: 1.0
  });
  const headlightMat = getPlasticMaterial('#fffef0', {
    emissive: '#fff288',
    emissiveIntensity: 0.85,
    roughness: 0.1
  });
  const amberLampMat = getPlasticMaterial(LEGO_COLORS.orange, {
    emissive: '#ff9900',
    emissiveIntensity: 0.75
  });
  const tailLampMat = getPlasticMaterial(LEGO_COLORS.red, {
    emissive: '#ff1e1e',
    emissiveIntensity: 0.85
  });
  const chromeMat = getChromeMaterial();
  const darkMat = getPlasticMaterial(LEGO_COLORS.charcoal, { roughness: 0.32 });

  // Helper: add side mirrors on left & right
  const addSideMirrors = (x: number, y: number, zHalf: number, col: string) => {
    [-1, 1].forEach((side) => {
      const stalk = createLegoBrick(0.08, 0.06, 0.18, LEGO_COLORS.darkGray, { studs: false });
      stalk.position.set(x, y, side * (zHalf + 0.08));
      const cap = createLegoBrick(0.11, 0.19, 0.1, col, { studs: false });
      cap.position.set(x - 0.02, y + 0.02, side * (zHalf + 0.17));
      const mirrorFace = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.08), chromeMat);
      mirrorFace.position.set(x - 0.08, y + 0.02, side * (zHalf + 0.17));
      bodyGroup.add(stalk, cap, mirrorFace);
    });
  };

  // Helper: add wheel arch fenders over front & rear wheels
  const addWheelArches = (xs: number[], y: number, zHalf: number, col: string, paintable = true) => {
    xs.forEach((wx) => {
      [-1, 1].forEach((side) => {
        const arch = createLegoBrick(0.92, 0.16, 0.12, col, { studs: false });
        arch.position.set(wx, y, side * (zHalf + 0.03));
        if (paintable) markPaintable(arch);
        bodyGroup.add(arch);
      });
    });
  };

  // ==================== 1. FIRE TRUCK (ICONIC CAB-OVER-ENGINE + SILVER SHUTTERS!) ====================
  if (config.body === 'fire') {
    // Rugged chassis frame + chrome step rails
    const chassis = createLegoBrick(2.62, 0.28, 1.32, LEGO_COLORS.darkGray, { studs: false });
    chassis.position.set(0, -0.08, 0);
    bodyGroup.add(chassis);

    // Lower red skirt + crisp white & yellow safety stripe
    const lowerBody = markPaintable(createLegoBrick(2.54, 0.42, 1.34, LEGO_COLORS.red, { studs: false }));
    lowerBody.position.set(0, 0.24, 0);
    const whiteStripe = createLegoBrick(2.58, 0.12, 1.36, LEGO_COLORS.white, { studs: false });
    whiteStripe.position.set(0, 0.18, 0);
    const yellowStripe = createLegoBrick(2.57, 0.06, 1.36, LEGO_COLORS.yellow, { studs: false });
    yellowStripe.position.set(0, 0.28, 0);
    bodyGroup.add(lowerBody, whiteStripe, yellowStripe);

    // Tall rear red equipment box (classic Japanese / LEGO City fire truck silhouette!)
    const rearBox = markPaintable(createLegoBrick(1.44, 0.72, 1.32, LEGO_COLORS.red, { studs: true, studPitch: 0.4 }));
    rearBox.position.set(-0.54, 0.8, 0);
    bodyGroup.add(rearBox);

    // Iconic SILVER CORRUGATED ROLLER-SHUTTER DOORS on both sides of rear box!
    [-1, 1].forEach((side) => {
      const shutterFrame = createLegoBrick(1.06, 0.56, 0.06, LEGO_COLORS.darkGray, { studs: false });
      shutterFrame.position.set(-0.54, 0.78, side * 0.65);
      bodyGroup.add(shutterFrame);

      for (let r = 0; r < 5; r++) {
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 0.075, 0.06),
          getPlasticMaterial(r % 2 === 0 ? LEGO_COLORS.silver : '#d7e1ec', { metalness: 0.35, roughness: 0.22 })
        );
        slat.position.set(-0.54, 0.99 - r * 0.102, side * 0.675);
        bodyGroup.add(slat);
      }
      // Pull handle bar + water gauge dial
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.05), darkMat);
      handle.position.set(-0.54, 0.54, side * 0.7);
      const hoseNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 12), chromeMat);
      hoseNozzle.rotation.x = Math.PI / 2;
      hoseNozzle.position.set(-1.14, 0.56, side * 0.67);
      bodyGroup.add(handle, hoseNozzle);
    });

    // Tall flat vertical cab front face (x = 1.24)
    const frontApron = markPaintable(createLegoBrick(0.24, 0.44, 1.32, LEGO_COLORS.red, { studs: false }));
    frontApron.position.set(1.16, 0.52, 0);
    bodyGroup.add(frontApron);

    // Chunky chrome front bumper + rear step bumper
    const frontBumper = createLegoBrick(0.22, 0.2, 1.44, LEGO_COLORS.silver, { studs: false });
    frontBumper.position.set(1.32, 0.06, 0);
    const rearBumper = createLegoBrick(0.18, 0.18, 1.42, LEGO_COLORS.silver, { studs: false });
    rearBumper.position.set(-1.32, 0.06, 0);
    bodyGroup.add(frontBumper, rearBumper);

    // 4-Bar Horizontal Silver Radiator Grille + White License Plate
    const grilleBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.72), darkMat);
    grilleBack.position.set(1.27, 0.36, 0);
    bodyGroup.add(grilleBack);
    for (let g = 0; g < 4; g++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.66), chromeMat);
      slat.position.set(1.3, 0.47 - g * 0.075, 0);
      bodyGroup.add(slat);
    }
    const plate = createLegoBrick(0.04, 0.11, 0.3, LEGO_COLORS.white, { studs: false });
    plate.position.set(1.43, 0.06, 0);
    bodyGroup.add(plate);

    // Bright Headlights + Amber Turn Signals + Rear Taillights
    [-0.48, 0.48].forEach((z) => {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.19), headlightMat);
      head.position.set(1.29, 0.34, z);
      const turn = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.15), amberLampMat);
      turn.position.set(1.29, 0.21, z * 1.06);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.18), tailLampMat);
      tail.position.set(-1.29, 0.36, z);
      const rearTurn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.16), amberLampMat);
      rearTurn.position.set(-1.29, 0.22, z);
      bodyGroup.add(head, turn, tail, rearTurn);
    });

    // Open-top wrap-around cab windshield + slim red A-pillars + raised front siren brow!
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 1.12), glassMat);
    windshield.position.set(1.14, 0.94, 0);
    windshield.rotation.z = 0.14;
    [-0.58, 0.58].forEach((z) => {
      const pillar = markPaintable(createLegoBrick(0.11, 0.5, 0.11, LEGO_COLORS.red, { studs: false }));
      pillar.position.set(1.1, 0.94, z);
      pillar.rotation.z = 0.14;
      const cabDoor = markPaintable(createLegoBrick(0.76, 0.32, 0.1, LEGO_COLORS.red, { studs: false }));
      cabDoor.position.set(0.66, 0.54, z * 1.06);
      const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), darkMat);
      doorHandle.position.set(0.52, 0.58, z * 1.16);
      bodyGroup.add(pillar, cabDoor, doorHandle);
    });
    const cabBrow = markPaintable(createLegoBrick(0.26, 0.14, 1.3, LEGO_COLORS.red, { studs: false }));
    cabBrow.position.set(1.04, 1.24, 0);
    const lightBarBase = createLegoBrick(0.18, 0.07, 1.12, LEGO_COLORS.white, { studs: false });
    lightBarBase.position.set(1.04, 1.34, 0);
    bodyGroup.add(windshield, cabBrow, lightBarBase);

    // Twin Red & Blue Flashing Fire Sirens + Chrome Warning Bell
    const s1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.34),
      getPlasticMaterial(LEGO_COLORS.blue, { emissive: '#2288ff', emissiveIntensity: 0.9 }).clone()
    );
    s1.position.set(1.04, 1.44, 0.34);
    const s2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.34),
      getPlasticMaterial(LEGO_COLORS.red, { emissive: '#ff2222', emissiveIntensity: 0.9 }).clone()
    );
    s2.position.set(1.04, 1.44, -0.34);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), chromeMat);
    bell.position.set(1.06, 1.42, 0);
    sirens.push(s1, s2);
    bodyGroup.add(s1, s2, bell);

    addSideMirrors(1.12, 0.86, 0.66, LEGO_COLORS.silver);
    addWheelArches([-0.76, 0.78], 0.34, 0.66, LEGO_COLORS.red);

    driverPos.set(0.56, 0.54, 0);

    // ==================== 2. JAPANESE PANDA POLICE CRUISER (PATOKA!) ====================
  } else if (config.body === 'police') {
    // Sleek black lower body skirt & chassis
    const lowerBlack = createLegoBrick(2.68, 0.34, 1.34, LEGO_COLORS.charcoal, { studs: false });
    lowerBlack.position.set(0, 0.06, 0);
    bodyGroup.add(lowerBlack);

    // Iconic Japanese Panda White mid-body + Black hood & trunk contrast!
    const whiteCabinBelt = markPaintable(createLegoBrick(1.38, 0.42, 1.36, LEGO_COLORS.white, { studs: false }));
    whiteCabinBelt.position.set(-0.04, 0.38, 0);
    const blackHood = createLegoBrick(0.92, 0.28, 1.3, LEGO_COLORS.charcoal, { studs: true, studPitch: 0.42 });
    blackHood.position.set(0.86, 0.36, 0);
    blackHood.rotation.z = -0.06;
    const whiteHoodTrim = markPaintable(createLegoBrick(0.88, 0.12, 1.32, LEGO_COLORS.white, { studs: false }));
    whiteHoodTrim.position.set(0.84, 0.24, 0);
    const blackTrunk = createLegoBrick(0.76, 0.34, 1.3, LEGO_COLORS.charcoal, { studs: true, studPitch: 0.4 });
    blackTrunk.position.set(-0.96, 0.42, 0);
    bodyGroup.add(whiteCabinBelt, blackHood, whiteHoodTrim, blackTrunk);

    // Golden Police Star Emblem + door handles on BOTH white doors!
    const goldEmblemMat = getPlasticMaterial(LEGO_COLORS.gold, { metalness: 0.5, roughness: 0.18, clearcoat: 0.9 });
    [-1, 1].forEach((side) => {
      const badgeOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 5), goldEmblemMat);
      badgeOuter.rotation.x = Math.PI / 2;
      badgeOuter.position.set(0.05, 0.38, side * 0.69);
      const stripeGold = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.03), goldEmblemMat);
      stripeGold.position.set(-0.04, 0.24, side * 0.69);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), darkMat);
      handle.position.set(-0.14, 0.5, side * 0.69);
      bodyGroup.add(badgeOuter, stripeGold, handle);
    });

    // Rugged Front Push-Bar (Bull Bar) + Chrome Grille + Headlights + Plate
    const pushCross1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.74), darkMat);
    pushCross1.position.set(1.44, 0.28, 0);
    const pushCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.74), darkMat);
    pushCross2.position.set(1.44, 0.1, 0);
    [-0.32, 0.32].forEach((z) => {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.08), darkMat);
      upright.position.set(1.41, 0.19, z);
      bodyGroup.add(upright);
    });
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.62), chromeMat);
    grille.position.set(1.33, 0.22, 0);
    const frontPlate = createLegoBrick(0.04, 0.1, 0.26, LEGO_COLORS.white, { studs: false });
    frontPlate.position.set(1.37, 0.04, 0);
    bodyGroup.add(pushCross1, pushCross2, grille, frontPlate);

    [-0.48, 0.48].forEach((z) => {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.22), headlightMat);
      head.position.set(1.34, 0.28, z);
      const fog = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.14), amberLampMat);
      fog.position.set(1.34, 0.12, z);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.24), tailLampMat);
      tail.position.set(-1.35, 0.34, z);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10), chromeMat);
      exhaust.rotation.z = Math.PI / 2;
      exhaust.position.set(-1.38, -0.02, z * 0.75);
      bodyGroup.add(head, fog, tail, exhaust);
    });

    // Wrap-around angled windshield + white roll-bar & BIG Red/Blue Police Lightbar!
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 1.1), glassMat);
    windshield.position.set(0.54, 0.74, 0);
    windshield.rotation.z = 0.44;
    [-0.56, 0.56].forEach((z) => {
      const aPillar = markPaintable(createLegoBrick(0.09, 0.48, 0.09, LEGO_COLORS.white, { studs: false }));
      aPillar.position.set(0.52, 0.74, z);
      aPillar.rotation.z = 0.44;
      const rearFin = markPaintable(createLegoBrick(0.1, 0.38, 0.09, LEGO_COLORS.white, { studs: false }));
      rearFin.position.set(-0.62, 0.72, z);
      rearFin.rotation.z = -0.38;
      bodyGroup.add(aPillar, rearFin);
    });
    const lightBarMount = markPaintable(createLegoBrick(0.24, 0.1, 1.2, LEGO_COLORS.white, { studs: false }));
    lightBarMount.position.set(0.4, 0.96, 0);
    const centerSpeaker = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.22), chromeMat);
    centerSpeaker.position.set(0.4, 1.07, 0);

    const sRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.2, 0.44),
      getPlasticMaterial(LEGO_COLORS.red, { emissive: '#ff2222', emissiveIntensity: 1.0 }).clone()
    );
    sRed.position.set(0.4, 1.1, 0.34);
    const sBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.2, 0.44),
      getPlasticMaterial(LEGO_COLORS.blue, { emissive: '#1e88ff', emissiveIntensity: 1.0 }).clone()
    );
    sBlue.position.set(0.4, 1.1, -0.34);
    sirens.push(sRed, sBlue);
    bodyGroup.add(windshield, lightBarMount, centerSpeaker, sRed, sBlue);

    addSideMirrors(0.56, 0.62, 0.66, LEGO_COLORS.charcoal);
    addWheelArches([-0.76, 0.78], 0.24, 0.67, LEGO_COLORS.charcoal, false);

    driverPos.set(-0.08, 0.36, 0);

    // ==================== 3. GT SUPERCAR RACER (LOW WEDGE + V8 + TWIN STRIPES + GT WING!) ====================
  } else if (config.body === 'racer') {
    // Low aggressive carbon-black floor splitter
    const splitter = createLegoBrick(2.86, 0.14, 1.4, LEGO_COLORS.charcoal, { studs: false });
    splitter.position.set(0.04, -0.06, 0);
    bodyGroup.add(splitter);

    // Sleek sculpted blue lower body & side pods
    const bodyBase = markPaintable(createLegoBrick(2.68, 0.34, 1.38, LEGO_COLORS.blue, { studs: true, studPitch: 0.44 }));
    bodyBase.position.set(0, 0.16, 0);
    // Sloped aerodynamic front nose wedge
    const aeroHood = markPaintable(createLegoBrick(1.16, 0.24, 1.28, LEGO_COLORS.blue, { studs: true, studPitch: 0.42 }));
    aeroHood.position.set(0.76, 0.34, 0);
    aeroHood.rotation.z = -0.18;
    const noseTip = markPaintable(createLegoBrick(0.42, 0.18, 1.26, LEGO_COLORS.blue, { studs: false }));
    noseTip.position.set(1.24, 0.16, 0);
    // Rear engine cowling deck
    const rearDeck = markPaintable(createLegoBrick(0.92, 0.3, 1.3, LEGO_COLORS.blue, { studs: true, studPitch: 0.42 }));
    rearDeck.position.set(-0.88, 0.42, 0);
    bodyGroup.add(bodyBase, aeroHood, noseTip, rearDeck);

    // Twin Bold Golden-Yellow Racing Stripes nose-to-tail!
    [-0.17, 0.17].forEach((z) => {
      const hoodStripe = createLegoBrick(1.12, 0.05, 0.14, LEGO_COLORS.yellow, { studs: false });
      hoodStripe.position.set(0.76, 0.47, z);
      hoodStripe.rotation.z = -0.18;
      const rearStripe = createLegoBrick(0.86, 0.05, 0.14, LEGO_COLORS.yellow, { studs: false });
      rearStripe.position.set(-0.88, 0.58, z);
      bodyGroup.add(hoodStripe, rearStripe);
    });

    // Sculpted side air-intake vents + yellow aero trim fins!
    [-1, 1].forEach((side) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.2, 0.08), darkMat);
      vent.position.set(-0.22, 0.2, side * 0.69);
      const sideTrim = createLegoBrick(1.42, 0.07, 0.08, LEGO_COLORS.yellow, { studs: false });
      sideTrim.position.set(0.05, 0.04, side * 0.71);
      bodyGroup.add(vent, sideTrim);
    });

    // Exposed Silver V8 Engine Cylinders behind driver!
    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.58), darkMat);
    engineBlock.position.set(-0.78, 0.62, 0);
    bodyGroup.add(engineBlock);
    [-0.18, 0.18].forEach((z) => {
      for (let c = 0; c < 3; c++) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.18, 10), chromeMat);
        cyl.position.set(-0.94 + c * 0.17, 0.72, z);
        cyl.rotation.x = z > 0 ? 0.28 : -0.28;
        bodyGroup.add(cyl);
      }
    });

    // Front air grille + sleek angled LED headlights + quad round red rear taillights & exhausts!
    const frontIntake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.74), darkMat);
    frontIntake.position.set(1.43, 0.08, 0);
    bodyGroup.add(frontIntake);
    [-0.48, 0.48].forEach((z) => {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.22), headlightMat);
      head.position.set(1.26, 0.28, z);
      head.rotation.z = -0.22;
      bodyGroup.add(head);
    });
    [-0.48, -0.3, 0.3, 0.48].forEach((z) => {
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 12), tailLampMat);
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-1.36, 0.34, z);
      bodyGroup.add(tail);
    });
    [-0.22, 0.22].forEach((z) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), chromeMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(-1.42, 0.06, z);
      bodyGroup.add(pipe);
    });

    // Sleek swept racing windshield + yellow roll-hoop behind cockpit!
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 1.06), glassMat);
    windshield.position.set(0.46, 0.56, 0);
    windshield.rotation.z = 0.65;
    const rollHoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.055, 10, 18, Math.PI),
      getPlasticMaterial(LEGO_COLORS.yellow)
    );
    rollHoop.rotation.y = Math.PI / 2;
    rollHoop.position.set(-0.46, 0.56, 0);
    bodyGroup.add(windshield, rollHoop);

    // Tall Twin-Pylon Yellow GT Rear Wing Spoiler with Blue Side Endplates!
    [-0.44, 0.44].forEach((z) => {
      const stalk = createLegoBrick(0.16, 0.42, 0.08, LEGO_COLORS.charcoal, { studs: false });
      stalk.position.set(-1.18, 0.68, z);
      stalk.rotation.z = 0.18;
      bodyGroup.add(stalk);
    });
    const wing = createLegoBrick(0.4, 0.1, 1.48, LEGO_COLORS.yellow, { studs: true, studPitch: 0.42 });
    wing.position.set(-1.26, 0.9, 0);
    wing.rotation.z = 0.15;
    [-0.75, 0.75].forEach((z) => {
      const endPlate = markPaintable(createLegoBrick(0.46, 0.28, 0.07, LEGO_COLORS.blue, { studs: false }));
      endPlate.position.set(-1.26, 0.9, z);
      bodyGroup.add(endPlate);
    });
    bodyGroup.add(wing);

    addSideMirrors(0.42, 0.48, 0.66, LEGO_COLORS.yellow);
    addWheelArches([-0.76, 0.78], 0.28, 0.69, LEGO_COLORS.blue);

    driverPos.set(-0.08, 0.26, 0);

    // ==================== 4. SHINKANSEN BULLET TRAIN (ICONIC N700S AERO NOSE + DOUBLE BLUE STRIPES!) ====================
  } else if (config.body === 'shinkansen') {
    // Streamlined gray lower train chassis & bogie skirts
    const underframe = createLegoBrick(3.04, 0.26, 1.26, LEGO_COLORS.darkGray, { studs: false });
    underframe.position.set(0.06, -0.08, 0);
    const couplerSkirt = createLegoBrick(0.54, 0.24, 1.14, LEGO_COLORS.silver, { studs: false });
    couplerSkirt.position.set(1.44, -0.02, 0);
    bodyGroup.add(underframe, couplerSkirt);

    // Main gleaming white Shinkansen passenger coach body (rear section)
    const rearCoach = markPaintable(createLegoBrick(1.56, 0.84, 1.26, LEGO_COLORS.white, { studs: true, studPitch: 0.44 }));
    rearCoach.position.set(-0.68, 0.46, 0);
    // Open-top cockpit observation deck (driver sits cleanly here!)
    const midDeck = markPaintable(createLegoBrick(0.76, 0.44, 1.24, LEGO_COLORS.white, { studs: false }));
    midDeck.position.set(0.46, 0.26, 0);
    // Iconic multi-faceted tapering bullet nose!
    const noseSlopeUpper = markPaintable(createLegoBrick(1.06, 0.4, 1.18, LEGO_COLORS.white, { studs: false }));
    noseSlopeUpper.position.set(1.1, 0.34, 0);
    noseSlopeUpper.rotation.z = -0.38;
    const noseSlopeLower = markPaintable(createLegoBrick(0.74, 0.26, 1.14, LEGO_COLORS.white, { studs: false }));
    noseSlopeLower.position.set(1.36, 0.14, 0);
    noseSlopeLower.rotation.z = -0.18;
    const noseCap = markPaintable(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 18, 14),
        getPlasticMaterial(LEGO_COLORS.white, { clearcoat: 0.92 })
      )
    );
    noseCap.scale.set(1.15, 0.56, 1.65);
    noseCap.position.set(1.56, 0.12, 0);
    bodyGroup.add(rearCoach, midDeck, noseSlopeUpper, noseSlopeLower, noseCap);

    // Signature DOUBLE Royal-Blue Shinkansen Aero Side Stripes!
    const stripeThick = createLegoBrick(2.96, 0.13, 1.29, LEGO_COLORS.blue, { studs: false });
    stripeThick.position.set(0.06, 0.28, 0);
    const stripeThin = createLegoBrick(2.88, 0.055, 1.29, LEGO_COLORS.skyBlue, { studs: false });
    stripeThin.position.set(0.04, 0.15, 0);
    bodyGroup.add(stripeThick, stripeThin);

    // 4 Crisp Recessed Passenger Windows with Silver Frames + Passenger Door Line!
    const winMat = getPlasticMaterial('#1e3a5f', { roughness: 0.1, clearcoat: 0.95 });
    [-1.2, -0.82, -0.44, -0.06].forEach((wx) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 1.28), chromeMat);
      frame.position.set(wx, 0.58, 0);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.21, 1.3), winMat);
      pane.position.set(wx, 0.58, 0);
      bodyGroup.add(frame, pane);
    });
    const doorOutline = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 1.28), chromeMat);
    doorOutline.position.set(0.12, 0.46, 0);
    bodyGroup.add(doorOutline);

    // Sleek Wrap-Around Smoked Cockpit Canopy Windshield!
    const cabCanopy = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 1.06), glassMat);
    cabCanopy.position.set(0.98, 0.62, 0);
    cabCanopy.rotation.z = -0.52;
    const cabFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 1.08), darkMat);
    cabFrame.position.set(0.98, 0.74, 0);
    cabFrame.rotation.z = -0.52;
    bodyGroup.add(cabCanopy, cabFrame);

    // Streamlined Nose Headlights + Red Rear Tail Lamps!
    [-0.4, 0.4].forEach((z) => {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.16), headlightMat);
      head.position.set(1.44, 0.24, z);
      head.rotation.z = -0.32;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.18), tailLampMat);
      tail.position.set(-1.46, 0.34, z);
      bodyGroup.add(head, tail);
    });

    // Detailed Silver Articulated Roof Pantograph with Red Ceramic Insulators!
    const pantoGroup = new THREE.Group();
    pantoGroup.position.set(-0.78, 0.92, 0);
    [-0.18, 0.18].forEach((z) => {
      const insulator = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10), getPlasticMaterial(LEGO_COLORS.red));
      insulator.position.set(0, 0.04, z);
      pantoGroup.add(insulator);
    });
    const lowerArm = createLegoBrick(0.46, 0.055, 0.06, LEGO_COLORS.darkGray, { studs: false });
    lowerArm.position.set(-0.1, 0.16, 0);
    lowerArm.rotation.z = 0.45;
    const upperArm = createLegoBrick(0.48, 0.055, 0.06, LEGO_COLORS.silver, { studs: false });
    upperArm.position.set(-0.08, 0.32, 0);
    upperArm.rotation.z = -0.4;
    const collectorBow = createLegoBrick(0.16, 0.05, 0.78, LEGO_COLORS.silver, { studs: false });
    collectorBow.position.set(0.06, 0.42, 0);
    pantoGroup.add(lowerArm, upperArm, collectorBow);
    bodyGroup.add(pantoGroup);

    driverPos.set(0.44, 0.46, 0);

    // ==================== 5. HEAVY CONSTRUCTION DUMP TRUCK (RIBBED HOPPER + SMOKESTACK + HAZARD BUMPER!) ====================
  } else {
    // Heavy black construction chassis + rear wheel mudguard fenders
    const chassis = createLegoBrick(2.6, 0.32, 1.32, LEGO_COLORS.darkGray, { studs: false });
    chassis.position.set(0, -0.06, 0);
    bodyGroup.add(chassis);

    // Rugged Black & Yellow Hazard-Striped Front Bumper!
    const frontBumper = createLegoBrick(0.24, 0.24, 1.48, LEGO_COLORS.charcoal, { studs: false });
    frontBumper.position.set(1.32, 0.04, 0);
    for (let h = -2; h <= 2; h++) {
      if (h % 2 === 0) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.16), getPlasticMaterial(LEGO_COLORS.yellow));
        stripe.position.set(1.32, 0.04, h * 0.26);
        bodyGroup.add(stripe);
      }
    }
    bodyGroup.add(frontBumper);

    // Chunky Yellow Construction Cab (x = 0.36 .. 1.24)
    const cabLower = markPaintable(createLegoBrick(0.94, 0.56, 1.26, LEGO_COLORS.yellow, { studs: true, studPitch: 0.4 }));
    cabLower.position.set(0.76, 0.38, 0);
    bodyGroup.add(cabLower);

    // Heavy Chrome Vertical Radiator Grille + Twin Round Recessed Work Headlights
    const grilleHousing = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.66), darkMat);
    grilleHousing.position.set(1.24, 0.36, 0);
    bodyGroup.add(grilleHousing);
    for (let g = -2; g <= 2; g++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.05), chromeMat);
      bar.position.set(1.28, 0.36, g * 0.12);
      bodyGroup.add(bar);
    }
    [-0.46, 0.46].forEach((z) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), darkMat);
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(1.24, 0.34, z);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 14), headlightMat);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(1.26, 0.34, z);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.2), tailLampMat);
      tail.position.set(-1.31, 0.14, z);
      bodyGroup.add(bezel, lamp, tail);
    });

    // Side Access Steps climbing up to cab door + Tall Vertical Exhaust Smokestack!
    [-1, 1].forEach((side) => {
      const step1 = createLegoBrick(0.32, 0.06, 0.14, LEGO_COLORS.silver, { studs: false });
      step1.position.set(0.68, 0.06, side * 0.69);
      const step2 = createLegoBrick(0.32, 0.06, 0.14, LEGO_COLORS.silver, { studs: false });
      step2.position.set(0.68, 0.22, side * 0.69);
      bodyGroup.add(step1, step2);
    });
    const stackPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.92, 12), darkMat);
    stackPipe.position.set(0.28, 0.78, -0.66);
    const stackTip = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.2, 12), chromeMat);
    stackTip.position.set(0.28, 1.28, -0.66);
    bodyGroup.add(stackPipe, stackTip);

    // Wrap-around cab windshield + A-pillars + Amber Construction Warning Beacon!
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 1.06), glassMat);
    cabGlass.position.set(1.16, 0.86, 0);
    cabGlass.rotation.z = 0.1;
    [-0.56, 0.56].forEach((z) => {
      const pillar = markPaintable(createLegoBrick(0.1, 0.46, 0.1, LEGO_COLORS.yellow, { studs: false }));
      pillar.position.set(1.13, 0.86, z);
      pillar.rotation.z = 0.1;
      bodyGroup.add(pillar);
    });
    const cabBrow = markPaintable(createLegoBrick(0.22, 0.12, 1.24, LEGO_COLORS.yellow, { studs: false }));
    cabBrow.position.set(1.1, 1.16, 0);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.18, 14),
      getPlasticMaterial(LEGO_COLORS.orange, { emissive: '#ff8800', emissiveIntensity: 1.0 }).clone()
    );
    beacon.position.set(1.1, 1.29, 0);
    sirens.push(beacon);
    bodyGroup.add(cabGlass, cabBrow, beacon);

    addSideMirrors(1.12, 0.82, 0.64, LEGO_COLORS.charcoal);

    // ARTICULATED HEAVY RIBBED TIPPER DUMP BED (hinged at rear so it tilts up & dumps cargo bricks!)
    const bedPivot = new THREE.Group();
    bedPivot.position.set(-1.2, 0.18, 0);

    // Floor + sloped front wall + tall ribbed left/right side walls + angled tailgate chute!
    const bedFloor = markPaintable(createLegoBrick(1.42, 0.18, 1.38, LEGO_COLORS.orange, { studs: false }));
    bedFloor.position.set(0.68, 0.1, 0);
    const bedFrontWall = markPaintable(createLegoBrick(0.16, 0.68, 1.38, LEGO_COLORS.yellow, { studs: false }));
    bedFrontWall.position.set(1.32, 0.46, 0);
    // Protective cab-guard visor lip cleanly behind the open driver cab!
    const visor = markPaintable(createLegoBrick(0.26, 0.12, 1.36, LEGO_COLORS.yellow, { studs: true, studPitch: 0.4 }));
    visor.position.set(1.38, 0.84, 0);
    const rearChute = markPaintable(createLegoBrick(0.28, 0.36, 1.36, LEGO_COLORS.orange, { studs: false }));
    rearChute.position.set(-0.02, 0.3, 0);
    rearChute.rotation.z = 0.42;
    bedPivot.add(bedFloor, bedFrontWall, visor, rearChute);

    // Tall ribbed hopper side walls with 4 structural ribs on each side!
    [-1, 1].forEach((side) => {
      const sideWall = markPaintable(createLegoBrick(1.46, 0.62, 0.12, LEGO_COLORS.yellow, { studs: false }));
      sideWall.position.set(0.66, 0.46, side * 0.65);
      const topRail = markPaintable(createLegoBrick(1.48, 0.12, 0.16, LEGO_COLORS.orange, { studs: true, studPitch: 0.42 }));
      topRail.position.set(0.66, 0.78, side * 0.65);
      bedPivot.add(sideWall, topRail);
      for (let r = 0; r < 4; r++) {
        const rib = markPaintable(createLegoBrick(0.11, 0.58, 0.08, LEGO_COLORS.orange, { studs: false }));
        rib.position.set(0.14 + r * 0.36, 0.46, side * 0.72);
        bedPivot.add(rib);
      }
    });

    // Piled-high colorful glossy studded LEGO cargo bricks inside the dump hopper!
    const cargoSpecs: [number, number, number, string, number, number][] = [
      [0.34, 0.56, 0.24, LEGO_COLORS.red, 0.18, 0.25],
      [0.82, 0.58, -0.22, LEGO_COLORS.blue, -0.14, -0.32],
      [0.58, 0.66, 0.04, LEGO_COLORS.green, 0.22, 0.12],
      [0.98, 0.62, 0.22, LEGO_COLORS.purple, -0.2, 0.35],
      [0.36, 0.72, -0.18, LEGO_COLORS.cyanGlow, 0.15, -0.2]
    ];
    const cargoList: THREE.Object3D[] = [];
    cargoSpecs.forEach(([cx, cy, cz, col, rx, ry]) => {
      const b = createLegoBrick(0.46, 0.3, 0.46, col, { studs: true, studPitch: 0.23 });
      b.position.set(cx, cy, cz);
      b.rotation.set(rx, ry, 0.12);
      bedPivot.add(b);
      cargoList.push(b);
    });

    dumpBedPivot = bedPivot;
    dumpCargoMeshes = cargoList;
    bodyGroup.add(bedPivot);

    addWheelArches([-0.76, 0.78], 0.22, 0.68, LEGO_COLORS.charcoal, false);

    driverPos.set(0.7, 0.56, 0);
  }

  // Apply special Gacha unlockable vehicle paint finish ONLY to main paintable body panels!
  if (config.paint && config.paint !== 'default') {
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
      metalness: 0.55,
      roughness: 0.14,
      clearcoat: 1.0
    });
    const pinkMat = getPlasticMaterial('#ff5fa8', {
      roughness: 0.15,
      clearcoat: 0.96
    });

    bodyGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (!obj.userData.paintable) return;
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

  // ==================== WHEELS / DETAILED TANK TREADS ====================
  const wheelGroup = new THREE.Group();
  const buildWheels = (type: WheelType) => {
    if (type === 'crawler') {
      const rubber = getRubberMaterial();
      [-0.72, 0.72].forEach((z) => {
        const trackOuter = createLegoBrick(2.18, 0.66, 0.34, LEGO_COLORS.charcoal, { studs: false });
        trackOuter.position.set(0, -0.25, z);
        wheelGroup.add(trackOuter);
        // Individual track cleats along top & bottom of tank tread!
        for (let t = -4; t <= 4; t++) {
          const topCleat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.36), rubber);
          topCleat.position.set(t * 0.23, 0.1, z);
          const botCleat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.36), rubber);
          botCleat.position.set(t * 0.23, -0.6, z);
          wheelGroup.add(topCleat, botCleat);
        }
        [-0.76, 0, 0.76].forEach((x) => {
          const roller = createWheelMesh(0.24, 0.38, LEGO_COLORS.yellow);
          roller.position.set(x, -0.25, z);
          wheelGroup.add(roller);
          wheels.push(roller);
        });
      });
    } else {
      const rBack = type === 'big' ? 0.52 : type === 'mix' ? 0.34 : 0.4;
      const rFront = type === 'big' ? 0.52 : type === 'mix' ? 0.56 : 0.4;
      const hubCol =
        config.body === 'shinkansen' || config.body === 'police'
          ? LEGO_COLORS.silver
          : LEGO_COLORS.yellow;
      const width = type === 'big' ? 0.34 : 0.26;
      const zOff = 0.71;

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

  // ==================== DRIVER MINI-FIGURE ====================
  const driverGroup = buildDriver(config.driver);
  driverGroup.position.copy(driverPos);
  root.add(driverGroup);

  // ==================== SWAPPABLE GADGET ====================
  const { group: gadgetGroup, propeller, flame, bladePivot, ladderPivot, ladderExt } = buildGadget(
    config.gadget,
    config.body
  );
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
