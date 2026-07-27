import type { HudConfig, RateLimitInfo } from '../types.js';
import type { Labels } from '../i18n/labels.js';
export declare function renderUsageLine(rateLimits: RateLimitInfo | null | undefined, config: HudConfig, color: boolean, labels: Labels, now?: number): string | null;
