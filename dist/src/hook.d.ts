export interface CodexHookEvent {
    hook_event_name?: string;
    cwd?: string;
    session_id?: string;
    transcript_path?: string | null;
    source?: string;
    reason?: string;
    model?: string;
}
export declare function parseHookEvent(raw: string): CodexHookEvent | null;
/**
 * Handle Codex SessionStart / SessionEnd hooks for 1:1 float pairing.
 */
export declare function handleCodexHook(raw: string, env?: NodeJS.ProcessEnv): Promise<number>;
export declare function runHookCommand(env?: NodeJS.ProcessEnv): Promise<number>;
