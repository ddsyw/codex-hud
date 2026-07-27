export function getMemoryUsageMb() {
    try {
        const usage = process.memoryUsage();
        return Math.round((usage.rss / (1024 * 1024)) * 10) / 10;
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=memory.js.map