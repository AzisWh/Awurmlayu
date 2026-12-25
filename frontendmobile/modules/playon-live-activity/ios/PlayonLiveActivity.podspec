require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'PlayonLiveActivity'
  s.version        = package['version']
  s.summary        = package['description']
  s.description    = package['description']
  s.license        = 'MIT'
  s.author         = 'PlayOn'
  s.homepage       = 'https://github.com/AzisWh/Awurmlayu'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.weak_frameworks = 'ActivityKit', 'AppIntents'

  # Compile only Main App bridge + Shared attributes/intents into the pod.
  # Widget/ files are compiled exclusively by the PlayonLiveActivityExtension target.
  s.source_files = ['PlayonLiveActivityModule.swift', 'Shared/**/*.swift']

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
