import { FixBotSession } from '../shared/types';
import { SESSION_STATES } from '../shared/constants';
import { FixBotStorage } from '../shared/storage';

export class SessionManager {
  private currentSession: FixBotSession | null = null;

  async createSession(): Promise<FixBotSession> {
    const session: FixBotSession = {
      id: `session-${Date.now()}`,
      status: 'connecting',
      startTime: Date.now()
    };

    this.currentSession = session;
    await FixBotStorage.setSessionState(session);
    
    return session;
  }

  async updateSession(updates: Partial<FixBotSession>): Promise<void> {
    if (!this.currentSession) return;
    
    this.currentSession = { ...this.currentSession, ...updates };
    await FixBotStorage.setSessionState(this.currentSession);
  }

  async endSession(): Promise<void> {
    if (this.currentSession) {
      this.currentSession.status = 'idle';
      this.currentSession.endTime = Date.now();
      await FixBotStorage.setSessionState(this.currentSession);
    }
    this.currentSession = null;
  }

  getSession(): FixBotSession | null {
    return this.currentSession;
  }

  getSessionId(): string | null {
    return this.currentSession?.id || null;
  }

  isActive(): boolean {
    return this.currentSession?.status === 'active';
  }
}