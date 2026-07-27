import type { GitStatus } from './types.js';
export declare function getGitStatus(cwd: string, options?: {
    showDirty?: boolean;
    showAheadBehind?: boolean;
}): Promise<GitStatus | null>;
