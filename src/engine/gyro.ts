/**
 * Mobile Gyroscope & Accelerometer controller for jigging/twitching the rod
 * and setting the hook with a wrist flick.
 */

export interface GyroCallbacks {
  onJigImpulse: (strength: number, lateralDir: number) => void;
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

      // Use rotationRate (gyroscope) primarily, with linear acceleration fallback
      const rot = e.rotationRate;
      const acc = e.acceleration;

      let gyroMag = 0;
      let lateral = 0;
      if (rot && (rot.alpha !== null || rot.beta !== null || rot.gamma !== null)) {
        const pitchRate = Math.abs(rot.beta ?? 0);
        const yawRate = rot.alpha ?? 0;
        const rollRate = rot.gamma ?? 0;
        gyroMag = Math.hypot(pitchRate, Math.abs(yawRate) * 0.85, Math.abs(rollRate) * 0.5);
        lateral = Math.max(-1, Math.min(1, (yawRate + rollRate * 0.5) / 180));
      }

      let accMag = 0;
      if (acc && (acc.x !== null || acc.y !== null || acc.z !== null)) {
        accMag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      }

      // Trigger a jig/twitch impulse when the user flicks the phone
      const triggeredByGyro = gyroMag > 115; // deg/s
      const triggeredByAcc = accMag > 6.5; // m/s^2

      if ((triggeredByGyro || triggeredByAcc) && now - this.lastJigMs > 240) {
        this.lastJigMs = now;
        const strength = Math.min(
          1.4,
          Math.max(gyroMag / 220, accMag / 14, 0.45)
        );
        this.callbacks.onJigImpulse(strength, lateral);
      }
    };

    this.orientHandler = (e: DeviceOrientationEvent) => {
      if (!this.active || !this.callbacks.onTiltUpdate) return;
      // beta: front-to-back tilt (-180..180), gamma: left-to-right tilt (-90..90)
      const beta = e.beta ?? 45;
      const gamma = e.gamma ?? 0;
      const pitchRad = Math.max(-0.5, Math.min(0.6, ((beta - 45) * Math.PI) / 180));
      const rollRad = Math.max(-0.6, Math.min(0.6, (gamma * Math.PI) / 180));
      this.callbacks.onTiltUpdate(pitchRad, rollRad);
    };
  }

  public static isAvailable(): boolean {
    return typeof window !== 'undefined' && ('DeviceMotionEvent' in window || 'DeviceOrientationEvent' in window);
  }

  public async enable(): Promise<{ ok: boolean; reason?: string }> {
    if (!GyroController.isAvailable()) {
      return { ok: false, reason: 'Gyroscope sensors not available on this device.' };
    }

    try {
      // iOS 13+ requires explicit permission inside a user gesture
      const dme = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> };
      if (typeof dme.requestPermission === 'function') {
        const res = await dme.requestPermission();
        if (res !== 'granted') {
          return { ok: false, reason: 'Motion sensor permission was denied.' };
        }
      }
      const doe = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> };
      if (typeof doe.requestPermission === 'function') {
        const res = await doe.requestPermission();
        if (res !== 'granted') {
          return { ok: false, reason: 'Orientation sensor permission was denied.' };
        }
      }
    } catch (err) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : 'Failed to request gyroscope permission.',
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
