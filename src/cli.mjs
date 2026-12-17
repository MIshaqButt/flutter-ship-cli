#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  auditFlutterProject,
  bumpPubspecVersion,
  generateChangelog,
} from './ship.mjs';

const [, , command, targetArg = '.', ...rest] = process.argv;
const targetDir = resolve(targetArg);

if (!command || command === '--help' || command === '-h') {
  process.stdout.write(
    `flutter-ship-cli v1.0.0 — Flutter Pre-Release Audit, Version Bump & Changelog CLI\n\n` +
      `Commands:\n` +
      `  flutter-ship audit [dir] [--json]               Run Play Store & App Store readiness audit\n` +
      `  flutter-ship bump [dir] --type patch|minor|major|build\n` +
      `  flutter-ship changelog [dir] [--version v1.0.0] Generate Markdown changelog from git log\n`,
  );
  process.exit(0);
}

if (command === 'audit') {
  const report = auditFlutterProject(targetDir);
  if (rest.includes('--json')) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(
      `# Flutter Ship Pre-Release Audit\n` +
        `Status: ${report.status} | Store Readiness Score: ${report.score}/100\n\n` +
        report.checks
          .map((c) => `- [${c.status.toUpperCase()}] ${c.id} ${c.title}: ${c.detail}`)
          .join('\n') +
        '\n',
    );
  }
  if (report.fails > 0) process.exit(1);
} else if (command === 'bump') {
  const typeIdx = rest.indexOf('--type');
  const bumpType = typeIdx !== -1 ? rest[typeIdx + 1] : 'patch';
  const pubspecPath = join(targetDir, 'pubspec.yaml');
  const content = readFileSync(pubspecPath, 'utf8');
  const { previousVersion, nextVersion, updatedContent } = bumpPubspecVersion(
    content,
    bumpType,
  );
  writeFileSync(pubspecPath, updatedContent, 'utf8');
  process.stdout.write(`Bumped pubspec.yaml: ${previousVersion} -> ${nextVersion}\n`);
} else if (command === 'changelog') {
  const verIdx = rest.indexOf('--version');
  const versionLabel = verIdx !== -1 ? rest[verIdx + 1] : 'Unreleased';
  const log = execSync('git log -n 30 --pretty=format:%s', {
    cwd: targetDir,
    encoding: 'utf8',
  });
  const md = generateChangelog(log.split(/\r?\n/), versionLabel);
  process.stdout.write(md);
} else {
  process.stderr.write(`Unknown command: ${command}\n`);
  process.exit(1);
}
