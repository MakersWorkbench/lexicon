This page says where your keys and data go, and what Lexicon does to keep them safe.

## Where each secret is kept

| Secret | Where it lives |
| --- | --- |
| S3 keys | Your AWS profile or environment variables. Lexicon never writes them down |
| Token for a hosted Lexicon, on your computer | Your operating system's secure storage: encrypted for your Windows account, the macOS keychain, or the Linux desktop keyring |
| Your sign-in for Google Drive or OneDrive, and Google's client secret | The same secure storage |
| Keys and invites of [team](Teams) members, on the server | Only a fingerprint (hash) is stored. The key itself cannot be read back |
| Token on the server | An environment variable or a file you name. It is not written to the library |
| GitHub sign-in | Stays with `gh`. Lexicon never sees it |

If your computer has no secure storage, Lexicon refuses to save the token and asks you to use `LEXICON_REMOTE_TOKEN` instead.

## Keeping secrets out of the wrong places

- **Not on the command line.** `--token` is refused, because shells keep a history. Lexicon asks for the token and does not show it.
- **Not in `config.json`.** Addresses that contain a user name and password are refused.
- **Not in other programs.** Blender, the browser that draws pictures, and git are started without your keys. Git keeps only its own GitHub sign-in.
- **Not in messages.** Error messages, logs and answers to agents have keys replaced with `[hidden]`.
- **Not in the library.** Lines of code and notes are checked for keys before they are stored.
- **Not in what you send.** An asset file that contains a private key, an AWS key, a GitHub token or a common API key cannot be committed, shared or attached to a release.
- **Not in the code of playables.** Keys are hidden when you read [code](Playables#your-code-stays-yours) in Lexicon. A backup or push leaves out code files that hold one, and names them.

These checks know the common kinds of key. They cannot catch every secret, so treat them as a safety net.

## Secrets from files

Every secret can come from a file, which is how Docker and Kubernetes hand them over. Add `_FILE` to the name:

```
LEXICON_TOKEN_FILE=/run/secrets/lexicon_token
AWS_SECRET_ACCESS_KEY_FILE=/run/secrets/aws_secret
```

## A local Lexicon

- It listens only on your own computer, and answers only to the name `localhost`.
- Web pages from elsewhere cannot make it change anything.
- **Any program running as you can use it.** That is the same trust as the files in your home folder.
- It contacts the internet only for the [update check](Updating), and for what you ask: an update, S3, GitHub, [browsing a repository](Import-from-GitHub), Google Drive, OneDrive or a hosted Lexicon.
- A [backup](Backup) on a USB drive or in a cloud drive is not encrypted by Lexicon.

## A hosted Lexicon

- Nothing opens without a token, apart from the sign-in page, the page for [invites](Teams#join) and a health check that says only that it is running.
- It refuses to start with a token shorter than 20 characters.
- Eight wrong tries at signing in from one address mean a ten-minute wait.
- The sign-in cookie cannot be read by scripts or sent from other sites. It does not contain the token.
- Always put https in front of it. Railway does that for you.
- Invites work once and end after 7 days. Each member has their own key, which ends the moment they are removed or signed out.
- Roles are checked on the server for every request, also for agents.
- Changing a shared token signs out everyone who used it. Members keep their own keys.

## Files you did not make

Lexicon opens Blender files with their scripts turned off. Even so, scan only folders you trust, as you would before opening files in Blender yourself. [Adapters](Adding-Games#adapters) are programs, so use only ones you have read.

**From GitHub:** Lexicon downloads models, textures, sounds and license files from a repository. It never runs anything from it, and a file cannot land outside the folder it is meant for. Opening an odd or damaged model is still a risk with any program, so import from people you trust.

**Procedural code** is stored and shown, and never run.

## If a key gets out

1. Make a new one with whoever issued it, and turn off the old one. Do this first.
2. Give Lexicon the new one.
3. If it was in a file, take it out. Older versions of that file still hold it, both in git and in Lexicon's store.

## Report a problem

Please report security problems privately, through **Security, Report a vulnerability** on the [repository](https://github.com/MakersWorkbench/lexicon/security). Do not open a public issue.
