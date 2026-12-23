Add your Obsidian vaults to search design notes beside your assets. Any folder of Markdown files works, with or without Obsidian.

![A note in Lexicon](images/note.webp)

## Add a vault

Choose **Add** beside Notes and give the vault's folder. Or:

```
lexicon vault-add "C:/Notes/My Vault"
```

**Lexicon only reads the vault.** It keeps a searchable copy in its own library and follows your changes while it is open.

## Search

Choose **All notes** and type in the search bar. Words match from their beginning, so `hand` finds *handling*. Put a phrase in quotes. The buttons show your most used tags, and a tag also finds the tags nested under it: `art` finds `art/paint`.

```
lexicon notes "body roll"
lexicon notes --tag vehicles
lexicon note "Vehicle handling"
```

## Reading a note

Links between notes work, and **Linked from** lists the notes that point here. **Open in Obsidian** opens the real one. Lexicon understands properties, tags, aliases, wiki links, callouts, tables and task lists. It does not show embedded files or run plugins.

## Notes about an asset

When a note names an asset, the asset's **Used in** tab lists it under **In your notes**. An agent about to change a model can then read why it is the way it is.

```
lexicon notes-about <asset id>
```

## Privacy

- Notes stay on your computer. Pushing to a [hosted Lexicon](Local-and-Hosted) leaves them out unless you add `--notes`.
- An agent connected to Lexicon can read every note in the vaults you add. Do not add a vault you would not want it to read.
- Hidden folders, such as `.obsidian` and `.trash`, are skipped.
- Keys and passwords that Lexicon recognizes are replaced with `[hidden]` before a note is stored. That is a safety net, not a reason to keep passwords in notes.

## Remove a vault

Open it and choose **Remove vault**, or run `lexicon vault-remove <vault id>`. The folder is not touched.
