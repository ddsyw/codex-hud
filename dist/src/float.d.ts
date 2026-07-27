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
export declare function resolveFloatScript(env?: NodeJS.ProcessEnv): string;
export declare function stopExisting(env?: NodeJS.ProcessEnv, opts?: {
    includeWorkers?: boolean;
}): void;
/**
 * Launch floating HUD.
 * Default: detach to background (no Terminal window needed after start).
 */
export declare function floatHud(options?: FloatOptions): Promise<void>;
export declare function stopFloatHud(env?: NodeJS.ProcessEnv): Promise<void>;
