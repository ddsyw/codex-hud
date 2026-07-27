import type { GitStatus, HudConfig, SessionSnapshot } from '../types.js';
export declare function renderIdentityLine(snapshot: SessionSnapshot, git: GitStatus | null, config: HudConfig, color: boolean): string | null;
