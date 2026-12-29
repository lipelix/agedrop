# Decisions

## 2026-11-09 — Why agedrop exists

**Context.** A home server held its secrets in about ten scattered `.env` files and secret directories, with no backup.
Keys were copied by hand between machines. Automated agent sessions stalled on manual "owner, add this secret" steps.

**Options considered.**

| Option | Cost | Why not (alone) |
|---|---|---|
| Infisical Cloud Free | $0 | 5 identities total, counting humans and machines. No secret versioning or rotation on Free. Pro is $20 per identity per month. |
| Infisical / Phase self-hosted (e.g. Hetzner VPS) | VPS | Another server to patch and back up. Has its own bootstrap secrets. Services can't start when it is down. |
| Phase Cloud Free | $0 | 5 users or service accounts, 3 apps, 24 h audit log. |
| SOPS + age | $0 | Adding a value needs the data key, so a private key. No UX for requests. |
| dotenvx | $0 | Public-key-only writes for `.env`, but no web UI and no request flow. |

Pricing is from infisical.com/pricing and phase.dev/pricing, read 2026-11-09.

**Decision.** Build agedrop: age files in git, writes need public keys only, a static web UI, and a request flow for agents.
Phase and Infisical already ship agent features (Phase Agents Relay, Infisical Agent Vault). agedrop differs in three ways:
no backend, an open file format, and an agent never receives the value.

## 2026-11-09 — Where the code lives

- **`lipelix/agedrop`** (this repo): spec, CLI, static web UI, adapters. MIT. Trust in a security tool's core rests
  on a named maintainer with history.
- **`liplab-tech/*`**: optional paid hosted pieces, added later. They use the core as a normal dependency, with no private hooks in it.
- Package names, install URLs and docs do not depend on the GitHub owner (`agedrop.dev`, unscoped npm `agedrop`),
  so the core can move to an org later without breaking users.

## 2026-11-09 — Monetization (later, after open-source validation)

Free and open source: everything that works without a server. Paid: only what genuinely needs one.
- Hosted relay for requests: notifications and mobile approval. It only ever sees ciphertext.
- Teams: one-click offboarding (rekey plus a rotation checklist), approval policies, SSO.
- Delivery audit and a rotation scheduler. Rotation itself runs in the customer's CI.

Sell through a merchant of record, which handles EU VAT. Keep paid code out of this repo, with no `ee/` directory.
Before any paid feature: check trademarks (EUIPO/USPTO).

## 2026-11-14 — No pricing for now: free, open-source core only

The monetization plan from 2026-11-09 is shelved. agedrop stays a free, MIT-licensed core with no paid plans, and
the landing page shows no prices or planned paid tiers (the proposed Relay and Teams tiers are gone from it). Hosted
extras such as a relay or team features are not planned. If that changes, it gets a new entry here, and the
trademark check above still applies first.

## 2026-11-14 — Implementation language: TypeScript with typage

**Decision.** One TypeScript implementation of the format, shared by the CLI and the static web UI, built on
[`age-encryption`](https://github.com/FiloSottile/typage) (typage, by age's author). Every secret file must still
decrypt with the Go `age` CLI, and files written by `age` must decrypt with the library; compatibility tests run
against a real `age` binary in CI to guard both directions.

**Why.** The web UI has to encrypt (and, for owners, decrypt) in the browser with no backend, so a browser
implementation is needed anyway. Go would give the CLI a single static binary but would mean a second
implementation of the format for the browser, and two implementations drift.

**Details.**
- Node 22.12 or newer, ESM only, strict TypeScript. TypeScript stays on 6.0 until typescript-eslint supports 7.
- The format core (`src/`, exported as `agedrop`) does no I/O, so it runs unchanged in the browser.
  Filesystem helpers live in `agedrop/node`.
- TOML is parsed with `smol-toml` (small, no dependencies, TOML 1.0, works in the browser).
- `agedrop.toml` rejects unknown keys: a typo such as `recipient = [...]` must fail, not encrypt to fewer people.
- The lock fingerprint hashes age recipient strings, not names, so replacing a machine's key flags its secrets
  for rekey while renaming a recipient does not.

## 2026-11-14 — CLI shape

**Decision.** The CLI (`agedrop`, `src/cli/`) has no dependencies beyond the format library: arguments are
parsed with `node:util` `parseArgs`. Details in SPEC.md § Operations.

- **Values come from stdin as exact bytes**, never from arguments (they would land in shell history and `ps`).
  From a terminal, `add` reads one line without echo. A trailing newline from `echo` is kept, with a warning,
  because the spec stores exact bytes.
- **Identity order:** `--identity <file>`, then `AGEDROP_IDENTITY` (the key itself, as CI secrets hold values,
  not paths), then `~/.config/agedrop/identity`. An empty `AGEDROP_IDENTITY` is an error, not "unset":
  GitHub Actions expands a missing secret to an empty string.
- **Output discipline:** values and identities go to stdout only when the destination is `-`. Messages go
  to stderr, so `pull --to -` and `keygen --out -` can be piped.
- **`exec` and `pull --env` only carry env-style names** (`FOO_BAR`). File-style values (keys, certificates)
  are skipped with a note; `pull --to <dir>` writes them.
- **`pull` and `exec` read only `secrets/<scope>/`, not nested scopes**, so `mini` never hands `mini/hq`'s
  values to a process that asked for `mini`.
- **`check` never decrypts**, so it can gate pull requests in CI without an identity.
- **Error messages never echo key material:** a private key pasted into `recipients/*.pub` is reported without its value.

## 2026-11-14 — Requests, fulfil and rekey

**Decision.** Details in SPEC.md § Operations; the guide for agent authors is `docs/agents.md`.

- **`agedrop.lock` keeps each recipient set's keys** (`[sets]`, fingerprint → name = key), not only the
  fingerprint. Without it `rekey` cannot tell which keys could read a file before, and so cannot list the
  secrets to rotate once a `.pub` file is gone. The keys are public anyway. Writers drop unused sets.
- **`request` is idempotent per secret** (an open request for the same scope and name is reused) and does not
  commit: agents commit and push their own work. It takes no value and reads no stdin.
- **`fulfil` commits exactly its paths** (`git commit --only`), so unrelated staged changes never ride along
  with a secret, and it does not push: pushing stays a human decision.
- **The `generate` hint is untrusted.** It comes from whoever filed the request. `fulfil` shows it and runs it
  only after a "y" at a terminal or with `--generate`, and never prints its output.
- **`rekey` re-encrypts only stale secrets by default** (`--all` for every one), so a routine run gives a
  small diff. It refuses identities outside the `owners` group even when they could decrypt, because rekeying
  is the owner's call. It does not commit, so the owner reviews the diff first.
- **A secret whose previous recipients are unknown is listed for rotation**: when in doubt, rotate.

## 2026-11-14 — Web UI: a pasted fine-grained token, no token-exchange Worker

**Context.** The static web UI (`web/`) has to read and commit to the repository through the GitHub API. GitHub's
OAuth web flow ends in a token exchange that needs the client secret and is not CORS-enabled, so a page alone
cannot finish it. SPEC.md open question 2 listed two ways out.

| Option | For | Against |
|---|---|---|
| Fine-grained PAT pasted into the page | nothing to run or deploy; the token is limited to one repository and *Contents*, with an expiry | made by hand on github.com; lives in the browser's storage |
| Stateless Cloudflare Worker for the OAuth exchange | one-tap "Sign in with GitHub" | a server after all, an OAuth app and its client secret to keep, and the Worker sees every user token; classic OAuth app tokens cannot be limited to one repository |

**Decision.** The pasted token. "No backend" is the point of agedrop, and the narrower token is the safer
one. The sign-in form links to GitHub's token page with the name and permission filled in.

**Details.**
- `sessionStorage` by default, `localStorage` only with "Remember on this device".
- The app is served from its own origin, `app.agedrop.dev`, so nothing on the landing page shares its storage.
  It loads no third-party code (no web fonts or analytics), and its CSP allows `connect-src https://api.github.com` only.
- Commits go through GraphQL `createCommitOnBranch` with `expectedHeadOid`: one atomic commit per action (the
  secret, `agedrop.lock` and the deleted request together), and a concurrent push fails the write instead of
  being overwritten.
- Reads use REST (ref, recursive tree, blobs, and the last commit per secret), which keeps the test double for
  GitHub small.
- The request's `generate` hint is shown, never run: a browser cannot run a shell command, and the hint is
  untrusted. A "Generate" button makes a random value in the browser instead.

## 2026-11-14 — Web UI hosting and its tests

- **Cloudflare Pages, direct upload from CI.** `.github/workflows/deploy-web.yml` builds `web/` and runs
  `wrangler pages deploy` to the project `agedrop-app` on every push to `main` that touches the app.
  Cloudflare never builds the repository, so it needs no access to it. The project, the `app.agedrop.dev`
  domain and DNS record, and the repository's `CLOUDFLARE_API_TOKEN` secret and `CLOUDFLARE_ACCOUNT_ID`
  variable are OpenTofu in `infra/` (state encrypted in an S3-compatible bucket), applied by the owner with
  a token from the personal Cloudflare account. CI's token can edit Pages and nothing else.
- **The browser tests** (WebKit as an iPhone 15, and Chromium) install the browsers with
  `playwright install --with-deps` instead of running in a Playwright container. GitHub is replaced by an in-memory
  double (`test/fake-github.ts`), and each test records every request the page sends to any host.
- **Checked once against the real API (2026-11-14):** a throwaway branch with throwaway keys, fulfilled from
  the built page in WebKit and Chromium with a real token. Each fulfil was one commit (lock modified, request
  removed, secret added), the stock `age` decrypted it with the host key, and GitHub marked the commit
  *Verified*: `createCommitOnBranch` commits are signed by GitHub, which helps the "signed commits" advice.

## 2026-11-14 — Owner passkey: an X25519 key wrapped by a passkey, set up in the browser

**Context.** An owner should read a value from a phone after Face ID, with no backend. typage can encrypt
straight to a passkey (`WebAuthnRecipient`, WebAuthn PRF), but such a file needs that passkey: the stock `age`
CLI cannot read it without a plugin.

| Option | For | Against |
|---|---|---|
| Passkey as a recipient of every secret | one less file | secrets stop decrypting with stock `age`; adding a secret would need the passkey, breaking "writes need public keys only" |
| X25519 owner key, wrapped by the passkey in `recipients/<name>.identity.age` | secrets stay plain X25519 age files; writes stay public-key only; an offline backup of the key reads everything | one more file, and the backup is a private key to keep safe |
| Passphrase (scrypt) wrapping | works in every browser | a typed secret on a phone, and guessable offline from the public repository |

**Decision.** The wrapped X25519 key. The passkey only ever protects the owner key; every secret is still
encrypted to the owner's `age1…` recipient and decrypts with `age -d -i <backup>`.

**Details.**
- **PRF on iPhone Safari** (checked 2026-11-14 from WebKit and vendor reports, not on a device): Safari supports
  PRF for iCloud Keychain passkeys from iOS 18 and macOS 15, with a data-loss bug in iOS 18.0–18.3 fixed in 18.4.
  Third-party password managers and the cross-device (QR) flow may not support it. So no passphrase fallback:
  the **backup is the fallback**, and the page unlocks with a pasted backup too. Reports also warn against PRF
  as the only key to data; the mandatory backup covers that.
- **The setup runs in the browser**, because passkeys exist only there. There is no `agedrop owner init` CLI
  command; `keygen --kind owner` still makes a file-based owner key, and the web UI can wrap it.
- **Each passkey ceremony is its own tap** (create, then wrap): Safari allows one WebAuthn call per user gesture.
- **Discoverable passkeys, no stored credential ID.** typage's `AGE-PLUGIN-FIDO2PRF-1…` string is not kept: the
  browser lists the passkeys for `app.agedrop.dev`, and the page checks the unwrapped key against `<name>.pub`.
- **The relying party is the app's host name**, so the landing page on `agedrop.dev` cannot use the passkey.
- **One passkey per owner file.** Setting up again replaces it; passkeys synced through iCloud Keychain or
  Google Password Manager cover several devices of one person.
- **The page keeps the key in memory for 5 minutes** and a shown value for 30 seconds; nothing goes to storage.
- **Tests**: a fake PRF authenticator (`test/fake-passkey.ts`) runs the flow in Node, WebKit and Chromium, and
  Chromium's CDP virtual authenticator (`hasPrf`) runs it with real WebAuthn. A real iPhone is still to be
  checked by hand once the app is deployed.

## 2026-11-14 — Request notifications: a CLI command, run by a generated workflow

**Context.** A human should learn about a new request without a backend (SPEC open question 3). The targets are
ntfy (phone, no account), a generic webhook, and Web Push for apps like HQ that already have subscriptions.

| Option | For | Against |
|---|---|---|
| A reusable workflow or composite action in this repository (`uses: lipelix/agedrop/…@v0`) | one line in the user's repository | does not work while this repository is private; Web Push in YAML and shell is not testable; a moving tag runs new code with the user's secrets |
| `agedrop notify`, and `init --ci github` writes a workflow that runs it | one implementation, tested with the rest of the CLI; runs in any CI and by hand; the version is pinned in the file | the workflow is a copy, so upgrading means editing one version number |
| A GitHub App or a Worker that watches pushes | no CI minutes | a backend |

**Decision.** `agedrop notify` plus a generated workflow. The workflow pins `agedrop@<version>` of the CLI that
wrote it, needs only `contents: read`, passes `github.event.before` through an environment variable (not into
the script), and runs only on the default branch, where the web UI looks for requests.

**Details.**
- **Which requests.** `--since <rev>` lists the request files added between the push's previous commit and `HEAD`
  with `git diff --diff-filter=A`, so each request is announced once, also when a push has several commits. The
  checkout fetches the whole history so the previous commit is there.
- **No dependency for Web Push.** RFC 8291 (aes128gcm) and the VAPID JWT (RFC 8292) are about 150 lines on
  `node:crypto`. Tests decrypt the result with `http_ece`, the decryptor the `web-push` library uses, and verify
  the JWT. Payloads are one 4096-byte record.
- **ntfy's JSON publishing** (`POST` to the server with `topic` in the body) instead of headers: the title and the
  reason can be any Unicode, which HTTP headers cannot carry as is.
- **Errors never show a target's URL.** An ntfy topic on ntfy.sh is its only secret, and a webhook URL often holds a
  token, so failures name the target kind and the HTTP status only.
- **The link carries the repository** (`#/requests/<id>?repo=<owner/name>`): the web UI fills it in at sign-in, and
  says so when it is signed in to another repository instead of reporting a missing request.
- **Checked live (2026-11-14):** a throwaway orphan branch of this repository held a repository made with
  `agedrop init --owner owner --ci github` and the generated workflow, changed only to run on a
  self-hosted runner, on that branch, from the packed CLI (`npm pack`, as npm is not published yet) and with a
  random ntfy.sh topic. Pushing a request made with `agedrop request` gave an ntfy.sh message with the title,
  reason, requester and fulfil link **11 seconds** after the push (job: 12 s). The branch was deleted afterwards.

## 2026-11-14 — Release v0.1: npm with provenance from a signed tag

**Context.** v0.1 should be a package people can trust: built in CI, traceable to a commit, and released by
the maintainer on purpose.

**Decision.**
- **A pushed signed tag `v<version>` releases.** `.github/workflows/release.yml` refuses a lightweight tag, a tag
  whose signature GitHub does not verify, a tag that does not match `package.json`, and a version with no
  `CHANGELOG.md` section. Signing stays on the maintainer's machine; CI holds no signing key.
- **npm provenance (Sigstore) on a GitHub-hosted runner.** npm generates provenance only on cloud-hosted runners
  and only for public source repositories, so the release job always runs on a GitHub-hosted runner and ignores
  `RUNNER_LABELS`, and the first release has to wait for the repository to be public.
- **`NPM_TOKEN` for the first publish, trusted publishing after.** A trusted publisher is configured on an existing
  package, so 0.1.0 goes out with a granular token. Afterwards a trusted publisher for `release.yml` replaces the
  token (npm 11.5.1 or newer, which the job installs, uses OIDC when no token is set).
  Since 0.1.0 the trusted publisher is set up and the token is gone.
- **The job checks the published package** with `npx agedrop@<version> init` in an empty directory, the same
  check as the release's "done when". It retries for up to 10 minutes with `--prefer-online`: for 0.1.0, two
  minutes were not enough for the new package to show up.
- **Vulnerability reports go through GitHub private vulnerability reporting**, not an e-mail address: it needs no
  mail setup on agedrop.dev and keeps the report next to the advisory and the fix.
- **The package ships `dist/` without source maps.** The maps point at `src/`, which is not in the package.

## 2026-11-14 — Landing page hosting on agedrop.dev

**Context.** The landing page in `site/` had no host. The app already has its own Pages project and origin,
`app.agedrop.dev`, so nothing on the landing page shares its storage or its passkeys.

**Decision.**
- **A second Pages project, `agedrop-site`, on the apex**, uploaded directly from CI like the app:
  `.github/workflows/deploy-site.yml` copies `site/` without `site/.hallmark/` (design notes, not part of the page)
  and runs `wrangler pages deploy` on every push to `main` that touches `site/`. It reuses the app's
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`: the token can edit any Pages project in the account and
  nothing else, so a second token would add no isolation.
- **`www.agedrop.dev` is a 301 to the apex** with a Single Redirect rule (the zone's
  `http_request_dynamic_redirect` entrypoint, as in lipelix/zmrdly), keeping path and query. Applying `infra/`
  therefore also needs *Zone · Single Redirect · Edit* on its token.
- **Its own CSP in `site/_headers`.** The page loads Google Fonts (`style-src` fonts.googleapis.com, `font-src`
  fonts.gstatic.com) and runs one inline script that sets the theme before first paint. That script is allowed by
  its SHA-256 hash, not `'unsafe-inline'`, and `test/site.test.ts` fails when the script changes without the hash.
  The `pages.dev` hosts send `X-Robots-Tag: noindex`, so only agedrop.dev is indexed.
- **The page links to `https://app.agedrop.dev`** (the web UI item and the footer). Both go live with the same
  `tofu apply`.

## 2026-11-14 — Recipient type from the bech32 prefix, not a string prefix

**Context.** `isAgeRecipient` rejected anything starting with `age1tag` to keep tag recipients out. About one in
32768 random X25519 keys has data starting with `tag` (`age1tag…`), so a valid key was refused as "not a valid age
recipient". A throwaway key in a test broke CI that way once.

**Decision.**
- **The recipient type is the bech32 human-readable part**, everything before the last `1`, and only `age`
  (X25519) and `age1pq` (post-quantum) are allowed. The data charset has no `1`, so the split is exact. It keeps
  out `age1tag1…` and `age1tagpq1…` (both of which typage accepts, so the check has to stay ours) and plugin
  recipients, and a new recipient type typage learns later stays out until `SPEC.md` allows it.
- **Tests build valid tag recipients** (`throwawayTagRecipients` in `test/helpers.ts`, with `@scure/base`, which
  typage itself uses for bech32) and assert typage accepts them, so the rejection is shown to be ours.


## 2026-11-14 — The Cloudflare side is applied once from a laptop, by a script

**Context.** `infra/` (both Pages projects, the domains and DNS, the www redirect, and the repository's
deploy secret and variable) needs two Cloudflare API tokens, which only the dashboard can create, and a
Terraform Cloud login, which needs a browser. A headless server has neither, so the deploys stopped at
`Missing required secret: CLOUDFLARE_API_TOKEN`.

**Decision.** The owner runs `infra/bootstrap.sh` in an interactive session on a laptop. It does
everything else itself:
- runs `tofu login` and creates the `lipelix/agedrop` workspace with local execution;
- takes the GitHub token from `gh auth token`, so there is no PAT to create;
- asks for the two Cloudflare tokens with hidden input, checks them against the API (zone, account, Pages),
  and asks the owner to confirm the account is the personal one;
- shows `tofu plan` and applies only after a "y" (deletions need "apply anyway");
- runs both deploy workflows, then checks app.agedrop.dev (and its CSP), agedrop.dev and the www redirect.

Tokens go to tofu as `TF_VAR_*` environment variables and are never written to disk; the plan file, which holds
them, lives in a temporary directory that the script removes. `--check` does all of this read-only and stops
before applying.

## 2026-11-15 — Owner passkey checked on a real iPhone: PRF works, no passphrase wrapping

**Context.** The owner passkey flow had only run against a fake PRF authenticator and Chromium's virtual
authenticator. The open question from the 2026-11-14 owner passkey entry was whether Safari on a real iPhone
derives PRF keys from an iCloud Keychain passkey, and if not, whether to add passphrase (scrypt) wrapping.

**Check.** iPhone, iOS 27, Safari, passkey in iCloud Keychain, against the deployed
`app.agedrop.dev` and a throwaway private repository with one secret encrypted to a file-based owner key.
- Sign-in with a fine-grained token, then **Owner → Set up a passkey** for a new owner: create the passkey and
  lock the key, one Face ID each. The backup was shown once, and the commit added `recipients/<name>.pub` and
  `recipients/<name>.identity.age` (an `age-encryption.org/fido2prf` stanza).
- On a laptop, the new owner was added to `owners` and `agedrop rekey` ran with the file-based owner key.
- **Lock**, then **Show**: one Face ID, and the value appeared, byte for byte the one that was added.
- `age -d -i backup.txt secrets/<scope>/<NAME>.age` with the stock `age` CLI gave the same value.

**Decision.** PRF works with iCloud Keychain passkeys on the iPhone, so **no passphrase (scrypt) wrapping**. The
backup stays the fallback for browsers or password managers without PRF.

**Found on the way** (separate issues): Safari offers to save the sign-in token as a password with no username,
and a repository without `agedrop.toml` also shows "defines no scopes yet".

## 2026-11-15 — A saved sign-in token is named after its repository

**Context.** On the iPhone check, Safari on iOS and macOS offered **Save password** after sign-in. The token
field had `autocomplete="off"`, which Safari ignores for password fields, and the form had no username field,
so the Keychain entry got an empty username or whatever Safari suggested (an email address). The next
sign-in offered that entry for the token field, whichever repository was typed.

**Options.** Prevent saving (a text field with masking, so Safari does not see a password), or keep saving and
label the entry.

**Decision.** Keep saving, labelled. The repository field gets `autocomplete="username"` and the token field
`autocomplete="current-password"`. The entry is then named `owner/name`, one per repository, and filling it
fills both fields, so it signs in to the repository the token was made for. The repository field already
holds the right value, so there is no hidden username field. Preventing saving would fight the browser
(masked text fields are fragile, and Safari's heuristics change), push users to paste tokens from notes, and
lose the Keychain's own protection. Saving stays the user's choice in the browser's prompt; a fine-grained
token is scoped to one repository and expires, and the page still keeps it only in `sessionStorage` unless
"Remember on this device" is ticked.

## 2026-11-15 — A repository without agedrop.toml is "not set up", said once

**Context.** Signed in to a repository without `agedrop.toml`, the inventory listed the problem
`agedrop.toml: missing` and, under it, "agedrop.toml defines no scopes yet.", which is wrong when there is no file.

**Decision.** The snapshot keeps `agedrop.toml: missing` in its problems, as `agedrop check` reports it, so writes
stay blocked for the same reason, and gains `configMissing`. The pages show that case once, as a notice that names
the repository and branch and says to run `agedrop init --owner <name>` there, and drop both the problem line and
the "no scopes" line. A wrong repository or branch looks the same as one not set up yet, so the notice names both.

## 2026-11-15 — Values are masked with a font of dots

**Context.** On an iPhone with a saved sign-in (named `owner/name`, see above), tapping **Secret name** on **Add**
offered that entry and filled `owner/name` in, and committing a value brought up **Save password?**. Masked
fields used `-webkit-text-security: disc`, which Safari's AutoFill takes for a password field, so Secret name and
Value looked like a login form. `autocomplete="off"` does not stop it.

**Options.** Keep `-webkit-text-security` and add more opt-out attributes (Safari ignores them for what it sees as
passwords); show values unmasked; or mask with a font in which every character is a dot.

**Decision.** A font of dots. `web/dot-font.ts` builds `web/src/dots.ttf` (1.5 KB, no dependencies): one dot glyph,
mapped from U+0020 up through a format 13 `cmap`, so no character falls back to a readable font, Latin, CJK and
emoji included. A test checks the committed file matches the generator, and an end-to-end test checks that any
eight characters render as the same eight dots in WebKit and Chromium. The font is inlined in the stylesheet, so
it is there with the first keystroke; the CSP gains `font-src data:`, and `font-display: block` keeps text
invisible rather than readable if it were ever late. The rule is `!important` so no field style brings a readable
font back. Trade-offs: a screen reader reads the field's text, as it does any text field, and copying selected
text copies the value, as before. Whether Safari on a real iPhone no longer offers the sign-in is checked by hand.


## 2026-11-16 — The web UI signs in to several repositories, one open at a time

**Context.** The page held one repository and one token. Someone with secrets in several repositories had to
sign out and paste another token for each change, and a notification's link for another repository ended in
"sign out, then sign in".

**Decision.**
- **A list of signed-in repositories, one open at a time.** Every page keeps working in one repository, so
  no view mixes secrets or requests of two repositories and a value cannot land in the wrong one by a missed
  column. The top bar names the open repository and leads to the list. A merged view of all requests was left
  out: it costs several API calls per repository on every load and adds a second place where the repository
  must be read off the screen.
- **Tokens are reused, not multiplied.** A fine-grained token can cover several repositories of one owner, so
  adding a repository offers a saved token first. The user widens that token on GitHub instead of creating
  one per repository. Another owner needs its own token, since a fine-grained token belongs to one owner.
- **The token is checked before it is stored**, by reading the repository. A list with entries that never
  worked would be worse than a form that says why.
- **A notification's link may change the open repository** when the device is signed in to the one it names.
  The link is untrusted, but it can only move between the user's own repositories; the page says it switched,
  the top bar names the repository, and the value is encrypted to that repository's recipients either way.
- **Storage keeps its key.** `agedrop.session` now holds a list; a single object from before is read as a list
  of one, so nobody is signed out by the update.


## 2026-11-16 — Env-style values lose trailing newlines from stdin

**Context.** A real run of the agent flow fulfilled a provider token with `agedrop fulfil <id> < token-file`.
The file ended with a newline, so the stored value did too: `add` and `fulfil` kept stdin's exact bytes and only
warned. The service still worked, but only because `fetch` trims header values; an HMAC key or a password
compared byte for byte would have failed with no clue why. The `--generate` path already stripped the newline,
so the same request gave different values depending on how it was answered.

**Decision.** Writers prepare a value once, whatever its source: an env-style value loses its trailing
newlines (`\n`, `\r\n`), as shell `$(…)` does, and the CLI says so on stderr. A file-style value keeps its exact
bytes, since keys and certificates end with a newline on purpose. The web UI already matched: env-style values
come from a one-line field. The format rule does not change: the plaintext is still stored as exact bytes. An
env value that must end with a newline cannot come from the CLI; no such variable was found worth the
exception, and a file-style name holds it.


## 2026-11-16 — The owner backup can be saved in the browser's passwords

**Context.** Keeping the backup in a password manager meant doing it by hand: open the passwords app, add an
entry for app.agedrop.dev, paste the key, and the reverse to restore. The sheet only offered Copy and Download,
which invites a screenshot instead.

**Decision.** The backup sheet holds a small username and password form, **Save in Passwords**: the
username is `<name> owner key · <owner/repo>` (unlike the token entries, which are named `owner/name`) and
the password is the `AGE-SECRET-KEY-1…` line, the only line needed to restore. Submitting it calls
`navigator.credentials.store` where it exists (Chromium) and otherwise relies on the browser's prompt on
submit (Safari), then replaces the form with where the entry went. **Unlock with the backup** became a
username and password pair named the same way, so the browser fills it, and the key is read from a pasted
file whose lines a one-line field joined. The page still asks for a second copy: the Keychain entry
shares an Apple or Google account with the passkey, so losing that account loses both. Whether Safari offers
to save a form whose values the page filled in is checked on a real iPhone; Copy and Download stay.


## 2026-11-16 — dotenvx compared again: redaction and a commit guard are worth taking

**Context.** dotenvx (dotenvx.com, BSD-3-Clause, 2.35 from 2026-10-13) moved on since the first comparison,
which said only "no web UI and no request flow". Read on 2026-11-16: dotenvx.com home, docs, CLI reference,
`/agents`, `/armor`, `/pricing`, changelog.

**Findings.**
- Same base: values encrypted in git, writes with a public key, no server in the app's path.
- dotenvx keeps one secp256k1 key pair per environment, and every person and machine of that environment
  shares its private key (`.env.keys`, `DOTENV_PRIVATE_KEY`). agedrop gives each recipient its own key, so
  removing one does not mean handing a new key to all the others. Removing access without rotation is a
  feature of its hosted Armor.
- Its agent story is output redaction: `dotenvx run --redact -- claude` runs the agent with the values and
  masks them as `[REDACTED]` in output. It has no way for an agent to ask for a secret it lacks; agedrop has
  no redaction. The two cover different halves.
- It ships `protect` / `precommit` (a git filter and hook against committing plaintext `.env` or `.env.keys`),
  OS keychain and password manager storage of private keys, SDKs for Node, Python, Ruby, Rust and PHP, and
  announces `Dotenvx.toml` (required, type, enum, redacted per variable) for 3.0.
- Armor (Member $5/month, Business $90/month) is a backend: login, RBAC, fine-grained access, human approval
  before decrypt, audit of every decrypt, token revocation, keys held off the device.

**Decision.** Take the two parts that need no backend: `exec --redact` and a pre-commit guard, as a plan in
this repository. Keep per-recipient keys, the open age format and the request flow as the difference.
Approvals and read audit stay out: they need a server. The README comparison now shows keys, revocation,
binary values and both agent halves.


## 2026-11-17 — `exec --redact`: off unless asked for, and the marker names the secret

**Context.** Requests keep a new secret from an agent, but a command that `exec` runs with the values can print
them (a failing connection string, a debug dump), and the output reaches an agent's transcript and logs. dotenvx
masks such output with `run --redact`. Item #22 of plan #21 left two questions open.

**Decisions.**
- **Off unless asked for**, also when stdout is not a terminal. Piping a value on is a legitimate use
  (`agedrop exec ci/deploy -- sh -c 'printf %s "$TOKEN"' | docker login --password-stdin`), and output that
  changes with whether a terminal is attached surprises. A scope whose commands an agent runs gets
  `redact = true` in `agedrop.toml` instead: then the flag cannot be forgotten and `--no-redact` is refused.
- **`[REDACTED:<NAME>]`**, not one shared marker. Names are public in the repository's paths, so naming the
  secret leaks nothing new and says which value a failing command printed. A redacted run tells whether a
  printed string equals a value either way; naming the secret only narrows a guess that has to be the whole
  value.
- **What is matched.** Values of 6 bytes or more; shorter ones would mask ordinary output, and `ls` and `check`
  warn about them, reading the length from the age file's size without a key. Besides the exact bytes: without
  trailing newlines, URL-encoded, JSON-escaped and base64 (standard and URL-safe, also the characters that only
  depend on the value at each offset inside a longer base64 text, as in `Authorization: Basic …`). Hex, other
  escapes and anything the command computes from a value are not matched.
- **Every byte of every match is masked.** Overlapping matches, of one secret or several, merge into one marker,
  so `A` overlapping `B` cannot leave a tail of `B`. Output that cannot start a match passes through at once; only
  a possible start of a value is held until more output or the end, so a prompt is not stuck and no prefix of a
  value is let through on a timer.
- **Pipes, not a pseudo-terminal.** Keeping a TTY would need a native pty module, the project's first. The
  command loses its terminal on stdout and stderr, and `--help` says so; stdin stays its own.


## 2026-11-17 — `protect`: a pre-commit hook and `check --staged`, prevention first

**Context.** A repository holds the encrypted secrets and, often, the files they are decrypted into. One
`git add .` after `agedrop pull --env .env` commits plaintext, and git history cannot be cleaned reliably once it
is pushed. dotenvx ships `protect` / `precommit` for this. Item #23 of plan #21.

**Decisions.**
- **A plain `sh` hook that calls `agedrop check --staged`**, not a git filter. The logic stays in one place that CI
  runs too, the hook is readable, and it needs only `agedrop` on `PATH`. Without it the hook fails and says so:
  skipping the check silently would defeat it. The path comes from `git rev-parse --git-path hooks/pre-commit`, so
  `core.hooksPath` (husky and the like) and linked worktrees work. A hook agedrop did not write is never replaced
  without `--force`; there is no chaining, the message says to add the line to that hook.
- **Staged content, not the work tree.** `--staged` reads the blobs in git's index, which is what gets committed.
  `--since <rev>` reads every commit in `<rev>..HEAD`, not the diff of the range: a value committed and removed
  again in one pull request is still in history after a merge.
- **Only leak rules in these modes.** The layout checks of plain `check` (stale lock, unknown scopes) stay out of
  the hook, so a commit in the middle of a rekey is not refused for the wrong reason.
- **Rules.** Plaintext under `secrets/` (any non-empty file that is not armored age, so an empty `.gitkeep`
  passes); an age private key anywhere, matched with at least 50 bech32 characters after `AGE-SECRET-KEY-1` so
  docs that mention the prefix pass; a `.env` or `.env.*` file that no ignore rule covers, with `.env.example`,
  `.sample`, `.template` and `.dist` exempt as placeholder files by convention. An ignored env file that is staged
  was added with `git add -f`: that is taken as deliberate, as the item asked, and it is the one way to commit such
  a file on purpose that CI also accepts.
- **`pull --to` outputs are prevented, not detected.** Nothing records where an earlier `pull --to` wrote, so a
  check cannot know such a directory. Instead `pull` appends each file it writes inside a git work tree to the
  `.gitignore` next to it (`/<NAME>`, one per file rather than `*`, so other files in the directory are not
  hidden), and warns when git already tracks one. The same holds for `--env <file>` with any name.
- **`--values` is opt-in**: it needs an identity, which CI and an agent's session do not have. It matches the same
  forms as `exec --redact`, in every scope the identity decrypts, and fails when it decrypts none, since a check
  that found nothing to look for would pass for the wrong reason.
- **CI is a second workflow**, `agedrop-check.yml`, on pull requests and pushes to the default branch. It catches
  `--no-verify` and commits made on GitHub's web pages. `init --ci github` now writes whichever of its two
  workflows is missing, so repositories set up before can add it.
- **`.gitignore` lines** from `init` and `protect`: `.env`, `.env.*`, `!.env.example`, `identity`, `*.identity`.
  The default identity lives outside the repository; the last two cover a `keygen --out` into it.

## 2026-12-11 — The state lives in an encrypted S3-compatible bucket

**Context.** `infra/` kept its state in Terraform Cloud, which `bootstrap.sh` logged in to and set up.

**Decision.** The state is in an S3 bucket on Cloudflare R2 (`backend "s3"`, `use_lockfile`), encrypted with
OpenTofu state encryption (`pbkdf2` + `aes_gcm`, enforced for state and plans). `bootstrap.sh` no longer logs in
anywhere: it sources the gitignored `infra/local.env` (the bucket's keys, the bucket, the passphrase) and takes the
account from the zone, as before.

## 2026-12-29 — A documentation site on doc.agedrop.dev, built from the same Markdown

**Context.** The user documentation is Markdown in `docs/`. On GitHub it has no search, no list of pages beside the
text, and it sits next to files that are for contributors.

**Decision.**
- **VitePress 1.6**, a development dependency. It takes plain Markdown, has a local search with no service behind it,
  and checks links. 2.0 is still an alpha.
- **One source.** The site is built from `docs/`, `SPEC.md` and `CHANGELOG.md` where they are. The files carry no
  front matter and no VitePress syntax, so GitHub shows them as before. What only the site needs is in
  `docs/.vitepress/`: the pages, their order and descriptions (`pages.ts`), and where a relative link leads
  (`links.ts`): to a page of the site, or to GitHub for a file that is not on it. Heading anchors follow GitHub's
  rules, so `#fragment` links work in both places. `test/docs.test.ts` checks every link and anchor.
- **No diagram library in the browser.** GitHub draws the Mermaid block in `requests.md`. For the site
  `sequence.ts` turns it into a list at build time, laid out as lanes and arrows by CSS and left a list on a phone.
  It knows the few statements the docs use and fails the build on any other.
- **A third Pages project, `agedrop-docs`**, uploaded from CI like the other two
  (`.github/workflows/deploy-docs.yml`), with the same token.
- **A CSP without `'unsafe-inline'`.** `headers.ts` writes `_headers` after each build, with the hashes of the inline
  scripts VitePress puts in the pages. Code colours are classes instead of style attributes, and the two style
  attributes VitePress writes itself are removed. A style attribute that comes back fails the build. The site loads
  nothing from another host; its fonts come from npm packages.
- **The look is the landing page's**, in CSS only: no replaced VitePress components, so an update stays a version bump.

## 2026-12-29 — A new look for the landing page and the documentation: two inks

**Context.** The envelope look of the landing page was a month old and the documentation had just copied it. The owner
wanted something newer for both and picked one of three variants.

**Decision.**
- **Two inks.** Red is whoever may read, cyan is whoever may not and everything public; where they overlap they turn
  to ink. The landing page opens with a cipher in both inks and a filter that shows it as the agent, the owner or the
  server sees it. `DESIGN.md` describes the system.
- **Fonts.** Host Grotesk for text, Google Sans Code for code, on a pale ground instead of a dark one.
- **Code examples on the landing page** are the ones from the documentation (`myapp/prod`), and the output shown is
  what the CLI prints.
- **Fonts are files, never `data:` URLs.** Vite inlines small ones into the CSS, where the documentation's CSP blocks
  them; the build turns that off and fails if one comes back.
- **The web app keeps its look for now.**

## 2026-12-29 — `fulfil` becomes `fulfill`

**Context.** 0.1.0 has the British spelling. The first reader of the documentation site took it for a typo, and
`agedrop fulfill` failed with "unknown command". Most developers know the American one, also from the APIs they use.

**Decision.**
- **The command is `agedrop fulfill`**, in the CLI, the format document, the documentation, the web app and the commit
  message it writes. Nothing reads that message, so old commits need no change.
- **`fulfil` stays as an alias** without a warning, so scripts and instructions written for 0.1.0 keep working. The list
  of commands shows only the new name.
- **It is merged together with the next release.** The sites deploy from `main`, and they must not teach a command that
  the version on npm does not have.
- Entries above and the 0.1.0 notes in the changelog keep the old spelling.
