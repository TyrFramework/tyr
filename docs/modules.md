# Modules

A module is a set of commands published by someone. It is described by a `manifest.json`, a flat map
from command name to the URL of its file:

```json
{
  "deploy": "https://raw.githubusercontent.com/someuser/tyr-modules/main/deploy.tyr.ts",
  "db:migrate": "https://raw.githubusercontent.com/someuser/tyr-modules/main/migrate.tyr.ts",
  "$env": "https://raw.githubusercontent.com/someuser/tyr-modules/main/.env.example"
}
```

`$env` is optional. It points to a template of the environment variables the commands need, and is
saved as `~/.tyr/.env.<module-name>.example`.

## Before you install

`tyr --add` downloads code written by someone else. Nothing runs while it's being installed, but
when you call one of its commands, **that code runs with your permissions**. It can read your files,
your environment variables and the API keys in `~/.tyr/.env`, and connect to the internet.

**What Tyr checks**

- The manifest URL and every file URL start with `https://`.
- Command names contain only letters, digits, `-`, `_` and `:`, so a manifest can't write outside
  `~/.tyr/commands/`.
- Files you wrote are never overwritten or deleted, even if a module has a command or a file with the
  same name.
- `tyr --del` removes only what that module installed.

**What Tyr doesn't check**

- Who published the module, or what the code does. There are no signatures, no review and no sandbox.
- That the code is the same as last time. There are no versions or hashes: `tyr --update` downloads
  whatever is at each URL today and replaces your copy without showing the changes.
- Where a URL redirects. If an `https://` address redirects to `http://`, the file is downloaded
  without encryption.

**What you can do**

1. Open the manifest in your browser, then every file it lists.
2. Prefer manifests whose URLs contain a commit hash instead of a branch such as `main`. Those files
   can't change later.
3. After `tyr --update`, read the new files before running them. The previous version of each one is
   next to it, ending in `.bak`.

The modules listed on the website or in [COMMUNITY.md](../COMMUNITY.md) are not audited either.

## Installing

```bash
tyr --add https://raw.githubusercontent.com/OrxataGuy/TyrAI/main/manifest.json tyrai
```

The name is optional. Without it, Tyr uses the repository's name in lowercase for
`raw.githubusercontent.com` URLs, and the manifest's file name for other addresses. `tyr --modules`
shows it, and `tyr --del` needs it exactly as shown.

```bash
tyr --modules           # list the installed modules
tyr --modules sync      # install any command that is missing
tyr --update            # download every imported command again
tyr --del tyrai         # uninstall the module
```

- `--add` and `--modules sync` skip commands you already have.
- `--update` replaces imported commands, **including any changes you made to them**. The previous
  version is kept once, as `.bak`.
- If two modules define the same command, the one listed last in `imported_modules.yaml` wins the next
  time commands are installed or updated.
- If you replace an imported command with `tyr gen`, or delete it with `tyr rem`, the module stops
  owning it. A deleted command comes back with the next `tyr --modules sync`.

## Publishing your own

1. Link `~/.tyr` to a public GitHub repository. Read [what `--repo` does](cli.md#setup) first,
   especially which files it doesn't exclude from git.

   ```bash
   tyr --config --repo https://github.com/you/your-commands
   ```

2. Create your commands, then generate the manifest:

   ```bash
   tyr --manifest
   ```

3. Commit and push `~/.tyr`. Anyone can now install them with `tyr --add` and the raw URL of your
   `manifest.json`.

What to know about `--manifest`:

- It only works with a GitHub remote called `origin`, and uses the current branch in the URLs.
- It includes every command in `map.yml`, also the ones you imported. Commands whose file is outside
  `~/.tyr` are skipped.
- If `~/.tyr/.env.example` exists, it is included as `$env`.

To appear in the directory, open a
[Submit a module](https://github.com/TyrFramework/tyr/issues/new?template=module.yml) issue.
