import * as fs from 'node:fs';
import { loadConfig } from './config.js';
import { floatHud, resolveOwnerBinding, stopFloatHud } from './float.js';
import { isHudDisabled } from './watch.js';

export interface CodexHookEvent {
  hook_event_name?: string;
  cwd?: string;
  session_id?: string;
  transcript_path?: string | null;
  source?: string;
  reason?: string;
  model?: string;
}

function readHookPayload(): string {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

export function parseHookEvent(raw: string): CodexHookEvent | null {
  const text = raw.trim();
  if (!text) return null;
  try {
    return JSON.parse(text) as CodexHookEvent;
  } catch {
    return null;
  }
}

/**
 * Handle Codex SessionStart / SessionEnd hooks for 1:1 float pairing.
 */
export async function handleCodexHook(
  raw: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  if (isHudDisabled(env)) return 0;

  const event = parseHookEvent(raw);
  if (!event?.hook_event_name) return 0;

  const config = loadConfig(env);
  if (config.float?.autoFollow === false) return 0;

  const sessionId = event.session_id?.trim();
  const cwd = event.cwd?.trim() || process.cwd();

  if (event.hook_event_name === 'SessionStart') {
    if (!sessionId) return 0;
    // Capture owner before detaching worker (ppid chain is lost after unref).
    const binding = resolveOwnerBinding(process.ppid, env);
    await floatHud({
      cwd,
      session: sessionId,
      env,
      config,
      ownerPid: binding.ownerPid,
      ownerAppPid: binding.ownerAppPid,
      followFocus: config.float?.followFocus !== false,
    });
    return 0;
  }

  if (event.hook_event_name === 'SessionEnd') {
    if (sessionId) {
      await stopFloatHud(env, { session: sessionId });
    } else {
      await stopFloatHud(env);
    }
    return 0;
  }

  return 0;
}

export async function runHookCommand(env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const raw = readHookPayload();
  return handleCodexHook(raw, env);
}
