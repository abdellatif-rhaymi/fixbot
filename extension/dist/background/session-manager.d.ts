import { FixBotSession } from '../shared/types';
export declare class SessionManager {
    private currentSession;
    createSession(): Promise<FixBotSession>;
    updateSession(updates: Partial<FixBotSession>): Promise<void>;
    endSession(): Promise<void>;
    getSession(): FixBotSession | null;
    getSessionId(): string | null;
    isActive(): boolean;
}
//# sourceMappingURL=session-manager.d.ts.map