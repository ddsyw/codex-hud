import * as fs from 'node:fs';
import * as path from 'node:path';
function formatItems(items) {
    return `[${items.map((i) => JSON.stringify(i)).join(', ')}]`;
}
/**
 * Minimal TOML patcher for [tui].status_line without a full TOML parser.
 * Preserves unrelated content as much as possible.
 */
export function patchNativeStatusLine(configTomlPath, items, options = {}) {
    const abs = path.resolve(configTomlPath);
    let original = '';
    if (fs.existsSync(abs)) {
        original = fs.readFileSync(abs, 'utf8');
    }
    const statusLineAssignment = `status_line = ${formatItems(items)}`;
    const lines = original.length ? original.split(/\r?\n/) : [];
    const out = [];
    let inTui = false;
    let sawTui = false;
    let sawStatusLine = false;
    let sawColors = false;
    let changed = false;
    const flushTuiDefaults = () => {
        if (!sawStatusLine) {
            out.push(statusLineAssignment);
            sawStatusLine = true;
            changed = true;
        }
        if (!sawColors) {
            out.push('status_line_use_colors = true');
            sawColors = true;
            changed = true;
        }
    };
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            if (inTui) {
                flushTuiDefaults();
                inTui = false;
            }
            if (trimmed === '[tui]') {
                sawTui = true;
                inTui = true;
                sawStatusLine = false;
                sawColors = false;
                out.push(line);
                continue;
            }
        }
        if (inTui && /^\s*status_line\s*=/.test(line)) {
            if (line !== statusLineAssignment) {
                out.push(statusLineAssignment);
                changed = true;
            }
            else {
                out.push(line);
            }
            sawStatusLine = true;
            continue;
        }
        if (inTui && /^\s*status_line_use_colors\s*=/.test(line)) {
            out.push(line);
            sawColors = true;
            continue;
        }
        out.push(line);
    }
    if (inTui) {
        flushTuiDefaults();
    }
    if (!sawTui) {
        if (out.length > 0 && out[out.length - 1] !== '')
            out.push('');
        out.push('[tui]');
        out.push(statusLineAssignment);
        out.push('status_line_use_colors = true');
        changed = true;
    }
    let next = out.join('\n');
    if (!next.endsWith('\n'))
        next += '\n';
    if (!changed) {
        return { path: abs, changed: false, items };
    }
    if (options.dryRun) {
        return { path: abs, changed: true, items };
    }
    let backupPath;
    if (fs.existsSync(abs) && original.length > 0) {
        backupPath = `${abs}.bak`;
        fs.writeFileSync(backupPath, original);
    }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, next);
    return { path: abs, changed: true, backupPath, items };
}
//# sourceMappingURL=native-statusline.js.map