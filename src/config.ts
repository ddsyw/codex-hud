import * as fs from 'node:fs';
import type {
  DisplayConfig,
  HudConfig,
  NativeStatusLineConfig,
  PresetName,
  ThresholdConfig,
} from './types.js';
import { ensurePluginDir, getConfigPath } from './paths.js';
import { resolveLanguage } from './i18n/labels.js';

const DEFAULT_NATIVE_ITEMS = [
  'model-with-reasoning',
  'context-used',
  'git-branch',
  'task-progress',
  'current-dir',
] as const;

export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  contextWarning: 60,
  contextCritical: 80,
};

export const DEFAULT_NATIVE: NativeStatusLineConfig = {
  enabled: false,
  items: [...DEFAULT_NATIVE_ITEMS],
};

export function displayForPreset(preset: PresetName): DisplayConfig {
  switch (preset) {
    case 'minimal':
      return {
        showGit: false,
        showDirty: false,
        showAheadBehind: false,
        showTools: false,
        showTodos: false,
        showTokens: false,
        showContextBar: true,
        showModel: true,
        showProject: false,
        showAgents: false,
      };
    case 'full':
      return {
        showGit: true,
        showDirty: true,
        showAheadBehind: true,
        showTools: true,
        showTodos: true,
        showTokens: true,
        showContextBar: true,
        showModel: true,
        showProject: true,
        showAgents: true,
      };
    case 'essential':
    default:
      return {
        showGit: true,
        showDirty: true,
        showAheadBehind: false,
        showTools: true,
        showTodos: true,
        showTokens: true,
        showContextBar: true,
        showModel: true,
        showProject: true,
        showAgents: true,
      };
  }
}

export function defaultConfig(preset: PresetName = 'essential'): HudConfig {
  return {
    preset,
    lineLayout: 'expanded',
    pathLevels: 1,
    refreshMs: 300,
    language: 'en',
    display: displayForPreset(preset),
    thresholds: { ...DEFAULT_THRESHOLDS },
    nativeStatusLine: {
      enabled: false,
      items: [...DEFAULT_NATIVE_ITEMS],
    },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asPreset(value: unknown): PresetName {
  if (value === 'full' || value === 'essential' || value === 'minimal') return value;
  return 'essential';
}

function asLayout(value: unknown): HudConfig['lineLayout'] {
  return value === 'compact' ? 'compact' : 'expanded';
}

function asPathLevels(value: unknown): HudConfig['pathLevels'] {
  if (value === 'full' || value === 1 || value === 2 || value === 3) return value;
  if (value === '1') return 1;
  if (value === '2') return 2;
  if (value === '3') return 3;
  return 1;
}

function mergeDisplay(base: DisplayConfig, override: unknown): DisplayConfig {
  if (!isObject(override)) return { ...base };
  const next = { ...base };
  for (const key of Object.keys(base) as (keyof DisplayConfig)[]) {
    if (typeof override[key] === 'boolean') {
      next[key] = override[key] as boolean;
    }
  }
  return next;
}

export function mergeConfig(partial: unknown, fallbackPreset: PresetName = 'essential'): HudConfig {
  const base = defaultConfig(fallbackPreset);
  if (!isObject(partial)) return base;

  const preset = asPreset(partial.preset ?? fallbackPreset);
  const fromPreset = defaultConfig(preset);

  const display = mergeDisplay(
    fromPreset.display,
    isObject(partial.display) ? partial.display : undefined,
  );

  const thresholds: ThresholdConfig = { ...fromPreset.thresholds };
  if (isObject(partial.thresholds)) {
    if (typeof partial.thresholds.contextWarning === 'number') {
      thresholds.contextWarning = partial.thresholds.contextWarning;
    }
    if (typeof partial.thresholds.contextCritical === 'number') {
      thresholds.contextCritical = partial.thresholds.contextCritical;
    }
  }

  const nativeStatusLine: NativeStatusLineConfig = {
    enabled: fromPreset.nativeStatusLine.enabled,
    items: [...fromPreset.nativeStatusLine.items],
  };
  if (isObject(partial.nativeStatusLine)) {
    if (typeof partial.nativeStatusLine.enabled === 'boolean') {
      nativeStatusLine.enabled = partial.nativeStatusLine.enabled;
    }
    if (Array.isArray(partial.nativeStatusLine.items)) {
      const items = partial.nativeStatusLine.items.filter((x): x is string => typeof x === 'string');
      if (items.length > 0) nativeStatusLine.items = items;
    }
  }

  return {
    preset,
    lineLayout: asLayout(partial.lineLayout ?? fromPreset.lineLayout),
    pathLevels: asPathLevels(partial.pathLevels ?? fromPreset.pathLevels),
    refreshMs:
      typeof partial.refreshMs === 'number' && partial.refreshMs >= 50
        ? partial.refreshMs
        : fromPreset.refreshMs,
    language: resolveLanguage(
      typeof partial.language === 'string' ? partial.language : fromPreset.language,
    ),
    display,
    thresholds,
    nativeStatusLine,
  };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): HudConfig {
  const configPath = getConfigPath(env);
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    return mergeConfig(JSON.parse(raw));
  } catch {
    return defaultConfig('essential');
  }
}

export function saveConfig(config: HudConfig, env: NodeJS.ProcessEnv = process.env): string {
  ensurePluginDir(env);
  const configPath = getConfigPath(env);
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  try {
    fs.chmodSync(configPath, 0o600);
  } catch {
    // ignore
  }
  return configPath;
}

export function applyPreset(preset: PresetName, existing?: HudConfig): HudConfig {
  const next = defaultConfig(preset);
  if (!existing) return next;
  return {
    ...next,
    lineLayout: existing.lineLayout,
    pathLevels: existing.pathLevels,
    refreshMs: existing.refreshMs,
    language: existing.language,
    thresholds: { ...existing.thresholds },
    nativeStatusLine: {
      enabled: existing.nativeStatusLine.enabled,
      items: [...existing.nativeStatusLine.items],
    },
  };
}
