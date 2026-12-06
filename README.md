# CSE Research Hub 🎓

A research discovery and researcher networking platform for the Computer Science & Engineering department — **DISCOVER → UNDERSTAND → CONNECT**.

Researchers share what they are currently working on, discover people and topics, and connect with collaborators. A separate admin portal reviews and approves accounts.

- **Mobile app:** Expo SDK 52 · React Native · TypeScript · Expo Router
- **Admin portal:** React 18 · Vite 6 · TypeScript (`admin-portal/`)
- **Backend:** Firebase Authentication + Cloud Firestore with tested Security Rules (Spark plan)

## 📱 Download the Android app

**[⬇️ Download v1.1.0 — CSE-Research-Hub.apk](https://github.com/A-N-I-K-Khondokar/ResearchHub/releases/download/v1.1.0/CSE-Research-Hub.apk)** (68 MB) · [release notes](https://github.com/A-N-I-K-Khondokar/ResearchHub/releases/tag/v1.1.0) · [all releases](https://github.com/A-N-I-K-Khondokar/ResearchHub/releases)

**New in v1.1.0:** applicant match scores for collaboration posts, team management, Recent work and Showcase on profiles, new duotone icons, modern toasts with Undo, and a faster, cleaner startup.

1. Open the link on an Android phone (Android 7.0+) and download the APK.
2. When prompted, allow **Install unknown apps** for your browser or Files app, then tap **Install**.
   Already on v1.0.1? It installs as an update. Coming from v1.0.0? Uninstall it first.
3. Create an account, verify your email and submit your profile. An administrator approves new accounts before you can access the research features.

> Preview build signed by EAS. Verify the download:
> `SHA-256 9ed09f85cdb9b791539f3fe39d3d4ff41648ca81f0adab892e2599eb633d173a`

## Quick start (developers)

```bash
npm install
cp .env.example .env          # add your Firebase web config
npx expo start                # or: npm run web
```

Admin portal: `cd admin-portal && npm install && cp .env.example .env.local && npm run dev`

## Checks

```bash
npm run typecheck             # mobile TypeScript
npm run test:rules            # 195 Firestore security-rule tests (emulator)
npm run test:unit             # unit tests (match score, showcase, contact, search)
npm run qa:smoke              # live backend smoke test (after npm run demo:seed -- --yes)
```

## Documentation

| Document | Contents |
|---|---|
| [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md) | Architecture, features, 14-week roadmap status, setup, testing, deployment, limitations |
| [docs/FIRESTORE_DATA_MODEL.md](docs/FIRESTORE_DATA_MODEL.md) | Collections, fields, approval state machine, security rules, indexes |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | University demonstration script and checklist |
| [admin-portal/README.md](admin-portal/README.md) | Admin portal setup, actions and Firestore writes |
