import type { SessionSnapshot } from '../types.js';
export declare function displayToolName(name: string): string;
export declare function emptySnapshot(partial?: Partial<SessionSnapshot>): SessionSnapshot;
export declare function applyRolloutLine(snapshot: SessionSnapshot, line: string): SessionSnapshot;
export declare function parseRolloutContent(content: string, base?: Partial<SessionSnapshot>): SessionSnapshot;
export declare function parseRolloutFile(filePath: string): SessionSnapshot;
export declare class RolloutTailer {
    readonly filePath: string;
    private offset;
    private pending;
    snapshot: SessionSnapshot;
    constructor(filePath: string, initial?: SessionSnapshot);
    markFullyRead(): void;
    loadFull(): SessionSnapshot;
    refresh(): SessionSnapshot;
}
