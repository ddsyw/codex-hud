import type { GitStatus, HudConfig, SessionSnapshot } from '../types.js';
/**
 * claude-hud style identity:
 *   [gpt-5.5 high]  codex-hud  git:(main*)
 */
export declare function renderIdentityLine(snapshot: SessionSnapshot, git: GitStatus | null, config: HudConfig, color: boolean): string | null;
