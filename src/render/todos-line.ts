import type { TodoItem } from '../types.js';
import { paint } from './colors.js';

export function renderTodosLine(
  todos: TodoItem[],
  color: boolean,
  labels: { planComplete: string; plan: string } = {
    planComplete: 'Plan complete',
    plan: 'Plan',
  },
): string | null {
  if (!todos.length) return null;
  const done = todos.filter((t) => t.status === 'completed').length;
  const total = todos.length;
  const inProgress = todos.find((t) => t.status === 'in_progress');
  const nextPending = todos.find((t) => t.status === 'pending');

  if (inProgress) {
    return paint(`▸ ${inProgress.step} (${done}/${total})`, 'cyan', color);
  }
  if (done === total) {
    return paint(`✓ ${labels.planComplete} (${done}/${total})`, 'green', color);
  }
  if (nextPending) {
    return paint(`· ${nextPending.step} (${done}/${total})`, 'dim', color);
  }
  return paint(`${labels.plan} ${done}/${total}`, 'dim', color);
}

export function renderTodosCompact(
  todos: TodoItem[],
  labels: { plan: string } = { plan: 'Plan' },
): string | null {
  if (!todos.length) return null;
  const done = todos.filter((t) => t.status === 'completed').length;
  return `${labels.plan} ${done}/${todos.length}`;
}
