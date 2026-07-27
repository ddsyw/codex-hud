#!/usr/bin/env node
import { runCli } from './cli.js';
const argv = process.argv.slice(2);
runCli(argv).then((code) => {
    if (code !== 0)
        process.exitCode = code;
}).catch((err) => {
    const message = err instanceof Error ? err.stack ?? err.message : String(err);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
});
//# sourceMappingURL=index.js.map