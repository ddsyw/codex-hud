import type { DisplayConfig, HudConfig, NativeStatusLineConfig, PresetName, ThresholdConfig } from './types.js';
export declare const DEFAULT_THRESHOLDS: ThresholdConfig;
export declare const DEFAULT_NATIVE: NativeStatusLineConfig;
export declare function displayForPreset(preset: PresetName): DisplayConfig;
export declare function defaultConfig(preset?: PresetName): HudConfig;
export declare function mergeConfig(partial: unknown, fallbackPreset?: PresetName): HudConfig;
export declare function loadConfig(env?: NodeJS.ProcessEnv): HudConfig;
export declare function saveConfig(config: HudConfig, env?: NodeJS.ProcessEnv): string;
export declare function applyPreset(preset: PresetName, existing?: HudConfig): HudConfig;
