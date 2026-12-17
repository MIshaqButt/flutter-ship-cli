import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Audits a Flutter project directory for 2026 Apple App Store & Google Play
 * pre-release compliance and returns a 0-100 Store Readiness Score.
 */
export function auditFlutterProject(projectDir) {
  const checks = [];

  const add = (id, status, title, detail) => {
    checks.push({ id, status, title, detail });
  };

  // 1. pubspec.yaml & version+build
  const pubspecPath = join(projectDir, 'pubspec.yaml');
  if (!existsSync(pubspecPath)) {
    add('PUB-001', 'fail', 'pubspec.yaml missing', 'Not a valid Flutter project root.');
  } else {
    const pubspec = readFileSync(pubspecPath, 'utf8');
    const verMatch = /^version:\s*(\d+\.\d+\.\d+\+\d+)/m.exec(pubspec);
    if (verMatch) {
      add('PUB-001', 'pass', 'Semantic version + build number', `Found version: ${verMatch[1]}`);
    } else {
      add('PUB-001', 'warn', 'Missing +build suffix in pubspec.yaml', 'Use format version: x.y.z+build for App Store & Play Store uploads.');
    }
  }

  // 2. Android build.gradle / build.gradle.kts
  const gradleKts = join(projectDir, 'android/app/build.gradle.kts');
  const gradleGroovy = join(projectDir, 'android/app/build.gradle');
  const gradlePath = existsSync(gradleKts) ? gradleKts : existsSync(gradleGroovy) ? gradleGroovy : null;

  if (!gradlePath) {
    add('AND-001', 'warn', 'Android build.gradle not found', 'Skipped Android applicationId & targetSdk checks.');
  } else {
    const gradle = readFileSync(gradlePath, 'utf8');
    if (/com\.example\./.test(gradle)) {
      add('AND-001', 'fail', 'Default com.example applicationId', 'Replace com.example.* before uploading to Google Play.');
    } else {
      add('AND-001', 'pass', 'Custom Android applicationId', 'No com.example placeholder detected.');
    }

    const sdkMatch = /targetSdk(?:Version)?\s*=?\s*(\d+)/.exec(gradle);
    if (sdkMatch && Number(sdkMatch[1]) >= 35) {
      add('AND-002', 'pass', 'Play Store targetSdk >= 35', `Detected targetSdk ${sdkMatch[1]}.`);
    } else if (sdkMatch) {
      add('AND-002', 'warn', `targetSdk ${sdkMatch[1]} is below 35`, 'Google Play 2026 requires targetSdk >= 35.');
    } else {
      add('AND-002', 'pass', 'Flutter managed targetSdk', 'Uses flutter.targetSdkVersion.');
    }
  }

  // 3. iOS Info.plist & Privacy Manifest
  const plistPath = join(projectDir, 'ios/Runner/Info.plist');
  if (existsSync(plistPath)) {
    const plist = readFileSync(plistPath, 'utf8');
    if (plist.includes('ITSAppUsesNonExemptEncryption')) {
      add('IOS-001', 'pass', 'ITSAppUsesNonExemptEncryption declared', 'Avoids manual App Store Connect export-compliance prompts.');
    } else {
      add('IOS-001', 'warn', 'Missing ITSAppUsesNonExemptEncryption', 'Add ITSAppUsesNonExemptEncryption to ios/Runner/Info.plist.');
    }
  } else {
    add('IOS-001', 'warn', 'ios/Runner/Info.plist not found', 'Skipped iOS Info.plist checks.');
  }

  const privacyManifest = join(projectDir, 'ios/Runner/PrivacyInfo.xcprivacy');
  if (existsSync(privacyManifest)) {
    add('IOS-002', 'pass', 'Apple PrivacyInfo.xcprivacy present', 'Required Reason API manifest found.');
  } else {
    add('IOS-002', 'warn', 'PrivacyInfo.xcprivacy missing', 'Add ios/Runner/PrivacyInfo.xcprivacy for App Store review.');
  }

  // 4. Release Docs
  if (existsSync(join(projectDir, 'CHANGELOG.md'))) {
    add('DOC-001', 'pass', 'CHANGELOG.md present', 'Release notes file found.');
  } else {
    add('DOC-001', 'warn', 'CHANGELOG.md missing', 'Run `flutter-ship changelog` to generate one.');
  }

  const fails = checks.filter((c) => c.status === 'fail').length;
  const warns = checks.filter((c) => c.status === 'warn').length;
  const score = Math.max(0, 100 - fails * 25 - warns * 10);

  return {
    projectDir,
    score,
    status: fails > 0 ? 'FAIL' : warns > 0 ? 'WARN' : 'PASS',
    fails,
    warns,
    checks,
  };
}

/**
 * Increments a pubspec.yaml `version: major.minor.patch+build` string.
 */
export function bumpPubspecVersion(pubspecContent, bumpType = 'patch') {
  const match = /^(version:\s*)(\d+)\.(\d+)\.(\d+)\+(\d+)/m.exec(pubspecContent);
  if (!match) {
    throw new Error('Could not find `version: x.y.z+build` in pubspec.yaml');
  }

  let major = Number(match[2]);
  let minor = Number(match[3]);
  let patch = Number(match[4]);
  let build = Number(match[5]) + 1;

  if (bumpType === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (bumpType === 'minor') {
    minor += 1;
    patch = 0;
  } else if (bumpType === 'patch') {
    patch += 1;
  } else if (bumpType !== 'build') {
    throw new Error(`Unsupported bump type "${bumpType}". Use patch|minor|major|build.`);
  }

  const nextVersion = `${major}.${minor}.${patch}+${build}`;
  const updated = pubspecContent.replace(match[0], `${match[1]}${nextVersion}`);
  return {
    previousVersion: `${match[2]}.${match[3]}.${match[4]}+${match[5]}`,
    nextVersion,
    updatedContent: updated,
  };
}

/**
 * Groups conventional commit lines into a clean Markdown changelog section.
 */
export function generateChangelog(commitLines, versionLabel = 'Unreleased') {
  const groups = {
    Features: [],
    Fixes: [],
    Performance: [],
    Other: [],
  };

  for (const raw of commitLines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^feat(?:\([^)]*\))?:/i.test(line)) {
      groups.Features.push(line.replace(/^feat(?:\([^)]*\))?:\s*/i, ''));
    } else if (/^fix(?:\([^)]*\))?:/i.test(line)) {
      groups.Fixes.push(line.replace(/^fix(?:\([^)]*\))?:\s*/i, ''));
    } else if (/^perf(?:\([^)]*\))?:/i.test(line)) {
      groups.Performance.push(line.replace(/^perf(?:\([^)]*\))?:\s*/i, ''));
    } else {
      groups.Other.push(line);
    }
  }

  const out = [`## ${versionLabel}`, ''];
  for (const [heading, items] of Object.entries(groups)) {
    if (items.length === 0) continue;
    out.push(`### ${heading}`);
    for (const item of items) {
      out.push(`- ${item}`);
    }
    out.push('');
  }
  return out.join('\n').trim() + '\n';
}
