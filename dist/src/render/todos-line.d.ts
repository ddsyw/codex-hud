import type { TodoItem } from '../types.js';
export declare function renderTodosLine(todos: TodoItem[], color: boolean, labels?: {
    planComplete: string;
    plan: string;
}): string | null;
export declare function renderTodosCompact(todos: TodoItem[], labels?: {
    plan: string;
}): string | null;
