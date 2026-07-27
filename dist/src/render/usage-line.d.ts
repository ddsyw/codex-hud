import type { HudConfig, RateLimitInfo } from '../types.js';
import type { Labels } from '../i18n/labels.js';
/**
 * claude-hud style:
 *   Usage ████░░░░░░ 25% (resets in 3h)
 *   or compact: 5h: 25% (1h 30m)
 */
export declare function renderUsageLine(rateLimits: RateLimitInfo | null | undefined, config: HudConfig, color: boolean, labels: Labels, now?: number): string | null;
