import type { AgentEntry } from '../types.js';
/**
 * claude-hud style:
 *   ◐ explore [haiku]: Finding auth code (2m 15s)
 */
export declare function renderAgentsLine(agents: AgentEntry[], color: boolean, now?: number): string | null;
export declare function renderAgentsCompact(agents: AgentEntry[]): string | null;
