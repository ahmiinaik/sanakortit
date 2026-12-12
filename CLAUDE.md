# Sanakortit: project notes for Claude

Spaced-repetition Finnish vocabulary app. Started December 2026 by Ahmed, who is learning Finnish (A1 → B1) to pass the YKI intermediate test (grade 3) and apply for Finnish citizenship. Next goal: demo it to Finnish teachers for feedback, then release it more widely.

## What the app is
- A static web app (no build step): `index.html`, `styles.css`, `app.js`, `words.js`, `config.js`, `vendor/supabase.js` (supabase-js 2.119.2 UMD, pinned and vendored on purpose).
- Installable PWA: `manifest.webmanifest`, `sw.js` (network-first for own files, cache fallback offline; bump `CACHE` when the file list changes), `icons/`.
- Pages: `about.html` (method, word-list source, credits/licences), `privacy.html` (GDPR). Contact details come from `config.js`.
- Hosting: GitHub Pages from https://github.com/ahmiinaik/sanakortit (main, root) → https://ahmiinaik.github.io/sanakortit/. Supabase project `sanakortit` (ref jbspsggpvqmixvpzmkpz, org Scanduix, eu-north-1 Stockholm), schema applied 2026-12-13. The Supabase security advisor flags `delete_my_account()` (SECURITY DEFINER callable by signed-in users): intentional, it only deletes the caller's own account.
- Previously planned: GitHub Pages. Accounts and storage: Supabase (EU region). Setup steps for the user: `SETUP.md`. Database: `supabase/schema.sql`.
- An earlier version lives as a Claude artifact (Claude-account sync, Claude voice). This folder is the standalone version and is now the main one.

## How the code works (app.js)
- State `S` = one JSON object: `cards` (card id → `[due ms, interval days, ease×100, reps, lapses, learning step (-1 = review), relearning 0/1]`), `log` (day → `{r: cards studied, n: new, x: extra new allowed}`), `custom` words, `hidden` built-in ids, `gone` (deleted custom ids, tombstones for sync), `settings`, `t` (last change ms), `resetAt`, `owner` (user id), `demo`.
- Card id = word id + `>f` (Finnish→English) or `>e` (English→Finnish). Built-in word id = `b:` + slug of the Finnish word; custom = `c:` + random.
- Scheduling (`sched`): SM-2-like. Learning steps 1 min and 10 min; relearn 10 min; days start at 04:00 local time.
- Saving: always to localStorage (`sanakortit-v1`); when signed in, `sync()` pulls the user's row from `progress`, merges (`merge`: per card the one with more reps, per day the max counts, custom words unioned minus tombstones; a newer `resetAt` wins outright), saves locally and upserts. Debounced 1.5 s after changes; also on sign-in, tab becoming visible and coming back online.
- Sign-in: email one-time code (`signInWithOtp` + `verifyOtp`), magic link also works. Sign-out clears the local copy. "Delete my account" calls the `delete_my_account()` SQL function.
- Typing check (`grade`): Finnish answers accept missing dots (ä→a, ö→o) and small typos (Levenshtein ≤1 for 4–7 letters, ≤2 for 8+); English answers accept any one meaning, with "to/a/an/the" optional and contractions expanded.
- Pronunciation: the device's Finnish voice via the Web Speech API (`speak`), with a clear message when there is none.
- Demo mode (`fillDemo`): sample history for showing the app; never merged into an account (cleared on sign-in).
- Feedback form inserts into the `feedback` table (insert-only for everyone).

## Word lists (words.js)
- `SANAKORTIT_DATA = [[topic, [[fi, en, note?], ...]], ...]`. First 10 topics are "Top 1000 · 1–100" … "901–1000" (800 words), then 16 starter topics (~340 words).
- Top 1000 = lemma frequency from UD Finnish TDT (CC BY-SA 4.0) + UD Finnish FTB (CC BY 4.0), averaged relative frequency, words present in both corpora, PUNCT/NUM/PROPN/SYM/X removed, EU/legal jargon blacklisted; the 200 already in the starter topics were skipped. English glosses written by Claude; corrections welcome. Credits must stay on about.html (share-alike applies to the derived list).
- Do not add copyrighted textbook word lists (e.g. Suomen mestari) as built-in data; users add their own words.

## Conventions
- Keep it dependency-free and build-free. Plain JS, escape any user text before it goes into HTML (`esc`).
- Test in a browser at 390 px (phone) and desktop widths before publishing; check the console for errors.
- Before public release: contact details in config.js, custom SMTP in Supabase, Supabase Pro if real users depend on it.

## Ideas not done yet
- YKI-topic decks and example sentences; citizenship-test vocabulary once Migri publishes the material.
- Teacher view (class codes, see students' progress) if teachers ask for it.
- Google sign-in; app-store versions (Capacitor) later.
