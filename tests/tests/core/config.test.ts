import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execa } from 'execa';

import config from '../../../src/core/sys/config.js';
import { FileSystemManager } from '../../../src/lib/FileSystemManager.js';
import { ShellManager } from '../../../src/lib/ShellManager.js';
import { Logger } from '../../../src/core/Logger.js';
import type { TyrContext } from '../../../src/core/Kernel.js';

const mockLogger: Logger = {
    line: () => {},
    log: () => {},
    info: () => {},
    success: () => {},
    error: () => {},
    warn: () => {},
} as any;

// config() reads homedir() itself (not context.userRoot), so these tests point
// HOME/USERPROFILE at a disposable temp dir to keep them isolated from the real
// user's ~/.tyr. os.homedir() reads USERPROFILE (not HOME) on Windows, so both
// must be overridden or these tests silently mutate the real home directory.
//
// The one thing replaced by a stub is `npm install`: the real one downloads the *published*
// @tyrframework/cli and its whole dependency tree, so these tests used to measure the network
// (and time out on Windows CI) instead of config(). Everything else, git included, runs for real.
describe('config (tyr --config)', () => {
    let homeDir: string;
    let context: TyrContext;
    let npmInstallDirs: string[];

    beforeEach(() => {
        homeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tyr-config-home-'));
        vi.stubEnv('HOME', homeDir);
        vi.stubEnv('USERPROFILE', homeDir);

        const shell = new ShellManager();
        const realExec = shell.exec.bind(shell);
        npmInstallDirs = [];
        vi.spyOn(shell, 'exec').mockImplementation(async (command) => {
            if (command !== 'npm install') return realExec(command);
            npmInstallDirs.push(shell.getCwd());
            return '';
        });

        context = {
            frameworkRoot: '/mock/root',
            userRoot: path.join(homeDir, '.tyr'),
            logger: mockLogger,
            fs: new FileSystemManager(mockLogger),
            shell,
            run: async () => {},
            task: async (_: string, action: () => any) => action(),
            fail: () => { throw new Error('fail() called'); },
        } as any;
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        fs.rmSync(homeDir, { recursive: true, force: true });
    });

    it('creates an empty imported_modules.yaml on a fresh install', async () => {
        await config(context)([]);

        const importedModulesPath = path.join(homeDir, '.tyr', 'imported_modules.yaml');
        expect(fs.existsSync(importedModulesPath)).toBe(true);
        expect(fs.readFileSync(importedModulesPath, 'utf-8')).toBe('modules: {}\n');
        expect(npmInstallDirs).toEqual([path.join(homeDir, '.tyr')]);
    }, 30000);

    it('keeps every backup when run several times in the same minute', async () => {
        const userRoot = path.join(homeDir, '.tyr');
        fs.mkdirSync(userRoot);
        fs.writeFileSync(path.join(userRoot, 'map.yml'), 'commands:\n  mine: ./commands/mine.tyr.ts\n');

        await config(context)([]);
        await config(context)([]);

        const backups = fs.readdirSync(homeDir).filter((name) => name.startsWith('.tyr.bak.'));
        const maps = backups.map((name) => fs.readFileSync(path.join(homeDir, name, 'map.yml'), 'utf-8'));
        expect(backups).toHaveLength(2);
        expect(maps.some((map) => map.includes('mine'))).toBe(true);
    }, 30000);

    it('never pushes logs, AI conversations or backups, even if the repo has its own .gitignore', async () => {
        const remoteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tyr-config-remote-'));
        await execa('git', ['init', '--bare', '-b', 'main'], { cwd: remoteDir });
        const seedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tyr-config-seed-'));
        await execa('git', ['clone', remoteDir, seedDir]);
        fs.writeFileSync(path.join(seedDir, '.gitignore'), 'dist');
        await execa('git', ['add', '.'], { cwd: seedDir });
        const identity = ['-c', 'user.email=test@example.com', '-c', 'user.name=Test'];
        await execa('git', [...identity, 'commit', '-m', 'initial'], { cwd: seedDir });
        await execa('git', ['push', 'origin', 'HEAD:main'], { cwd: seedDir });

        const userRoot = path.join(homeDir, '.tyr');
        fs.mkdirSync(path.join(userRoot, 'logs'), { recursive: true });
        fs.writeFileSync(path.join(userRoot, 'logs', 'today.log'), 'private');

        await config(context)(['--repo', remoteDir]);

        expect(fs.readFileSync(path.join(userRoot, '.gitignore'), 'utf-8').split('\n')[0]).toBe('dist');
        fs.mkdirSync(path.join(userRoot, '.tyr-mem'), { recursive: true });
        fs.writeFileSync(path.join(userRoot, '.tyr-mem', 'chat.yml'), 'private');
        fs.writeFileSync(path.join(userRoot, 'map.yml.bak'), 'old');
        fs.writeFileSync(path.join(userRoot, '.env'), 'KEY=private');
        const { stdout } = await execa('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: userRoot });
        const files = stdout.split('\n');
        expect(files).toContain('map.yml');
        expect(files.filter((f) => /^(logs|\.tyr-mem|node_modules)\/|\.bak$|^\.env$/.test(f))).toEqual([]);

        fs.rmSync(remoteDir, { recursive: true, force: true });
        fs.rmSync(seedDir, { recursive: true, force: true });
    }, 30000);

    it('backfills imported_modules.yaml when cloning a repo that predates the feature', async () => {
        // Set up a bare "remote" and a working clone that already has map.yml
        // (an established ~/.tyr repo) but no imported_modules.yaml, mirroring
        // installs created before this feature existed.
        const remoteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tyr-config-remote-'));
        await execa('git', ['init', '--bare', '-b', 'main'], { cwd: remoteDir });

        const seedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tyr-config-seed-'));
        await execa('git', ['clone', remoteDir, seedDir]);
        await execa('git', ['config', 'user.email', 'test@example.com'], { cwd: seedDir });
        await execa('git', ['config', 'user.name', 'Test'], { cwd: seedDir });
        fs.writeFileSync(path.join(seedDir, 'map.yml'), 'commands: {}\n');
        fs.mkdirSync(path.join(seedDir, 'commands'), { recursive: true });
        fs.writeFileSync(path.join(seedDir, 'commands', '.gitkeep'), '');
        await execa('git', ['add', '.'], { cwd: seedDir });
        await execa('git', ['commit', '-m', 'pre-existing config'], { cwd: seedDir });
        await execa('git', ['push', 'origin', 'main'], { cwd: seedDir });

        await config(context)(['--repo', remoteDir]);

        const importedModulesPath = path.join(homeDir, '.tyr', 'imported_modules.yaml');
        expect(fs.existsSync(importedModulesPath)).toBe(true);
        expect(fs.readFileSync(importedModulesPath, 'utf-8')).toBe('modules: {}\n');
        expect(npmInstallDirs).toEqual([path.join(homeDir, '.tyr')]);

        fs.rmSync(remoteDir, { recursive: true, force: true });
        fs.rmSync(seedDir, { recursive: true, force: true });
    }, 30000);
});
