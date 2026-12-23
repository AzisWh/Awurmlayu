import assert from 'node:assert/strict';
import {
  createElevationTrackerState,
  processElevationSample,
} from '../src/utils/elevationTracker.ts';

function runFlatNoisySemarangTest() {
  // Deterministic +-8m GPS altitude noise around 10m across 120 walking ticks
  const noisePattern = [
    0.0, 7.8, -6.5, 5.4, -7.2, 4.1, -5.9, 8.0, -7.4, 3.6, -4.8, 6.2, -6.9, 2.9, -3.5, 7.1,
  ];
  let state = createElevationTrackerState();

  for (let i = 0; i < 120; i++) {
    const altitude = 10.0 + noisePattern[i % noisePattern.length];
    state = processElevationSample(state, {
      altitude,
      altitudeAccuracy: 8,
      speedMps: 1.5, // normal brisk walk
    });
  }

  assert.ok(
    state.gainMeters <= 4.0,
    `Expected flat noisy Semarang walk gain <= 4.0m, got ${state.gainMeters.toFixed(2)}m`,
  );
  console.log(`PASS [flat-noisy-semarang]: gain = ${state.gainMeters.toFixed(2)}m (expected <= 4.0m)`);
}

function runStationaryAndPoorAccuracyTest() {
  let state = createElevationTrackerState();

  // Standing still while altitude drifts +40m -> must record 0m
  for (let i = 0; i < 30; i++) {
    state = processElevationSample(state, {
      altitude: 10 + i * 1.5,
      altitudeAccuracy: 6,
      speedMps: 0.1,
    });
  }
  assert.equal(state.gainMeters, 0, 'Stationary drift must produce 0m elevation gain');

  // Moving fast, but altitudeAccuracy is poor (> 15m) -> must record 0m
  for (let i = 0; i < 30; i++) {
    state = processElevationSample(state, {
      altitude: 10 + i * 2.0,
      altitudeAccuracy: 24,
      speedMps: 2.8,
    });
  }
  assert.equal(state.gainMeters, 0, 'Poor vertical accuracy (> 15m) must produce 0m gain');

  // Paused -> must record 0m
  for (let i = 0; i < 15; i++) {
    state = processElevationSample(state, {
      altitude: 10 + i * 3.0,
      altitudeAccuracy: 5,
      speedMps: 2.5,
      isPaused: true,
    });
  }
  assert.equal(state.gainMeters, 0, 'Paused samples must produce 0m gain');
  console.log('PASS [stationary-and-accuracy-guards]: gain = 0.00m');
}

function runRealHillClimbTest() {
  // Steady 150m climb (e.g. Tri Lomba Juang -> Gajahmungkur) with small +-1.5m sensor jitter
  const jitter = [0.6, -0.8, 1.1, -1.2, 0.4, -0.5];
  let state = createElevationTrackerState();

  for (let i = 0; i <= 150; i++) {
    state = processElevationSample(state, {
      altitude: 20 + i + jitter[i % jitter.length],
      altitudeAccuracy: 6,
      speedMps: 2.6,
    });
  }

  assert.ok(
    state.gainMeters >= 135 && state.gainMeters <= 165,
    `Expected real 150m climb gain in [135, 165]m, got ${state.gainMeters.toFixed(2)}m`,
  );
  console.log(`PASS [real-150m-climb]: gain = ${state.gainMeters.toFixed(2)}m (expected 135-165m)`);
}

runFlatNoisySemarangTest();
runStationaryAndPoorAccuracyTest();
runRealHillClimbTest();
console.log('ALL ELEVATION TRACKER TESTS PASSED');
