# topic-spinner

A lightweight, static single-page dashboard for impromptu speaking practice. Click **Spin** (or press `Space`) to spin a vertical topic reel powered entirely by live, free third-party public APIs—with no hardcoded topic list.

## Features

- **Vertical Topic Reel:** Responsive 7-row vertical spinner with ease-out deceleration and center focus lens.
- **Live Mixed APIs (No Preset Array):** Fetches fresh topics in real time and automatically refills the session pool when low, avoiding duplicate topics within a session.
- **Sound & Female Voice:** Synthesizes mechanical wheel-click ticks and a landing chime using the Web Audio API, and reads the selected topic aloud using a female Web Speech API voice (with a **Sound / Muted** toggle).
- **Dark & Light Theme:** Toggle between dark and light themes (`localStorage`-persisted).
- **Speech Timer & Collapsible Helpers:** Built-in `1m` / `2m` / `3m` countdown timer, plus collapsed-by-default **Background & link** notes and **Recent Spins** history.

## Live Third-Party APIs Used

All sources are free, public, and require no API keys:

- **Simple Wikipedia** (`simple.wikipedia.org/w/api.php`)
- **Wikipedia** (`en.wikipedia.org/w/api.php`)
- **Advice Slip** (`api.adviceslip.com`)
- **Open Trivia DB** (`opentdb.com/api.php`)
- **Hacker News** (`hacker-news.firebaseio.com`)
- **Spaceflight News API** (`api.spaceflightnewsapi.net`)

## Project Structure

```text
topic-spinner/
├── index.html   # Page markup and layout
├── styles.css   # Dark/light themes, vertical reel, and responsive styles
├── app.js       # Live API fetchers, reel physics, audio/voice, timer, history
└── README.md
```

## Run Locally

1. **Open directly:** Double-click `index.html` in any modern browser (internet connection required for API calls).
2. **Or run a local static server:**
   ```bash
   npx serve .
   ```
   Then open the printed `http://localhost:...` URL.

## Deployment

This repository (`https://github.com/khushi-79/topic-spinner.git`) contains only static files (`index.html`, `styles.css`, `app.js`) and requires no build step:

- **GitHub Pages (public repo):** Go to **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
- **Cloudflare Pages / Netlify / Vercel (public or private repo):** Connect this Git repository with no build command and publish directory `.` (root).
