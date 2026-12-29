Settings are in `config.json` in the Lexicon folder. Lexicon makes the file the first time it runs, and git ignores it. Most settings can be changed from the window or with a command.

## config.json

| Setting | What it does | Set it with |
| --- | --- | --- |
| `port` | The port of the local window. 4747 when left out | A text editor |
| `projects` | Your games. Every setting is in [Adding Games](Adding-Games#every-setting-for-a-game) | `project-add`, `project-remove` |
| `vaults` | Your note folders, each with `id`, `name` and `root` | `vault-add`, `vault-remove` |
| `blender` | Full path of Blender, if Lexicon does not find it or you want another version | A text editor |
| `s3` | Bucket, address and region. Never keys | `s3-setup` |
| `remotes` | Hosted Lexicons and their addresses. Never tokens | `remote-add` |
| `cloud` | Where [backups](Backup) go, and your client ids for [Google Drive and OneDrive](Google-Drive-and-OneDrive). Never sign-ins or secrets | `drive-setup`, `cloud-setup` |
| `github` | `home` is the repository [Browse GitHub](Import-from-GitHub) opens first | `github-home` |
| `updates` | `false` turns the daily [update check](Updating) off | `update-auto` |

A complete example:

```json
{
  "port": 4747,
  "blender": "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe",
  "projects": [
    { "id": "my-game", "name": "My Game", "root": "C:/Games/My Game", "sources": ["public"], "code": ["src"] }
  ],
  "vaults": [
    { "id": "notes", "name": "Notes", "root": "C:/Notes" }
  ],
  "s3": { "bucket": "my-assets", "region": "us-east-1", "profile": "lexicon" }
}
```

## Environment variables

None of these are needed for normal local use.

| Variable | What it does |
| --- | --- |
| `LEXICON_HOME` | The folder that holds `config.json`, `adapters` and `data`. For the app, that is `Lexicon` in your user folder. Otherwise it is the folder Lexicon was installed in |
| `LEXICON_DATA` | Where the library is kept. `data` in the Lexicon folder when left out |
| `LEXICON_CONFIG` | Another place for `config.json`. Adapters are read from `adapters` beside it |
| `LEXICON_MODE` | `hosted` runs the [hosted](Local-and-Hosted) kind |
| `LEXICON_TOKEN` | Hosted: the token that can do everything |
| `LEXICON_READ_TOKEN` | Hosted: a token that can only look |
| `LEXICON_REMOTE_TOKEN` | Local: the token for the hosted Lexicon you push to, instead of a saved one |
| `LEXICON_GOOGLE_CLIENT_ID`, `LEXICON_GOOGLE_CLIENT_SECRET`, `LEXICON_ONEDRIVE_CLIENT_ID` | Your registrations for [Google Drive and OneDrive](Google-Drive-and-OneDrive), instead of saved ones |
| `LEXICON_ICLOUD_FOLDER` | The iCloud Drive folder, if it is not in its usual place |
| `LEXICON_UPDATES` | `off` stops the daily update check |
| `LEXICON_UPDATES_URL` | Another address to ask for the newest release, for forks |
| `LEXICON_NO_WATCH` | `1` stops Lexicon from watching folders while it is open |
| `LEXICON_AGENT` | The name an agent's work appears under in Activity |
| `LEXICON_S3_BUCKET`, `LEXICON_S3_ENDPOINT`, `LEXICON_S3_REGION`, `LEXICON_S3_PREFIX`, `LEXICON_S3_PATH_STYLE` | The S3 settings, for servers. They win over `config.json` |
| `LEXICON_S3_INSECURE` | `true` allows an S3 address without https, for a private network |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | S3 keys |
| `PORT`, `HOST` | The port and address to listen on. A server uses 8080 and every address unless told otherwise |

Tokens and AWS keys can also come from files. Add `_FILE` to the name. See [Security and Secrets](Security-and-Secrets#secrets-from-files).

## What is in the Lexicon folder

| Path | What it is |
| --- | --- |
| `config.json` | Your settings |
| `adapters/` | Your [adapters](Adding-Games#adapters), if you have any |
| `data/` | The library and every stored version. **Back this up** |
| `src/` | The program |
| `web/` | The window |
| `wiki/` | This guide |
| `.claude/skills/` | Skills for Claude Code |
