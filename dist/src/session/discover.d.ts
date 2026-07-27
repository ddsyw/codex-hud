export interface DiscoveredSession {
    path: string;
    sessionId?: string;
    cwd?: string;
    mtimeMs: number;
}
export declare function discoverSessions(options: {
    codexHome?: string;
    env?: NodeJS.ProcessEnv;
    now?: number;
    freshnessMs?: number;
}): DiscoveredSession[];
export declare function resolveSession(options: {
    cwd?: string;
    session?: string;
    codexHome?: string;
    env?: NodeJS.ProcessEnv;
    now?: number;
    freshnessMs?: number;
}): DiscoveredSession | null;
