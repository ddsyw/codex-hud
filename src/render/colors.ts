export const ANSI = {
  reset: '\u001b[0m',
  dim: '\u001b[2m',
  red: '\u001b[31m',
  green: '\u001b[32m',
  yellow: '\u001b[33m',
  blue: '\u001b[34m',
  magenta: '\u001b[35m',
  cyan: '\u001b[36m',
  brightBlue: '\u001b[94m',
} as const;

export type ColorName = keyof typeof ANSI | 'none';

export function paint(text: string, color: ColorName, enabled: boolean): string {
  if (!enabled || color === 'none' || color === 'reset') return text;
  const code = ANSI[color];
  if (!code) return text;
  return `${code}${text}${ANSI.reset}`;
}

export function shouldUseColor(options: {
  force?: boolean;
  noColor?: boolean;
  env?: NodeJS.ProcessEnv;
  isTTY?: boolean;
}): boolean {
  if (options.noColor) return false;
  if (options.force) return true;
  const env = options.env ?? process.env;
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') return false;
  if (env.FORCE_COLOR === '0') return false;
  if (env.FORCE_COLOR) return true;
  return options.isTTY ?? Boolean(process.stdout.isTTY);
}
