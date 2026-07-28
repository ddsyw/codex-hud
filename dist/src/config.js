import * as fs from 'node:fs';
import { ensurePluginDir, getConfigPath } from './paths.js';
import { resolveLanguage } from './i18n/labels.js';
const DEFAULT_NATIVE_ITEMS = [
    'model-with-reasoning',
    'context-used',
    'git-branch',
    'task-progress',
    'five-hour-limit',
    'current-dir',
];
export const DEFAULT_ELEMENT_ORDER = [
    'project',
    'context',
    'usage',
    'tools',
    'agents',
    'todos',
    'sessionTime',
    'cost',
    'skills',
    'mcp',
    'promptCache',
    'environment',
    'memory',
];
export const DEFAULT_THRESHOLDS = {
    contextWarning: 60,
    contextCritical: 80,
};
export const DEFAULT_COLORS = {
    warning: 'yellow',
    critical: 'red',
    model: 'brightBlue',
    project: 'cyan',
    git: 'magenta',
    context: 'green',
    usage: 'cyan',
};
export function displayForPreset(preset) {
    // Align visual density with claude-hud:
    // - minimal: model + context
    // - essential: identity + context/usage + activity lines
    // - full: essential + optional detail lines (duration/skills/mcp/cache/cost/...)
    const base = {
        showGit: true,
        showDirty: true,
        showAheadBehind: false,
        showTools: false,
        showTodos: false,
        showTokens: true,
        showTokenBreakdown: false,
        showContextBar: true,
        showModel: true,
        showProject: true,
        showAgents: false,
        showUsage: true,
        showCost: false,
        showDuration: false,
        showSkills: false,
        showMcp: false,
        showMemory: false,
        showPromptCache: false,
        showEnvironment: false,
        showProvider: false,
        showVersion: false,
        showEffort: true,
        showResetLabel: true,
        showCompactions: false,
        promptCacheTtlSeconds: 300,
        timeFormat: 'relative',
        sevenDayThreshold: 80,
        usageValue: 'used',
        usageCompact: false,
    };
    if (preset === 'minimal') {
        return {
            ...base,
            showGit: false,
            showProject: false,
            showUsage: false,
            showTokens: false,
            showEffort: false,
        };
    }
    if (preset === 'essential') {
        return {
            ...base,
            showTools: true,
            showTodos: true,
            showAgents: true,
            // claude-hud default density: no token breakdown chrome on context line
            showTokenBreakdown: false,
            showTokens: true,
            showUsage: true,
            showProvider: false,
            showCost: false,
            showDuration: false,
            showPromptCache: false,
            showSkills: false,
            showMcp: false,
        };
    }
    // full — activity + optional detail lines (still quieter than a debug dump)
    return {
        ...base,
        showAheadBehind: true,
        showTools: true,
        showTodos: true,
        showAgents: true,
        showTokenBreakdown: false,
        showCost: true,
        showDuration: true,
        showSkills: true,
        showMcp: true,
        showPromptCache: true,
        showCompactions: true,
        showMemory: false,
        showEnvironment: false,
        showProvider: false,
        showVersion: false,
    };
}
export function defaultConfig(preset = 'full') {
    return {
        preset,
        lineLayout: 'expanded',
        pathLevels: 1,
        refreshMs: 300,
        language: 'en',
        maxWidth: null,
        forceMaxWidth: false,
        elementOrder: [...DEFAULT_ELEMENT_ORDER],
        mergeGroups: [['context', 'usage']],
        display: displayForPreset(preset),
        thresholds: { ...DEFAULT_THRESHOLDS },
        colors: { ...DEFAULT_COLORS },
        gitStatus: {
            enabled: true,
            showDirty: true,
            showAheadBehind: preset === 'full',
            pushWarningThreshold: 0,
            pushCriticalThreshold: 0,
        },
        jjStatus: {
            enabled: false,
            showDirty: true,
            showConflicts: true,
        },
        nativeStatusLine: {
            enabled: false,
            items: [...DEFAULT_NATIVE_ITEMS],
        },
        float: {
            autoFollow: true,
            followFocus: true,
        },
    };
}
function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function asPreset(value) {
    if (value === 'full' || value === 'essential' || value === 'minimal')
        return value;
    return 'full';
}
function asLayout(value) {
    return value === 'compact' ? 'compact' : 'expanded';
}
function asPathLevels(value) {
    if (value === 'full' || value === 1 || value === 2 || value === 3)
        return value;
    if (value === '1')
        return 1;
    if (value === '2')
        return 2;
    if (value === '3')
        return 3;
    return 1;
}
function asTimeFormat(value) {
    if (value === 'relative' ||
        value === 'absolute' ||
        value === 'both' ||
        value === 'elapsed' ||
        value === 'elapsedAndAbsolute') {
        return value;
    }
    return 'relative';
}
function mergeDisplay(base, override) {
    if (!isObject(override))
        return { ...base };
    const next = { ...base };
    for (const key of Object.keys(base)) {
        const v = override[key];
        if (typeof base[key] === 'boolean' && typeof v === 'boolean') {
            next[key] = v;
        }
        else if (typeof base[key] === 'number' && typeof v === 'number') {
            next[key] = v;
        }
        else if (key === 'timeFormat' && typeof v === 'string') {
            next.timeFormat = asTimeFormat(v);
        }
        else if (key === 'usageValue' && (v === 'used' || v === 'remaining')) {
            next.usageValue = v;
        }
    }
    return next;
}
function asElementOrder(value, fallback) {
    if (!Array.isArray(value))
        return [...fallback];
    const allowed = new Set(DEFAULT_ELEMENT_ORDER);
    const out = value.filter((x) => typeof x === 'string' && allowed.has(x));
    return out.length ? out : [...fallback];
}
export function mergeConfig(partial, fallbackPreset = 'full') {
    const base = defaultConfig(fallbackPreset);
    if (!isObject(partial))
        return base;
    const preset = asPreset(partial.preset ?? fallbackPreset);
    const fromPreset = defaultConfig(preset);
    const display = mergeDisplay(fromPreset.display, isObject(partial.display) ? partial.display : undefined);
    // Keep gitStatus flags in sync with display convenience fields when present.
    if (typeof display.showGit === 'boolean') {
        // display.showGit is mirrored via gitStatus.enabled below
    }
    const thresholds = { ...fromPreset.thresholds };
    if (isObject(partial.thresholds)) {
        if (typeof partial.thresholds.contextWarning === 'number') {
            thresholds.contextWarning = partial.thresholds.contextWarning;
        }
        if (typeof partial.thresholds.contextCritical === 'number') {
            thresholds.contextCritical = partial.thresholds.contextCritical;
        }
    }
    const colors = { ...fromPreset.colors };
    if (isObject(partial.colors)) {
        for (const key of Object.keys(colors)) {
            if (typeof partial.colors[key] === 'string')
                colors[key] = partial.colors[key];
        }
    }
    const nativeStatusLine = {
        enabled: fromPreset.nativeStatusLine.enabled,
        items: [...fromPreset.nativeStatusLine.items],
    };
    if (isObject(partial.nativeStatusLine)) {
        if (typeof partial.nativeStatusLine.enabled === 'boolean') {
            nativeStatusLine.enabled = partial.nativeStatusLine.enabled;
        }
        if (Array.isArray(partial.nativeStatusLine.items)) {
            const items = partial.nativeStatusLine.items.filter((x) => typeof x === 'string');
            if (items.length > 0)
                nativeStatusLine.items = items;
        }
    }
    const float = {
        autoFollow: fromPreset.float.autoFollow,
        followFocus: fromPreset.float.followFocus,
    };
    if (isObject(partial.float)) {
        if (typeof partial.float.autoFollow === 'boolean')
            float.autoFollow = partial.float.autoFollow;
        if (typeof partial.float.followFocus === 'boolean')
            float.followFocus = partial.float.followFocus;
    }
    const gitStatus = { ...fromPreset.gitStatus };
    if (isObject(partial.gitStatus)) {
        if (typeof partial.gitStatus.enabled === 'boolean')
            gitStatus.enabled = partial.gitStatus.enabled;
        if (typeof partial.gitStatus.showDirty === 'boolean')
            gitStatus.showDirty = partial.gitStatus.showDirty;
        if (typeof partial.gitStatus.showAheadBehind === 'boolean') {
            gitStatus.showAheadBehind = partial.gitStatus.showAheadBehind;
        }
        if (typeof partial.gitStatus.pushWarningThreshold === 'number') {
            gitStatus.pushWarningThreshold = partial.gitStatus.pushWarningThreshold;
        }
        if (typeof partial.gitStatus.pushCriticalThreshold === 'number') {
            gitStatus.pushCriticalThreshold = partial.gitStatus.pushCriticalThreshold;
        }
    }
    else {
        gitStatus.enabled = display.showGit;
        gitStatus.showDirty = display.showDirty;
        gitStatus.showAheadBehind = display.showAheadBehind;
    }
    const jjStatus = { ...fromPreset.jjStatus };
    if (isObject(partial.jjStatus)) {
        if (typeof partial.jjStatus.enabled === 'boolean')
            jjStatus.enabled = partial.jjStatus.enabled;
        if (typeof partial.jjStatus.showDirty === 'boolean')
            jjStatus.showDirty = partial.jjStatus.showDirty;
        if (typeof partial.jjStatus.showConflicts === 'boolean') {
            jjStatus.showConflicts = partial.jjStatus.showConflicts;
        }
    }
    return {
        preset,
        lineLayout: asLayout(partial.lineLayout ?? fromPreset.lineLayout),
        pathLevels: asPathLevels(partial.pathLevels ?? fromPreset.pathLevels),
        refreshMs: typeof partial.refreshMs === 'number' && partial.refreshMs >= 50
            ? partial.refreshMs
            : fromPreset.refreshMs,
        language: resolveLanguage(typeof partial.language === 'string' ? partial.language : fromPreset.language),
        maxWidth: typeof partial.maxWidth === 'number' ? partial.maxWidth : fromPreset.maxWidth,
        forceMaxWidth: typeof partial.forceMaxWidth === 'boolean' ? partial.forceMaxWidth : fromPreset.forceMaxWidth,
        elementOrder: asElementOrder(partial.elementOrder, fromPreset.elementOrder),
        mergeGroups: Array.isArray(partial.mergeGroups)
            ? partial.mergeGroups
            : fromPreset.mergeGroups,
        display,
        thresholds,
        colors,
        gitStatus,
        jjStatus,
        nativeStatusLine,
        float,
    };
}
export function loadConfig(env = process.env) {
    const configPath = getConfigPath(env);
    try {
        const raw = fs.readFileSync(configPath, 'utf8');
        return mergeConfig(JSON.parse(raw));
    }
    catch {
        return defaultConfig('full');
    }
}
export function saveConfig(config, env = process.env) {
    ensurePluginDir(env);
    const configPath = getConfigPath(env);
    fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
    try {
        fs.chmodSync(configPath, 0o600);
    }
    catch {
        // ignore
    }
    return configPath;
}
export function applyPreset(preset, existing) {
    const next = defaultConfig(preset);
    if (!existing)
        return next;
    return {
        ...next,
        lineLayout: existing.lineLayout,
        pathLevels: existing.pathLevels,
        refreshMs: existing.refreshMs,
        language: existing.language,
        maxWidth: existing.maxWidth,
        forceMaxWidth: existing.forceMaxWidth,
        elementOrder: existing.elementOrder?.length ? [...existing.elementOrder] : next.elementOrder,
        mergeGroups: existing.mergeGroups ? [...existing.mergeGroups.map((g) => [...g])] : next.mergeGroups,
        thresholds: { ...existing.thresholds },
        colors: { ...existing.colors },
        nativeStatusLine: {
            enabled: existing.nativeStatusLine.enabled,
            items: [...existing.nativeStatusLine.items],
        },
        float: {
            autoFollow: existing.float?.autoFollow ?? true,
            followFocus: existing.float?.followFocus ?? true,
        },
        jjStatus: { ...existing.jjStatus },
    };
}
//# sourceMappingURL=config.js.map