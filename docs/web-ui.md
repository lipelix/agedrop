# Web UI

[app.agedrop.dev](https://app.agedrop.dev) adds secrets and answers requests from any browser, including a phone. It is
a static page. It talks only to the GitHub API, encrypts in your browser, and commits the result to your repository. It
works with GitHub repositories only.

## Sign in

The page needs a GitHub **fine-grained personal access token** for your secrets repository:

1. Enter the repository as `owner/name`.
2. Follow **Create a token on GitHub**. The name, the permission (*Contents: read and write*) and an expiry are
   filled in.
3. Under *Repository access*, pick **Only select repositories** and choose your secrets repository. GitHub starts on
   *All repositories*, which would give the token far more than it needs.
4. Create the token, copy it, and paste it into the page.

The token stays in your browser and is sent only to GitHub. It is forgotten when you close the tab, unless you tick
**Remember on this device**. Anyone who has it can replace secrets, though not read them, so do not tick that on a
shared computer.

To work with more repositories, tap the repository name in the top bar.

## Add or replace a secret

Open **Add**, choose a scope, enter a name and a value, and press **Encrypt and commit**. `UPPER_CASE` names are for
environment variables, `lower.case` names for files. You can pick a file from the device for those.

**Generate** fills in 32 random bytes as base64url text, for a secret that only has to be random.

## Answer a request

**Requests** lists what is open. A [notification](notifications.md) links straight to one. The form shows who asks, for
what, and why. Enter the value and press **Encrypt, commit and close request**.

When the request has a `generate` command, the form shows it as *Suggested command*. The page never runs it. Read it,
run it on a machine you trust and paste the output. See [What `generate` is for](requests.md#what-generate-is-for).

## Read a value

Writing needs no private key, but reading does. An owner can unlock the page with Face ID, Touch ID or a device PIN.
Set that up once on the **Owner** page: see [Owner passkey](owner-passkey.md).

## What needs the command line

Creating the repository, editing `agedrop.toml`, `rekey`, and deleting a secret or a request.
