export declare function estimateCostUsd(input: {
    inputTokens?: number;
    cachedInputTokens?: number;
    outputTokens?: number;
    sessionInputTokens?: number;
    sessionOutputTokens?: number;
    contextWindow?: number;
}): number | null;
export declare function formatUsd(amount: number): string;
