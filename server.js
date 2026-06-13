/**
 * VoiceCraft Novel Scraper — server.js
 * Express backend that scrapes NovelArrow chapters and returns text.
 *
 * Usage:
 *   npm install
 *   node server.js
 * Then open http://localhost:3000
 */

const express    = require('express');
const axios      = require('axios');
const cheerio    = require('cheerio');
const path       = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/* ─────────────────────────────────────────────
   Scraper module import
───────────────────────────────────────────── */
const {
  extractNovelArrowChapter,
  fetchHtml,
  cleanLines,
  sleep,
  DELAY_MS
} = require('./scraper');

/* ─────────────────────────────────────────────
   SSE scraping endpoint
   GET /api/scrape?url=...&chapters=N
   Streams progress events then final text
───────────────────────────────────────────── */
app.get('/api/scrape', async (req, res) => {
  const targetUrl = req.query.url;

  if (!targetUrl) {
    return res.status(400).json({ error: 'Missing url parameter' });
  }

  try {
    const html = await fetchHtml(targetUrl);
    const { title, rawLines, nextUrl } = extractNovelArrowChapter(html, targetUrl);
    const paragraphs = cleanLines(rawLines);

    res.json({
      title,
      paragraphs,
      nextUrl
    });
  } catch (err) {
    console.error(`Error scraping ${targetUrl}:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

/* ─────────────────────────────────────────────
   Serve the frontend
───────────────────────────────────────────── */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n✅  VoiceCraft Novel Server running at http://localhost:${PORT}\n`);
  });
}

module.exports = app;
