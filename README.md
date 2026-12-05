# Mood Check-in Local

Mood Check-in Local is a local-first web app for logging emotions in Vietnamese or English and looking back at the week. It uses React, TypeScript, Vite, and IndexedDB. It has no backend, AI features, or user accounts.

Personal check-ins stay in IndexedDB in the current browser profile. The app does not encrypt them. The About view shows whether the browser reports that persistent storage is enabled. Clearing site data can still remove check-ins.

## Core principles

- **Reflect, not interpret.** Weekly insights describe the zones and emotion words you selected and summarize any context or sleep you logged. They do not diagnose, infer causes, or analyze free text.
- **Keep demo data separate.** Demo Mode uses an in-memory repository. Exiting demo mode or reloading the app discards the session without changing personal check-ins.
- **Keep support in reach.** The Support control stays visible across views. It lists Lifeline, Beyond Blue, 13YARN for Aboriginal and Torres Strait Islander people, and Triple Zero for emergencies in Australia. The wording follows [Mindframe’s language guidance](https://cdn.mindframe.org.au/assets/src/uploads/Our_words_matter_Guidelines_for_language_use.pdf).

## Architecture

```text
Presentation (React views and translations)
    |-- calls --> Domain (pure validation, emotion placement, weekly patterns)
    |
    +-- uses --> Storage (check-in repository)
                     |-- Personal mode: IndexedDB
                     +-- Demo mode: memory only
```

The presentation layer manages the check-in flow and chooses the active repository. Domain functions work from supplied inputs and do not read browser storage or the system clock. The storage layer handles saving and loading check-ins.

## Data sources

The app bundles a small bilingual sample and source metadata. Published word ratings describe how groups rated words. They cannot measure a person’s mood, and English ratings do not establish equivalent ratings for Vietnamese translations.

| Source | License and limitations |
| --- | --- |
| [GoEmotions](https://github.com/google-research/google-research/tree/master/goemotions) | Apache 2.0. Demszky et al. annotated English Reddit comments. The labels reflect that sample and provide no Vietnamese valence or arousal ratings. |
| [VnEmoLex](https://zenodo.org/records/801610) | CC BY 4.0. KTLab’s lexicon covers eight Vietnamese emotion categories and does not rate valence or arousal. |
| [Wiktionary](https://en.wiktionary.org/wiki/Wiktionary:Copyrights) | CC BY-SA 4.0 for standard entry text, subject to entry-specific notices. Contributors document word senses and translations, which can vary by context. |
| [NRC VAD](https://saifmohammad.com/WebPages/nrc-vad.html) | NRC permits non-commercial research or educational use. Commercial use requires a separate license. The norms are based on English ratings. |

Raw NRC VAD files and restricted derivatives are excluded from GitHub and the app bundle to avoid unauthorized redistribution. The [source metadata](src/data/sources.json) records attribution and licensing details.

## Local development

Use Node.js 22 or newer (CI uses the version in `.nvmrc`) and npm. From the project directory, install dependencies and start Vite. Open the local URL printed in the terminal.

```sh
npm ci
npm run dev
```

Run the Vitest suite and lint checks:

```sh
npm test
npm run lint
```

Build for production and preview the static output in `dist/`:

```sh
npm run build
npm run preview
```

## Continuous integration

GitHub Actions runs on every pull request and on pushes to `main`:

- `CI` (`.github/workflows/ci.yml`): `npm ci`, `npm run lint`, `npm test`, `npm run build` on the Node version in `.nvmrc`.
- `gitleaks` (`.github/workflows/gitleaks.yml`): scans the full git history for committed secrets.

`npm run build:words` is not part of CI because it needs the local, git-ignored NRC VAD file in `data-raw/`.

## Secret scanning before commit

Install [pre-commit](https://pre-commit.com) and [gitleaks](https://github.com/gitleaks/gitleaks), then enable the hook once per clone:

```sh
brew install pre-commit gitleaks
pre-commit install
```

The hook scans staged changes and blocks a commit that contains a secret.
