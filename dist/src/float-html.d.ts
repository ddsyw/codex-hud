import type { GitStatus, HudConfig, SessionSnapshot } from './types.js';
import type { HudState } from './hud-state.js';
export declare function renderFloatHtml(state: HudState, now?: number): string;
export declare function renderFloatHtmlFromParts(snapshot: SessionSnapshot, git: GitStatus | null, config: HudConfig, discovered: boolean, memoryMb?: number | null): string;
