export type LineLayout = 'expanded' | 'compact';
export type PresetName = 'full' | 'essential' | 'minimal';
export type ToolStatus = 'running' | 'done' | 'error';
export type TodoStatus = 'pending' | 'in_progress' | 'completed';
export type Language = 'en' | 'zh' | 'zh-Hans' | 'zh-Hant' | 'zh-TW';
export type TimeFormat = 'relative' | 'absolute' | 'both' | 'elapsed' | 'elapsedAndAbsolute';
export type PathLevels = 1 | 2 | 3 | 'full';
export type HudElement = 'project' | 'context' | 'usage' | 'promptCache' | 'memory' | 'environment' | 'tools' | 'skills' | 'mcp' | 'agents' | 'todos' | 'sessionTime' | 'cost' | 'tokens';
export interface TodoItem {
    step: string;
    status: TodoStatus;
}
export interface ToolEntry {
    id: string;
    name: string;
    displayName?: string;
    status: ToolStatus;
    summary?: string;
    startedAt?: number;
    endedAt?: number;
}
export interface AgentEntry {
    id: string;
    agentType: string;
    status: ToolStatus;
    summary?: string;
    startedAt?: number;
    endedAt?: number;
}
export interface RateLimitWindow {
    usedPercent?: number;
    windowMinutes?: number;
    resetsAt?: number | null;
}
export interface RateLimitInfo {
    limitId?: string | null;
    primary?: RateLimitWindow | null;
    secondary?: RateLimitWindow | null;
    planType?: string | null;
}
export interface SessionSnapshot {
    sessionId?: string;
    rolloutPath?: string;
    cwd?: string;
    model?: string;
    reasoningEffort?: string;
    provider?: string;
    cliVersion?: string;
    contextWindow?: number;
    /** Current context fill tokens (prefer last_token_usage). */
    totalTokens?: number;
    inputTokens?: number;
    outputTokens?: number;
    cachedInputTokens?: number;
    reasoningTokens?: number;
    /** Cumulative session tokens when available. */
    sessionInputTokens?: number;
    sessionOutputTokens?: number;
    sessionTotalTokens?: number;
    tools: ToolEntry[];
    agents: AgentEntry[];
    todos: TodoItem[];
    skills: string[];
    mcpServers: string[];
    lastEventAt?: string;
    sessionStartedAt?: string;
    lastAssistantAt?: string;
    rateLimits?: RateLimitInfo | null;
    compactionCount?: number;
    approvalPolicy?: string;
    sandboxType?: string;
}
export interface GitStatus {
    branch: string;
    dirty: boolean;
    ahead?: number;
    behind?: number;
    conflicts?: boolean;
    vcs?: 'git' | 'jj';
}
export interface DisplayConfig {
    showGit: boolean;
    showDirty: boolean;
    showAheadBehind: boolean;
    showTools: boolean;
    showTodos: boolean;
    showTokens: boolean;
    showTokenBreakdown: boolean;
    showContextBar: boolean;
    showModel: boolean;
    showProject: boolean;
    showAgents: boolean;
    showUsage: boolean;
    showCost: boolean;
    showDuration: boolean;
    showSkills: boolean;
    showMcp: boolean;
    showMemory: boolean;
    showPromptCache: boolean;
    showEnvironment: boolean;
    showProvider: boolean;
    showVersion: boolean;
    showEffort: boolean;
    showResetLabel: boolean;
    showCompactions: boolean;
    promptCacheTtlSeconds: number;
    timeFormat: TimeFormat;
    sevenDayThreshold: number;
    usageValue: 'used' | 'remaining';
    usageCompact: boolean;
}
export interface ThresholdConfig {
    contextWarning: number;
    contextCritical: number;
}
export interface ColorConfig {
    warning: string;
    critical: string;
    model: string;
    project: string;
    git: string;
    context: string;
    usage: string;
}
export interface NativeStatusLineConfig {
    enabled: boolean;
    items: string[];
}
export interface FloatConfig {
    /** Open/close glass float 1:1 with each Codex session via hooks. */
    autoFollow: boolean;
    /**
     * When true (default), hide the float while the bound Codex terminal/app
     * is not frontmost, and show it again on focus. macOS glass float only.
     */
    followFocus: boolean;
}
export interface GitStatusConfig {
    enabled: boolean;
    showDirty: boolean;
    showAheadBehind: boolean;
    pushWarningThreshold: number;
    pushCriticalThreshold: number;
}
export interface JjStatusConfig {
    enabled: boolean;
    showDirty: boolean;
    showConflicts: boolean;
}
export interface HudConfig {
    preset: PresetName;
    lineLayout: LineLayout;
    pathLevels: PathLevels;
    refreshMs: number;
    language: Language;
    maxWidth: number | null;
    forceMaxWidth: boolean;
    elementOrder: HudElement[];
    mergeGroups: HudElement[][];
    display: DisplayConfig;
    thresholds: ThresholdConfig;
    colors: ColorConfig;
    gitStatus: GitStatusConfig;
    jjStatus: JjStatusConfig;
    nativeStatusLine: NativeStatusLineConfig;
    float: FloatConfig;
}
export interface RenderContext {
    snapshot: SessionSnapshot;
    git: GitStatus | null;
    config: HudConfig;
    color: boolean;
    width: number;
    memoryMb?: number | null;
    now?: number;
}
