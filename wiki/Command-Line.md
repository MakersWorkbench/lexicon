Everything the window can do, the `lexicon` command can do too. Run `npm link` once in the Lexicon folder to use it from anywhere.

```
lexicon help
lexicon help search
```

## The ones you will use most

```
lexicon open                              open the window
lexicon find truck --kind model           search
lexicon show "Big Truck"                  everything about one asset
lexicon usage "Big Truck"                 where it is used
lexicon view "Big Truck" --angles front   save pictures of it
lexicon history "Big Truck"               its versions
lexicon tag <id> <id> --add-tags hero     tag assets
lexicon scan                              look for changes now
lexicon problems                          things worth fixing
lexicon guide "how do I add a vault"      ask this guide
lexicon cloud-backup drive                back up to a USB drive
lexicon team-search crate                 search your team's library
lexicon whats-new                         what this version brought
```

## Naming an asset

Every asset has an id, made of the game and the file: `my-game:models/crate.glb`. Search results show it. A title or file name works too, when only one asset has it. If several do, Lexicon lists their ids.

Put a name with spaces in quotes.

## Procedural and GitHub

| Command | Does |
| --- | --- |
| `procedural-save` | Adds or corrects something [made by code](Procedural), with its seed and settings |
| `find "tag:procedural"` | Lists everything procedural |
| `github-browse <repo>` | Lists the assets in a [GitHub repository](Import-from-GitHub). With no name, it lists the one that opens first |
| `github-look <repo> <path>` | Shows one before you bring it in. Add `--out FOLDER` to save the picture |
| `github-import <repo> <files>` | Brings assets into your library, with their textures and license |
| `github-home <repo>` | Chooses the repository that opens first. With no name, none does |

`<repo>` is `owner/name` or a web address, also of a folder in it.

## Backups and teams

| Command | Does |
| --- | --- |
| `drives`, `drive-setup <folder>` | Lists external drives, and chooses one for backups |
| `drive-setup --service icloud` | Uses iCloud Drive |
| `cloud-setup`, `cloud-connect` | Sets up [Google Drive or OneDrive](Google-Drive-and-OneDrive) |
| `cloud-backup <where>`, `cloud-fetch-backup <where>` | Backs up and brings back. `<where>` is `drive`, `icloud`, `google` or `onedrive` |
| `cloud-share <service> <id>` | Makes a link through `google` or `onedrive` |
| `remote-add <link>` | Joins a [team](Teams) library with an invite link |
| `team-search`, `team-get`, `team-view` | Look in it |
| `team-copy <id> <game> <folder>` | Puts one of its assets in your game |
| `push --games one,two` | Sends games to it |

## Options

- `--tags a,b,c` gives a list. You can also repeat the option.
- `--favorite` means yes, and `--no-favorite` means no.
- `--json` prints JSON, for scripts.
- `--out FOLDER` says where to save pictures.
- `--yes` skips the question.

## It asks before it matters

Commands that replace, remove or send something ask first. In a script nobody can answer, so they stop and tell you to add `--yes`.

## In a script

The command exits with `0` when it worked and `1` when it did not. Errors go to standard error, so `--json` output stays clean.

PowerShell, listing the ten heaviest models:

```powershell
(lexicon find --kind model --sort triangles --limit 10 --json | ConvertFrom-Json).items | Select-Object title, tris
```

Bash, saving a picture of everything tagged hero:

```bash
lexicon find --tag hero --json | jq -r '.items[].id' | while read -r id; do
  lexicon view "$id" --out pictures
done
```

`lexicon api <operation> '<json>'` runs any operation exactly as the API would. Use `-` to read the JSON from standard input.

## The library is shared

The window, commands and agents can all be used at the same time. What one does, the others see.

Every command and option is in the [CLI Reference](CLI-Reference).
