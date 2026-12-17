// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TevzaviCoreHaptics",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "TevzaviCoreHaptics",
            targets: ["CoreHapticsPlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")
    ],
    targets: [
        .target(
            name: "CoreHapticsPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor")
            ],
            path: "ios/Sources/CoreHapticsPlugin")
    ]
)
