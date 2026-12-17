import Foundation
import Capacitor
import CoreHaptics

@objc(CoreHapticsPlugin)
public class CoreHapticsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CoreHapticsPlugin"
    public let jsName = "CoreHaptics"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "prepare", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "transient", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "continuous", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pattern", returnType: CAPPluginReturnPromise)
    ]

    private var engine: CHHapticEngine?
    private var engineNeedsStart = true

    private func clamp01(_ v: Float) -> Float {
        return max(0.0, min(1.0, v))
    }

    private func ensureEngineRunning() -> CHHapticEngine? {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else {
            return nil
        }

        if engine == nil {
            do {
                let newEngine = try CHHapticEngine()
                newEngine.isAutoShutdownEnabled = false
                newEngine.resetHandler = { [weak self] in
                    self?.engineNeedsStart = true
                    do {
                        try self?.engine?.start()
                        self?.engineNeedsStart = false
                    } catch {
                        self?.engineNeedsStart = true
                    }
                }
                newEngine.stoppedHandler = { [weak self] _ in
                    self?.engineNeedsStart = true
                }
                engine = newEngine
                engineNeedsStart = true
            } catch {
                return nil
            }
        }

        if engineNeedsStart, let eng = engine {
            do {
                try eng.start()
                engineNeedsStart = false
            } catch {
                return nil
            }
        }

        return engine
    }

    @objc public func isSupported(_ call: CAPPluginCall) {
        let supported = CHHapticEngine.capabilitiesForHardware().supportsHaptics
        call.resolve(["supported": supported])
    }

    @objc public func prepare(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let ready = self.ensureEngineRunning() != nil
            call.resolve(["ready": ready])
        }
    }

    @objc public func transient(_ call: CAPPluginCall) {
        let intensity = clamp01(call.getFloat("intensity") ?? 0.5)
        let sharpness = clamp01(call.getFloat("sharpness") ?? 0.5)

        DispatchQueue.main.async {
            guard let eng = self.ensureEngineRunning() else {
                call.resolve(["played": false])
                return
            }
            do {
                let iParam = CHHapticEventParameter(parameterID: .hapticIntensity, value: intensity)
                let sParam = CHHapticEventParameter(parameterID: .hapticSharpness, value: sharpness)
                let event = CHHapticEvent(
                    eventType: .hapticTransient,
                    parameters: [iParam, sParam],
                    relativeTime: 0
                )
                let pattern = try CHHapticPattern(events: [event], parameters: [])
                let player = try eng.makePlayer(with: pattern)
                try player.start(atTime: CHHapticTimeImmediate)
                call.resolve(["played": true])
            } catch {
                self.engineNeedsStart = true
                call.resolve(["played": false])
            }
        }
    }

    @objc public func continuous(_ call: CAPPluginCall) {
        let intensity = clamp01(call.getFloat("intensity") ?? 0.3)
        let sharpness = clamp01(call.getFloat("sharpness") ?? 0.3)
        let durationMs = max(15.0, min(2000.0, call.getDouble("durationMs") ?? 80.0))
        let durationSec = durationMs / 1000.0

        DispatchQueue.main.async {
            guard let eng = self.ensureEngineRunning() else {
                call.resolve(["played": false])
                return
            }
            do {
                let iParam = CHHapticEventParameter(parameterID: .hapticIntensity, value: intensity)
                let sParam = CHHapticEventParameter(parameterID: .hapticSharpness, value: sharpness)
                let event = CHHapticEvent(
                    eventType: .hapticContinuous,
                    parameters: [iParam, sParam],
                    relativeTime: 0,
                    duration: durationSec
                )
                let pattern = try CHHapticPattern(events: [event], parameters: [])
                let player = try eng.makePlayer(with: pattern)
                try player.start(atTime: CHHapticTimeImmediate)
                call.resolve(["played": true])
            } catch {
                self.engineNeedsStart = true
                call.resolve(["played": false])
            }
        }
    }

    @objc public func pattern(_ call: CAPPluginCall) {
        guard let rawEvents = call.getArray("events") as? [[String: Any]], !rawEvents.isEmpty else {
            call.resolve(["played": false])
            return
        }

        DispatchQueue.main.async {
            guard let eng = self.ensureEngineRunning() else {
                call.resolve(["played": false])
                return
            }
            do {
                var hapticEvents: [CHHapticEvent] = []
                for item in rawEvents {
                    let typeStr = (item["type"] as? String) ?? "transient"
                    let timeMs = (item["timeMs"] as? Double) ?? Double(item["timeMs"] as? Int ?? 0)
                    let relTime = max(0.0, timeMs / 1000.0)
                    let intensityVal = Float((item["intensity"] as? Double) ?? 0.5)
                    let sharpnessVal = Float((item["sharpness"] as? Double) ?? 0.5)
                    let iParam = CHHapticEventParameter(parameterID: .hapticIntensity, value: self.clamp01(intensityVal))
                    let sParam = CHHapticEventParameter(parameterID: .hapticSharpness, value: self.clamp01(sharpnessVal))

                    if typeStr == "continuous" {
                        let durMs = (item["durationMs"] as? Double) ?? Double(item["durationMs"] as? Int ?? 60)
                        let durSec = max(0.015, min(2.0, durMs / 1000.0))
                        hapticEvents.append(CHHapticEvent(
                            eventType: .hapticContinuous,
                            parameters: [iParam, sParam],
                            relativeTime: relTime,
                            duration: durSec
                        ))
                    } else {
                        hapticEvents.append(CHHapticEvent(
                            eventType: .hapticTransient,
                            parameters: [iParam, sParam],
                            relativeTime: relTime
                        ))
                    }
                }

                let pattern = try CHHapticPattern(events: hapticEvents, parameters: [])
                let player = try eng.makePlayer(with: pattern)
                try player.start(atTime: CHHapticTimeImmediate)
                call.resolve(["played": true])
            } catch {
                self.engineNeedsStart = true
                call.resolve(["played": false])
            }
        }
    }
}
