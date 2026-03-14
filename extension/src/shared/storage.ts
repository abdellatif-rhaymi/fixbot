import { STORAGE_KEYS } from './constants';

export class FixBotStorage {
  static async get<T>(key: string): Promise<T | undefined> {
    const result = await chrome.storage.local.get(key);
    return result[key];
  }

  static async set<T>(key: string, value: T): Promise<void> {
    await chrome.storage.local.set({ [key]: value });
  }

  static async remove(key: string): Promise<void> {
    await chrome.storage.local.remove(key);
  }

  static async getSessionState() {
    return this.get(STORAGE_KEYS.SESSION_STATE);
  }

  static async setSessionState(state: any) {
    return this.set(STORAGE_KEYS.SESSION_STATE, state);
  }

  static async clearSession() {
    await this.remove(STORAGE_KEYS.SESSION_STATE);
  }
}