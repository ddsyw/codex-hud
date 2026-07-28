import type { PresetName } from './types.js';
export interface CliArgs {
    command: 'once' | 'watch' | 'float' | 'hook' | 'setup' | 'configure' | 'help';
    cwd?: string;
    session?: string;
    intervalMs?: number;
    preset?: PresetName;
    nativeStatusline?: boolean;
    noColor?: boolean;
    color?: boolean;
    width?: number;
    noGit?: boolean;
    language?: string;
    layout?: 'expanded' | 'compact';
    interactive?: boolean;
    worker?: boolean;
    foreground?: boolean;
    stop?: boolean;
    ownerPid?: number;
    ownerAppPid?: number;
    followFocus?: boolean;
}
export declare function parseArgs(argv: string[]): CliArgs;
export declare function helpText(): string;
export declare function runCli(argv: string[], env?: NodeJS.ProcessEnv): Promise<number>;
