import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { execa } from 'execa';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf-8'));

// `npm i -g` nests dependencies under the package itself, while `npm i` inside a project hoists
// them next to it. This rebuilds the hoisted layout (dependencies linked, not reinstalled) and
// starts the real binary in it.
describe('bin/tyr.js in a project-local install', () => {
    let projectDir: string;
    let binPath: string;

    beforeAll(() => {
        projectDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tyr-local-install-'));
        const modulesDir = path.join(projectDir, 'node_modules');
        const packageDir = path.join(modulesDir, ...pkg.name.split('/'));

        fs.mkdirSync(packageDir, { recursive: true });
        for (const entry of ['bin', 'src', 'package.json']) {
            fs.cpSync(path.join(repoRoot, entry), path.join(packageDir, entry), { recursive: true });
        }
        for (const dependency of Object.keys(pkg.dependencies)) {
            const link = path.join(modulesDir, ...dependency.split('/'));
            fs.mkdirSync(path.dirname(link), { recursive: true });
            fs.symlinkSync(path.join(repoRoot, 'node_modules', ...dependency.split('/')), link, 'junction');
        }

        binPath = path.join(packageDir, 'bin', 'tyr.js');
    });

    afterAll(() => {
        fs.rmSync(projectDir, { recursive: true, force: true });
    });

    it('starts when its dependencies are hoisted', async () => {
        const { stdout } = await execa(process.execPath, [binPath, '--version'], {
            cwd: projectDir,
            env: { HOME: projectDir, USERPROFILE: projectDir },
        });
        expect(stdout.trim()).toBe(`tyr v${pkg.version}`);
    }, 30000);
});
