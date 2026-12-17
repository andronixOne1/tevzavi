require 'json'

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

Pod::Spec.new do |s|
  s.name = 'TevzaviCoreHaptics'
  s.version = package['version']
  s.summary = package['description']
  s.license = 'MIT'
  s.homepage = 'https://github.com/andronixOne1/tevzavi'
  s.author = 'Tevzavi'
  s.source = { :git => 'https://github.com/andronixOne1/tevzavi.git', :tag => s.version.to_s }
  s.source_files = 'ios/Sources/CoreHapticsPlugin/**/*.{swift,h,m,c,cc,mm,cpp}'
  s.ios.deployment_target = '16.0'
  s.dependency 'Capacitor'
  s.frameworks = 'CoreHaptics'
  s.swift_version = '5.9'
end
