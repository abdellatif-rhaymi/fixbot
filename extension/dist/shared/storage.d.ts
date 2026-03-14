export declare class FixBotStorage {
    static get<T>(key: string): Promise<T | undefined>;
    static set<T>(key: string, value: T): Promise<void>;
    static remove(key: string): Promise<void>;
    static getSessionState(): Promise<unknown>;
    static setSessionState(state: any): Promise<void>;
    static clearSession(): Promise<void>;
}
//# sourceMappingURL=storage.d.ts.map