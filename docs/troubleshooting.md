# Troubleshooting

Start with `agedrop check`. It lists every problem in the repository and needs no key.

## Reading

### `no identity: pass --identity <file>, set AGEDROP_IDENTITY, or create …`

This machine has no private key. Create one with [`agedrop keygen`](guides.md#add-a-server), or restore yours from
your backup to `~/.config/agedrop/identity`. In an AI agent's session this is correct: agents
[never hold an identity](agents.md).

### `cannot decrypt with the identity from … no identity matched any of the file's recipients`

There is a key, but the secret is not encrypted to it. Check in this order:

1. Is the machine's name in a group, and that group in the scope, in `agedrop.toml`?
2. Does `recipients/<name>.pub` hold the same key as the `# public key` line in the machine's identity file?
3. Did an owner run `agedrop rekey` after the machine was added, and commit and push?
4. Has the machine pulled that commit?

### `AGEDROP_IDENTITY is set but empty (is the CI secret missing?)`

The CI secret does not exist, or this run may not see it. GitHub does not pass secrets to workflows started by pull
requests from forks.

### The variable is empty in my command

`agedrop exec myapp/prod -- echo $KEY` lets your own shell expand `$KEY` before agedrop runs. Use
`agedrop exec myapp/prod -- sh -c 'echo "$KEY"'`. With Docker Compose, name the variable under `environment`: see
[Docker Compose](guides.md#docker-compose).

### `skipped secrets that cannot be environment variables: …`

`lower.case` secrets are files. Write them out with `agedrop pull <scope> --to <dir>`.

## Writing

### `unknown scope "…"`

The scope is not in `agedrop.toml`. The message lists the ones that are.

### `invalid secret name "…"`

Use `UPPER_CASE` for an environment variable or `lower.case` for a file. Mixed case is not allowed.

### `recipients.<group>: "<name>" has no recipients/<name>.pub`

`agedrop.toml` names someone whose public key is not in the repository. Add the file, or remove the name.

### `removed the trailing newline from …`

Not an error. See [`add`](cli.md#add).

## Committing

### `agedrop pre-commit hook: agedrop is not on PATH`

The hook cannot find agedrop, so it refuses the commit. Install it with `npm install -g agedrop`. If it is installed, the
program that commits, such as a desktop git client, may use a different `PATH` from your terminal.

### `not an ASCII-armored age file: plaintext under secrets/`

Something unencrypted is about to be committed. Unstage it with `git rm --cached <file>` and add the value with
`agedrop add`. If it was committed and pushed before, [change the value](guides.md#change-rotate-a-value).

### `stale: encrypted to another recipient set than scope "…" has now (rekey it)`

A group, a scope or a public key changed. An owner runs `agedrop rekey`, then commits. See
[what "stale" means](concepts.md#the-lock-file-and-what-stale-means).

### `agedrop.lock: "…" has no secrets/….age`

The secret was deleted, but its line in the lock file was not. See [Delete a secret](guides.md#delete-a-secret).

### `agedrop.lock: invalid TOML`

Usually leftover merge markers. See
[Resolve a merge conflict](guides.md#resolve-a-merge-conflict-in-agedroplock).

## Rekeying

### `rekey needs an owner identity`

Rekeying reads every value first, so it needs the key of someone in the `owners` group. Run it where that key is, or
pass it with `--identity`.

### I lost my owner key

Restore it from your backup. Without a backup, another owner can add a new key for you and run `rekey`. If you were the
only owner, a server that can still read its scopes can give you those values with `agedrop pull`, and you start again
with a new repository. Otherwise, issue new values at their sources.

## Still stuck?

[Open an issue](https://github.com/lipelix/agedrop/issues) with the command, the message and `agedrop --version`. Never
paste a value or a private key. For a security problem, follow [SECURITY.md](../SECURITY.md).
