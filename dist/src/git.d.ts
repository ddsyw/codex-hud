import type { GitStatus } from './types.js';
export declare function isJjRepo(cwd: string): boolean;
export declare function getJjStatus(cwd: string, options?: {
    showDirty?: boolean;
    showConflicts?: boolean;
}): Promise<GitStatus | null>;
export declare function getGitStatus(cwd: string, options?: {
    showDirty?: boolean;
    showAheadBehind?: boolean;
}): Promise<GitStatus | null>;
export declare function resolveVcsStatus(cwd: string, options?: {
    gitEnabled?: boolean;
    jjEnabled?: boolean;
    showDirty?: boolean;
    showAheadBehind?: boolean;
    showConflicts?: boolean;
}): Promise<GitStatus | null>;
