# Requests

A request is how a script or an AI agent asks for a secret it does not have. The agent writes a small file that says
what it needs and why, and commits it. You provide the value, and it is encrypted straight to the machines that use
it. The agent never sees it.

```mermaid
sequenceDiagram
    participant A as Agent
    participant G as Git repository
    participant Y as You
    participant S as Server
    A->>G: agedrop request, commit, push
    G-->>Y: notification (optional)
    Y->>G: agedrop fulfil, push
    Note over G: the encrypted value replaces the request
    S->>G: git pull
    S->>S: agedrop exec: decrypt and run
```

## File a request

```sh
agedrop request myapp/prod SESSION_SECRET \
  --reason "Signs login cookies; any random value works" \
  --by "coding agent" \
  --generate "openssl rand -base64 32"
git add requests && git commit -m "chore(secrets): request SESSION_SECRET" && git push
```

This writes `requests/<id>.toml` and prints the id:

```toml
scope = "myapp/prod"
name = "SESSION_SECRET"
reason = "Signs login cookies; any random value works"
requested_by = "coding agent"
created = "2026-12-29T12:29:02Z"
generate = "openssl rand -base64 32"
```

| Field | Required | Meaning |
| --- | --- | --- |
| `scope` | yes | where the secret will be used. It must exist in `agedrop.toml`. The scope decides who can read the value, not the requester |
| `name` | yes | the secret's name, `UPPER_CASE` for an environment variable or `lower.case` for a file |
| `reason` | yes | what you read before you decide. It should say what the value is for and where to get it |
| `requested_by` | yes | who asks. Set it with `--by` or `AGEDROP_REQUESTED_BY`. The default is `<user>@<host>`, so set it if those names should not be in the repository |
| `created` | yes | when, filled in for you |
| `generate` | no | a command that makes a suitable value, see below |

Asking twice is harmless: while a request for the same secret is open, `agedrop request` prints its id and writes
nothing. A request for a secret that already exists asks you to replace its value.

## What `generate` is for

Secrets come from two places:

- **Somebody issues them.** A Stripe key comes from Stripe, a database password from your provider. Only you can
  fetch it, so you paste it.
- **Nobody has them yet.** A key that signs cookies or a token two of your services share only has to be random and in
  the right format. You would have to make one up.

`generate` is for the second kind. The agent wrote the code, so it knows the format: 32 random bytes in base64, or an
EC private key. It must not make the value itself, because then it would know it. So it writes down **the command
that makes one**, and you run it. You need not work out the format, and the agent does not see the result.

The agent only stores the text. Nothing runs until you answer:

```console
$ agedrop fulfil ayvwq2xd
request ayvwq2xd: myapp/prod/SESSION_SECRET
  reason:       Signs login cookies; any random value works
  requested by: coding agent on 2026-12-29T12:29:02.000Z
  readable by:  alice, web-1
  generate:     openssl rand -base64 32
run the generate command above? [y/N] y
agedrop: removed the trailing newline from SESSION_SECRET, as $(…) does
added secrets/myapp/prod/SESSION_SECRET.age and closed requests/ayvwq2xd.toml
committed ab286f6: chore(secrets): fulfil myapp/prod/SESSION_SECRET (request ayvwq2xd)
next: git push
```

- **`y`** runs the command on your machine. What it prints to standard output becomes the value. It is encrypted
  without being shown.
- **Anything else** skips the command and asks you to type or paste a value.
- **`agedrop fulfil <id> --generate`** runs the command without asking, for use in a script.
- If the command fails or prints nothing, nothing is written and the request stays open.

### Read the command first

The command comes from whoever filed the request, and it runs in your shell, with your files and your keys. Treat it
like a script from a stranger. A good one is short, well known and self-contained, like the ones below. Answer `N`
when it downloads something, reads a file, sends anything away, or does more than you can follow. You can always
answer with a value of your own.

### Commands that work well

| Needed | `generate` |
| --- | --- |
| a random token, or a key for signing or encryption | `openssl rand -base64 32` |
| the same, letters and digits only | `openssl rand -hex 32` |
| a UUID | `uuidgen` |
| an EC private key (PEM) | `openssl ecparam -genkey -name prime256v1 -noout` |
| an RSA private key (PEM) | `openssl genrsa 3072` |

Leave `generate` out for a value that somebody else issues, and say in `--reason` where to find it.

For a key pair, only the private key is stored, because only it is printed. Derive the public key where the private
one can be read, for example on the server:

```sh
agedrop exec myapp/prod -- sh -c 'printf "%s\n" "$SIGNING_KEY" | openssl ec -pubout'
```

## Answer a request

**On the command line.** `agedrop requests` lists what is open, and `agedrop fulfil <id>` answers. It needs no private
key. Without a `generate` command it asks for the value and does not show what you type. You can also pipe the value
in, which suits files:

```sh
agedrop fulfil dsftbzsd < downloaded-key.txt
```

`fulfil` makes one commit that adds the encrypted value and deletes the request. It does not push, so run `git push`.

**In the browser.** Open the request at [app.agedrop.dev](web-ui.md) and enter the value. The page shows the `generate`
command as *Suggested command* but never runs it, since a web page cannot run a shell command. Run it yourself and
paste the result, or press **Generate** for 32 random bytes in base64url. That button ignores the suggested command, so
use it only when any random string will do.

**To decline**, delete the request file, commit and push:

```sh
git rm requests/dsftbzsd.toml
git commit -m "chore(secrets): decline request dsftbzsd" && git push
```

## Hear about new requests

`agedrop init --ci github` adds a workflow that notifies you on your phone or in chat, with a link to the answer form.
See [Notifications](notifications.md).

## Tell your agent

[Requesting secrets from an agent](agents.md) has the rules for an agent and a text to paste into its instructions.
