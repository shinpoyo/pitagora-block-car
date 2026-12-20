import * as THREE from 'three';
import { CarConfig } from '../types/game';
import {
  createLegoBrick,
  getPlasticMaterial,
  isMobileViewport,
  LEGO_COLORS,
  setupLegoStudio
} from './legoFactory';
import { buildLegoVehicle, VehicleVisualHandle } from './vehicleBuilder';

interface SparkStar {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

export class GarageSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private turntable = new THREE.Group();
  private carMount = new THREE.Group();
  private carVisual: VehicleVisualHandle | null = null;
  private holoGuides: THREE.Object3D[] = [];
  private sparks: SparkStar[] = [];

  private animFrameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private snapAnim = 1;
  private userYaw = -0.62;
  private isDragging = false;
  private lastPointerX = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, initialCar: CarConfig) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileViewport() ? 1.5 : 2));
    this.renderer.setSize(container.clientWidth || 960, container.clientHeight || 540);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    setupLegoStudio(this.renderer, this.scene);
    this.scene.background = new THREE.Color('#fff2cc');

    const aspect = (container.clientWidth || 16) / (container.clientHeight || 9);
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.2, 60);
    this.updateCameraDistance();
    this.camera.lookAt(0, 0.45, 0);

    this.buildWorkbench();
    this.setCarConfig(initialCar, false);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.clock.start();
    this.loop();
  }

  private buildWorkbench() {
    // Warm sunlit wooden tabletop
    const tableMat = getPlasticMaterial('#deb887', { roughness: 0.45, clearcoat: 0.25 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(22, 0.8, 14), tableMat);
    table.position.set(0, -1.0, 0);
    table.receiveShadow = true;
    this.scene.add(table);

    // Warm yellow LEGO brick back wall
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(22, 9, 0.6),
      getPlasticMaterial('#ffebb3', { roughness: 0.38, clearcoat: 0.22 })
    );
    wall.position.set(0, 3.2, -5.0);
    wall.receiveShadow = true;
    this.scene.add(wall);

    // Playful Hanging LEGO Pennant Triangles along back wall
    const pennantColors = [
      LEGO_COLORS.red,
      LEGO_COLORS.yellow,
      LEGO_COLORS.blue,
      LEGO_COLORS.green,
      LEGO_COLORS.orange,
      LEGO_COLORS.purple
    ];
    for (let i = 0; i < 9; i++) {
      const px = -5.6 + i * 1.4;
      const py = 3.25 - Math.cos(((i - 4) / 4) * (Math.PI / 2)) * 0.45;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.62, 3),
        getPlasticMaterial(pennantColors[i % pennantColors.length])
      );
      cone.rotation.z = Math.PI;
      cone.position.set(px, py, -4.6);
      this.scene.add(cone);
    }

    // Center Round Green Studded LEGO Turntable!
    this.turntable.position.set(0, -0.58, 0);
    const padMat = getPlasticMaterial(LEGO_COLORS.green, { roughness: 0.22, clearcoat: 0.7 });
    const rimMat = getPlasticMaterial(LEGO_COLORS.darkGray, { roughness: 0.3 });

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.68, 0.24, 48), rimMat);
    rim.position.y = 0.04;
    rim.receiveShadow = true;
    const greenTop = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.45, 0.22, 48), padMat);
    greenTop.position.y = 0.14;
    greenTop.receiveShadow = true;
    greenTop.castShadow = true;
    this.turntable.add(rim, greenTop);

    // Circular pattern of molded green LEGO studs on the turntable
    const studGeo = new THREE.CylinderGeometry(0.11, 0.115, 0.075, 14);
    const studPositions: [number, number][] = [];
    for (let x = -2.0; x <= 2.01; x += 0.42) {
      for (let z = -2.0; z <= 2.01; z += 0.42) {
        if (x * x + z * z <= 2.18 * 2.18) {
          studPositions.push([x, z]);
        }
      }
    }
    const inst = new THREE.InstancedMesh(studGeo, padMat, studPositions.length);
    inst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    studPositions.forEach(([sx, sz], i) => {
      dummy.position.set(sx, 0.28, sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    this.turntable.add(inst);

    // Car mount sits right on top of turntable surface
    this.carMount.position.set(0, 0.92, 0);
    this.turntable.add(this.carMount);

    // Subtle translucent cyan hologram snap indicators (matching Garage Art!)
    const holoPositions: [number, number, number][] = [
      [1.7, 0.95, 0],
      [-1.75, 1.32, 0],
      [0.2, 2.25, 0]
    ];
    holoPositions.forEach(([hx, hy, hz]) => {
      const guide = createLegoBrick(0.55, 0.28, 0.55, LEGO_COLORS.cyanGlow, {
        studs: true,
        studPitch: 0.26,
        transparent: true,
        opacity: 0.36,
        emissive: '#38d8ff',
        emissiveIntensity: 0.75,
        castShadow: false
      });
      guide.position.set(hx, hy, hz);
      this.turntable.add(guide);
      this.holoGuides.push(guide);
    });

    this.scene.add(this.turntable);

    // Decorative side LEGO trays with loose colorful bricks (matching Garage Art!)
    const leftTray = createLegoBrick(1.8, 0.18, 1.8, LEGO_COLORS.red, { studs: true, studPitch: 0.42 });
    leftTray.position.set(-4.0, -0.52, -0.6);
    leftTray.rotation.y = 0.22;
    const rightTray = createLegoBrick(1.8, 0.18, 1.8, LEGO_COLORS.blue, { studs: true, studPitch: 0.42 });
    rightTray.position.set(4.0, -0.52, -0.5);
    rightTray.rotation.y = -0.25;
    this.scene.add(leftTray, rightTray);
  }

  public setCarConfig(config: CarConfig, animate = true) {
    if (this.carVisual) {
      this.carMount.remove(this.carVisual.root);
    }
    this.carVisual = buildLegoVehicle(config);
    this.carVisual.root.scale.setScalar(1.12);
    if (this.carVisual.flame) {
      this.carVisual.flame.visible = true;
    }
    this.carMount.add(this.carVisual.root);

    if (animate) {
      this.snapAnim = 0;
      this.spawnSparks();
    }
  }

  private spawnSparks() {
    const colors = [LEGO_COLORS.yellow, LEGO_COLORS.cyanGlow, LEGO_COLORS.orange, LEGO_COLORS.red];
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        getPlasticMaterial(colors[i % colors.length], {
          emissive: colors[i % colors.length],
          emissiveIntensity: 0.55
        })
      );
      mesh.position.set((Math.random() - 0.5) * 1.4, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4.2,
          1.8 + Math.random() * 2.8,
          (Math.random() - 0.5) * 4.2
        ),
        life: 0.75
      });
    }
  }

  private onPointerDown = (e: PointerEvent) => {
    this.isDragging = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.userYaw += dx * 0.011;
  };

  private onPointerUp = () => {
    this.isDragging = false;
  };

  private updateCameraDistance() {
    const aspectFactor = Math.max(1.0, 1.38 / Math.max(0.55, this.camera.aspect));
    this.camera.position.set(0, 3.0 * Math.min(1.25, aspectFactor), 7.6 * aspectFactor);
  }

  private handleResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.updateCameraDistance();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private loop = () => {
    this.animFrameId = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    if (!this.isDragging) {
      this.userYaw += dt * 0.24;
    }
    this.turntable.rotation.y = this.userYaw;

    // Snap-in bounce when changing parts
    if (this.snapAnim < 1) {
      this.snapAnim = Math.min(1, this.snapAnim + dt * 4.8);
      const t = this.snapAnim;
      const drop = (1 - t) * (1 - t) * 1.35;
      const squash = t < 0.65 ? 1 : 1 + Math.sin(((t - 0.65) / 0.35) * Math.PI) * 0.12;
      this.carMount.position.y = 0.92 + drop;
      this.carMount.scale.set(squash, 2 - squash, squash);
    } else {
      this.carMount.position.y = 0.92;
      this.carMount.scale.set(1, 1, 1);
    }

    // Idle life animations on garage vehicle
    if (this.carVisual) {
      if (this.carVisual.propeller) {
        this.carVisual.propeller.rotation.y += dt * 6;
      }
      if (this.carVisual.flame) {
        const s = 0.85 + Math.sin(this.elapsed * 26) * 0.22;
        this.carVisual.flame.scale.set(s, 0.95, 0.95);
      }
      this.carVisual.sirens.forEach((sMesh, idx) => {
        const mat = sMesh.material as THREE.MeshPhysicalMaterial;
        mat.emissiveIntensity = Math.sin(this.elapsed * 10 + idx * Math.PI) > 0 ? 1.3 : 0.2;
      });
    }

    // Float hologram snap guides gently
    this.holoGuides.forEach((g, i) => {
      g.rotation.y += dt * 1.4;
      g.position.y += Math.sin(this.elapsed * 3 + i) * 0.002;
    });

    // Spark particles
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.vel.y -= 7.5 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.rotation.x += dt * 8;
      sp.mesh.rotation.y += dt * 8;
      sp.mesh.scale.setScalar(Math.max(0.01, sp.life / 0.75));
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
