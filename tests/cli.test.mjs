import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  auditFlutterProject,
  bumpPubspecVersion,
  generateChangelog,
} from '../src/ship.mjs';

test('auditFlutterProject scores 100 on compliant Flutter project', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flutter-ship-'));
  try {
    mkdirSync(join(dir, 'android/app'), { recursive: true });
    mkdirSync(join(dir, 'ios/Runner'), { recursive: true });
    writeFileSync(join(dir, 'pubspec.yaml'), 'name: demo\nversion: 1.4.2+18\n');
    writeFileSync(
      join(dir, 'android/app/build.gradle.kts'),
      'applicationId = "com.mib.demo"\ntargetSdk = 35\n',
    );
    writeFileSync(
      join(dir, 'ios/Runner/Info.plist'),
      '<key>ITSAppUsesNonExemptEncryption</key><false/>',
    );
    writeFileSync(join(dir, 'ios/Runner/PrivacyInfo.xcprivacy'), '<plist/>');
    writeFileSync(join(dir, 'CHANGELOG.md'), '## 1.4.2\n');

    const report = auditFlutterProject(dir);
    assert.equal(report.status, 'PASS');
    assert.equal(report.score, 100);
    assert.equal(report.fails, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('bumpPubspecVersion increments patch, minor, major, and build numbers', () => {
  const src = 'name: demo\nversion: 1.2.3+10\n';
  assert.equal(bumpPubspecVersion(src, 'patch').nextVersion, '1.2.4+11');
  assert.equal(bumpPubspecVersion(src, 'minor').nextVersion, '1.3.0+11');
  assert.equal(bumpPubspecVersion(src, 'major').nextVersion, '2.0.0+11');
  assert.equal(bumpPubspecVersion(src, 'build').nextVersion, '1.2.3+11');
});

test('generateChangelog groups conventional commits cleanly', () => {
  const md = generateChangelog(
    [
      'feat(auth): add FaceID biometric lock',
      'fix: resolve Android 15 edge-to-edge inset',
      'perf: reduce image cache memory by 35%',
    ],
    'v1.5.0',
  );
  assert.ok(md.includes('## v1.5.0'));
  assert.ok(md.includes('### Features'));
  assert.ok(md.includes('### Fixes'));
  assert.ok(md.includes('### Performance'));
});
