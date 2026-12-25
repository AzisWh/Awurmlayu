import assert from 'node:assert/strict';

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function interpolateAngleDegrees(currentDeg, targetDeg, alpha) {
  const delta = ((targetDeg - currentDeg + 540) % 360) - 180;
  return (currentDeg + delta * alpha + 360) % 360;
}

function computeBearingDegrees(fromLngLat, toLngLat) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const lat1 = toRad(fromLngLat[1]);
  const lat2 = toRad(toLngLat[1]);
  const dLng = toRad(toLngLat[0] - fromLngLat[0]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

// 1. 3.2 km northbound track from Simpang Lima Semarang
const straightPoints = [];
for (let i = 0; i <= 32; i++) {
  straightPoints.push([-6.9904 + i * 0.0009, 110.4229]);
}
let total = 0;
for (let i = 1; i < straightPoints.length; i++) {
  total += haversineMeters(
    straightPoints[i - 1][0],
    straightPoints[i - 1][1],
    straightPoints[i][0],
    straightPoints[i][1],
  );
}
assert.ok(total > 3150 && total < 3250, `Expected ~3200m track, got ${total}`);
assert.equal(Math.floor(total / 1000), 3, 'Expected 3 kilometer milestones (1K, 2K, 3K)');

// 2. Northbound bearing should be ~0 degrees, eastbound ~90 degrees
const northBearing = computeBearingDegrees([110.4229, -6.9904], [110.4229, -6.9804]);
assert.ok(northBearing < 1 || northBearing > 359, `Expected ~0 deg northbound, got ${northBearing}`);

const eastBearing = computeBearingDegrees([110.4229, -6.9904], [110.4329, -6.9904]);
assert.ok(Math.abs(eastBearing - 90) < 1, `Expected ~90 deg eastbound, got ${eastBearing}`);

// 3. Shortest-path angle smoothing across north wrap (350 <-> 10)
const midForward = interpolateAngleDegrees(350, 10, 0.5);
assert.ok(
  Math.abs(midForward - 0) < 1e-6 || Math.abs(midForward - 360) < 1e-6,
  `Expected 0 deg across 350 -> 10 wrap, got ${midForward}`,
);

const midBackward = interpolateAngleDegrees(10, 350, 0.5);
assert.ok(
  Math.abs(midBackward - 0) < 1e-6 || Math.abs(midBackward - 360) < 1e-6,
  `Expected 0 deg across 10 -> 350 wrap, got ${midBackward}`,
);

console.log('PASS: flyover geometry & bearing interpolation checks (4/4)');
