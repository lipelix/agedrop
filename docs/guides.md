# Guides

Short recipes. The names (`alice`, `web-1`, `myapp/prod`) are examples. After every change, commit and push. Servers
see it after their next `git pull`.

- [Add a server](#add-a-server)
- [Use secrets in GitHub Actions](#use-secrets-in-github-actions)
- [Docker Compose](#docker-compose)
- [systemd](#systemd)
- [Import a `.env` file](#import-a-env-file)
- [Change (rotate) a value](#change-rotate-a-value)
- [Remove a machine or a person](#remove-a-machine-or-a-person)
- [Delete a secret](#delete-a-secret)
- [Add a second owner](#add-a-second-owner)
- [Keep plaintext out of git](#keep-plaintext-out-of-git)
- [Resolve a merge conflict in `agedrop.lock`](#resolve-a-merge-conflict-in-agedroplock)

## Add a server

1. On the server, as the user that runs the app: `agedrop keygen web-2`. It prints a public key file.
2. On your machine, save that text as `recipients/web-2.pub`.
3. In `agedrop.toml`, add `web-2` to a group that is in the right scopes.
4. Run `agedrop rekey`. Secrets that existed before are now encrypted to the new server too.
5. Commit and push.

The server needs only read access to the repository. On GitHub, a read-only deploy key is enough.

## Use secrets in GitHub Actions

Make a key for CI and store it as a repository secret. Piped like this, the key is never shown or written to disk:

```sh
agedrop keygen github-actions --kind ci --out - | gh secret set AGEDROP_IDENTITY
```

Give CI a scope of its own in `agedrop.toml`, holding only what it needs:

```toml
[recipients]
owners = ["alice"]
ci     = ["github-actions"]

[scopes."myapp/ci"]
recipients = ["owners", "ci"]
redact = true
```

If you added CI to a scope that already has secrets, run `agedrop rekey`. Then, in the workflow:

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with:
      node-version: 22
  - run: npx --yes agedrop@0.1.0 exec myapp/ci -- ./deploy.sh
    env:
      AGEDROP_IDENTITY: ${{ secrets.AGEDROP_IDENTITY }}
```

`redact = true` matters here: GitHub hides the values of its own secrets in logs, but it does not know yours. The
command also inherits `AGEDROP_IDENTITY`, so run only code you trust in that step.

## Docker Compose

`exec` gives the values to `docker compose`, not to the containers. Name each variable a container needs:

```yaml
services:
  web:
    image: myapp
    environment:
      - DATABASE_URL                         # passed on from agedrop exec
      - SESSION_SECRET=${SESSION_SECRET:?}   # the same, but compose stops when it is missing
```

```sh
agedrop exec myapp/prod -- docker compose up -d
```

Run every later `docker compose up` through `agedrop exec` as well, or the container is recreated without the values.

For certificates and other files, write them out and mount the directory:

```sh
agedrop pull myapp/prod tls.key tls.crt --to ./run
```

## systemd

```ini
[Service]
User=deploy
WorkingDirectory=/srv/myapp
ExecStart=/usr/local/bin/agedrop exec myapp/prod --repo /srv/secrets -- /usr/bin/node server.js
```

Run `agedrop keygen` as the same `User`, so the identity is in that user's `~/.config/agedrop/identity`, or name
another file with `--identity`. Use the full path that `command -v agedrop` prints. agedrop is a Node.js program, so
`node` must be on the unit's `PATH` too. A Node.js installed with nvm is not.

## Import a `.env` file

```sh
while IFS= read -r line; do
  case $line in '' | '#'*) continue ;; esac
  printf '%s' "${line#*=}" | agedrop add myapp/prod "${line%%=*}"
done < .env
```

This handles plain `NAME=value` lines. It keeps quotes as part of the value, so add quoted and multi-line values by
hand. Before you delete the old file, start the app with `agedrop exec myapp/prod -- …` and see that it works.

If the `.env` file was ever committed, its values are in git history. [Rotate them](#change-rotate-a-value).

## Change (rotate) a value

Get the new value from its source, then add it again under the same name:

```sh
agedrop add myapp/prod STRIPE_KEY
```

Commit, push, pull on the server and restart the service. Only then revoke the old value at its source.

## Remove a machine or a person

1. Take the name out of its groups in `agedrop.toml` and delete `recipients/<name>.pub`.
2. Run `agedrop rekey`. It encrypts the affected secrets without the removed key and lists them:

   ```
   rotate myapp/prod/STRIPE_KEY: no longer for web-1 (age1yq8l…)
   ```

3. Commit and push.
4. **Change every value on that list.** The removed key can still open the old files in git history.

`rekey` prints the list only once, so keep it until you are done.

## Delete a secret

There is no command for this. Delete the file, and the line that names it under `[secrets]` in `agedrop.lock`:

```sh
git rm secrets/myapp/prod/STRIPE_KEY.age
# in agedrop.lock, delete the line starting with "myapp/prod/STRIPE_KEY"
agedrop check
```

The old value stays in git history, so revoke it at its source.

## Add a second owner

1. The new owner runs `agedrop keygen bob --kind owner` in a clone, backs up the identity, and pushes
   `recipients/bob.pub`.
2. You add `bob` to `owners` in `agedrop.toml` and run `agedrop rekey`.
3. Commit and push. From now on, either of you can read everything.

Check that the key in `recipients/bob.pub` really is Bob's before you rekey. An owner can read every secret.

## Keep plaintext out of git

- `agedrop protect` installs a commit hook that refuses plaintext under `secrets/`, private keys, and `.env` files that
  git does not ignore. Everyone runs it once per clone, because git does not share hooks.
- `agedrop init --ci github` adds the same check to pull requests, which also catches commits made without the hook.
- `agedrop pull` adds the files it writes to `.gitignore`.
- `agedrop check --staged --values` also looks for your actual values in any file. It needs an identity.

If a value was committed and pushed anyway, [change it](#change-rotate-a-value). Rewriting history does not reach the
copies others already have.

## Resolve a merge conflict in `agedrop.lock`

Two branches that both add secrets can conflict in `agedrop.lock`. Keep the lines from both sides, remove git's
markers, and check:

```sh
agedrop check
```

If both branches changed the *same* secret, git also reports its `.age` file. Take one side whole with
`git checkout --ours` or `--theirs`; an encrypted file cannot be merged. If `check` still calls a secret stale, run
`agedrop rekey`.
