# Concepts

agedrop is a set of rules for keeping encrypted files in a git repository, and a tool that follows them. There is no
agedrop server. Your git host stores the files, and every value is encrypted before it gets there.

## Two keys: recipient and identity

agedrop uses [age](https://age-encryption.org) key pairs. Each person, server and CI system has its own.

| | Recipient | Identity |
| --- | --- | --- |
| What it is | the public key, `age1…` | the private key, `AGE-SECRET-KEY-1…` |
| What it does | encrypts, so it is enough to **write** a secret | decrypts, so it is needed to **read** one |
| Where it is | `recipients/<name>.pub` in the repository | `~/.config/agedrop/identity` on the machine that owns it, or a CI secret |
| Secret? | no | yes, never commit it |

This is why anyone with the repository can add a secret without being able to read any: encrypting needs only the
public keys.

A recipient has a `kind`: `owner` for a person, `machine` for a server, `ci` for a CI system. What a key can read does
not depend on its kind, only on the groups and scopes below.

## Scopes and groups

`agedrop.toml` decides who can read what:

```toml
version = 0

[recipients]                    # groups of names from recipients/
owners  = ["alice"]
servers = ["web-1", "web-2"]
ci      = ["github-actions"]

[scopes."myapp/prod"]           # one place that uses secrets
recipients = ["owners", "servers"]

[scopes."myapp/ci"]
recipients = ["owners", "ci"]
redact = true                   # optional: exec always hides values in output
```

- A **group** is a list of recipients. `owners` must exist and must be in every scope, so that a person can always
  read the secrets and encrypt them again.
- A **scope** is one place that uses secrets, with the groups that can read them. Use one scope per app and
  environment: a key can read either everything in a scope or nothing.
- A scope name is a path, such as `myapp/prod`. `myapp` and `myapp/prod` can both exist, and neither inherits
  recipients or secrets from the other.

An unknown key in `agedrop.toml` is an error, so a typo cannot silently drop someone.

## Secrets

Each secret is one file, `secrets/<scope>/<NAME>.age`. The name decides its type:

| | Env-style | File-style |
| --- | --- | --- |
| Name | `DATABASE_URL`: capitals, digits, `_` | `tls.key`: lowercase, digits, `.`, `_`, `-` |
| Meant for | an environment variable | a certificate, a key file, a binary |
| Newlines at the end | removed when you add it | kept, like every other byte |
| `exec`, `pull --env` | included | skipped |
| `pull --to <dir>` | included | included |

Each file is a plain age file, so the `age` CLI decrypts it without agedrop:

```sh
age -d -i ~/.config/agedrop/identity secrets/myapp/prod/DATABASE_URL.age
```

## The lock file, and what "stale" means

An age file does not say who can read it. So `agedrop.lock` notes, for each secret, which recipients it was encrypted
to. agedrop maintains it. You edit it only to [delete a secret](guides.md#delete-a-secret) or to
[resolve a merge conflict](guides.md#resolve-a-merge-conflict-in-agedroplock).

When you change a group or a scope, the files already in the repository do not change by themselves. A new server
still cannot read them, and a removed one still can. Such a secret is **stale**. `agedrop ls` and `agedrop check`
report it, and `agedrop rekey` fixes it by encrypting the value again to the current recipients. Rekeying needs an
owner's identity, because it has to read the value first.

## Requests

A request is a small file in `requests/` that says "this secret is needed, and here is why". It holds no value, so an
AI agent can commit one. You answer it, and the agent never sees the value. See [Requests](requests.md).

## Who can do what

| | Can read the repository | Can push | Machine or CI identity | Owner identity |
| --- | --- | --- | --- | --- |
| See names, scopes, dates and requests | yes | yes | yes | yes |
| Request, add or replace a secret | no | yes | only with push access | only with push access |
| Read values | no | no | in its scopes | in every scope |
| Rekey after recipients change | no | no | no | with push access |

Two consequences matter:

- **Push access means "can replace".** Someone who can push cannot read a secret, but can overwrite it or swap a
  public key. Protect the default branch, and review changes to `secrets/`, `recipients/` and `agedrop.toml`.
- **Git remembers.** Removing a recipient does not take back what it could already read: old commits still hold the
  old files. Change those values too. `rekey` [lists which ones](guides.md#remove-a-machine-or-a-person).

## Where to keep the repository

- **In a repository of its own**, when several apps or machines share secrets. Point commands at it with
  `--repo <dir>`.
- **In the app's repository**, when the secrets belong to one app. A deploy then brings code and secrets together.

Keep it private either way. Values are encrypted, but names, scopes, reasons and machine names are readable, and
anyone can keep a copy of what was once public.

## What agedrop does not do

- It does not deploy. After a change, the server has to `git pull` and restart the service.
- It does not log reads. Git shows who changed a secret, not who decrypted it.
- It does not protect a value from other programs that run as the same user on a machine holding the identity.
- It does not issue temporary credentials.

More in [SPEC.md § Security notes](../SPEC.md#security-notes).
