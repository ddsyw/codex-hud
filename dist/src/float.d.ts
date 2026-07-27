import type { HudConfig } from './types.js';
export interface FloatOptions {
    cwd?: string;
    session?: string;
    intervalMs?: number;
    config?: HudConfig;
    env?: NodeJS.ProcessEnv;
    width?: number;
    noGit?: boolean;
}
export declare function resolveFloatScript(env?: NodeJS.ProcessEnv): string;
export declare function floatHud(options?: FloatOptions): Promise<void>;
