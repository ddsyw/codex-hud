export declare const ANSI: {
    readonly reset: "\u001B[0m";
    readonly dim: "\u001B[2m";
    readonly red: "\u001B[31m";
    readonly green: "\u001B[32m";
    readonly yellow: "\u001B[33m";
    readonly blue: "\u001B[34m";
    readonly magenta: "\u001B[35m";
    readonly cyan: "\u001B[36m";
    readonly brightBlue: "\u001B[94m";
};
export type ColorName = keyof typeof ANSI | 'none';
export declare function paint(text: string, color: ColorName, enabled: boolean): string;
export declare function shouldUseColor(options: {
    force?: boolean;
    noColor?: boolean;
    env?: NodeJS.ProcessEnv;
    isTTY?: boolean;
}): boolean;
