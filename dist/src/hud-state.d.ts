import type { GitStatus, HudConfig, SessionSnapshot } from './types.js';
export interface HudStateOptions {
    cwd?: string;
    session?: string;
    config?: HudConfig;
    env?: NodeJS.ProcessEnv;
    noGit?: boolean;
}
export interface HudState {
    config: HudConfig;
    snapshot: SessionSnapshot;
    git: GitStatus | null;
    memoryMb: number | null;
    discovered: boolean;
}
export declare function collectHudState(options?: HudStateOptions): Promise<HudState>;
