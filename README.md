# agedrop

Secrets as [age](https://age-encryption.org) files in git. Anyone with the public keys can add a secret, only
holders of a private key can read one, and an AI agent can ask for a secret without ever seeing its value.

- **No backend.** The git repository is the only storage. History, backup and change audit come from git.
- **Writes need public keys only.** Add or replace a secret from a laptop, CI or a phone without any private key.
- **Agents ask, humans answer.** An agent commits a request. You fulfill it, and the value is encrypted straight to
  the machines that use it. The agent never receives it.
- **No lock-in.** Each secret is its own armored age file, and every file decrypts with the stock `age` CLI.

**[Documentation](https://doc.agedrop.dev)** · [Getting started](https://doc.agedrop.dev/getting-started) ·
[Commands](https://doc.agedrop.dev/cli) · [Web UI](https://app.agedrop.dev)

Status: **v0.1, format draft v0.** The format is in [SPEC.md](SPEC.md). Breaking changes are possible until v1.

## How it works

1. Every person, server and CI system has a key pair. Public keys are in the repository. Each private key stays on
   its own machine.
2. `agedrop.toml` says which keys can read which *scope*. A scope is one place that uses secrets, such as
   `myapp/prod`.
3. Adding a secret encrypts it to the public keys of its scope and saves it as `secrets/myapp/prod/STRIPE_KEY.age`. You
   commit and push it like any other file.
4. The server pulls the repository and starts the app with `agedrop exec`. That decrypts the scope with the server's
   own key and passes the values to the app as environment variables.

[Concepts](https://doc.agedrop.dev/concepts) explains each part.

## Quickstart

You need Node.js 22.12 or newer and git. Run this in a new private git repository, or in the one you deploy from.

```sh
npm install -g agedrop
agedrop init --owner alice          # agedrop.toml, agedrop.lock and .gitignore lines for .env files
agedrop keygen alice --kind owner   # your private key in ~/.config/agedrop/identity, and recipients/alice.pub
agedrop protect                     # a commit hook that refuses plaintext secrets and private keys
```

Back up `~/.config/agedrop/identity` now, in a password manager or on paper. Without it you cannot read your secrets.

Add a scope to `agedrop.toml`:

```toml
[scopes."myapp/dev"]
recipients = ["owners"]
```

Then add a secret and use it:

```sh
agedrop add myapp/dev STRIPE_KEY       # asks for the value without showing it
agedrop exec myapp/dev -- npm start    # runs the command with STRIPE_KEY in its environment
agedrop ls                             # lists secrets, who changed them last, and whether they need a rekey
git add . && git commit -m "chore(secrets): add STRIPE_KEY" && git push
```

[Getting started](https://doc.agedrop.dev/getting-started) goes on to a server that reads its own secrets.
[Guides](https://doc.agedrop.dev/guides) cover GitHub Actions, Docker Compose, systemd, rotation, and importing a
`.env` file.

Without agedrop, the stock `age` CLI reads the same file:

```sh
age -d -i ~/.config/agedrop/identity secrets/myapp/dev/STRIPE_KEY.age
```

## Requests from an agent

An AI agent that needs a secret files a request, a small file that says what is needed and why. It holds no value:

```sh
agedrop request myapp/dev SESSION_SECRET \
  --reason "Signs login cookies; any random value works" \
  --generate "openssl rand -base64 32"
git add requests && git commit -m "chore(secrets): request SESSION_SECRET" && git push
```

You answer it with `agedrop fulfill <id>` or in the web UI. The value is encrypted straight to the machines that use it,
and the agent never sees it.

**What is `--generate`?** Some secrets already exist somewhere, like an API key from a provider. You paste those. Others
only have to be random and in the right format, like this cookie-signing key. For these, the agent can suggest the
command that makes one. It does not run it, because it would then know the value. `agedrop fulfill` shows you the
command and asks; if you say yes, it runs on your machine and the output is encrypted without being shown. Leave `--generate` out
when the value comes from somebody else.

- [Requests](https://doc.agedrop.dev/requests) has every field, and which commands are safe to accept.
- [For AI agents](https://doc.agedrop.dev/agents) has a text to paste into your agent's instructions.
- [Notifications](https://doc.agedrop.dev/notifications) tell you about new requests through ntfy, a webhook or Web
  Push. Set them up with `agedrop init --ci github`.

When an agent runs commands that have the values, keep them out of what it reads back:

```sh
agedrop exec myapp/dev --redact -- npm test   # prints [REDACTED:SESSION_SECRET] instead of the value
```

`redact = true` under the scope in `agedrop.toml` makes that the default and refuses `--no-redact`.

## Web UI

[app.agedrop.dev](https://app.agedrop.dev) is a static page: no agedrop server, and no third-party code. Paste a
fine-grained GitHub token limited to your secrets repository, then list secrets, add them and answer requests from a
phone. See [Web UI](https://doc.agedrop.dev/web-ui). Reading a value there needs an owner's key, unlocked with a
passkey ([Owner passkey](https://doc.agedrop.dev/owner-passkey)).

## Commands

| Command                                    | Needs a private key | What it does                                                |
| ------------------------------------------ | ------------------- | ----------------------------------------------------------- |
| `init --owner <name> [--ci github]`        | no                  | creates `agedrop.toml`, `agedrop.lock` and the CI workflows  |
| `keygen <name> [--kind …]`                 | no                  | creates an identity on this host and its `recipients/<name>.pub` |
| `add <scope> <NAME>`                       | no                  | encrypts a value from stdin to the scope's recipients       |
| `request <scope> <NAME> --reason …`        | no                  | files a request for a secret                                |
| `requests [scope]`                         | no                  | lists open requests                                         |
| `fulfill <id>`                             | no                  | encrypts the value and closes the request in one commit     |
| `notify [id…]`                             | no                  | tells a human about new requests                            |
| `ls [scope]`                               | no                  | lists secrets, last change, stale encryption, open requests |
| `check`                                    | no                  | validates layout, names and lock fingerprints (for CI)      |
| `check --staged \| --since <rev>`          | no                  | refuses plaintext secrets and private keys in a commit      |
| `protect`                                  | no                  | installs a pre-commit hook that runs `check --staged`       |
| `pull <scope> --to <dir> \| --env <file>`  | yes (host)          | decrypts a scope to files or an env file                    |
| `exec <scope> [--redact] -- <cmd>`         | yes (host)          | runs a command with the scope's values in its environment, optionally masked in its output |
| `rekey [scope]`                            | yes (owner)         | re-encrypts stale secrets to the current recipients         |

Every option is in the [command reference](https://doc.agedrop.dev/cli) and in `agedrop <command> --help`.

## Threat model in brief

- **Plaintext never enters the repository.** The CLI and the web UI encrypt locally. A value decrypted to a file
  can still be committed by mistake: `agedrop protect` and the CI workflow from `init --ci github` refuse
  plaintext under `secrets/`, private keys and unignored `.env` files, and `pull` adds what it writes to
  `.gitignore`. They guard against mistakes; `--no-verify` skips the hook, though not the CI check.
- **A push can replace a secret, not read it.** Anyone with push access can overwrite a secret or a
  `recipients/*.pub` file. Protect `secrets/` and `recipients/` with branch protection or pull requests, and sign
  commits. `agedrop ls` shows who changed each secret last.
- **Removing a recipient does not revoke history.** Old commits stay readable with the removed key. Rotate the
  values that key could read; `rekey` lists them.
- **Requests are untrusted input.** A request's reason is a claim, and its `generate` command was written by the
  requester. `fulfill` runs it only after you confirm, so
  [read it first](https://doc.agedrop.dev/requests#read-the-command-first).
- **Redaction is hygiene, not isolation.** `exec --redact` keeps values out of a command's output; the command still
  has them and can send them elsewhere.
- **Not in scope:** protecting a secret from processes that run as the same OS user on a machine that holds its
  identity, read audit, and dynamic or short-lived credentials.

The full list is in [SPEC.md § Security notes](SPEC.md#security-notes). To report a vulnerability, see
[SECURITY.md](SECURITY.md).

## Compared with

|                                     | agedrop                 | SOPS + age                | dotenvx                   | Phase / Infisical          |
| ----------------------------------- | ----------------------- | ------------------------- | ------------------------- | -------------------------- |
| Storage                             | age files in git        | encrypted files in git    | encrypted `.env` in git   | their server (cloud or self-hosted) |
| Add a value without a private key   | yes                     | no (needs the data key)   | yes                       | yes, with an account       |
| Read without the tool               | stock `age`             | needs `sops`              | needs `dotenvx`           | no                         |
| Private keys                        | one per recipient       | one per recipient         | one per environment, shared | on their server          |
| Remove a person or machine          | drop the recipient, `rekey` lists what to rotate | drop the recipient, `updatekeys`, rotate | new key pair for everyone, or their hosted Armor | in the server       |
| Binary values (keys, certificates)  | yes                     | yes                       | no (`.env` values)        | yes                        |
| Web UI                              | static page, no backend | no                        | hosted Armor (paid)       | yes, with a server         |
| Agent asks for a secret it lacks    | request, value never shown | no                     | no                        | via their server           |
| Agent runs with secrets             | `exec --redact` masks output | `exec-env`           | `run --redact` masks output; approvals in Armor | via their server |
| Server to run or pay for            | none                    | none                      | none (Armor is optional)  | yes                        |

Phase and Infisical do more: access policies, read audit, dynamic secrets, integrations. Choose them when you need
those and can run or pay for a server. dotenvx is the closest relative and much further along: SDKs for several
languages, OS keychain storage and a pre-commit guard; its hosted Armor adds approvals and read
audit. Why agedrop exists is in [docs/decisions.md](docs/decisions.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
