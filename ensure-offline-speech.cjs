const fs = require('node:fs');
const path = require('node:path');

// SDK 55's speech module otherwise leaves Apple's network fallback enabled
// when the specific requested locale cannot run on-device.
const file = path.join(__dirname, 'node_modules', 'expo-speech-recognition', 'ios', 'ExpoSpeechRecognizer.swift');
const original = `    if recognizer.supportsOnDeviceRecognition {
      request.requiresOnDeviceRecognition = options.requiresOnDeviceRecognition
    }`;
const replacement = '    request.requiresOnDeviceRecognition = options.requiresOnDeviceRecognition';
const source = fs.readFileSync(file, 'utf8');
if (source.includes(original)) {
  fs.writeFileSync(file, source.replace(original, replacement));
} else if (!source.includes(replacement)) {
  throw new Error('Review on-device recognition enforcement before updating expo-speech-recognition.');
}

