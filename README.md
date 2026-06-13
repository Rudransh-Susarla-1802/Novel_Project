# VoiceCraft + NovelBin Scraper

A combined app: scrape chapters from NovelBin, download them as a `.txt` file,
and have them read aloud automatically using your browser's Web Speech API.

## Setup

```bash
npm install
node server.js
```

Then open **http://localhost:3000** in Chrome, Edge, or Safari.

## How it works

1. Paste the URL of the **first chapter** on NovelBin into the "Fetch Novel Chapters" panel
2. Set how many chapters you want
3. Click **Fetch & Load** — progress streams in real-time
4. When done, click **Download .txt** to save the file, or **Read Now** to start TTS immediately

## File structure

```
voicecraft-novel/
├── server.js          ← Express backend — scrapes NovelBin via SSE
├── package.json
└── public/
    ├── index.html     ← Combined UI
    ├── script.js      ← VoiceCraft TTS + NovelScraperUI class
    └── style.css      ← Original styles + scraper panel styles
```

## Notes

- The server respects a 2-second delay between chapter requests to be polite to the site
- Maximum 200 chapters per fetch
- No audio or text is sent anywhere — TTS runs entirely in your browser
