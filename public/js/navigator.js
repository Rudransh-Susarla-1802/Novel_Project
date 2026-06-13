/**
 * VoiceCraft — navigator.js
 * SentenceNavigator utility to extract sentence context and boundaries.
 */

export class SentenceNavigator {
  static abbreviations = ['Mr.', 'Dr.', 'Mrs.', 'Ms.', 'Vs.', 'St.', 'i.e.', 'e.g.', 'U.S.', 'U.S.A.'];

  static getSentenceAtPosition(text, index) {
    if (!text) return null;
    
    // Performance optimization for huge documents:
    // Only search in a local window of 2000 chars
    const searchStart = Math.max(0, index - 2000);
    const searchEnd = Math.min(text.length, index + 2000);
    const context = text.substring(searchStart, searchEnd);
    const relativeIndex = index - searchStart;

    const boundaries = /[.!?...:;](\s|$)/g;
    let start = 0;
    let end = text.length;

    // Search backwards for start
    let match;
    const boundaryIndices = [];
    while ((match = boundaries.exec(context)) !== null) {
      boundaryIndices.push(match.index + match[0].length);
    }

    // Find the boundary immediately before relativeIndex
    const startIdx = boundaryIndices.reverse().find(idx => idx <= relativeIndex) || 0;
    
    // Handle abbreviations backwards
    let finalStart = searchStart + startIdx;
    
    // Search forwards for end
    boundaries.lastIndex = relativeIndex;
    const endMatch = boundaries.exec(context);
    const finalEnd = endMatch ? (searchStart + endMatch.index + 1) : text.length;

    return {
      start: finalStart,
      end: finalEnd,
      text: text.substring(finalStart, finalEnd)
    };
  }
}
