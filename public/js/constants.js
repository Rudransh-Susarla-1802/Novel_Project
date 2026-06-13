/**
 * VoiceCraft — constants.js
 * App constants, states, and lazily evaluated DOM elements.
 */

export const MAX_CHARS     = 5_000_000;
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
export const CHUNK_SIZE    = 2500;

export const LS_SETTINGS_KEY = 'voicecraft_settings';
export const LS_SESSION_KEY  = 'voicecraft_session';
export const LS_THEME_KEY    = 'voicecraft_theme';

export const State = {
  IDLE:      'idle',
  LOADING:   'loading',
  PLAYING:   'playing',
  PAUSED:    'paused',
  STOPPED:   'stopped',
  COMPLETED: 'completed',
  ERROR:     'error'
};

export const DOM = {
  // Global
  get themeToggle() { return document.getElementById('themeToggle'); },
  get waveformHero() { return document.getElementById('waveformHero'); },
  get compatWarning() { return document.getElementById('compatWarning'); },
  
  // Status
  get statusIcon() { return document.getElementById('statusIcon'); },
  get statusText() { return document.getElementById('statusText'); },
  get estimatedTime() { return document.getElementById('estimatedTime'); },
  get resumeSessionBtn() { return document.getElementById('resumeSessionBtn'); },
  
  // Progress
  get progressSection() { return document.getElementById('progressSection'); },
  get progressBar() { return document.getElementById('progressBar'); },
  get progressPercent() { return document.getElementById('progressPercent'); },
  get progressChars() { return document.getElementById('progressChars'); },
  get progressChunk() { return document.getElementById('progressChunk'); },
  
  // Input
  get textInput() { return document.getElementById('textInput'); },
  get charCount() { return document.getElementById('charCount'); },
  get clearBtn() { return document.getElementById('clearBtn'); },
  get downloadBtn() { return document.getElementById('downloadBtn'); },
  get fileInput() { return document.getElementById('fileInput'); },
  get fileNameLabel() { return document.getElementById('fileName'); },
  get validationMsg() { return document.getElementById('validationMsg'); },
  
  // Settings
  get voiceSelect() { return document.getElementById('voiceSelect'); },
  get rateSlider() { return document.getElementById('rateSlider'); },
  get pitchSlider() { return document.getElementById('pitchSlider'); },
  get volumeSlider() { return document.getElementById('volumeSlider'); },
  get rateValue() { return document.getElementById('rateValue'); },
  get pitchValue() { return document.getElementById('pitchValue'); },
  get volumeValue() { return document.getElementById('volumeValue'); },
  
  // Playback
  get playBtn() { return document.getElementById('playBtn'); },
  get pauseBtn() { return document.getElementById('pauseBtn'); },
  get resumeBtn() { return document.getElementById('resumeBtn'); },
  get stopBtn() { return document.getElementById('stopBtn'); }
};
