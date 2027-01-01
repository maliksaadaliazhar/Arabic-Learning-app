# Kalimat · كَلِمَات

A phone-first web app (PWA) for revising the Arabic words you've learned (e.g. on Duolingo) with spaced-repetition flashcards, daily goals and streaks. Everything is stored on your phone, so it needs no account and works offline.

## Features

- **AI import:** type your words, tap **Copy AI prompt**, paste it into ChatGPT or Gemini, then paste the JSON reply back. The app handles code fences and other chatter around the JSON and flags duplicates.
- **Daily review:** cards are scheduled with [FSRS](https://github.com/open-spaced-repetition/ts-fsrs), so each word comes back just before you'd forget it.
- **Review modes:** flip cards (Again / Hard / Good / Easy) and multiple choice in both directions, plus listening (hear it, pick the meaning) and typing (in Arabic or Latin letters).
- **Word packs:** add ready-made words by topic with one tap, such as travel, food and common Quranic words.
- **Quick start:** new users learn three words before choosing topics, reading level and a daily goal.
- **Fast reviews:** swipe a card right for Good or left for Again, undo the last answer, or use the keyboard (Space to flip, 1–4 to answer).
- **Practice:** drill a whole unit, or your weakest words, with your hardest words coming up most often.
- **Streaks:** a daily goal, plus a streak freeze earned every 7 days (you can hold at most 2).
- **Stats:** a calendar of practice days, word strength, upcoming reviews, and progress per unit.
- **Arabic details:** a vowel-mark (harakat) toggle, pronunciation from the phone's built-in voice, and grouping of words that share a root.
- **Backups:** export and restore a backup file (on Android it opens the share sheet, so you can save it to Drive), with a reminder when it's been a while.

## Run locally

```powershell
npm install
npm run dev
```

Open http://localhost:5173. To test on your phone, run `npm run dev -- --host` and open the "Network" address it prints (your phone must be on the same Wi-Fi).

## Test

```powershell
npm test
```

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On vercel.com, choose **Add New → Project** and import the repo. Vercel detects Vite automatically (build: `npm run build`, output: `dist`).
3. Open the URL in Chrome on your phone, then choose ⋮ → **Install app** (or use the "Install Kalimat" banner).

`vercel.json` already routes page links like `/words/12` to the app.

## Tech

Vite + React + TypeScript, Tailwind CSS v4, Dexie (IndexedDB), ts-fsrs, Motion, vite-plugin-pwa.

App icons are generated from `public/logo.svg` with `npx pwa-assets-generator`.
