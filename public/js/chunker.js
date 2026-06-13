/**
 * VoiceCraft — chunker.js
 * ChunkManager handles text segmentation for large documents.
 */

import { CHUNK_SIZE } from './constants.js';

export class ChunkManager {
  constructor() {
    this.text = '';
    this.cursor = 0;
    this.chunkIndex = 0;
    this.fileName = '';
  }

  load(text, fileName = '') {
    this.text = text;
    this.fileName = fileName;
    this.cursor = 0;
    this.chunkIndex = 0;
  }

  jumpTo(index) {
    this.cursor = index;
    this.chunkIndex = Math.floor(index / CHUNK_SIZE);
  }

  restore(cursor, chunkIndex, fileName) {
    this.cursor = cursor;
    this.chunkIndex = chunkIndex;
    this.fileName = fileName;
  }

  hasNext() {
    return this.cursor < this.text.length;
  }

  getNextChunk() {
    if (!this.hasNext()) return null;

    let end = this.cursor + CHUNK_SIZE;
    if (end >= this.text.length) {
      end = this.text.length;
    } else {
      // Find a good breaking point (sentence end)
      const segment = this.text.substring(this.cursor, end + 200); // look ahead
      const lastSentenceIdx = segment.lastIndexOf('. ');
      const lastQuestionIdx = segment.lastIndexOf('? ');
      const lastExclaimIdx  = segment.lastIndexOf('! ');
      const lastNewlineIdx  = segment.lastIndexOf('\n');
      
      let breakPoint = Math.max(lastSentenceIdx, lastQuestionIdx, lastExclaimIdx, lastNewlineIdx);
      
      if (breakPoint > CHUNK_SIZE * 0.5) {
        end = this.cursor + breakPoint + 1;
      } else {
        // Fallback to space if no sentence end found
        const lastSpaceIdx = segment.lastIndexOf(' ', CHUNK_SIZE);
        if (lastSpaceIdx > CHUNK_SIZE * 0.8) {
          end = this.cursor + lastSpaceIdx;
        }
      }
    }

    const chunkContent = this.text.substring(this.cursor, end).trim();
    const result = {
      content: chunkContent,
      index: this.chunkIndex,
      start: this.cursor,
      end: end
    };

    // Prepare for next
    this.cursor = end;
    this.chunkIndex++;
    
    return result;
  }

  getProgress() {
    return {
      cursor: this.cursor,
      total: this.text.length,
      chunkIndex: this.chunkIndex,
      percent: this.text.length ? (this.cursor / this.text.length) * 100 : 0
    };
  }

  reset() {
    this.cursor = 0;
    this.chunkIndex = 0;
  }
}
