<p align="center">
  <img src=".github/data/logo.png" alt="Tyr Framework" width="180" />
</p>

<h1 align="center">Tyr Framework</h1>

<p align="center">
  <strong>Write a terminal command as one TypeScript function and run it from any folder.</strong><br />
  For developers who rebuild the same setup every time they need a small tool.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@tyrframework/cli"><img src="https://img.shields.io/npm/v/@tyrframework/cli.svg" alt="npm version" /></a>
  <a href="https://github.com/TyrFramework/tyr/actions/workflows/ci.yml"><img src="https://github.com/TyrFramework/tyr/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
  <img src="https://img.shields.io/badge/node-20.19%2B%20%7C%2022.13%2B%20%7C%2023.5%2B-brightgreen" alt="Node 20.19+, 22.13+ or 23.5+" />
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" />
</p>

<!-- Demo GIF goes here:
<p align="center"><img src=".github/data/demo.gif" alt="Creating and running a Tyr command" width="720" /></p>
-->

## A complete example

A command that tells you which repositories in a folder have uncommitted changes.

**1. Install Tyr** and create `~/.tyr`, the folder your commands live in:

```bash
npm i -g @tyrframework/cli
tyr --config
```

**2. Create the command.** The first name is what you type, the second is the file:

```bash
tyr gen dirty dirty
```

This writes `~/.tyr/commands/dirty.tyr.ts` and registers it in `~/.tyr/map.yml`. Replace the
template with:

```typescript
import type { TyrContext } from '@tyrframework/cli';

export default ({ fs, shell, path, logger, fail }: TyrContext) => {
    return async ([folder = '.']: string[]) => {
        if (!fs.exists(folder)) fail(`No such folder: ${folder}`, 'Usage: tyr dirty [folder]');

        for (const name of await fs.readdir(folder)) {
            const repo = path.resolve(folder, name);
            if (!fs.exists(path.join(repo, '.git'))) continue;

            const changes = await shell.exec(`git -C "${repo}" status --short`);
            if (changes) logger.warn(`${name}: ${changes.split('\n').length} uncommitted file(s)`);
            else logger.success(`${name}: clean`);
        }
    };
};
```

**3. Run it** from any folder:

```console
$ cd ~/projects
$ tyr dirty
✔ api: clean
⚠ website: 3 uncommitted file(s)

$ tyr dirty nope
✖ Error in command: dirty
✖ Oops! An error occurred.
✖ ↳  No such folder: nope
⚠    Suggestion: Usage: tyr dirty [folder]

(Use --debug to see the full stack trace)
```

No project, no dependencies to install, no build step. The function asked for `fs`, `shell` and
`logger` by name and received them ready to use.

## Why Tyr

Every small terminal tool starts with the same chores: create a package, install something to run
processes and something to colour the output, handle errors, make it callable from anywhere. The
next tool starts again from zero.

Tyr does that setup once. A command is a function that receives everything already built: shell,
files, git, Docker, HTTP, SQL Server, MongoDB and AI clients. It lives in your home folder, so it
works in every directory.

**Don't use Tyr when:**

- **The script belongs to a project.** If teammates or CI run it, keep it in that repository, as an
  npm script or with zx.
- **You are shipping a CLI to other people.** You will want flag parsing, autocompletion and
  installers. Use oclif.
- **Startup time matters**, as in git hooks, loops or shell prompts. Every call takes around two
  seconds ([why](#one-container-builds-every-service)).

| | Loose script | [zx](https://github.com/google/zx) | [oclif](https://github.com/oclif/core) | Tyr |
|---|---|---|---|---|
| **Best at** | One task, once | Scripts made mostly of shell commands | A CLI you ship to users | Your own set of commands |
| **Lives in** | Wherever you left it | Usually, your project | Its own npm package | `~/.tyr`, callable from any folder |
| **Ready to use** | Nothing | Shell, files, HTTP, questions | Flags, help, plugins, hooks | Shell, files, HTTP, questions, git, Docker, databases, AI |
| **Flags** | By hand | Parsed (`argv`) | Parsed, validated and documented | By hand: you get a `string[]` |
| **Values in shell commands** | Up to you | Escaped for you | Up to you | **Not escaped**: quote them yourself |
| **Sharing** | Copy the file | Copy the file or npm | npm, plugins, installers | A git repository or a `manifest.json` |

## Design decisions

### One container builds every service

[`Container.ts`](src/core/Container.ts) creates each service once and passes them all to every
command as a single typed object.

- **Why:** a command declares what it needs in its first line and wires nothing. To test it, you
  pass a fake object.
- **Cost:** every call loads every service, even the SQL Server and MongoDB drivers a command never
  touches. On the Windows 11 laptop where this was measured, `tyr --version` takes about 2.1 s; an
  empty TypeScript file run the same way takes 0.2 s.

### Commands live in your home folder, not in a project

[`map.yml`](docs/cli.md#the-tyr-folder) is a flat list of names and files inside `~/.tyr`.

- **Why:** they are your commands, so they follow you to every directory. `tyr --config --repo <url>`
  keeps the folder in a git repository to share it between machines.
- **Cost:** a command isn't versioned with the project it helps, and a colleague who clones that
  project doesn't get it.

### TypeScript runs as it is

There is no build step, for your commands or for Tyr: the npm package contains the TypeScript source
and [`tsx`](https://github.com/privatenumber/tsx) runs it.

- **Why:** you edit a command and run it. "Go to definition" in your editor opens the real code.
- **Cost:** each call starts a second Node process, and types are checked only by your editor. A
  command with a type error still runs.

### Other people's commands come from a manifest, not from npm

A module is a [`manifest.json`](docs/modules.md) that maps command names to file URLs:

```bash
tyr --add https://raw.githubusercontent.com/OrxataGuy/TyrAI/main/manifest.json
```

> [!WARNING]
> **`tyr --add` installs code written by someone else.** When you run one of its commands, it runs
> with your permissions: it can read your files and the API keys in `~/.tyr/.env`. Tyr doesn't
> review it, and doesn't show it to you before installing. Read the files first, and add only
> modules from people you trust.

| Tyr checks | Tyr does not check |
|---|---|
| The manifest and file URLs start with `https://` | Who wrote the code, or what it does: no signatures, no review, no sandbox |
| Command names can't point outside `~/.tyr/commands/` | That the code is the same as last time: no versions, no hashes. `tyr --update` installs whatever is at the URL today |
| Files you wrote are never overwritten | Where a URL redirects: an `https://` address that redirects to `http://` is followed |

- **Why:** publishing is a `git push`. There is no package to create or registry to sign up to, and a
  lockfile records which module owns each command, so `tyr --del` removes only what it installed.
- **Cost:** the right-hand column above. npm would give versions and integrity hashes.

## Status

| Area | State |
|---|---|
| Creating, running and removing commands, `tyr --config`, modules, `tyr doc`; `shell`, `fs`, `git` and `logger` | **Stable** |
| `tyr chat` and the AI services (`aiVendor`, `aiContext`, `prompts`, `tokens`, `memory`, `sandbox`) | **Experimental.** They may change. Their tests don't call real AI vendors |
| `docker`, `db`, `mongo`, `web`, `jira`, `setup`, `workspace`, `sys`, `pkg` | **Usable, without automated tests** |

The test suite runs on Ubuntu, Windows and macOS on every push to `main`.

**What's missing:**

- Loading only the services a command uses, to cut the startup time.
- Windows support in `setup`, `workspace.checkExisting()` and `git.initWithRemote()`. They call Unix
  tools such as `which` and `rm`, and fail in a standard Windows terminal.
- Flag parsing.
- Versions and integrity checks for modules.
- An error exit code for unknown commands: `tyr nope` prints an error but exits with 0.

## Documentation

- [Writing commands](docs/commands.md): everything a command receives, errors and testing
- [CLI reference](docs/cli.md): built-in commands and the `~/.tyr` folder
- [Modules](docs/modules.md): installing and publishing commands
- [Chat](docs/chat.md): the local chat and file browser
- [Architecture](docs/ARCHITECTURE.md): what happens when you run `tyr <command>`
- [API reference](https://tyrframework.github.io/docs/): every method, also available offline with
  `tyr doc`
- [Contributing](CONTRIBUTING.md) and [publishing your own distribution](COMMUNITY.md)

## License

MIT © [Manel Andreu Pérez](https://github.com/orxataguy)
