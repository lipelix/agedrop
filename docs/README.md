# agedrop documentation

New here? Read [Getting started](getting-started.md), then [Concepts](concepts.md).

| Page | Read it when you want to |
| --- | --- |
| [Getting started](getting-started.md) | set up a repository, add a secret and use it on a laptop and a server |
| [Concepts](concepts.md) | know what recipients, identities, scopes, the lock file and "stale" mean |
| [Requests](requests.md) | understand how an agent asks for a secret, and what `generate` is for |
| [Guides](guides.md) | add a server or a CI job, use Docker Compose or systemd, rotate, remove, delete, import a `.env` |
| [Web UI](web-ui.md) | add secrets and answer requests from a browser or a phone |
| [Command reference](cli.md) | look up a command, an option, an environment variable or an exit code |
| [Troubleshooting](troubleshooting.md) | find out what an error message means |

For one part of the tool:

- [Requesting secrets from an agent](agents.md): rules for an AI agent, and text to paste into its instructions.
- [Notifications](notifications.md): hear about new requests through ntfy, a webhook or Web Push.
- [Owner passkey](owner-passkey.md): read values in the browser with Face ID or Touch ID, and recover a lost key.

For the curious: [SPEC.md](../SPEC.md) is the exact format, and [decisions.md](decisions.md) says why things are
the way they are.
