export type LineLayout = 'expanded' | 'compact';
export type PresetName = 'full' | 'essential' | 'minimal';
export type ToolStatus = 'running' | 'done' | 'error';
export type TodoStatus = 'pending' | 'in_progress' | 'completed';
export interface TodoItem {
    step: string;
    status: TodoStatus;
}
export interface ToolEntry {
    id: string;
    name: string;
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
export interface RateLimitInfo {
    limitId?: string | null;
    primary?: unknown;
    secondary?: unknown;
}
export interface SessionSnapshot {
    sessionId?: string;
    rolloutPath?: string;
    cwd?: string;
    model?: string;
    reasoningEffort?: string;
    cliVersion?: string;
    contextWindow?: number;
    totalTokens?: number;
    inputTokens?: number;
    outputTokens?: number;
    cachedInputTokens?: number;
    tools: ToolEntry[];
    agents: AgentEntry[];
    todos: TodoItem[];
    lastEventAt?: string;
    rateLimits?: RateLimitInfo | null;
}
export interface GitStatus {
    branch: string;
    dirty: boolean;
    ahead?: number;
    behind?: number;
}
export interface DisplayConfig {
    showGit: boolean;
    showDirty: boolean;
    showAheadBehind: boolean;
    showTools: boolean;
    showTodos: boolean;
    showTokens: boolean;
    showContextBar: boolean;
    showModel: boolean;
    showProject: boolean;
    showAgents: boolean;
}
export interface ThresholdConfig {
    contextWarning: number;
    contextCritical: number;
}
export interface NativeStatusLineConfig {
    enabled: boolean;
    items: string[];
}
export interface HudConfig {
    preset: PresetName;
    lineLayout: LineLayout;
    pathLevels: 1 | 2 | 3 | 'full';
    refreshMs: number;
    language: 'en' | 'zh' | 'zh-Hans';
    display: DisplayConfig;
    thresholds: ThresholdConfig;
    nativeStatusLine: NativeStatusLineConfig;
}
export interface RenderContext {
    snapshot: SessionSnapshot;
    git: GitStatus | null;
    config: HudConfig;
    color: boolean;
    width: number;
}
