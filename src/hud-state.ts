import { resolveVcsStatus } from './git.js';
import { loadConfig } from './config.js';
import { getMemoryUsageMb } from './memory.js';
import { resolveSession } from './session/discover.js';
import { emptySnapshot, parseRolloutFile } from './session/parse-rollout.js';
import type { GitStatus, HudConfig, SessionSnapshot } from './types.js';

export interface HudStateOptions {
  cwd?: string;
  session?: string;
  config?: HudConfig;
  env?: NodeJS.ProcessEnv;
  noGit?: boolean;
}

export interface HudState {
  config: HudConfig;
  snapshot: SessionSnapshot;
  git: GitStatus | null;
  memoryMb: number | null;
  discovered: boolean;
}

export async function collectHudState(options: HudStateOptions = {}): Promise<HudState> {
  const env = options.env ?? process.env;
  const config = options.config ?? loadConfig(env);

  const discovered = resolveSession({
    cwd: options.cwd,
    session: options.session,
    env,
  });

  let snapshot: SessionSnapshot = emptySnapshot();
  if (discovered) {
    try {
      snapshot = parseRolloutFile(discovered.path);
      snapshot.rolloutPath = discovered.path;
      snapshot.sessionId = snapshot.sessionId ?? discovered.sessionId;
      snapshot.cwd = snapshot.cwd ?? discovered.cwd ?? options.cwd;
    } catch {
      snapshot = emptySnapshot({
        rolloutPath: discovered.path,
        sessionId: discovered.sessionId,
        cwd: discovered.cwd ?? options.cwd,
      });
    }
  } else if (options.cwd) {
    snapshot.cwd = options.cwd;
  }

  const gitCwd = snapshot.cwd ?? options.cwd ?? process.cwd();
  const git =
    options.noGit || !config.gitStatus.enabled
      ? null
      : await resolveVcsStatus(gitCwd, {
          gitEnabled: true,
          jjEnabled: config.jjStatus.enabled,
          showDirty: config.gitStatus.showDirty,
          showAheadBehind: config.gitStatus.showAheadBehind,
          showConflicts: config.jjStatus.showConflicts,
        });

  return {
    config,
    snapshot,
    git,
    memoryMb: config.display.showMemory ? getMemoryUsageMb() : null,
    discovered: Boolean(discovered),
  };
}
