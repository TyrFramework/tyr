# CLI reference

## Your commands

| Command | What it does |
|---|---|
| `tyr <command> [args...]` | Runs one of your commands |
| `tyr gen <command-name> <file-name>` | Creates `~/.tyr/commands/<file-name>.tyr.ts` from a template and registers it |
| `tyr rem <command-name>` | Deletes the command's file, its entry and its aliases |

`gen` never replaces an existing file. If the command name is already registered, it points it at
the new file.

## Setup

| Command | What it does |
|---|---|
| `tyr --config` | Creates `~/.tyr` |
| `tyr --config --repo <url>` | Creates `~/.tyr` from a git repository |
| `tyr --update` | Runs `git pull` in `~/.tyr` if it's linked to a repository, then downloads all imported commands again |
| `tyr --upgrade` | Installs the latest version of Tyr from npm |

`tyr --config` also runs `npm install` in `~/.tyr`, which gives your editor the types, and adds two
lines to your shell's startup file (`.zshrc`, `.bashrc`, `config.fish` or the PowerShell profiles)
to load your aliases and plugins.

> [!IMPORTANT]
> **Run `tyr --config` once, before creating commands.** On an existing `~/.tyr` it first copies
> everything except `logs/` to `~/.tyr.bak.<timestamp>` and then resets `map.yml` and
> `imported_modules.yaml`, so your commands stop being registered. Their files stay in `commands/`. To
> recover, copy both files back from the backup.

With `--repo`:

- If the repository has a `map.yml`, Tyr uses it as it is. If it also has a `package.json` and a
  `tsconfig.json`, run `npm install` in `~/.tyr` yourself to get the types in your editor.
- If it doesn't, Tyr creates the default files, **commits and pushes them** to that repository.
- The previous contents of `~/.tyr` are replaced, except `logs/`. Files that aren't in the
  repository, such as `.env`, remain only in the backup.

> [!WARNING]
> The generated `.gitignore` excludes `.env`, `node_modules`, `logs/`, `.tyr-mem/` (past AI
> conversations) and `.bak` files. If you created `~/.tyr` with version 1.0.4 or earlier, or your
> repository already had a `map.yml`, check that yours does too before you push.

## Modules

| Command | What it does |
|---|---|
| `tyr --add <manifest-url> [name]` | Installs someone else's commands. [Read this first](modules.md#before-you-install) |
| `tyr --modules` | Lists the installed modules |
| `tyr --modules sync [--force]` | Installs missing commands. With `--force`, downloads all of them again |
| `tyr --del <module-name>` | Uninstalls a module |
| `tyr --manifest` | Creates a `manifest.json` to share your own commands |

See [Modules](modules.md).

## Tools

| Command | What it does |
|---|---|
| `tyr doc` | Serves the API reference and your commands at `http://localhost:3000`. That port must be free |
| `tyr chat [directory]` | Opens a local chat with a file browser. See [Chat](chat.md) |
| `tyr doc:build [--out <path>]` | Writes the API reference as JSON. Used to build Tyr's website |
| `tyr --help` | Lists the built-in commands and yours |
| `tyr --version` | Shows the installed version |

Add `--debug` to any command to see stack traces.

## The `~/.tyr` folder

```
~/.tyr/
├── commands/                    # Your commands and the imported ones, as *.tyr.ts
├── map.yml                      # Command names, their files and aliases
├── .env                         # Your API keys and settings. You create it
├── .env.example                 # Template for .env
├── .gitignore                   # Excludes .env, logs, backups and node_modules
├── aliases, plugins             # Loaded by your shell. End in .ps1 on Windows
├── imported_modules.yaml        # Installed modules and their manifest URLs
├── imported_modules.lock.yml    # Which module installed each command
├── package.json, tsconfig.json  # Types for your editor
├── .tyr-mem/                    # Past AI conversations, if a command saves them
└── logs/                        # One file per day
```

`map.yml` is plain YAML and you can edit it. An alias is another name for a command:

```yaml
commands:
  dirty: ./commands/dirty.tyr.ts
aliases:
  d: dirty
```
