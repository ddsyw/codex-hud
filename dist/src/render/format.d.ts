export declare function formatTokens(n: number | undefined): string;
export declare function contextPercent(totalTokens?: number, contextWindow?: number): number | null;
export declare function projectLabel(cwd: string | undefined, levels: 1 | 2 | 3 | 'full'): string | undefined;
export declare function visibleWidth(text: string): number;
export declare function truncateToWidth(text: string, width: number): string;
