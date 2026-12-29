# Command reference

`agedrop <command> --help` prints a short version of this page. The exact rules are in
[SPEC.md § Operations](../SPEC.md#operations-cli).

| Set up | Write (no private key) | Read (private key) | Look and check |
| --- | --- | --- | --- |
| [`init`](#init) | [`add`](#add) | [`exec`](#exec) | [`ls`](#ls) |
| [`keygen`](#keygen) | [`request`](#request) | [`pull`](#pull) | [`requests`](#requests) |
| [`protect`](#protect) | [`fulfill`](#fulfill) | [`rekey`](#rekey) (owner) | [`check`](#check) |
| | [`notify`](#notify) | | |

## Common to all commands

- agedrop looks for `agedrop.toml` in the current directory and then in its parents. `--repo <dir>` names the
  directory instead.
- Values are read from standard input or typed at a hidden prompt, never taken from arguments, so they do not end up
  in your shell history.
- No command prints a value unless you ask for it with `-` as the destination.
- `agedrop --version` prints the version.

### Which private key is used

`exec`, `pull`, `rekey` and `check --values` take the identity from the first of these that is set:

1. `--identity <file>`
2. the `AGEDROP_IDENTITY` environment variable, which holds the key itself, not a path
3. `~/.config/agedrop/identity`

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | done |
| `1` | it failed, or `check` found a problem |
| `2` | wrong usage: an unknown command, a missing argument or an invalid name |
| `130` | you pressed Ctrl-C at a prompt |

`exec` returns the exit code of the command it ran, or `127` when it cannot find that command.

### Environment variables

| Variable | Used by | Meaning |
| --- | --- | --- |
| `AGEDROP_IDENTITY` | `exec`, `pull`, `rekey`, `check --values` | the private key, for CI |
| `AGEDROP_REQUESTED_BY` | `request` | the default for `--by` |
| `AGEDROP_NTFY_…`, `AGEDROP_WEBHOOK_…`, `AGEDROP_WEBPUSH_…`, `AGEDROP_VAPID_…` | `notify` | where to send notifications, see [Notifications](notifications.md) |

## init

```
agedrop init --owner <name> [--ci github]
agedrop init --ci github
```

Creates `agedrop.toml`, an empty `agedrop.lock` and `.gitignore` lines for `.env` and identity files in the current
directory.

| Option | Meaning |
| --- | --- |
| `--owner <name>` | the first member of the `owners` group. Create their key next, with `keygen` |
| `--ci github` | also write two GitHub Actions workflows: one [notifies you about requests](notifications.md), one refuses plaintext secrets. In a repository that is already set up, only the missing workflows are written |

## keygen

```
agedrop keygen <name> [--kind machine|ci|owner] [--out <file>|-]
```

Creates a key pair. The private key goes to `~/.config/agedrop/identity`. The public key goes to
`recipients/<name>.pub`, or is printed when you are not in an agedrop repository.

| Option | Meaning |
| --- | --- |
| `--kind` | `machine` (default) for a server, `ci` for a CI system, `owner` for a person |
| `--out <file>` | write the private key somewhere else |
| `--out -` | print the private key instead of saving it, to store it as a CI secret |

It never overwrites an existing key. The new key reads nothing until its name is in a group in `agedrop.toml` and an
owner has run `rekey`.

## protect

```
agedrop protect [--force]
```

Installs a git pre-commit hook that runs `agedrop check --staged`. The hook needs `agedrop` on your `PATH`. It is part
of your clone, not of the repository, so everyone runs `protect` once.

| Option | Meaning |
| --- | --- |
| `--force` | replace a pre-commit hook that agedrop did not write. To keep yours, add `agedrop check --staged` to it instead |

`git commit --no-verify` skips the hook.

## add

```
agedrop add <scope> <NAME>
```

Encrypts a value and writes `secrets/<scope>/<NAME>.age`. An existing secret is replaced.

```sh
agedrop add myapp/prod DATABASE_URL            # type or paste it, not shown
agedrop add myapp/prod tls.key < server.key    # a file, byte for byte
openssl rand -hex 32 | agedrop add myapp/prod INTERNAL_TOKEN
```

An `UPPER_CASE` value loses its trailing newlines, because `echo` and most files end with one and environment variables
should not. A `lower.case` value keeps every byte.

## request

```
agedrop request <scope> <NAME> --reason <text> [--by <who>] [--generate <cmd>]
```

Asks a human for a secret: writes `requests/<id>.toml` and prints the id. It takes no value and needs no key. It does
not commit. See [Requests](requests.md).

| Option | Meaning |
| --- | --- |
| `--reason <text>` | required: what the value is for |
| `--by <who>` | who asks. Default: `AGEDROP_REQUESTED_BY`, else `<user>@<host>` |
| `--generate <cmd>` | a command that makes a suitable value. It is only stored here; the person who answers decides whether to run it. See [What `generate` is for](requests.md#what-generate-is-for) |

## requests

```
agedrop requests [scope] [--json]
```

Lists the open requests, in one scope and the scopes below it, or all. `--json` also shows the `generate` commands.

## fulfill

```
agedrop fulfill <id> [--generate] [--no-commit]
```

Answers a request: shows it, takes the value, encrypts it, deletes the request, and commits exactly those files. It
does not push. `agedrop fulfil`, the only spelling in version 0.1.0, does the same.

The value comes from standard input, or from a hidden prompt. When the request has a `generate` command and you are at
a terminal, it first asks whether to run that command.

| Option | Meaning |
| --- | --- |
| `--generate` | run the request's `generate` command without asking, and use its output |
| `--no-commit` | change the files but leave the commit to you |

## notify

```
agedrop notify [id…] [--since <rev>] [--dry-run] [--github <owner/name>] [--app-url <url>]
```

Sends a notification for each open request, or only for the ids you name. The workflow from `init --ci github` runs it
for you. See [Notifications](notifications.md).

| Option | Meaning |
| --- | --- |
| `--since <rev>` | only requests added after that commit |
| `--dry-run` | print the notifications as JSON and send nothing |
| `--github <owner/name>` | the repository to link to. Default: `GITHUB_REPOSITORY`, which GitHub Actions sets |
| `--app-url <url>` | the web UI to link to. Default: `https://app.agedrop.dev` |

## exec

```
agedrop exec <scope> [--redact | --no-redact] [--identity <file>] -- <cmd> [args…]
```

Runs a command with the scope's `UPPER_CASE` secrets in its environment. agedrop writes nothing to disk. `lower.case`
secrets are skipped with a note; use `pull --to` for them.

| Option | Meaning |
| --- | --- |
| `--redact` | replace the values in the command's output with `[REDACTED:<NAME>]` |
| `--no-redact` | show the output as it is. Refused in a scope with `redact = true` |
| `--identity <file>` | see [Which private key is used](#which-private-key-is-used) |

Redaction also finds URL-encoded, JSON-escaped and base64 forms of a value. It ignores values under 6 bytes, and names
them in a warning. The command's output goes through a pipe, so colours and progress bars may disappear. Redaction keeps
values out of logs and an agent's transcript. It does not stop the command from sending them somewhere.

Quote the command for a shell when it uses the variables itself:

```sh
agedrop exec myapp/prod -- sh -c 'psql "$DATABASE_URL"'
```

Without `sh -c` and the single quotes, your own shell would expand `$DATABASE_URL` before agedrop starts.

## pull

```
agedrop pull <scope> [NAME…] (--to <dir>|- | --env <file>|-) [--identity <file>]
```

Decrypts a scope, or only the named secrets, to files. Give exactly one destination:

| Option | Writes |
| --- | --- |
| `--to <dir>` | one file per secret, `<dir>/<NAME>` |
| `--to -` | one value to standard output |
| `--env <file>` | `NAME=value` lines for the `UPPER_CASE` secrets |
| `--env -` | the same lines to standard output |

Files get mode `600`. Inside a git repository, agedrop adds them to `.gitignore`. They hold plaintext, so prefer `exec`
when the program can read its environment.

## rekey

```
agedrop rekey [scope] [--all] [--identity <file>]
```

Encrypts stale secrets again, for the recipients that `agedrop.toml` names now. Run it after you change a group, a scope
or a public key. It needs an owner's identity and does not commit.

| Option | Meaning |
| --- | --- |
| `--all` | every secret, not only the stale ones |

When a key was removed, `rekey` prints `rotate <secret>: …` for each value that key could read. Old commits still hold
those values, so [change them](guides.md#remove-a-machine-or-a-person).

## ls

```
agedrop ls [scope] [--json]
```

Lists secrets, who last changed them and when, and the open requests. It never decrypts. The status is one of:

| Status | Meaning |
| --- | --- |
| `ok` | encrypted to the current recipients |
| `stale` | the recipients have changed since. Run `agedrop rekey` |
| `unknown scope` | the file is in a scope that `agedrop.toml` does not define |

## check

```
agedrop check
agedrop check (--staged | --since <rev>) [--values [--identity <file>]]
```

Without options, it validates the whole repository: `agedrop.toml`, keys, requests, file names, and whether any secret
is stale. It needs no key, so CI can run it.

With `--staged` or `--since`, it looks for plaintext instead: anything unencrypted under `secrets/`, a private key in
any file, or a `.env` file that git does not ignore.

| Option | Meaning |
| --- | --- |
| `--staged` | the files staged for the next commit. The hook from `protect` runs this |
| `--since <rev>` | every file version committed after `<rev>`. The CI workflow runs this |
| `--values` | also look for the actual values your identity can decrypt |
