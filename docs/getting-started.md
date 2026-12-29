# Getting started

You will create a repository for secrets, add one, run a program with it, and let a server read it. You need git and
Node.js 22.12 or newer.

The examples use an owner called `alice`, an app called `myapp` and a server called `web-1`. Use your own names.

## 1. Install

```sh
npm install -g agedrop
agedrop --version
```

`npx agedrop <command>` works too, but the commit hook in step 2 needs `agedrop` on your `PATH`.

## 2. Create the repository

Run this in a new, private git repository, or in the repository you deploy from:

```sh
agedrop init --owner alice          # agedrop.toml, agedrop.lock, and .gitignore lines for .env files
agedrop keygen alice --kind owner   # your key pair
agedrop protect                     # a commit hook that refuses plaintext secrets
```

`keygen` wrote two files:

- `~/.config/agedrop/identity` is your **private key**. It stays on this machine.
- `recipients/alice.pub` is your **public key**. It goes into git.

**Back up the private key now**, in a password manager or on paper. Without it you cannot read your secrets, and
nobody can restore it for you.

## 3. Say where secrets belong

A *scope* is one place that uses secrets, such as an app in one environment. Add one to `agedrop.toml`:

```toml
[scopes."myapp/dev"]
recipients = ["owners"]
```

`owners` is the group that `init` created with you in it. Everything in this scope is encrypted to that group.

## 4. Add a secret

```console
$ agedrop add myapp/dev STRIPE_KEY
value for myapp/dev/STRIPE_KEY:
added secrets/myapp/dev/STRIPE_KEY.age for alice
```

The value is not shown as you type. It is encrypted on your machine, and only the encrypted file reaches the
repository. To replace the value later, run the same command again.

## 5. Use it

```sh
agedrop exec myapp/dev -- npm start
```

`exec` decrypts the scope and starts the command with `STRIPE_KEY` in its environment. agedrop writes nothing to disk.
If a tool insists on a file, write one with `agedrop pull myapp/dev --env .env`.

## 6. Commit

```sh
git add .
git commit -m "chore(secrets): set up agedrop"
git push
```

Then look at what you have:

```console
$ agedrop ls
SECRET                STATUS  CHANGED     BY
myapp/dev/STRIPE_KEY  ok      2026-12-29  alice
```

## 7. Let a server read secrets

Each server gets its own key pair, so you never copy yours. **On the server**, install agedrop and run:

```console
$ agedrop keygen web-1
wrote the identity to /home/deploy/.config/agedrop/identity
not in an agedrop repository; save this as recipients/web-1.pub:
# kind: machine
# added: 2026-12-29
age1yq8l4pk5mrpmvdhp3h40ly7nesr9unugwrlay5sy4yl6rp336gnsq08rk9
```

**On your laptop**, save those last three lines as `recipients/web-1.pub`. They are public, so they need no secret
channel. Then edit `agedrop.toml`: add a group for servers and a scope they can read.

```toml
[recipients]
owners  = ["alice"]
servers = ["web-1"]

[scopes."myapp/dev"]
recipients = ["owners"]

[scopes."myapp/prod"]
recipients = ["owners", "servers"]
```

Add the production value, commit and push:

```sh
agedrop add myapp/prod STRIPE_KEY
git add .
git commit -m "chore(secrets): add web-1 and the production key"
git push
```

**On the server**, clone the repository (read-only access is enough) and start the app:

```sh
agedrop exec myapp/prod -- node server.js
```

The server can read `myapp/prod` and nothing else.

## Next

- [Requests](requests.md): let an AI agent ask for a secret instead of stopping with "owner, please add this key".
- [Guides](guides.md): CI, Docker Compose, systemd, rotation, removing a machine.
- [Concepts](concepts.md): what happens underneath.
