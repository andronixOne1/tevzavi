import { Euler, Quaternion } from 'three';

/**
 * Mandatory Mobile Gyroscope & Accelerometer controller.
 * Drives live rod pitch/roll orientation, micro-twitches, stepped jigs,
 * and hookset strikes purely from physical device movement.
 * Uses singularity-free 3D Quaternion relative rotation so playing
 * standing, sitting, or lying down on your back/side never gimbal-locks.
 */

const D2R = Math.PI / 180;
const GLITCH_DOT_THRESHOLD = Math.cos(35 * D2R); // >70° jump in one frame = OS Euler-flip glitch

export interface GyroCallbacks {
  onJigImpulse: (
    strength: number,
    lateralDir: number,
    isHardStrike: boolean,
    isMicroTwitch?: boolean
  ) => void;
  onTiltUpdate?: (pitchRad: number, rollRad: number, yawRad: number, pitchRateDegS: number) => void;
}

export class GyroController {
  private active = false;
  private lastStandardFlickMs = 0;
  private lastMicroTwitchMs = 0;
  private callbacks: GyroCallbacks;
  private motionHandler: (e: DeviceMotionEvent) => void;
  private orientHandler: (e: DeviceOrientationEvent) => void;
  private baseQuat: Quaternion | null = null;
  private prevQuat: Quaternion | null = null;
  private glitchFrames = 0;
  private readonly tmpEuler = new Euler();
  private readonly relEuler = new Euler();
  private readonly curQuat = new Quaternion();
  private readonly invBaseQuat = new Quaternion();
  private readonly relQuat = new Quaternion();
  private smoothYawRad = 0;
  private smoothPitchRad = 0;
  private smoothRollRad = 0;
  private latestPitchRateDegS = 0;
  private gravX = 0;
  private gravY = 0;
  private gravZ = 0;
  private gravInit = false;
  private lastValidRotMs = 0;
  private prevOrientTimeMs = 0;
  private prevPitchRad = 0;
  private prevRollRad = 0;
  private prevYawRad = 0;

  constructor(callbacks: GyroCallbacks) {
    this.callbacks = callbacks;

    this.motionHandler = (e: DeviceMotionEvent) => {
      if (!this.active) return;
      const now = performance.now();

      const rot = e.rotationRate;
      const acc = e.acceleration;

      let gyroMag = 0;
      let microGyroMag = 0;
      let lateral = 0;
      let pitchRate = 0;
      if (rot && (rot.alpha !== null || rot.beta !== null || rot.gamma !== null)) {
        const signedBetaRate = rot.beta ?? 0;
        this.latestPitchRateDegS = this.latestPitchRateDegS * 0.55 + signedBetaRate * 0.45;
        pitchRate = Math.abs(signedBetaRate);
        const yawRate = rot.alpha ?? 0;
        const rollRate = rot.gamma ?? 0;
        gyroMag = Math.hypot(pitchRate, Math.abs(yawRate) * 0.85, Math.abs(rollRate) * 0.55);
        // Pitch/roll-weighted magnitude so delicate wrist trembles register without false yaw-turn triggers
        microGyroMag = Math.hypot(pitchRate, Math.abs(rollRate) * 0.8, Math.abs(yawRate) * 0.45);
        lateral = Math.max(-1, Math.min(1, (yawRate + rollRate * 0.5) / 160));
        if (gyroMag > 5) {
          this.lastValidRotMs = now;
        }
      }

      let accMag = 0;
      if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
        accMag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      }
      // Android fallback: when e.acceleration is null/zero, high-pass filter accelerationIncludingGravity
      if (accMag <= 0.05) {
        const accG = e.accelerationIncludingGravity;
        if (accG && accG.x !== null && accG.y !== null && accG.z !== null) {
          const ax = accG.x;
          const ay = accG.y;
          const az = accG.z;
          if (!this.gravInit) {
            this.gravX = ax;
            this.gravY = ay;
            this.gravZ = az;
            this.gravInit = true;
          } else {
            const alpha = 0.82;
            this.gravX = alpha * this.gravX + (1 - alpha) * ax;
            this.gravY = alpha * this.gravY + (1 - alpha) * ay;
            this.gravZ = alpha * this.gravZ + (1 - alpha) * az;
            accMag = Math.hypot(ax - this.gravX, ay - this.gravY, az - this.gravZ);
          }
        }
      }

      // Standard rod flicks AND delicate micro-twitches (mormyshing trembles)
      // Use separate cooldown gates so a micro-twitch ramp-up NEVER blocks a full hookset flick.
      const isStandardFlick = gyroMag > 60 || accMag > 3.8;
      const isMicroTwitch = !isStandardFlick && (microGyroMag > 26 || accMag > 1.7);

      if (isStandardFlick && now - this.lastStandardFlickMs > 180) {
        this.lastStandardFlickMs = now;
        // Suppress trailing deceleration micro-twitch right after a full flick
        this.lastMicroTwitchMs = now;
        const strength = Math.min(1.5, Math.max(gyroMag / 225, accMag / 13.5, 0.38));
        const isHardStrike = gyroMag > 195 || accMag > 11.2 || pitchRate > 175;
        this.callbacks.onJigImpulse(strength, lateral, isHardStrike, false);
      } else if (
        isMicroTwitch &&
        now - this.lastMicroTwitchMs > 125 &&
        now - this.lastStandardFlickMs > 180
      ) {
        this.lastMicroTwitchMs = now;
        const strength = Math.max(
          0.16,
          Math.min(0.42, Math.max(microGyroMag / 145, accMag / 9.5))
        );
        this.callbacks.onJigImpulse(strength, lateral, false, true);
      }
    };

    this.orientHandler = (e: DeviceOrientationEvent) => {
      if (!this.active || !this.callbacks.onTiltUpdate) return;
      const alpha = e.alpha ?? 0;
      const beta = e.beta ?? 50;
      const gamma = e.gamma ?? 0;

      // Convert W3C intrinsic Z-X'-Y'' device orientation directly into a unit Quaternion
      // (eliminates Euler flips at gamma = ±90° and beta = ±90°/±180° when lying down!)
      this.tmpEuler.set(beta * D2R, gamma * D2R, alpha * D2R, 'ZXY');
      this.curQuat.setFromEuler(this.tmpEuler);

      // Capture the user's exact neutral posture quaternion (standing, sitting, or lying down)
      if (!this.baseQuat) {
        this.baseQuat = this.curQuat.clone();
        this.prevQuat = this.curQuat.clone();
        this.glitchFrames = 0;
        return;
      }

      // Guard against 1-frame OS Euler-flip desync spikes (>70° jump in ~16ms)
      if (this.prevQuat) {
        const dot = Math.abs(this.prevQuat.dot(this.curQuat));
        if (dot < GLITCH_DOT_THRESHOLD && this.glitchFrames < 2) {
          this.glitchFrames += 1;
          return;
        }
        this.glitchFrames = 0;
        this.prevQuat.copy(this.curQuat);
      } else {
        this.prevQuat = this.curQuat.clone();
      }

      // Relative rotation in the phone's own local frame (posture-independent!)
      this.invBaseQuat.copy(this.baseQuat).invert();
      this.relQuat.copy(this.invBaseQuat).multiply(this.curQuat);
      // Shortest-arc hemisphere normalization (Three.js Quaternion has no .negate())
      if (this.relQuat.w < 0) {
        this.relQuat.set(-this.relQuat.x, -this.relQuat.y, -this.relQuat.z, -this.relQuat.w);
      }

      // Decompose smoothly around local face-relative axes
      this.relEuler.setFromQuaternion(this.relQuat, 'YXZ');
      const targetPitchRad = Math.max(-0.55, Math.min(0.82, this.relEuler.x));
      const targetYawRad = this.relEuler.y;
      const targetRollRad = Math.max(-0.65, Math.min(0.65, -this.relEuler.z));

      // Orientation-delta flick fallback for Android devices where rotationRate is missing or reported in rad/s
      const now = performance.now();
      if (this.prevOrientTimeMs > 0) {
        const dtS = Math.max(0.008, Math.min(0.12, (now - this.prevOrientTimeMs) / 1000));
        if (now - this.lastValidRotMs > 500) {
          const dPitchDegS = (Math.abs(targetPitchRad - this.prevPitchRad) / dtS) * (180 / Math.PI);
          const dRollDegS = (Math.abs(targetRollRad - this.prevRollRad) / dtS) * (180 / Math.PI);
          const rawDYaw = ((targetYawRad - this.prevYawRad + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          const dYawDegS = (Math.abs(rawDYaw) / dtS) * (180 / Math.PI);
          const orientGyroMag = Math.hypot(dPitchDegS, dYawDegS * 0.85, dRollDegS * 0.55);
          const orientMicroMag = Math.hypot(dPitchDegS, dRollDegS * 0.8, dYawDegS * 0.45);
          const lateral = Math.max(-1, Math.min(1, ((rawDYaw / dtS) * (180 / Math.PI) + dRollDegS * 0.5) / 160));
          if (orientGyroMag > 65 && now - this.lastStandardFlickMs > 180) {
            this.lastStandardFlickMs = now;
            this.lastMicroTwitchMs = now;
            const strength = Math.min(1.5, Math.max(orientGyroMag / 225, 0.42));
            const isHardStrike = orientGyroMag > 195 || dPitchDegS > 175;
            this.callbacks.onJigImpulse(strength, lateral, isHardStrike, false);
          } else if (
            orientMicroMag > 30 &&
            now - this.lastMicroTwitchMs > 125 &&
            now - this.lastStandardFlickMs > 180
          ) {
            this.lastMicroTwitchMs = now;
            const strength = Math.max(0.16, Math.min(0.42, orientMicroMag / 145));
            this.callbacks.onJigImpulse(strength, lateral, false, true);
          }
        }
      }
      this.prevOrientTimeMs = now;
      this.prevPitchRad = targetPitchRad;
      this.prevRollRad = targetRollRad;
      this.prevYawRad = targetYawRad;

      // Hand-shake dampening: tiny micro-tremors (< 1.5 deg) are strongly filtered out,
      // while intentional turns/tilts glide smoothly. Shortest-angle wrap for yaw (±π).
      const yawDelta =
        ((targetYawRad - this.smoothYawRad + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const yawAlpha = Math.abs(yawDelta) < 0.026 ? 0.03 : 0.14;
      this.smoothYawRad += yawDelta * yawAlpha;
      // Keep smoothYawRad bounded within [-π, π]
      if (this.smoothYawRad > Math.PI) this.smoothYawRad -= Math.PI * 2;
      else if (this.smoothYawRad < -Math.PI) this.smoothYawRad += Math.PI * 2;

      const pitchDelta = targetPitchRad - this.smoothPitchRad;
      const pitchAlpha = Math.abs(pitchDelta) < 0.026 ? 0.06 : 0.2;
      this.smoothPitchRad += pitchDelta * pitchAlpha;

      const rollDelta = targetRollRad - this.smoothRollRad;
      const rollAlpha = Math.abs(rollDelta) < 0.026 ? 0.06 : 0.2;
      this.smoothRollRad += rollDelta * rollAlpha;

      this.callbacks.onTiltUpdate(
        this.smoothPitchRad,
        this.smoothRollRad,
        this.smoothYawRad,
        this.latestPitchRateDegS
      );
    };
  }

  public static isAvailable(): boolean {
    return (
      typeof window !== 'undefined' &&
      ('DeviceMotionEvent' in window || 'DeviceOrientationEvent' in window)
    );
  }

  /**
   * Requests permission (iOS 13+ requires user gesture) and verifies that
   * real gyroscope/motion sensor events are firing before resolving ok: true.
   */
  public async enableAndVerify(): Promise<{ ok: boolean; reason?: string }> {
    if (!GyroController.isAvailable()) {
      return {
        ok: false,
        reason:
          'No gyroscope / motion sensor API detected on this device. Tevzavi requires a phone with a gyroscope.',
      };
    }

    try {
      const dme = DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof dme.requestPermission === 'function') {
        const res = await dme.requestPermission();
        if (res !== 'granted') {
          return {
            ok: false,
            reason:
              'Motion & Gyroscope access was declined. Enable motion sensors in your browser settings and reload to play.',
          };
        }
      }

      const doe = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof doe.requestPermission === 'function') {
        const res = await doe.requestPermission();
        if (res !== 'granted') {
          return {
            ok: false,
            reason:
              'Device Orientation access was declined. Enable orientation sensors and reload to play.',
          };
        }
      }
    } catch (err) {
      return {
        ok: false,
        reason:
          err instanceof Error
            ? `Sensor permission failed: ${err.message}`
            : 'Gyroscope permission was denied.',
      };
    }

    // Verify that the device actually emits motion/orientation sensor readings (blocks desktop/no-gyro)
    const sensorAlive = await new Promise<boolean>((resolve) => {
      let resolved = false;
      const done = (ok: boolean) => {
        if (resolved) return;
        resolved = true;
        window.removeEventListener('devicemotion', onCheckMotion, true);
        window.removeEventListener('deviceorientation', onCheckOrient, true);
        resolve(ok);
      };

      const onCheckMotion = (e: DeviceMotionEvent) => {
        const hasRot =
          e.rotationRate &&
          (e.rotationRate.alpha !== null ||
            e.rotationRate.beta !== null ||
            e.rotationRate.gamma !== null);
        const hasAcc =
          e.accelerationIncludingGravity &&
          (e.accelerationIncludingGravity.x !== null ||
            e.accelerationIncludingGravity.y !== null ||
            e.accelerationIncludingGravity.z !== null);
        if (hasRot || hasAcc) done(true);
      };

      const onCheckOrient = (e: DeviceOrientationEvent) => {
        if (e.alpha !== null || e.beta !== null || e.gamma !== null) {
          done(true);
        }
      };

      window.addEventListener('devicemotion', onCheckMotion, true);
      window.addEventListener('deviceorientation', onCheckOrient, true);
      window.setTimeout(() => done(false), 1300);
    });

    if (!sensorAlive) {
      return {
        ok: false,
        reason:
          'No live gyroscope readings detected. Open Tevzavi on a smartphone over HTTPS and allow Motion & Orientation access.',
      };
    }

    if (!this.active) {
      this.active = true;
      window.addEventListener('devicemotion', this.motionHandler, true);
      window.addEventListener('deviceorientation', this.orientHandler, true);
    }

    return { ok: true };
  }

  public disable(): void {
    if (!this.active) return;
    this.active = false;
    this.gravInit = false;
    this.prevOrientTimeMs = 0;
    window.removeEventListener('devicemotion', this.motionHandler, true);
    window.removeEventListener('deviceorientation', this.orientHandler, true);
  }

  public recenter(): void {
    this.baseQuat = null;
    this.prevQuat = null;
    this.glitchFrames = 0;
    this.smoothYawRad = 0;
    this.smoothPitchRad = 0;
    this.smoothRollRad = 0;
    this.gravInit = false;
    this.prevOrientTimeMs = 0;
  }

  public isEnabled(): boolean {
    return this.active;
  }
}
