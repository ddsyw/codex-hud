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
}): number | null {
  const inputTokens = input.inputTokens ?? 0;
  const cached = input.cachedInputTokens ?? 0;
  const output = input.outputTokens ?? 0;
  if (inputTokens <= 0 && cached <= 0 && output <= 0) return null;
  const billableInput = Math.max(0, inputTokens - cached);
  const usd =
    (billableInput / 1_000_000) * DEFAULT_RATES.inputPerMillion +
    (cached / 1_000_000) * DEFAULT_RATES.cachedInputPerMillion +
    (output / 1_000_000) * DEFAULT_RATES.outputPerMillion;
  return usd;
}

export function formatUsd(amount: number): string {
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  if (amount < 1) return `$${amount.toFixed(3)}`;
  return `$${amount.toFixed(2)}`;
}
