# RecordRight

**Fix it before it blocks you.**

RecordRight is a mobile-first, privacy-conscious web application for identifying name and date-of-birth mismatches across identity and academic documents.

It helps users, especially young people in Kwara State, Nigeria, decide whether records such as birth certificates, school records, WAEC/NECO results, JAMB records, NIN, BVN, passports, and university records appear consistent. The app produces a plain-language report and a suggested correction plan, with no account, document upload, OCR, or server-side processing of personal information.

> RecordRight is a checking tool, not an official or legal authority. It does not verify records against government systems. Users should confirm correction steps, fees, timelines, and offices with the issuing organisation.

---

## Why RecordRight exists

The same person can have different spellings or formats across several official documents. Examples include `Muhammad` versus `Mohammed`, `Abubakar` versus `Abubakr`, names presented in a different order, initials instead of full names, or a swapped day and month.

These differences are often discovered late, during NYSC mobilisation, scholarship applications, passport processing, employment, or bank verification. RecordRight gives people an earlier, private way to:

- compare 2–8 documents in one session;
- identify exact matches, potential review items, and mismatches;
- understand the reason for each difference;
- choose an anchor record;
- see a suggested order for correcting downstream records;
- copy or print a report;
- create a calendar reminder for a deadline.

The matching and correction recommendations are designed to be understandable and cautious. A spelling difference is not presented as harmless unless it satisfies the implemented MATCH rule.

---

## Main features

### Document checking

- Add or remove 2–8 document entries.
- Select a document type.
- Enter the name exactly as printed.
- Enter day, month, and year separately.
- Continue only when the entered documents are valid enough to check.
- Reject impossible calendar dates instead of crashing or guessing.

### Matching engine

The core engine is deterministic and framework-independent.

**Name matching**

- normalises case;
- removes diacritical marks;
- converts hyphens to spaces;
- removes punctuation;
- collapses repeated spaces;
- ignores configured titles;
- detects spelling variants;
- detects name-order differences;
- detects extra or missing names;
- detects initials versus full names;
- detects one-letter differences and spacing variants.

**Date-of-birth matching**

- **MATCH** — all day, month, and year values are identical.
- **REVIEW** — day and month appear swapped, or digits appear swapped within the day or month.
- **MISMATCH** — another difference exists, notably a year difference.
- **INVALID** — an impossible date is rejected safely.

The engine rules are covered by Vitest reference tests.

### Reports and fix plans

- Shows a summary of matching pairs.
- Displays one plain-language reason per compared field.
- Uses an anchor record as the comparison baseline.
- Recommends a suggested correction order.
- Distinguishes urgent work when a deadline reason is selected.
- Shows where to confirm an office or issuer.
- Shows "confirm at the office" fallbacks for unverified fees, timelines, or office details.

### Privacy

- No account or sign-up.
- No document upload or OCR.
- Names and dates stay in React state for the current browser session.
- No localStorage, sessionStorage, or cookie storage of document information.
- No ID numbers are accepted or requested.
- Names and dates are not sent to the analytics endpoint.
- Analytics is fire-and-forget and contains aggregate counts and reason codes only.

### Sharing and export

- Copy the report as text.
- Provide a visible selection fallback when the Clipboard API is unavailable.
- Share through the browser Web Share API when supported.
- Print or save the report as PDF.
- Download a client-generated `.ics` deadline calendar file.

### Progressive Web App

RecordRight includes a web app manifest and service worker support. The app is mobile-first and uses Tailwind CSS with no component library.

### Languages

RecordRight ships static, pre-written dictionaries for seven interface languages:

- English
- Yorùbá
- Hausa
- Nupe
- Baatonum/Bariba
- Bokobaru
- Fulfulde

Users can change between all seven languages from the initial language screen or the globe menu in the app header. Language switching updates labels, help text, report explanations, fix-plan wording, disabled-state messages, export text, and the disclaimer. No English fallback is generated at runtime.

The translations are stored as plain JSON dictionaries with the ISO 639-3 locale codes:

| Language | Locale code | Dictionary |
|---|---|---|
| English | `en` | `lib/i18n/en.json` |
| Yorùbá | `yo` | `lib/i18n/yo.json` |
| Hausa | `ha` | `lib/i18n/ha.json` |
| Nupe | `nup` | `lib/i18n/nup.json` |
| Baatonum/Bariba | `bba` | `lib/i18n/bba.json` |
| Bokobaru | `bus` | `lib/i18n/bus.json` |
| Fulfulde | `ful` | `lib/i18n/ful.json` |

The dictionaries are compiled into the application bundle. No runtime translation API or LLM call is used. Every locale has matching JSON keys and placeholder values, and localization tests check key, placeholder, and reason-code coverage.

Nupe, Baatonum/Bariba, Bokobaru, and Fulfulde have been added to the implemented localization system. Their wording is still subject to final fluent-speaker review and may contain draft or conservative wording. The Nupe, Baatonum/Bariba, and Bokobaru metadata identifies this status inside the dictionaries. The matching engine remains deterministic and independent of the selected language.

---

## Technology stack

| Area | Technology |
|---|---|
| Framework | Next.js 16, App Router |
| Language | TypeScript |
| UI | React 19 |
| Styling | Tailwind CSS 4 |
| Unit testing | Vitest |
| PWA | Web App Manifest and service worker |
| Backend | Next.js route handlers for a health check and anonymous analytics only |
| Data | Static JSON for names, titles, guidance, and translations |
| Deployment target | Vercel |

There is no database, authentication provider, OCR service, WhatsApp/SMS integration, or runtime LLM in the application flow.

---

## Project structure

```text
recordright/
├── app/
│   ├── _components/       # Consent, language, entry, report, and fix-plan screens
│   ├── api/v1/            # Health and anonymous analytics route handlers
│   ├── layout.tsx
│   ├── page.tsx
│   └── sw-register.tsx
├── data/
│   ├── guidance.json
│   ├── titles.json
│   └── variants.json
├── lib/
│   ├── analytics/         # Event schema, payload builder, and privacy-safe storage
│   ├── engine/            # Name, DOB, comparison, and fix-plan logic
│   ├── i18n/              # Static English, Yoruba, Hausa, and draft dictionaries
│   ├── draft.ts
│   └── report.ts
├── public/
│   ├── manifest.json
│   ├── icon.svg
│   └── sw.js
├── package.json
└── vitest.config.mts
```

---

## Prerequisites

Install the following before running the project:

- Node.js 20 or newer
- npm 10 or newer
- Git

You do not need API keys or environment variables for the local core flow.

Check your versions:

```bash
node --version
npm --version
git --version
```

---

## Getting the project locally

### Clone with HTTPS

```bash
git clone https://github.com/As-Sulamy/RecordRight.git
cd RecordRight
```

### Install dependencies

```bash
npm install
```

For a clean reproducible install, use:

```bash
npm ci
```

### Start development mode

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

The development server has hot reloading, so changes appear without restarting for most source updates.

---

## Available npm scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm start` | Run the production build |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Run ESLint |

### Run tests

```bash
npm test
```

For a longer timeout when running the exhaustive DOB test:

```bash
npm test -- --testTimeout=30000
```

### Run lint

```bash
npm run lint
```

### Create and run a production build

```bash
npm run build
npm start
```

Then open `http://localhost:3000`.

---

## Demo flow

1. Open the app.
2. Read and accept the privacy/consent screen.
3. Choose any of the seven available languages.
4. Add at least two documents.
5. Enter only fictional names and dates during testing or demonstrations.
6. Select a document type and enter the printed name and date of birth.
7. Press **Check**.
8. Review MATCH, REVIEW, and MISMATCH results.
9. Open the suggested fix plan.
10. Copy, print, share, or add a deadline to the calendar.
11. Use **Start over** before testing for another person.

Do not enter real personal names or dates in screenshots or public recordings.

---

## Analytics API

The app implements only these API route handlers:

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/api/v1/analytics/event` | Accept a strict aggregate-only analytics event |
| `GET` | `/api/v1/health` | Report API health |

Analytics rejects unknown fields, free-text fields, invalid languages, invalid reason codes, and malformed payloads. A failed analytics request does not block the report or fix plan.

Example health request:

```bash
curl http://localhost:3000/api/v1/health
```

---

## AI-assisted development

RecordRight was built with the assistance of AI coding agents and editor tools:

- **Claude Code** was used as a primary agentic coding tool for repository exploration, multi-file implementation, tests, debugging, and documentation.
- **OpenCode** was used as another agentic coding environment for implementation and code generation tasks.
- **GitHub Copilot** was used through the VS Code/Coding Agent environment for in-editor coding support, code review, and follow-up changes.

AI was used to accelerate implementation and author static translations or draft copy. It was not used to make matching decisions inside the running application.

For transparency:

- name normalization and status assignment are TypeScript engine logic;
- impossible dates are validated by TypeScript logic;
- fix-plan ordering is based on the static guidance data and comparison results;
- AI did not decide MATCH, REVIEW, or MISMATCH at runtime;
- static translations are compiled into the application bundle;
- no API call sends document names or dates to an AI model;
- generated language drafts are not treated as fluent-speaker-approved content.

This separation keeps the product deterministic and allows the matching behavior to be tested independently of UI and AI tooling.

---

## Human verification and project limitations

Automated tests verify the code, but they do not verify every real-world language or legal process.

Before a production or public demonstration release:

- The implemented Nupe, Baatonum/Bariba, Bokobaru, and Fulfulde copy should receive fluent-speaker review before public or production release.
- Office, fee, timeline, and prerequisite guidance should be checked against current official sources.
- Real-world users should test the flow on low-end Android devices and slow networks.
- A privacy review should confirm that no names, dates, or document identifiers reach logs or analytics.
- The name and date reference suites should remain fully passing.

---

## Testing and quality

The test suite covers:

- name reference cases;
- date reference cases;
- invalid dates;
- fix-plan ordering;
- report text;
- localization key and placeholder consistency;
- analytics schema validation;
- privacy-safe event construction;
- pipeline edge cases.

Run the complete suite before pushing code:

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

---

## Deploying to Vercel

1. Push the project to GitHub.
2. Import `As-Sulamy/RecordRight` into Vercel.
3. Choose the repository's `recordright` project root if the repository contains more than one folder.
4. Use the Next.js framework preset.
5. Add no environment variables for the base local flow.
6. Deploy.
7. Test the deployed page on a mobile phone over cellular data.

Core matching and report generation run in the browser. Analytics failure is silent and never prevents navigation to the fix-plan screen.

---

## Contributing

Contributions are welcome after a focused review.

Before submitting a change:

1. Do not add account, database, OCR, or document-storage features without revisiting the privacy model.
2. Do not collect NIN, BVN, passport, or other ID-number values.
3. Do not hard-code unverified office addresses, fees, or timelines.
4. Add tests for matching-engine or privacy-sensitive changes.
5. Keep static guidance and translations in their data files rather than embedding them throughout components.
6. Run tests, lint, type-checking, and build before opening a pull request.

---

## Repository

- GitHub: https://github.com/As-Sulamy/RecordRight
- Branch: `main`

## License

No license has been added to this repository. Use and redistribution rights should be clarified before publishing the project as open source under a specific license.
