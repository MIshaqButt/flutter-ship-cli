# flutter-ship-cli (`v1.0.0`)

[![CI](https://github.com/MIshaqButt/flutter-ship-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/MIshaqButt/flutter-ship-cli/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)](LICENSE)
[![Node 20+](https://img.shields.io/badge/Node-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-0EA5E9)](package.json)

A **zero-dependency Node.js CLI** automating **Flutter pre-release store audits** (2026 Google Play `targetSdk >= 35`, `com.example` guard, iOS `ITSAppUsesNonExemptEncryption` & `PrivacyInfo.xcprivacy`), **`pubspec.yaml` semver + build-number bumping**, and **conventional-commit changelog generation**.

---

## Workflow

```mermaid
flowchart LR
    Repo["Flutter Repo"] --> Audit["flutter-ship audit<br/>(0-100 Store Readiness Score)"]
    Audit --> Bump["flutter-ship bump --type patch<br/>(1.2.3+10 → 1.2.4+11)"]
    Bump --> Log["flutter-ship changelog<br/>(Grouped Markdown Notes)"]
    Log --> Store["Google Play & Apple App Store"]
```

---

## Quick Start (Zero `npm install` Needed)

```bash
git clone https://github.com/MIshaqButt/flutter-ship-cli.git
cd flutter-ship-cli

# Run unit tests
npm test

# Audit any Flutter project
node src/cli.mjs audit /path/to/flutter_app

# Bump pubspec.yaml version + build number
node src/cli.mjs bump /path/to/flutter_app --type patch

# Generate conventional-commit Markdown changelog
node src/cli.mjs changelog /path/to/flutter_app --version v1.5.0
```

---

## Author

Built by **Muhammad Ishaq Butt** — Senior Mobile Application Engineer (39+ published iOS & Android apps).

- Portfolio: https://mishaqbutt-portfolio.vercel.app
- GitHub: https://github.com/MIshaqButt
- LinkedIn: https://www.linkedin.com/in/mishaqbutt/
- Medium: https://medium.com/@ishaq.info1
