export interface NativeStatusLinePatchResult {
    path: string;
    changed: boolean;
    backupPath?: string;
    items: string[];
}
/**
 * Minimal TOML patcher for [tui].status_line without a full TOML parser.
 * Preserves unrelated content as much as possible.
 */
export declare function patchNativeStatusLine(configTomlPath: string, items: string[], options?: {
    dryRun?: boolean;
}): NativeStatusLinePatchResult;
