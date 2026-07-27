export type Language = 'en' | 'zh' | 'zh-Hans';

export interface Labels {
  waiting: string;
  context: string;
  planComplete: string;
  plan: string;
  tools: string;
  run: string;
  done: string;
  err: string;
  more: string;
  noFields: string;
}

const EN: Labels = {
  waiting: 'codex-hud: waiting for an active Codex session…',
  context: 'Context',
  planComplete: 'Plan complete',
  plan: 'Plan',
  tools: 'Tools',
  run: 'run',
  done: 'done',
  err: 'err',
  more: 'more',
  noFields: 'codex-hud: session found, no display fields enabled',
};

const ZH: Labels = {
  waiting: 'codex-hud: 等待活跃的 Codex 会话…',
  context: '上下文',
  planComplete: '计划完成',
  plan: '计划',
  tools: '工具',
  run: '运行',
  done: '完成',
  err: '失败',
  more: '更多',
  noFields: 'codex-hud: 已找到会话，但未启用显示字段',
};

export function resolveLanguage(input?: string | null): Language {
  const v = (input ?? 'en').trim().toLowerCase();
  if (v === 'zh' || v === 'zh-hans' || v === 'zh-cn' || v === 'cn') return 'zh-Hans';
  return 'en';
}

export function getLabels(language?: string | null): Labels {
  const lang = resolveLanguage(language);
  return lang === 'zh-Hans' ? ZH : EN;
}
