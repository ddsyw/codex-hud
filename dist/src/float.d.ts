import type { HudConfig } from './types.js';
export interface FloatOptions {
    cwd?: string;
    session?: string;
    intervalMs?: number;
    config?: HudConfig;
    env?: NodeJS.ProcessEnv;
    width?: number;
    noGit?: boolean;
    /** Internal background worker (feeds HTML + hosts window). */
    worker?: boolean;
    /** Keep attached to current terminal (debug). */
    foreground?: boolean;
}
export interface StopFloatOptions {
    session?: string;
    /** Stop every tracked float (default when no session). */
    all?: boolean;
}
export declare function resolveFloatScript(env?: NodeJS.ProcessEnv): string;
/** @deprecated use stopFloatHud — kept for tests */
export declare function stopExisting(env?: NodeJS.ProcessEnv, opts?: {
    includeWorkers?: boolean;
    session?: string;
}): void;
export declare function isFloatRunningForSession(env?: NodeJS.ProcessEnv, sessionId?: string): boolean;
/**
 * Launch floating HUD.
 * Default: detach to background (no Terminal window needed after start).
 * Pass session for 1:1 Codex pairing.
 */
export declare function floatHud(options?: FloatOptions): Promise<void>;
export declare function stopFloatHud(env?: NodeJS.ProcessEnv, opts?: StopFloatOptions): Promise<void>;
