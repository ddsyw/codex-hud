/** Rough OpenAI-class token pricing for local estimates (USD / 1M tokens). */
const DEFAULT_RATES = {
  inputPerMillion: 1.25,
  cachedInputPerMillion: 0.125,
  outputPerMillion: 10.0,
};

export function estimateCostUsd(input: {
  inputTokens?: number;
  cachedInputTokens?: number;
  outputTokens?: number;
  sessionInputTokens?: number;
  sessionOutputTokens?: number;
  contextWindow?: number;
}): number | null {
  // Prefer current-turn / last usage for HUD estimates. Some Codex sessions report
  // cumulative totals that dwarf the context window and create noisy cost lines.
  let inputTokens = input.inputTokens ?? 0;
  let outputTokens = input.outputTokens ?? 0;
  const cached = input.cachedInputTokens ?? 0;
  const sessionIn = input.sessionInputTokens ?? 0;
  const sessionOut = input.sessionOutputTokens ?? 0;
  const window = input.contextWindow ?? 0;

  const sessionLooksInflated =
    window > 0 && sessionIn > window * 2 && (inputTokens === 0 || sessionIn > inputTokens * 3);

  if ((inputTokens <= 0 && outputTokens <= 0) || sessionLooksInflated === false && sessionIn > inputTokens) {
    // Use session totals only when they look sane and last usage is missing/small.
    if (inputTokens <= 0 && sessionIn > 0 && !sessionLooksInflated) {
      inputTokens = sessionIn;
      outputTokens = sessionOut || outputTokens;
    }
  }

  if (inputTokens <= 0 && cached <= 0 && outputTokens <= 0) return null;
  const billableInput = Math.max(0, inputTokens - cached);
  const usd =
    (billableInput / 1_000_000) * DEFAULT_RATES.inputPerMillion +
    (cached / 1_000_000) * DEFAULT_RATES.cachedInputPerMillion +
    (outputTokens / 1_000_000) * DEFAULT_RATES.outputPerMillion;
  return usd;
}

export function formatUsd(amount: number): string {
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  if (amount < 1) return `$${amount.toFixed(3)}`;
  return `$${amount.toFixed(2)}`;
}
