import type { Language } from '../types.js';

export type { Language };

export interface Labels {
  waiting: string;
  context: string;
  usage: string;
  planComplete: string;
  plan: string;
  tools: string;
  agents: string;
  skills: string;
  mcp: string;
  run: string;
  done: string;
  err: string;
  more: string;
  noFields: string;
  cost: string;
  est: string;
  duration: string;
  memory: string;
  cache: string;
  env: string;
  tokens: string;
  resetsIn: string;
  remaining: string;
  used: string;
  compact: string;
}

const EN: Labels = {
  waiting: 'codex-hud: waiting for an active Codex session…',
  context: 'Context',
  usage: 'Usage',
  planComplete: 'Plan complete',
  plan: 'Plan',
  tools: 'Tools',
  agents: 'Agents',
  skills: 'Skills',
  mcp: 'MCP',
  run: 'run',
  done: 'done',
  err: 'err',
  more: 'more',
  noFields: 'codex-hud: session found, no display fields enabled',
  cost: 'Cost',
  est: 'Est.',
  duration: 'Duration',
  memory: 'Mem',
  cache: 'Cache',
  env: 'Env',
  tokens: 'Tokens',
  resetsIn: 'resets in',
  remaining: 'left',
  used: 'used',
  compact: 'compactions',
};

const ZH_HANS: Labels = {
  waiting: 'codex-hud: 等待活跃的 Codex 会话…',
  context: '上下文',
  usage: '用量',
  planComplete: '计划完成',
  plan: '计划',
  tools: '工具',
  agents: '代理',
  skills: '技能',
  mcp: 'MCP',
  run: '运行',
  done: '完成',
  err: '失败',
  more: '更多',
  noFields: 'codex-hud: 已找到会话，但未启用显示字段',
  cost: '费用',
  est: '估计',
  duration: '时长',
  memory: '内存',
  cache: '缓存',
  env: '环境',
  tokens: 'Token',
  resetsIn: '重置于',
  remaining: '剩余',
  used: '已用',
  compact: '压缩',
};

const ZH_HANT: Labels = {
  waiting: 'codex-hud: 等待活躍的 Codex 會話…',
  context: '上下文',
  usage: '用量',
  planComplete: '計劃完成',
  plan: '計劃',
  tools: '工具',
  agents: '代理',
  skills: '技能',
  mcp: 'MCP',
  run: '運行',
  done: '完成',
  err: '失敗',
  more: '更多',
  noFields: 'codex-hud: 已找到會話，但未啟用顯示欄位',
  cost: '費用',
  est: '估計',
  duration: '時長',
  memory: '記憶體',
  cache: '快取',
  env: '環境',
  tokens: 'Token',
  resetsIn: '重置於',
  remaining: '剩餘',
  used: '已用',
  compact: '壓縮',
};

export function resolveLanguage(input?: string | null): Language {
  const v = (input ?? 'en').trim().toLowerCase();
  if (v === 'zh' || v === 'zh-hans' || v === 'zh-cn' || v === 'cn') return 'zh-Hans';
  if (v === 'zh-hant' || v === 'zh-tw' || v === 'zh-hk' || v === 'tw') return 'zh-Hant';
  return 'en';
}

export function getLabels(language?: string | null): Labels {
  const lang = resolveLanguage(language);
  if (lang === 'zh-Hans' || lang === 'zh') return ZH_HANS;
  if (lang === 'zh-Hant' || lang === 'zh-TW') return ZH_HANT;
  return EN;
}
