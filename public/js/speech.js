/**
 * VoiceCraft — speech.js
 * SpeechEngine handles text-to-speech rendering, events, and settings synchronization.
 */

import { State } from './constants.js';
import { StorageManager } from './storage.js';
import { SentenceNavigator } from './navigator.js';

export class SpeechEngine {
  constructor(chunkManager, onStateChange, onProgressUpdate) {
    this.chunkManager = chunkManager;
    this.onStateChange = onStateChange;
    this.onProgressUpdate = onProgressUpdate;
    
    this.synth = window.speechSynthesis;
    this.currentUtterance = null;
    this.currentChunk = null;
    this.isRetrying = false;
    this.settings = {
      voice: null,
      rate: 1,
      pitch: 1,
      volume: 1
    };
  }

  setSettings(settings) {
    this.settings = settings;
  }

  play() {
    if (this.synth.paused) {
      this.synth.resume();
      this.onStateChange(State.PLAYING);
      return;
    }

    this.speakNext();
  }

  speakNext() {
    if (!this.chunkManager.hasNext()) {
      this.onStateChange(State.COMPLETED);
      StorageManager.clearSession();
      return;
    }

    this.currentChunk = this.chunkManager.getNextChunk();
    this.onProgressUpdate(this.chunkManager.getProgress());
    
    // Save session progress
    StorageManager.saveSession({
      fileName: this.chunkManager.fileName,
      cursor: this.currentChunk.start,
      chunkIndex: this.currentChunk.index,
      textPreview: this.chunkManager.text.substring(0, 100) // validation
    });

    this.speak(this.currentChunk.content);
  }

  speak(text) {
    this.synth.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    if (this.settings.voice) utterance.voice = this.settings.voice;
    utterance.rate = this.settings.rate;
    utterance.pitch = this.settings.pitch;
    utterance.volume = this.settings.volume;

    // Premium Feature: Live highlighting with auto-scroll
    this.lastSentenceStart = -1;
    utterance.onboundary = (event) => {
      if (event.name === 'word' || event.name === 'sentence') {
        const globalPos = (this.currentChunk ? this.currentChunk.start : 0) + event.charIndex;
        const sentence = SentenceNavigator.getSentenceAtPosition(this.chunkManager.text, globalPos);
        
        if (sentence) {
          const isNewSentence = this.lastSentenceStart !== sentence.start;
          if (isNewSentence) {
            this.lastSentenceStart = sentence.start;
            window.app.highlightText(sentence.start, sentence.end, true); // Scroll on new sentence
          } else {
            window.app.highlightText(sentence.start, sentence.end, false); // Just highlight words
          }
        }
      }
    };

    utterance.onstart = () => {
      this.onStateChange(State.PLAYING);
    };

    utterance.onend = () => {
      this.isRetrying = false;
      this.speakNext();
    };

    utterance.onerror = (e) => {
      console.error('SpeechEngine Error:', e);
      
      if (e.error === 'interrupted' || e.error === 'canceled') {
        return; // Normal stop/pause
      }

      if (!this.isRetrying) {
        console.warn('Retrying current chunk...');
        this.isRetrying = true;
        // Reset cursor to repeat the chunk
        this.chunkManager.cursor = this.currentChunk.start;
        this.chunkManager.chunkIndex = this.currentChunk.index;
        this.speakNext();
      } else {
        this.onStateChange(State.ERROR, `Speech error: ${e.error}`);
      }
    };

    this.currentUtterance = utterance;
    this.synth.speak(utterance);
  }

  pause() {
    if (this.synth.speaking && !this.synth.paused) {
      this.synth.pause();
      this.onStateChange(State.PAUSED);
    }
  }

  resume() {
    if (this.synth.paused) {
      this.synth.resume();
      this.onStateChange(State.PLAYING);
    } else if (!this.synth.speaking) {
      this.speakNext();
    }
  }

  stop() {
    this.synth.cancel();
    this.currentUtterance = null;
    this.isRetrying = false;
    this.onStateChange(State.STOPPED);
    StorageManager.clearSession();
  }
}
