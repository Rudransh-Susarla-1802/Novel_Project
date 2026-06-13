/**
 * VoiceCraft — storage.js
 * StorageManager utility for settings, session persistence, and theme.
 */

import { LS_SETTINGS_KEY, LS_SESSION_KEY, LS_THEME_KEY } from './constants.js';

export class StorageManager {
  static saveSettings(settings) {
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
  }

  static loadSettings() {
    try {
      return JSON.parse(localStorage.getItem(LS_SETTINGS_KEY)) || {};
    } catch { return {}; }
  }

  static saveSession(session) {
    localStorage.setItem(LS_SESSION_KEY, JSON.stringify({
      ...session,
      timestamp: Date.now()
    }));
  }

  static loadSession() {
    try {
      const session = JSON.parse(localStorage.getItem(LS_SESSION_KEY));
      // Expire session after 24 hours
      if (session && Date.now() - session.timestamp < 24 * 60 * 60 * 1000) {
        return session;
      }
      return null;
    } catch { return null; }
  }

  static clearSession() {
    localStorage.removeItem(LS_SESSION_KEY);
  }

  static saveTheme(theme) {
    localStorage.setItem(LS_THEME_KEY, theme);
  }

  static loadTheme() {
    return localStorage.getItem(LS_THEME_KEY) || 'dark';
  }
}
