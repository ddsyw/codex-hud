export function getMemoryUsageMb(): number | null {
  try {
    const usage = process.memoryUsage();
    return Math.round((usage.rss / (1024 * 1024)) * 10) / 10;
  } catch {
    return null;
  }
}
