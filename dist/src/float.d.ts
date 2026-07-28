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
    /** Codex (or host) process this float is bound to. */
    ownerPid?: number;
    /** GUI app pid (Terminal / Codex.app / …) for focus follow. */
    ownerAppPid?: number;
    /** Hide float when owner app is not frontmost (default true). */
    followFocus?: boolean;
}
export interface StopFloatOptions {
    session?: string;
    /** Stop every tracked float (default when no session). */
    all?: boolean;
}
export interface FloatMeta {
    session?: string;
    cwd?: string;
    ownerPid?: number;
    ownerAppPid?: number;
    project?: string;
    startedAt: number;
    lastActiveAt: number;
    lastEventAt?: string;
}
export declare function resolveFloatScript(env?: NodeJS.ProcessEnv): string;
/**
 * True while the Codex process for this session still exists.
 * Prefer session-id match in the process table so we still exit when ownerPid
 * was resolved to a long-lived host (Orca/Terminal) instead of codex itself.
 */
export declare function isCodexSessionAlive(sessionId?: string, ownerPid?: number): boolean;
export interface OwnerBinding {
    ownerPid: number;
    ownerAppPid?: number;
}
/**
 * Resolve the Codex process + host GUI app for float focus binding.
 * Walks from startPid (usually process.ppid) up the parent chain.
 */
export declare function resolveOwnerBinding(startPid?: number, env?: NodeJS.ProcessEnv): OwnerBinding;
/** @deprecated use stopFloatHud — kept for tests */
export declare function stopExisting(env?: NodeJS.ProcessEnv, opts?: {
    includeWorkers?: boolean;
    session?: string;
}): void;
export declare function isFloatRunningForSession(env?: NodeJS.ProcessEnv, sessionId?: string): boolean;
export declare function floatHud(options?: FloatOptions): Promise<void>;
export declare function stopFloatHud(env?: NodeJS.ProcessEnv, opts?: StopFloatOptions): Promise<void>;
