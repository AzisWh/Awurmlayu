#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pkgPath = path.join(rootDir, 'package.json');
const appJsonPath = path.join(rootDir, 'app.json');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const target = args.find((a) => !a.startsWith('-'));

if (!target) {
  console.error('Usage: npm run bump <1.0.2 | patch | minor | major> [--dry-run]');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
const currentVersion = appJson.expo?.version || pkg.version || '1.0.0';

function computeNextVersion(current, input) {
  if (/^\d+\.\d+\.\d+$/.test(input)) {
    return input;
  }
  const match = current.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) {
    throw new Error(`Current version "${current}" is not valid X.Y.Z semver.`);
  }
  let [major, minor, patch] = match.slice(1).map(Number);
  if (input === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (input === 'minor') {
    minor += 1;
    patch = 0;
  } else if (input === 'patch') {
    patch += 1;
  } else {
    throw new Error(`Invalid version "${input}". Use X.Y.Z (e.g. 1.0.2) or patch/minor/major.`);
  }
  return `${major}.${minor}.${patch}`;
}

let nextVersion;
try {
  nextVersion = computeNextVersion(currentVersion, target);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const currentIosBuild = Number(appJson.expo?.ios?.buildNumber || 1);
const currentAndroidCode = Number(appJson.expo?.android?.versionCode || 1);
const nextBuildNumber = Math.max(currentIosBuild, currentAndroidCode) + 1;

pkg.version = nextVersion;
appJson.expo.version = nextVersion;
appJson.expo.ios = {
  ...(appJson.expo.ios || {}),
  buildNumber: String(nextBuildNumber),
};
appJson.expo.android = {
  ...(appJson.expo.android || {}),
  versionCode: nextBuildNumber,
};

if (dryRun) {
  console.log(
    `[dry-run] ${currentVersion} (build ${Math.max(currentIosBuild, currentAndroidCode)}) -> ${nextVersion} (build ${nextBuildNumber})`,
  );
  process.exit(0);
}

fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`, 'utf8');

console.log(
  `Bumped version: ${currentVersion} -> ${nextVersion} (iOS buildNumber: "${nextBuildNumber}", Android versionCode: ${nextBuildNumber})`,
);
console.log('Updated package.json and app.json.');
