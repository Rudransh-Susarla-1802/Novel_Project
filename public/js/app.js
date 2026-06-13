/**
 * VoiceCraft — app.js
 * Main entry point. Initializes VoiceCraftApp and NovelScraperUI.
 */

import { MAX_CHARS, MAX_FILE_SIZE, State, DOM } from './constants.js';
import { StorageManager } from './storage.js';
import { SentenceNavigator } from './navigator.js';
import { ChunkManager } from './chunker.js';
import { ProgressManager } from './progress.js';
import { SpeechEngine } from './speech.js';
import { NovelScraperUI } from './scraper.js';

class VoiceCraftApp {
  constructor() {
    this.chunkManager = new ChunkManager();
    this.engine = new SpeechEngine(
      this.chunkManager,
      this.handleStateChange.bind(this),
      this.handleProgressUpdate.bind(this)
    );
    this.state = State.IDLE;
    this.voices = [];
    
    this.init();
  }

  init() {
    this.initTheme();
    this.initWaveform();
    this.initVoices();
    this.initSettings();
    this.attachEventListeners();
    this.checkBrowserSupport();
    this.checkSession();
    
    // Periodic resume guard for background tabs
    setInterval(() => {
      if (this.state === State.PLAYING && window.speechSynthesis.speaking && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }, 5000);
  }

  /* ── Initialization ── */

  initTheme() {
    const saved = StorageManager.loadTheme();
    document.documentElement.setAttribute('data-theme', saved);
    DOM.themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      StorageManager.saveTheme(next);
    });
  }

  initWaveform() {
    const BAR_COUNT = 25;
    const idleHeights = [6,8,10,14,18,22,28,32,36,40,44,40,36,44,40,36,32,28,22,18,14,10,8,6,4];
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < BAR_COUNT; i++) {
      const bar = document.createElement('div');
      bar.className = 'wave-bar';
      bar.style.height = (idleHeights[i] || 8) + 'px';
      bar.style.transformOrigin = 'center bottom';
      fragment.appendChild(bar);
    }
    DOM.waveformHero.appendChild(fragment);
  }

  initVoices() {
    const populate = () => {
      this.voices = window.speechSynthesis.getVoices();
      if (!this.voices.length) return;

      DOM.voiceSelect.innerHTML = '';
      const groups = {};
      this.voices.forEach((v, i) => {
        const lang = v.lang || 'Other';
        if (!groups[lang]) groups[lang] = [];
        groups[lang].push({ voice: v, index: i });
      });

      const sortedLangs = Object.keys(groups).sort((a, b) => {
        if (a.startsWith('en')) return -1;
        if (b.startsWith('en')) return 1;
        return a.localeCompare(b);
      });

      sortedLangs.forEach(lang => {
        const group = document.createElement('optgroup');
        group.label = lang;
        groups[lang].forEach(({ voice, index }) => {
          const opt = document.createElement('option');
          opt.value = index;
          opt.textContent = voice.name + (voice.default ? ' ★' : '');
          group.appendChild(opt);
        });
        DOM.voiceSelect.appendChild(group);
      });

      // Restore saved voice
      const saved = StorageManager.loadSettings();
      if (saved.voiceIndex !== undefined) {
        DOM.voiceSelect.value = saved.voiceIndex;
      } else {
        const defaultIdx = this.voices.findIndex(v => v.default);
        DOM.voiceSelect.value = defaultIdx >= 0 ? defaultIdx : 0;
      }
      this.updateEngineSettings();
    };

    window.speechSynthesis.addEventListener('voiceschanged', populate);
    populate();
  }

  initSettings() {
    const s = StorageManager.loadSettings();
    if (s.rate !== undefined) DOM.rateSlider.value = s.rate;
    if (s.pitch !== undefined) DOM.pitchSlider.value = s.pitch;
    if (s.volume !== undefined) DOM.volumeSlider.value = s.volume;
    this.updateSliderDisplays();
  }

  checkBrowserSupport() {
    if (!('speechSynthesis' in window)) {
      DOM.compatWarning.classList.remove('hidden');
      this.disableAllControls();
    }
  }

  checkSession() {
    const session = StorageManager.loadSession();
    if (session && DOM.textInput.value === '') {
      DOM.resumeSessionBtn.classList.remove('hidden');
      DOM.resumeSessionBtn.onclick = () => this.resumeSession(session);
    }
  }

  resumeSession(session) {
    if (DOM.textInput.value.length > 0) {
      this.chunkManager.load(DOM.textInput.value, session.fileName);
      this.chunkManager.cursor = session.cursor || 0;
      this.chunkManager.chunkIndex = session.chunkIndex || 0;
      DOM.resumeSessionBtn.classList.add('hidden');
      this.play();
    } else {
      this.showValidation('Cannot resume: text area is empty.', 'error');
      DOM.resumeSessionBtn.classList.add('hidden');
      StorageManager.clearSession();
    }
  }

  /* ── Event Handlers ── */

  attachEventListeners() {
    DOM.playBtn.addEventListener('click', () => this.play());
    DOM.pauseBtn.addEventListener('click', () => this.engine.pause());
    DOM.resumeBtn.addEventListener('click', () => this.engine.resume());
    DOM.stopBtn.addEventListener('click', () => this.stop());
    
    [DOM.rateSlider, DOM.pitchSlider, DOM.volumeSlider].forEach(el => {
      el.addEventListener('input', () => {
        this.updateSliderDisplays();
        this.updateEngineSettings();
      });
    });
    
    DOM.voiceSelect.addEventListener('change', () => {
      this.updateEngineSettings();
      this.saveCurrentSettings();
    });

    DOM.textInput.addEventListener('input', () => this.handleTextInput());
    DOM.clearBtn.addEventListener('click', () => this.clearAll());
    DOM.downloadBtn.addEventListener('click', () => this.downloadText());
    
    DOM.fileInput.addEventListener('change', (e) => this.handleFileUpload(e));

    DOM.textInput.addEventListener('dblclick', (e) => this.handleDoubleClick(e));

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this.play();
      }
      if (e.key === 'Escape') {
        if (this.state === State.PLAYING || this.state === State.PAUSED) {
          e.preventDefault();
          this.stop();
        }
      }
    });
  }

  handleTextInput() {
    const len = DOM.textInput.value.length;
    DOM.charCount.textContent = len.toLocaleString();
    DOM.charCount.classList.remove('near-limit', 'at-limit');
    if (len >= MAX_CHARS) DOM.charCount.classList.add('at-limit');
    else if (len >= MAX_CHARS * 0.9) DOM.charCount.classList.add('near-limit');
    
    DOM.playBtn.disabled = len === 0 || this.state === State.PLAYING;
    this.updateEstimatedTime();
    DOM.resumeSessionBtn.classList.add('hidden');
  }

  async handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.txt')) {
      this.showValidation('Please upload a .txt file.', 'error');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      this.showValidation(`File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Max 10MB.`, 'error');
      return;
    }

    DOM.fileNameLabel.textContent = file.name;
    const text = await file.text();
    DOM.textInput.value = text;
    this.handleTextInput();
    this.showValidation(`"${file.name}" loaded successfully.`, 'success');
  }

  play() {
    const text = DOM.textInput.value.trim();
    if (!text) {
      this.showValidation('Please enter text to read.', 'error');
      return;
    }

    if (this.state === State.IDLE || this.state === State.STOPPED || this.state === State.COMPLETED) {
      this.chunkManager.load(text, DOM.fileNameLabel.textContent);
      ProgressManager.reset();
    }
    
    this.engine.play();
  }

  stop() {
    this.engine.stop();
    this.engine.lastSentenceStart = -1;
    this.chunkManager.reset();
    ProgressManager.hide();
  }

  clearAll() {
    this.stop();
    DOM.textInput.value = '';
    DOM.fileNameLabel.textContent = 'No file chosen';
    DOM.fileInput.value = '';
    this.handleTextInput();
    this.showValidation('Cleared.', 'success');
  }

  downloadText() {
    const text = DOM.textInput.value;
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Novel.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  /* ── Interactive Navigation ── */

  handleDoubleClick(e) {
    const index = DOM.textInput.selectionStart;
    const sentence = SentenceNavigator.getSentenceAtPosition(DOM.textInput.value, index);
    
    if (sentence) {
      this.jumpTo(sentence.start, sentence.end);
    }
  }

  jumpTo(startIndex, endIndex) {
    const wasPlaying = this.state === State.PLAYING;
    this.engine.stop();
    this.engine.lastSentenceStart = -1;
    
    // Update state
    this.chunkManager.jumpTo(startIndex);
    this.highlightText(startIndex, endIndex, true);
    this.showJumpToast();
    
    // Sync progress
    this.handleProgressUpdate(this.chunkManager.getProgress());
    
    if (wasPlaying) {
      this.engine.play();
    } else {
      this.handleStateChange(State.IDLE);
    }
  }

  highlightText(start, end, scroll = true) {
    if (DOM.textInput.selectionStart === start && DOM.textInput.selectionEnd === end) return;
    
    DOM.textInput.setSelectionRange(start, end);
    
    if (scroll) {
      DOM.textInput.blur();
      DOM.textInput.focus();
      
      const progress = start / DOM.textInput.value.length;
      const targetScroll = (DOM.textInput.scrollHeight * progress) - (DOM.textInput.clientHeight / 2);
      
      if (Math.abs(DOM.textInput.scrollTop - targetScroll) > DOM.textInput.clientHeight) {
        DOM.textInput.scrollTop = targetScroll;
      }
    }
  }

  showJumpToast() {
    let toast = document.querySelector('.jump-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'jump-toast';
      toast.textContent = 'Jumped to selected sentence';
      document.body.appendChild(toast);
    }
    
    toast.classList.add('show');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 2000);
  }

  /* ── UI Logic ── */

  handleStateChange(newState, errorMsg = '') {
    this.state = newState;
    this.updateStatusUI(newState, errorMsg);
    this.updateWaveformUI(newState);
    this.updateControlsUI(newState);
  }

  handleProgressUpdate(progress) {
    ProgressManager.update(progress);
    this.updateEstimatedTime();
  }

  updateStatusUI(state, errorMsg) {
    DOM.statusIcon.className = 'status-dot';
    DOM.statusIcon.classList.add(`status-${state === State.ERROR ? 'error' : state === State.PLAYING ? 'playing' : state === State.PAUSED ? 'paused' : 'idle'}`);
    
    let text = state.charAt(0).toUpperCase() + state.slice(1);
    if (state === State.ERROR) text = errorMsg || 'Error occurred';
    if (state === State.IDLE) text = 'Ready';
    
    DOM.statusText.textContent = text;
  }

  updateWaveformUI(state) {
    DOM.waveformHero.classList.remove('is-playing', 'is-paused');
    if (state === State.PLAYING) DOM.waveformHero.classList.add('is-playing');
    if (state === State.PAUSED) DOM.waveformHero.classList.add('is-paused');
  }

  updateControlsUI(state) {
    const isPlayingOrPaused = state === State.PLAYING || state === State.PAUSED;
    DOM.playBtn.disabled = state === State.PLAYING || DOM.textInput.value.trim().length === 0;
    DOM.pauseBtn.disabled = state !== State.PLAYING;
    DOM.resumeBtn.disabled = state !== State.PAUSED;
    DOM.stopBtn.disabled = !isPlayingOrPaused;
    
    DOM.playBtn.classList.toggle('is-active', state === State.PLAYING);
  }

  updateSliderDisplays() {
    DOM.rateValue.textContent = parseFloat(DOM.rateSlider.value).toFixed(1) + '×';
    DOM.pitchValue.textContent = parseFloat(DOM.pitchSlider.value).toFixed(1);
    DOM.volumeValue.textContent = parseFloat(DOM.volumeSlider.value).toFixed(2);
  }

  updateEngineSettings() {
    const voiceIdx = parseInt(DOM.voiceSelect.value);
    this.engine.setSettings({
      voice: this.voices[voiceIdx] || null,
      rate: parseFloat(DOM.rateSlider.value),
      pitch: parseFloat(DOM.pitchSlider.value),
      volume: parseFloat(DOM.volumeSlider.value)
    });
    this.saveCurrentSettings();
  }

  saveCurrentSettings() {
    StorageManager.saveSettings({
      voiceIndex: DOM.voiceSelect.value,
      rate: DOM.rateSlider.value,
      pitch: DOM.pitchSlider.value,
      volume: DOM.volumeSlider.value
    });
  }

  updateEstimatedTime() {
    const text = DOM.textInput.value.trim();
    if (!text) {
      DOM.estimatedTime.textContent = '';
      return;
    }

    const remainingText = this.chunkManager.text ? this.chunkManager.text.substring(this.chunkManager.cursor) : text;
    const words = remainingText.split(/\s+/).length;
    const rate = parseFloat(DOM.rateSlider.value) || 1;
    const wpm = 150 * rate;
    const minutes = words / wpm;
    const totalSec = Math.round(minutes * 60);

    let display;
    if (totalSec < 60) {
      display = `~${totalSec}s`;
    } else if (totalSec < 3600) {
      const m = Math.floor(totalSec / 60);
      const s = totalSec % 60;
      display = s > 0 ? `~${m}m ${s}s` : `~${m}m`;
    } else {
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      display = m > 0 ? `~${h}h ${m}m` : `~${h}h`;
    }
    DOM.estimatedTime.textContent = `Rem: ${display} · ${words.toLocaleString()} words`;
  }

  showValidation(msg, type) {
    DOM.validationMsg.textContent = msg;
    DOM.validationMsg.className = `validation-msg ${type}`;
    DOM.validationMsg.classList.remove('hidden');
    if (type === 'error') this.updateStatusUI(State.ERROR, msg);
  }

  disableAllControls() {
    [DOM.playBtn, DOM.pauseBtn, DOM.resumeBtn, DOM.stopBtn, DOM.textInput, DOM.fileInput, DOM.voiceSelect].forEach(el => {
      if (el) el.disabled = true;
    });
  }
}

// Start the application
window.addEventListener('DOMContentLoaded', () => {
  window.app = new VoiceCraftApp();
  window.scraper = new NovelScraperUI(window.app);
});
