/**
 * VoiceCraft Novel Scraper — scraper.js
 * Scraper implementation and page parsing module.
 */

const axios = require('axios');
const cheerio = require('cheerio');

const NOISE_PATTERNS = [
  /dear readers/i,
  /privil[ei]ge[d]?\s*tier/i,
  /creators?['\u2019]?\s*thoughts?/i,
  /vote with power stones/i,
  /golden tickets?/i,
  /contact\s*-\s*tos/i,
  /terms of service/i,
  /novelarrow\.com/i,
  /novelbin\.com/i,
  /^\s*\d+\s*$/,
  /if you find any errors/i,
  /please leave a comment/i,
];

const DELAY_MS = 2000;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isNoise(line) {
  return NOISE_PATTERNS.some(re => re.test(line));
}

function cleanLines(lines) {
  return lines
    .map(l => l.trim())
    .filter(l => l.length > 0 && !isNoise(l));
}

async function fetchHtml(url) {
  const res = await axios.get(url, {
    timeout: 30000,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
      'Referer': 'https://novelarrow.com/',
    }
  });
  return res.data;
}

function extractNovelArrowChapter(html, currentUrl) {
  const $ = cheerio.load(html);

  // Collect all inline script contents
  const scripts = [];
  $('script').each((_, el) => {
    const text = $(el).html();
    if (text) scripts.push(text);
  });

  const allScriptText = scripts.join('\n');

  // ── Extract chapter HTML content ──
  let chapterHtml = '';

  const rscChunks = allScriptText.match(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g) || [];

  for (const chunk of rscChunks) {
    const innerMatch = chunk.match(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/);
    if (!innerMatch) continue;

    let content = innerMatch[1];
    try {
      content = JSON.parse('"' + content + '"');
    } catch {
      content = content
        .replace(/\\u003c/g, '<')
        .replace(/\\u003e/g, '>')
        .replace(/\\u0026/g, '&')
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
    }

    if (content.includes('<p>') && content.includes('</p>') && content.length > 500) {
      chapterHtml = content;
      break;
    }
  }

  // ── Extract chapter title ──
  let title = '';
  if (chapterHtml) {
    const $content = cheerio.load(chapterHtml);
    for (const sel of ['h4', 'h3', 'h2', 'h1']) {
      const el = $content(sel).first();
      if (el.length) {
        title = el.text().trim();
        break;
      }
    }
  }

  if (!title) {
    const metaTitle = $('meta[name="og:novel:chapter_name"]').attr('content');
    if (metaTitle) title = metaTitle.trim();
  }
  if (!title) {
    const pageTitle = $('title').text();
    if (pageTitle) {
      const parts = pageTitle.split('/');
      if (parts.length >= 2) {
        title = parts[1].split('|')[0].trim();
      }
    }
  }

  // ── Extract paragraphs from chapter HTML ──
  let rawLines = [];
  if (chapterHtml) {
    const $content = cheerio.load(chapterHtml);
    const $paras = $content('p');
    if ($paras.length > 0) {
      rawLines = $paras.map((_, el) => $content(el).text().replace(/\s+/g, ' ').trim()).get();
    } else {
      rawLines = $content.text().split('\n').map(l => l.trim());
    }
  }

  if (rawLines.length === 0) {
    throw new Error('Could not locate chapter content on the page.');
  }

  // ── Extract next chapter URL ──
  let nextUrl = null;

  const urlMatch = currentUrl.match(/\/chapter\/([^\/]+)\/([^\/\?#]+)/);
  const novelId = urlMatch ? urlMatch[1] : null;

  const nextChapterMatch = allScriptText.match(/\\?"nextChapter\\?"\s*:\s*\\?\{[^}]*\\?"chapter_id\\?"\s*:\s*\\?"([^"\\]+)\\?"/);
  if (nextChapterMatch && novelId) {
    const nextChapterId = nextChapterMatch[1];
    nextUrl = `https://novelarrow.com/chapter/${novelId}/${nextChapterId}`;
  }

  const nullNextMatch = allScriptText.match(/\\?"nextChapter\\?"\s*:\s*null/);
  if (nullNextMatch) {
    nextUrl = null;
  }

  return { title, rawLines, nextUrl };
}

module.exports = {
  extractNovelArrowChapter,
  fetchHtml,
  cleanLines,
  sleep,
  DELAY_MS
};
