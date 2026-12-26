# ShadowPro

Paste a YouTube link, shadow every sentence. Sentence-by-sentence playback, your own recording, A/B against the original. No account, no server, no AI scoring.

## What it is

A single-page static app. Everything runs in the browser: the player embeds YouTube, subtitles are parsed locally, recordings stay in memory, progress is stored in `localStorage`.

```
index.html
assets/css/app.css
assets/js/i18n.js        en / zh / vi / id strings
assets/js/subtitles.js   URL parsing, SRT / VTT / XML / plain text, sample lesson, auto-caption fetch
assets/js/player.js      YouTube IFrame API wrapper with hard timeouts
assets/js/recorder.js    MediaRecorder wrapper (max length enforced by the app)
assets/js/app.js         views, playback loop, recording, progress
assets/img/favicon.svg
```

No build step, no package manager, no bundler, no third-party library. The only external dependency is the official YouTube IFrame API (`https://www.youtube.com/iframe_api`); the automatic-caption layer also calls YouTube's public timedtext endpoints as specified, which browsers normally block.

## Run locally

Because microphone recording needs a secure context, serve the folder over `http://localhost`:

```bash
python3 -m http.server 8123
# open http://localhost:8123
```

Opening `index.html` directly from disk also renders and navigates correctly, but `getUserMedia` may be unavailable under `file://`.

## Deploy to GitHub Pages

1. Create a repository and push the contents of this folder to `main`.
2. Settings → Pages → Source: *Deploy from a branch* → Branch `main`, folder `/ (root)` → Save.
3. The site is served at `https://<user>.github.io/<repo>/`. All paths are relative, so the sub-path works without changes.
4. No `.nojekyll` is required (there are no underscore-prefixed folders), but adding one does no harm.

## How subtitles work

Three layers, all reachable from the practice view:

| Layer | When it runs | Notes |
| --- | --- | --- |
| Auto | Immediately after a link is opened | Calls YouTube's public timedtext endpoints with a 4 s budget. Browsers block most of these requests, so failure is expected and never blocks the UI. |
| Paste | Chosen manually, or forced when auto fails | Accepts SRT, VTT, YouTube XML export, or plain text (one sentence per line, timings estimated). |
| Sample | Always available | 24 built-in spoken-English lines with timestamps and hand-written Chinese translations, so the flow cannot dead-end. |


## Practice controls

| Control | Behaviour |
| --- | --- |
| Language | Dropdown in the header (English / 简体中文 / Tiếng Việt / Bahasa Indonesia). Applies immediately to every visible label and is stored in `localStorage`. |
| Sentence length | Short keeps the original subtitle split. Standard merges neighbouring cues to roughly 8–14 words or 6 s; Long to roughly 15–25 words or 10 s. Text is joined with spaces, so no words are dropped, and the current position is kept when you change the setting. |
| Show / hide translation | Toggles the Chinese line under the English one. The choice is stored in `localStorage`. |
| Play this line / Original | Seeks to the line and stops at its end. Disabled with an explanation when the cues have no timeline. |
| Loop | Replays the same line until switched off. |
| Speed | 0.5× / 0.75× / 1×. |
| Record | Up to 30 s per line; the take is kept per line. |
| My recording | Plays the take for the current line (label switches to “Playing…”). Disabled when the line has no take; the state follows the line you are on. |
| My recording block | Appears once a take exists: length, the current sentence for reference, play, re-record and delete. |

## Subtitle input rules

- **A pasted video link is rejected.** If the paste box contains only a URL, the app says so and stays on the import view instead of creating a one-line subtitle.
- **Plain text** is split one sentence per line: blank lines and list numbering are removed, and a line containing several sentences is split on `.` `!` `?` `。` `！` `？`.
- **No timeline means no playback.** Cues parsed from plain text carry no timestamps, so play and original are disabled with an explanation. Once the player reports a duration, timings are estimated from word length and playback becomes available.
- **Bilingual subtitles are paired.** Adjacent cues with the same timings (one English, one Chinese), or a single cue holding both scripts, become one line with its translation.
- **No invented translations.** A line without a translation shows “No translation yet / 暂无译文”; nothing is machine-translated on the fly.

## What this tool does not do

- It does not score pronunciation. There is no score, no accuracy percentage, no grading model.
- It does not translate subtitles itself: translations come from the sample lesson or from a bilingual SRT/VTT you paste.
- It does not download or re-host video. Playback happens on YouTube and requires a network that can reach it.
- It does not upload recordings anywhere. They live in the page and disappear on reload.

## Known limits

- Automatic captions rarely work in a browser: YouTube does not send CORS headers for the timedtext endpoints. The manual and sample layers exist for exactly this reason.
- iPhone Safari requires a user gesture before playing audio; the play buttons provide one, but autoplay on load is intentionally not used.
- Recordings are capped at 30 seconds per line and are not persisted, so they are lost on refresh by design.
