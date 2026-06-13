/**
 * VoiceCraft — scraper.js
 * NovelScraperUI manages requests and progressive updates from the backend chapter scraper.
 */

export class NovelScraperUI {
  constructor(app) {
    this.app = app;
    this.scrapedText = '';
    this.isFetching = false;

    this.DOM = {
      novelUrl:           document.getElementById('novelUrl'),
      chapterCount:       document.getElementById('chapterCount'),
      fetchBtn:           document.getElementById('fetchBtn'),
      fetchBtnLabel:      document.getElementById('fetchBtnLabel'),
      scraperProgress:    document.getElementById('scraperProgress'),
      scraperBar:         document.getElementById('scraperBar'),
      scraperBarLabel:    document.getElementById('scraperBarLabel'),
      scraperLog:         document.getElementById('scraperLog'),
      scraperResult:      document.getElementById('scraperResult'),
      downloadScrapedBtn: document.getElementById('downloadScrapedBtn'),
      readNowBtn:         document.getElementById('readNowBtn'),
    };

    this.attachListeners();
  }

  attachListeners() {
    this.DOM.fetchBtn.addEventListener('click', () => this.startFetch());
    this.DOM.downloadScrapedBtn.addEventListener('click', () => this.downloadScraped());
    this.DOM.readNowBtn.addEventListener('click', () => this.loadAndRead());
  }

  async startFetch() {
    const url = this.DOM.novelUrl.value.trim();
    const chapters = parseInt(this.DOM.chapterCount.value) || 1;

    if (!url) {
      this.logEntry('err', 'Please enter a chapter URL first.');
      this.DOM.scraperProgress.classList.remove('hidden');
      return;
    }

    if (!/^https?:\/\//i.test(url)) {
      this.logEntry('err', 'URL must start with http:// or https://');
      this.DOM.scraperProgress.classList.remove('hidden');
      return;
    }

    if (this.isFetching) return;

    this.isFetching = true;
    this.scrapedText = '';
    this.DOM.scraperResult.classList.add('hidden');
    this.DOM.scraperProgress.classList.remove('hidden');
    this.DOM.scraperLog.innerHTML = '';
    this.DOM.scraperBar.style.width = '0%';
    this.DOM.scraperBarLabel.textContent = `0 / ${chapters}`;
    this.DOM.fetchBtn.disabled = true;
    this.DOM.fetchBtnLabel.textContent = 'Fetching…';

    const allParts = [];
    let currentUrl = url;
    let scrapedCount = 0;

    for (let i = 1; i <= chapters; i++) {
      if (!currentUrl) {
        this.logEntry('warn', `No next-chapter link found after chapter ${i - 1}. Stopping.`);
        break;
      }

      const pct = Math.round(((i - 1) / chapters) * 100);
      this.DOM.scraperBar.style.width = pct + '%';
      this.DOM.scraperBarLabel.textContent = `${i - 1} / ${chapters}`;
      this.logEntry('spin', `Chapter ${i}/${chapters} — fetching…`);

      try {
        const endpoint = `/api/scrape?url=${encodeURIComponent(currentUrl)}`;
        const response = await fetch(endpoint);
        
        if (!response.ok) {
          let errMsg = `HTTP error! status: ${response.status}`;
          try {
            const errData = await response.json();
            if (errData && errData.error) errMsg = errData.error;
          } catch (_) {}
          throw new Error(errMsg);
        }

        const data = await response.json();
        
        // Remove the 'fetching...' log item
        const last = this.DOM.scraperLog.lastElementChild;
        if (last) last.remove();

        const chapterText = (data.title ? `${data.title}\n\n` : '') + data.paragraphs.join('\n\n');
        allParts.push(chapterText);
        scrapedCount++;

        this.logEntry('ok', `Chapter ${i}/${chapters} — "${data.title}" (${data.paragraphs.length} paragraphs)`);
        
        currentUrl = data.nextUrl;
      } catch (err) {
        // Remove the 'fetching...' log item
        const last = this.DOM.scraperLog.lastElementChild;
        if (last) last.remove();
        
        this.logEntry('err', `Chapter ${i}: ${err.message}`);
        break;
      }

      // Delay between chapter requests to be nice to the target server
      if (i < chapters && currentUrl) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    this.scrapedText = allParts.join('\n\n\n');
    this.DOM.scraperBar.style.width = '100%';
    this.DOM.scraperBarLabel.textContent = `${scrapedCount} / ${chapters}`;
    
    if (scrapedCount > 0) {
      this.logEntry('ok', `Done — ${scrapedCount} chapter(s) fetched, ${this.scrapedText.length.toLocaleString()} characters total.`);
      this.DOM.scraperResult.classList.remove('hidden');
    } else {
      this.logEntry('err', 'No chapters were successfully fetched.');
    }
    
    this.finishFetch();
  }

  finishFetch() {
    this.isFetching = false;
    this.DOM.fetchBtn.disabled = false;
    this.DOM.fetchBtnLabel.textContent = 'Fetch & Load';
  }

  logEntry(type, text) {
    const li = document.createElement('li');
    const icons = { ok: '✓', spin: '↻', warn: '⚠', err: '✕' };
    li.innerHTML = `<span class="log-icon log-icon--${type}" aria-hidden="true">${icons[type]}</span><span>${this.escHtml(text)}</span>`;
    this.DOM.scraperLog.appendChild(li);
    this.DOM.scraperLog.scrollTop = this.DOM.scraperLog.scrollHeight;
  }

  escHtml(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  downloadScraped() {
    if (!this.scrapedText) return;
    const blob = new Blob([this.scrapedText], { type: 'text/plain' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'Novel.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  loadAndRead() {
    if (!this.scrapedText) return;

    const textarea = document.getElementById('textInput');
    textarea.value = this.scrapedText;

    this.app.handleTextInput();

    const chapters = parseInt(this.DOM.chapterCount.value) || 1;
    document.getElementById('fileName').textContent = `novel-chapters-${chapters}.txt`;

    document.querySelector('.input-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });

    setTimeout(() => this.app.play(), 400);
  }
}
