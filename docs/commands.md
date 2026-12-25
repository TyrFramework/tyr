# Writing commands

- [The shape of a command](#the-shape-of-a-command)
- [What a command receives](#what-a-command-receives)
- [`task`, `fail` and `run`](#task-fail-and-run)
- [Running shell commands](#running-shell-commands)
- [Logging](#logging)
- [Errors and exit codes](#errors-and-exit-codes)
- [Documenting a command](#documenting-a-command)
- [Testing a command](#testing-a-command)

## The shape of a command

A command file exports one function. It receives the context and returns the handler, which receives
the arguments as plain strings:

```typescript
import type { TyrContext } from '@tyrframework/cli';

export default ({ logger, fail }: TyrContext) => {
    return async (args: string[]) => {
        if (!args[0]) fail('A name is required', 'Usage: tyr greet <name>');
        logger.success(`Hello, ${args[0]}!`);
    };
};
```

```console
$ tyr gen greet greet      # creates ~/.tyr/commands/greet.tyr.ts and registers it
$ tyr greet World
✔ Hello, World!
```

Tyr doesn't parse flags. `tyr greet --loud World` calls the handler with `['--loud', 'World']`. The
only flag it takes for itself is `--debug`.

## What a command receives

| Property | What it does | Needs |
|---|---|---|
| `logger` | Coloured output, also saved to `~/.tyr/logs/` | |
| `task` | Runs a step and adds a description if it fails | |
| `fail` | Stops the command with a message and a suggestion | |
| `run` | Calls another Tyr command | |
| `shell` | Runs system commands, asks questions, shows a spinner | |
| `fs` | Reads, writes and deletes files. Overwriting keeps a `.bak` copy | |
| `path` | Node's `path` module | |
| `git` | Status, diff, clone, init and commit | git |
| `pkg` | Installs system packages with apt, brew, dnf, winget, choco or scoop | One of them |
| `docker` | Runs containers and Compose files | Docker |
| `sys` | Frees a port, deletes `node_modules` | |
| `web` | HTTP GET, and reading text from web pages | |
| `db` | SQL Server queries (`db.select`) | `MSSQL_USER`, `MSSQL_PASSWORD`, `MSSQL_SERVER`, `MSSQL_DATABASE` |
| `mongo` | MongoDB queries, inserts, updates and deletes | `MONGO_URI`, `MONGO_DATABASE` |
| `jira` | Lets you pick one of your open Jira issues | `JIRA_URL`, `JIRA_TOKEN` |
| `workspace` | Checks and replaces folders, creates a branch and opens VS Code | git, VS Code |
| `setup` | Prepares a cloned repository: Compose, buildx, Makefile | Unix tools |
| `aiVendor` | One client for Anthropic, OpenAI and Gemini | The vendor's API key |
| `aiContext` | A coding agent that reads and edits a project | The vendor's API key |
| `prompts` | Prompt templates | |
| `tokens` | Token estimates, limits and usage log | |
| `memory` | A local log of past AI conversations, per project | |
| `sandbox` | Runs a project's tests in a temporary copy | npm |
| `chat` | A local web chat with a file browser. See [Chat](chat.md) | |
| `userRoot` | Absolute path of `~/.tyr` | |
| `frameworkRoot` | Absolute path of the installed Tyr package | |

Put the variables in `~/.tyr/.env`. [`.env.example`](../.env.example) lists all of them.

Every service is typed, so your editor completes its methods. For the full list with examples, run
`tyr doc` or open the [API reference](https://tyrframework.github.io/docs/).

## `task`, `fail` and `run`

```typescript
import type { TyrContext } from '@tyrframework/cli';

export default ({ task, fail, run, shell, logger }: TyrContext) => {
    return async ([name]: string[]) => {
        // fail() stops the command. The second argument is a suggestion for the user.
        if (!name) fail('Missing argument: name', 'Usage: tyr report <name>');

        // task() returns what the function returns. If it throws, the error carries this description.
        const version = await task('Reading the Node version', () => shell.exec('node -v'));

        // With `true`, a failure is ignored and the result is undefined.
        const branch = await task('Reading the branch', () => shell.exec('git branch --show-current'), true);

        logger.info(`Node ${version}, branch: ${branch || 'none'}`);

        // run() calls another registered command, with its arguments.
        await run('greet', [name]);
    };
};
```

```console
$ tyr report World
ℹ Node v22.13.0, branch: main
✔ Hello, World!
```

## Running shell commands

`shell.exec()` passes the text to the system shell (`cmd.exe` on Windows, `/bin/sh` elsewhere),
waits for it to end and returns its output. It throws if the command fails.

**It doesn't escape anything.** If you build the command from user input, a file name or a web
response, quote it and check it first. Otherwise that text can run other commands.

`shell.cd()` changes the folder for the calls that follow, not for your terminal.

## Logging

```typescript
import type { TyrContext } from '@tyrframework/cli';

export default ({ logger }: TyrContext) => {
    return async () => {
        logger.info('Starting...');
        logger.success('Done.');
        logger.warn('Skipping an optional step.');
        logger.error('Something went wrong.');
    };
};
```

All levels are always shown, with or without `--debug`. Everything is also written to
`~/.tyr/logs/<date>.log`, so don't log secrets.

## Errors and exit codes

Any error in one of your commands stops it and exits with code 1. What the user sees is the message,
the suggestion and the command's name. Add `--debug` to see the original error and the stack trace:

```bash
tyr greet --debug
```

An unknown command prints an error but exits with code 0. Built-in commands such as `tyr chat` always
show the stack trace.

## Documenting a command

`tyr --help` and `tyr doc` read the first comment of the file:

```typescript
/**
 * @description Greets someone.
 * @example
 * tyr greet World
 */
```

## Testing a command

A command is a function, so a test passes it a fake context with only what it uses. This one tests
the [`dirty` command from the README](../README.md#a-complete-example). Save it as
`~/.tyr/commands/dirty.test.ts`:

```typescript
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import dirty from './dirty.tyr.ts';

test('reports a repository with changes', async () => {
    const warnings: string[] = [];
    const context = {
        path,
        fs: { exists: () => true, readdir: async () => ['website'] },
        shell: { exec: async () => ' M index.html\n?? new.css' },
        logger: { warn: (message: string) => warnings.push(message) },
    };

    await dirty(context as any)(['projects']);

    assert.deepEqual(warnings, ['website: 2 uncommitted file(s)']);
});
```

`tyr --config` already installed `tsx` there, so there is nothing else to add:

```bash
cd ~/.tyr
npx tsx --test commands/dirty.test.ts
```

To test Tyr's own code, see [CONTRIBUTING.md](../CONTRIBUTING.md).
