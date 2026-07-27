import type { ToolEntry } from '../types.js';
export declare function renderToolsLine(tools: ToolEntry[], color: boolean, moreLabel?: string, maxVisible?: number): string | null;
export declare function renderToolsCompact(tools: ToolEntry[], labels?: {
    tools: string;
    run: string;
    done: string;
    err: string;
}): string | null;
