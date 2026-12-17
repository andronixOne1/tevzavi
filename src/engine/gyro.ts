export interface GyroCallbacks {
  onJigImpulse: (strength: number, lateralDir: number, isHardStrike: boolean) => void;
  onTiltUpdate?: (pitchRad: number, rollRad: number) => void;
}

export class GyroController {
  private active = false;
  private lastJigMs = 0;
  private callbacks: GyroCallbacks;
  private motionHandler: (e: DeviceMotionEvent) => void;
  private orientHandler: (e: DeviceOrientationEvent) => void;

  constructor(callbacks: GyroCallbacks) {
    this.callbacks = callbacks;

    this.motionHandler = (e: DeviceMotionEvent) => {
      if (!this.active) return;
      const now = performance.now();

      const rot = e.rotationRate;
      const acc = e.acceleration;

      let gyroMag = 0;
      let lateral = 0;
      let pitchRate = 0;
      if (rot && (rot.alpha !== null || rot.beta !== null || rot.gamma !== null)) {
        pitchRate = Math.abs(rot.beta ?? 0);
        const yawRate = rot.alpha ?? 0;
        const rollRate = rot.gamma ?? 0;
        gyroMag = Math.hypot(pitchRate, Math.abs(yawRate) * 0.85, Math.abs(rollRate) * 0.55);
        lateral = Math.max(-1, Math.min(1, (yawRate + rollRate * 0.5) / 160));
      }

      let accMag = 0;
      if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
        accMag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      }

      const triggeredByGyro = gyroMag > 72;
      const triggeredByAcc = accMag > 4.6;

      if ((triggeredByGyro || triggeredByAcc) && now - this.lastJigMs > 200) {
        this.lastJigMs = now;
        const strength = Math.min(
          1.5,
          Math.max(gyroMag / 190, accMag / 12, 0.35)
        );
        const isHardStrike = gyroMag > 185 || accMag > 10.5 || pitchRate > 165;
        this.callbacks.onJigImpulse(strength, lateral, isHardStrike);
      }
    };

    this.orientHandler = (e: DeviceOrientationEvent) => {
      if (!this.active || !this.callbacks.onTiltUpdate) return;
      const beta = e.beta ?? 45;
      const gamma = e.gamma ?? 0;
      const pitchRad = Math.max(-0.55, Math.min(0.75, ((beta - 45) * Math.PI) / 180));
      const rollRad = Math.max(-0.65, Math.min(0.65, (gamma * Math.PI) / 180));
      this.callbacks.onTiltUpdate(pitchRad, rollRad);
    };
  }

  public static isAvailable(): boolean {
    return (
      typeof window !== 'undefined' &&
      ('DeviceMotionEvent' in window || 'DeviceOrientationEvent' in window)
    );
  }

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
    window.removeEventListener('devicemotion', this.motionHandler, true);
    window.removeEventListener('deviceorientation', this.orientHandler, true);
  }

  public isEnabled(): boolean {
    return this.active;
  }
}
