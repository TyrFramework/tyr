#!/usr/bin/env node
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createRequire } from 'module';
import { spawn } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Resolved through Node instead of a hardcoded <package>/node_modules/tsx: a global install nests
// dependencies there, but a project-local install hoists them to the project's own node_modules.
let tsxEntry;
try {
    tsxEntry = createRequire(import.meta.url).resolve('tsx/cli');
} catch (err) {
    console.error(`Error: Could not start tyr. ${err.message}`);
    console.error('Try reinstalling: npm i -g @tyrframework/cli');
    process.exit(1);
}

const child = spawn(process.execPath, [tsxEntry, join(__dirname, 'tyr.ts'), ...process.argv.slice(2)], {
    stdio: 'inherit'
});

child.on('exit', (code) => process.exit(code ?? 0));
child.on('error', (err) => {
    console.error(`Error: Could not start tyr. ${err.message}`);
    process.exit(1);
});
