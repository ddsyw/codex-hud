import type { HudConfig } from './types.js';
export interface FrameOptions {
    cwd?: string;
    session?: string;
    config?: HudConfig;
    env?: NodeJS.ProcessEnv;
    color?: boolean;
    width?: number;
    noGit?: boolean;
}
export declare function buildFrame(options?: FrameOptions): Promise<string>;
export declare function watchHud(options?: FrameOptions & {
    intervalMs?: number;
}): Promise<void>;
export declare function isHudDisabled(env?: NodeJS.ProcessEnv): boolean;
