/**
 * VoiceCraft — progress.js
 * ProgressManager handles rendering of the text reading progress bar.
 */

import { DOM } from './constants.js';

export class ProgressManager {
  static update(progress) {
    const { cursor, total, chunkIndex, percent } = progress;
    
    DOM.progressSection.classList.remove('hidden');
    DOM.progressBar.style.width = `${percent}%`;
    DOM.progressPercent.textContent = `${Math.round(percent)}%`;
    DOM.progressChars.textContent = `${cursor.toLocaleString()} / ${total.toLocaleString()}`;
    DOM.progressChunk.textContent = `${chunkIndex}`;
  }

  static hide() {
    DOM.progressSection.classList.add('hidden');
  }

  static reset() {
    DOM.progressBar.style.width = '0%';
    DOM.progressPercent.textContent = '0%';
    DOM.progressChars.textContent = '0 / 0';
    DOM.progressChunk.textContent = '0';
  }
}
