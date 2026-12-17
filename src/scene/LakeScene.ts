import * as THREE from 'three';
import {
  LAKE_HALF_M,
  LAKE_SIZE_M,
  MAX_LAKE_DEPTH_M,
} from '../data/tackle';
import type { FishingSpot, TackleLoadout } from '../data/tackle';
import { getLakeDepth } from '../engine/physics';

export interface SceneVisualState {
  spot: FishingSpot;
  aimYawOffsetRad: number;
  loadout: TackleLoadout;
  phase: 'idle' | 'aiming' | 'casting' | 'in_water' | 'bite' | 'fight';
  crosshairDistanceM: number;
  lureWorldPos: { x: number; y: number; z: number };
  lureVisible: boolean;
  rodBendLoad: number;
  rodLateralLoad: number;
  tipBiteDip: number;
  rodPitchImpulse: number;
  rodRollImpulse: number;
  lineSlack: number;
  rodBroken: boolean;
  splashPulse: number;
}

export class LakeScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private waterMesh: THREE.Mesh;
  private waterGeo: THREE.PlaneGeometry;
  private waterBaseY: Float32Array;

  private anglerGroup: THREE.Group;
  private rodPivot: THREE.Group;
  private rodLineMesh: THREE.Mesh;
  private rodTipSphere: THREE.Mesh;
  private reelGroup: THREE.Group;
  private currentRodLength = 2.1;

  private fishingLine: THREE.Line;
  private fishingLinePositions: Float32Array;
  private readonly lineSegments = 24;

  private lureMesh: THREE.Mesh;
  private splashRing: THREE.Mesh;
  private crosshairGroup: THREE.Group;

  private rodPoints: THREE.Vector3[] = [];
  private readonly rodSegments = 16;
  private clock = new THREE.Clock();
  private animFrameId = 0;
  private disposed = false;

  private latestState: SceneVisualState | null = null;
  private currentRodColor = '';
  private currentReelSize = 0;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1726');
    this.scene.fog = new THREE.Fog('#0c1726', 95, 220);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.08, 350);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight('#c7e3ff', '#102033', 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff6e5', 1.15);
    sun.position.set(45, 75, 35);
    this.scene.add(sun);

    const bedSegs = 64;
    const bedGeo = new THREE.PlaneGeometry(LAKE_SIZE_M, LAKE_SIZE_M, bedSegs, bedSegs);
    bedGeo.rotateX(-Math.PI / 2);
    const pos = bedGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const shallowColor = new THREE.Color('#2c5d63');
    const midColor = new THREE.Color('#13344d');
    const deepColor = new THREE.Color('#061224');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const depth = getLakeDepth(vx, vz);
      pos.setY(i, -depth);

      const t = Math.min(1, depth / MAX_LAKE_DEPTH_M);
      if (t < 0.45) {
        tmpColor.lerpColors(shallowColor, midColor, t / 0.45);
      } else {
        tmpColor.lerpColors(midColor, deepColor, (t - 0.45) / 0.55);
      }
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    bedGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    bedGeo.computeVertexNormals();

    const bedMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.05,
    });
    const bedMesh = new THREE.Mesh(bedGeo, bedMat);
    this.scene.add(bedMesh);

    const bedGridMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      wireframe: true,
      transparent: true,
      opacity: 0.09,
    });
    const bedGrid = new THREE.Mesh(bedGeo, bedGridMat);
    bedGrid.position.y = 0.03;
    this.scene.add(bedGrid);

    this.waterGeo = new THREE.PlaneGeometry(LAKE_SIZE_M, LAKE_SIZE_M, 48, 48);
    this.waterGeo.rotateX(-Math.PI / 2);
    this.waterBaseY = new Float32Array(this.waterGeo.attributes.position.count);
    const waterMat = new THREE.MeshPhongMaterial({
      color: '#1b6ca8',
      emissive: '#071b2e',
      specular: '#7dd3fc',
      shininess: 75,
      transparent: true,
      opacity: 0.62,
      flatShading: true,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeo, waterMat);
    this.scene.add(this.waterMesh);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 });
    const wallThick = 4;
    const wallHeight = 1.6;
    const span = LAKE_SIZE_M + wallThick * 2;

    const borders: Array<[number, number, number, number]> = [
      [0, -LAKE_HALF_M - wallThick / 2, span, wallThick],
      [0, LAKE_HALF_M + wallThick / 2, span, wallThick],
      [-LAKE_HALF_M - wallThick / 2, 0, wallThick, LAKE_SIZE_M],
      [LAKE_HALF_M + wallThick / 2, 0, wallThick, LAKE_SIZE_M],
    ];
    for (const [bx, bz, bw, bd] of borders) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, wallHeight, bd), wallMat);
      m.position.set(bx, 0.25, bz);
      this.scene.add(m);
    }

    const ringMat = new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.16 });
    for (const radius of [20, 40, 60]) {
      const pts: THREE.Vector3[] = [];
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, 0.04, Math.sin(a) * radius));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      this.scene.add(new THREE.Line(g, ringMat));
    }

    const centerMarker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.45, 12),
      trimMat
    );
    centerMarker.position.set(0, 0.12, 0);
    this.scene.add(centerMarker);

    this.anglerGroup = new THREE.Group();
    this.scene.add(this.anglerGroup);

    this.rodPivot = new THREE.Group();
    this.rodPivot.position.set(0.32, 1.38, -0.35);
    this.anglerGroup.add(this.rodPivot);

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.02, 0.38, 10),
      new THREE.MeshStandardMaterial({ color: '#3b2f2f', roughness: 0.9 })
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, 0.08);
    this.rodPivot.add(handle);

    this.reelGroup = new THREE.Group();
    this.reelGroup.position.set(0, -0.055, -0.06);
    this.buildReelMesh(2500);
    this.rodPivot.add(this.reelGroup);

    for (let i = 0; i <= this.rodSegments; i++) {
      this.rodPoints.push(new THREE.Vector3(0, 0, -(i / this.rodSegments) * 2.1));
    }
    const blankCurve = new THREE.CatmullRomCurve3(this.rodPoints);
    const blankGeo = new THREE.TubeGeometry(blankCurve, 20, 0.0085, 7, false);
    const blankMat = new THREE.MeshStandardMaterial({
      color: '#34d399',
      roughness: 0.35,
      metalness: 0.35,
    });
    this.rodLineMesh = new THREE.Mesh(blankGeo, blankMat);
    this.rodPivot.add(this.rodLineMesh);

    this.rodTipSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#f97316' })
    );
    this.rodPivot.add(this.rodTipSphere);

    this.fishingLinePositions = new Float32Array((this.lineSegments + 1) * 3);
    const flGeo = new THREE.BufferGeometry();
    flGeo.setAttribute('position', new THREE.BufferAttribute(this.fishingLinePositions, 3));
    const flMat = new THREE.LineBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.85,
    });
    this.fishingLine = new THREE.Line(flGeo, flMat);
    this.fishingLine.frustumCulled = false;
    this.scene.add(this.fishingLine);

    this.lureMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.09, 0.24, 6, 10),
      new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#713f12', roughness: 0.3 })
    );
    this.lureMesh.rotation.x = Math.PI / 2;
    this.lureMesh.visible = false;
    this.scene.add(this.lureMesh);

    this.splashRing = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.42, 28),
      new THREE.MeshBasicMaterial({
        color: '#e0f2fe',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    this.splashRing.rotation.x = -Math.PI / 2;
    this.splashRing.position.y = 0.06;
    this.scene.add(this.splashRing);

    this.crosshairGroup = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.45, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    outerRing.rotation.x = -Math.PI / 2;
    const innerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.26, 18),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
    );
    innerDot.rotation.x = -Math.PI / 2;
    innerDot.position.y = 0.02;
    this.crosshairGroup.add(outerRing, innerDot);
    this.crosshairGroup.position.y = 0.08;
    this.crosshairGroup.visible = false;
    this.scene.add(this.crosshairGroup);

    window.addEventListener('resize', this.handleResize);
    this.animate();
  }

  private buildReelMesh(size: number): void {
    while (this.reelGroup.children.length > 0) {
      const c = this.reelGroup.children[0];
      this.reelGroup.remove(c);
    }
    const scale = 0.72 + ((size - 1000) / 7000) * 0.78;
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.3 });
    const spoolMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.25 });

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.06, 0.018), bodyMat);
    stem.position.set(0, 0.025, 0);

    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.026 * scale, 0.026 * scale, 0.042 * scale, 14), spoolMat);
    spool.rotation.x = Math.PI / 2;
    spool.position.set(0, -0.01, -0.025 * scale);

    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.025 * scale, 10, 10), bodyMat);
    housing.position.set(0, -0.01, 0.015);

    this.reelGroup.add(stem, spool, housing);
    this.currentReelSize = size;
  }

  public updateState(state: SceneVisualState): void {
    this.latestState = state;
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private updateRodGeometry(
    lengthM: number,
    stiffness: number,
    tipAction: number,
    bendLoad: number,
    lateralLoad: number,
    tipBiteDip: number,
    broken: boolean
  ): THREE.Vector3 {
    const visualLen = Math.max(1.3, Math.min(2.75, lengthM)) * 0.92;
    const flexFactor = (1.32 - stiffness * 0.65) * Math.min(1.6, bendLoad);

    for (let i = 0; i <= this.rodSegments; i++) {
      const t = i / this.rodSegments;
      const curvePower = 1.65 + tipAction * 1.45;
      let bendDown = Math.pow(t, curvePower) * flexFactor * visualLen * 0.42;

      if (tipBiteDip > 0.001 && t > 0.65) {
        const tipT = (t - 0.65) / 0.35;
        bendDown += Math.pow(tipT, 1.8) * tipBiteDip * 0.24;
      }

      const bendSide = Math.pow(t, 2.0) * lateralLoad * visualLen * 0.26;

      let z = -t * visualLen;
      let y = 0.08 * t - bendDown;
      let x = bendSide;

      if (broken && t > 0.55) {
        const bt = (t - 0.55) / 0.45;
        z = -0.55 * visualLen - bt * visualLen * 0.15;
        y -= bt * 0.55;
        x += bt * 0.18;
      }

      this.rodPoints[i].set(x, y, z);
    }

    const curve = new THREE.CatmullRomCurve3(this.rodPoints);
    const newGeo = new THREE.TubeGeometry(curve, 18, 0.0075, 6, false);
    this.rodLineMesh.geometry.dispose();
    this.rodLineMesh.geometry = newGeo;

    const tipLocal = this.rodPoints[this.rodSegments];
    this.rodTipSphere.position.copy(tipLocal);
    return tipLocal;
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animFrameId = requestAnimationFrame(this.animate);

    const elapsed = this.clock.getElapsedTime();

    const wPos = this.waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i);
      const wz = wPos.getZ(i);
      const wave =
        Math.sin(wx * 0.18 + elapsed * 1.6) * 0.045 +
        Math.cos(wz * 0.22 + elapsed * 1.25) * 0.04;
      wPos.setY(i, this.waterBaseY[i] + wave);
    }
    wPos.needsUpdate = true;

    const st = this.latestState;
    if (st) {
      const totalYaw = st.spot.facingYaw + st.aimYawOffsetRad;
      this.anglerGroup.position.set(st.spot.x, 1.0, st.spot.z);
      this.anglerGroup.rotation.y = totalYaw;

      const camOffset = new THREE.Vector3(0, 1.85, 0.45);
      camOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), totalYaw);
      this.camera.position.set(
        st.spot.x + camOffset.x,
        1.0 + camOffset.y,
        st.spot.z + camOffset.z
      );
      const lookDir = new THREE.Vector3(0, -0.18, -1).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        totalYaw
      );
      this.camera.lookAt(
        this.camera.position.x + lookDir.x * 25,
        this.camera.position.y + lookDir.y * 25,
        this.camera.position.z + lookDir.z * 25
      );

      if (this.currentRodColor !== st.loadout.rod.accentColor) {
        (this.rodLineMesh.material as THREE.MeshStandardMaterial).color.set(
          st.loadout.rod.accentColor
        );
        this.currentRodColor = st.loadout.rod.accentColor;
      }
      if (this.currentReelSize !== st.loadout.reel.size) {
        this.buildReelMesh(st.loadout.reel.size);
      }

      const idleBreath = Math.sin(elapsed * 2.1) * 0.015;
      this.rodPivot.rotation.x = 0.22 + idleBreath + st.rodPitchImpulse * 0.55;
      this.rodPivot.rotation.z = -st.rodRollImpulse * 0.35;
      this.rodPivot.rotation.y = -st.rodRollImpulse * 0.25;

      this.currentRodLength = st.loadout.rod.lengthM;
      this.updateRodGeometry(
        this.currentRodLength,
        st.loadout.rod.stiffness,
        st.loadout.rod.tipAction,
        st.rodBendLoad,
        st.rodLateralLoad,
        st.tipBiteDip,
        st.rodBroken
      );

      const tipMat = this.rodTipSphere.material as THREE.MeshBasicMaterial;
      if (st.phase === 'bite' || st.tipBiteDip > 0.15) {
        tipMat.color.set('#ef4444');
        this.rodTipSphere.scale.setScalar(1.45);
      } else {
        tipMat.color.set('#f97316');
        this.rodTipSphere.scale.setScalar(1.0);
      }

      this.anglerGroup.updateMatrixWorld(true);
      const tipWorld = new THREE.Vector3();
      this.rodTipSphere.getWorldPosition(tipWorld);

      if (st.phase === 'aiming') {
        this.crosshairGroup.visible = true;
        const forwardX = -Math.sin(totalYaw);
        const forwardZ = -Math.cos(totalYaw);
        const cx = Math.max(-LAKE_HALF_M + 2, Math.min(LAKE_HALF_M - 2, st.spot.x + forwardX * st.crosshairDistanceM));
        const cz = Math.max(-LAKE_HALF_M + 2, Math.min(LAKE_HALF_M - 2, st.spot.z + forwardZ * st.crosshairDistanceM));
        this.crosshairGroup.position.set(cx, 0.09, cz);
        const pulse = 1 + Math.sin(elapsed * 10) * 0.1;
        this.crosshairGroup.scale.setScalar(pulse);
      } else {
        this.crosshairGroup.visible = false;
      }

      if (st.lureVisible) {
        this.lureMesh.visible = true;
        this.lureMesh.position.set(st.lureWorldPos.x, st.lureWorldPos.y, st.lureWorldPos.z);
        (this.lureMesh.material as THREE.MeshStandardMaterial).color.set(st.loadout.lure.colorHex);

        this.fishingLine.visible = true;
        const lureVec = this.lureMesh.position;
        const dist = tipWorld.distanceTo(lureVec);
        const sag = st.lineSlack * Math.min(2.2, dist * 0.08);

        for (let i = 0; i <= this.lineSegments; i++) {
          const t = i / this.lineSegments;
          const lx = THREE.MathUtils.lerp(tipWorld.x, lureVec.x, t);
          const lz = THREE.MathUtils.lerp(tipWorld.z, lureVec.z, t);
          const parabola = 4 * t * (1 - t);
          const ly = THREE.MathUtils.lerp(tipWorld.y, lureVec.y, t) - parabola * sag;
          this.fishingLinePositions[i * 3] = lx;
          this.fishingLinePositions[i * 3 + 1] = ly;
          this.fishingLinePositions[i * 3 + 2] = lz;
        }
        this.fishingLine.geometry.attributes.position.needsUpdate = true;
      } else {
        this.lureMesh.visible = false;
        this.fishingLine.visible = false;
      }

      if (st.splashPulse > 0.01) {
        this.splashRing.position.set(st.lureWorldPos.x, 0.07, st.lureWorldPos.z);
        const s = 0.6 + (1 - st.splashPulse) * 4.2;
        this.splashRing.scale.setScalar(s);
        (this.splashRing.material as THREE.MeshBasicMaterial).opacity = st.splashPulse * 0.75;
      } else {
        (this.splashRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
