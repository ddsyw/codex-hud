import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export function getCodexHome(env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = env.CODEX_HOME?.trim();
  if (fromEnv) return path.resolve(fromEnv);
  return path.join(os.homedir(), '.codex');
}

export function getPluginDir(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(getCodexHome(env), 'plugins', 'codex-hud');
}

export function getConfigPath(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(getPluginDir(env), 'config.json');
}

export function getSessionsDir(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(getCodexHome(env), 'sessions');
}

export function ensurePluginDir(env: NodeJS.ProcessEnv = process.env): string {
  const dir = getPluginDir(env);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(dir, 0o700);
  } catch {
    // best-effort on platforms without chmod semantics
  }
  return dir;
}
