# Mood Check-in Local

A bilingual (Vietnamese and English) mood check-in app that keeps every entry in your own browser. Live: https://vy-trg.github.io/mood-checkin-local/

## Screenshots

The app switches between Vietnamese and English at any time. These screenshots use Demo Mode sample data.

| Choose a zone | Pick a word (Vietnamese) | Look back at the week |
| --- | --- | --- |
| ![Four zones: Tense, Bright, Heavy, Calm](docs/screenshots/zone-grid.png) | ![Vietnamese words for the Heavy zone, including "Tủi thân" with a note that it has no exact English equivalent](docs/screenshots/word-picker.png) | ![Weekly view with counts per zone and per word](docs/screenshots/weekly.png) |

## The problem

Feelings show patterns only over weeks: for example, that Mondays often feel tiring, or that days after less than six hours of sleep come with more irritation. Asking an AI chat once can't show you that, because it doesn't keep your history, and a mood journal is private data many people don't want to send to an AI company. Bilingual people have one more gap: some feelings, like "tủi thân" or "hụt hẫng", have no clean English word, and most check-in apps are English-only. Mood Check-in lets you place a feeling on two axes (pleasant–unpleasant, more–less energy), pick a word in Vietnamese or English, add context such as where you were and how much you slept, and keeps every check-in on your device so you can look back week by week.

## Features

- Three-step check-in: choose a zone, pick an emotion word, optionally add where you were, who you were with, what you were doing and hours of sleep.
- 51 emotion words in Vietnamese and English. Switch language at any time.
- Weekly view: check-ins per zone and per word, context counts and sleep summary for the current week.
- Demo Mode with sample check-ins, kept in memory only and discarded on exit or reload.
- Export your check-ins as a JSON file, or delete them all.
- Support button on every screen.
- Installable on a phone's Home Screen and works offline after the first visit.

## How it works

The four zones come from two questions: is the feeling pleasant or unpleasant, and is your energy higher or lower? Each word's zone comes from the sign of its English valence and arousal ratings in the NRC VAD Lexicon. Words rated close to neutral are listed under "Not sure which zone".

You always choose the zone and the word yourself. The app never picks one for you.

The app reflects, it doesn't interpret. The weekly view counts what you selected. It does not diagnose, guess causes, link one thing to another, or read free text (there is no free-text field).

## Privacy

- Check-ins are stored in IndexedDB in your browser. Nothing is sent to a server.
- There are no accounts, no analytics and no tracking.
- The app does not encrypt stored check-ins. Anyone with access to your browser profile can read them.
- You can export your check-ins as JSON or delete all of them from the About page. Clearing site data in your browser also removes them.

## Safety

The Support button stays visible on every screen and lists:

- Emergency in Australia: Triple Zero (000)
- Lifeline: 13 11 14
- Beyond Blue: 1300 22 4636
- 13YARN (for Aboriginal and Torres Strait Islander people): 13 92 76

This is not a diagnostic or clinical tool. The wording follows [Mindframe's language guidance](https://cdn.mindframe.org.au/assets/src/uploads/Our_words_matter_Guidelines_for_language_use.pdf).

## Data sources and licences

| Source | Licence | How it's used |
| --- | --- | --- |
| [GoEmotions](https://github.com/google-research/google-research/tree/master/goemotions) | Apache 2.0 | English emotion labels. Annotated English Reddit comments, so the labels reflect that sample. |
| [VnEmoLex](https://zenodo.org/records/801610) | CC BY 4.0 | Vietnamese words. Built on the NRC Emotion Lexicon (EmoLex). Covers eight emotion categories and has no valence or arousal ratings. Credit: KTLab (2017), DOI 10.5281/zenodo.801610. |
| [Wiktionary](https://en.wiktionary.org/wiki/Wiktionary:Copyrights) | CC BY-SA 4.0, per entry | Vietnamese translations. Each word taken from Wiktionary links to its own entry on the About page. |
| [NRC VAD Lexicon](https://saifmohammad.com/WebPages/nrc-vad.html) | Non-commercial research and educational use | Zone placement only. |

This application makes use of the [NRC Valence, Arousal, and Dominance Lexicon](https://saifmohammad.com/WebPages/nrc-vad.html), created by Saif M. Mohammad at the National Research Council Canada.

No NRC scores are redistributed. The app bundles only the zone label derived for each word. Raw NRC files stay out of GitHub and the app bundle. Attribution details are in [src/data/sources.json](src/data/sources.json).

## Limitations

- Zones are based on English ratings. Vietnamese words are placed using their English translation, which is not the same as Vietnamese speakers rating them. Words with no exact English equivalent are marked in the app.
- The word list is small: 51 words.
- iOS may clear website storage when the phone is low on space or the app goes unused. Export your check-ins regularly.
- On iPhone, the Home Screen app and Safari have separate storage. Check-ins saved in one don't appear in the other.

## Roadmap (not built yet)

- Check-in reminders a few times a day
- Patterns by time of day, and alongside sleep and activity, written as observations ("on days you logged under 6 hours of sleep, you chose…"), never as causes
- Short suggestions for each zone (a breathing exercise, a walk, writing a few lines), each linked to a published source

## Tech and testing

- React, TypeScript (strict), Vite, IndexedDB, vite-plugin-pwa for offline support.
- Unit tests with Vitest. End-to-end tests with Playwright against `vite preview` (check-in flow, export and delete).
- GitHub Actions:
  - `CI` runs lint, unit tests, build and Playwright tests on every pull request and push to `main`.
  - `Deploy to GitHub Pages` builds and publishes on every push to `main`.
  - `gitleaks` scans the full git history for committed secrets. A pre-commit hook runs the same check locally.

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev        # http://localhost:5173/mood-checkin-local/
npm test           # unit tests
npm run lint
npm run build
npm run preview    # serve the production build
npx playwright install chromium   # once
npm run test:e2e   # end-to-end tests
```

The service worker only runs in the production build (`npm run preview` or the live site), not in `npm run dev`.

Update the README screenshots (Demo Mode only, skipped in CI):

```sh
SCREENSHOTS=1 npx playwright test screenshots
```

`npm run build:words` rebuilds the word list. It needs the local, git-ignored NRC VAD file in `data-raw/`, so it is not part of CI.

To enable the local secret scan, install [pre-commit](https://pre-commit.com) and [gitleaks](https://github.com/gitleaks/gitleaks), then run `pre-commit install` once per clone.

## Architecture

```text
Presentation (React views and translations)
    |-- calls --> Domain (pure validation, emotion placement, weekly patterns)
    |
    +-- uses --> Storage (check-in repository)
                     |-- Personal mode: IndexedDB
                     +-- Demo mode: memory only

Service worker (vite-plugin-pwa): caches the built app for offline use
```

The presentation layer runs the check-in flow and chooses the active repository. Domain functions work only from their inputs and don't read browser storage or the clock. The storage layer saves and loads check-ins.
