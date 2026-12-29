Lexicon stores a copy of every version of every asset, by itself. You can look at any of them, compare two, and put one back.

![Versions of a model](images/versions.webp)

## Where versions come from

- **Each time a file changes** while Lexicon is open, or when you scan.
- **Git history:** earlier commits of the same file, when the game is in git.
- **Old builds:** folders you list as `history` in the game's [settings](Adding-Games).

A version holds everything the asset needs. If a model's texture changes, the model gets a new version too. The same file is only ever stored once, however many versions use it. A [playable](Playables) is versioned with its code, so a changed rule is a new version too. So is a [map](Maps), with the files that built it.

## Look and compare

On the **Versions** tab, **View** shows an old version in 3D, and **Compare** puts two side by side and turns them together. Below them is what changed: triangles, materials, parts and files. For a [playable](Playables#compare-and-restore) you see the lines of code that changed.

```
lexicon history <id>
lexicon diff <id> 1 2
lexicon view <id> --version 1
```

## Mark a moment

**Save version** stores the asset as it is now, with a name such as *Before the new wheels*. You can name an older version too.

```
lexicon save-version <id> "Before the new wheels"
lexicon label-version <id> 3 "Release 1.0"
```

## Put one back

**Restore** replaces the files in your game folder with the ones from that version. What was there is stored first, so you can always undo it: the answer tells you which version takes it back.

```
lexicon restore <id> 1
```

## Deleted assets

If a file is deleted from a game, its versions stay. **Deleted assets** lists them, and **Restore** brings one back.

## Backing up

Everything Lexicon has stored is in its `data` folder. It is not in git, and nothing else has a copy. Do one of these:

- Copy the `data` folder with your normal backups. Close Lexicon first.
- Use [Backup](Backup): a USB drive, iCloud Drive, Google Drive, OneDrive or S3.

## Disk space

The store grows as assets change. `lexicon overview` shows its size. `lexicon tidy-store` shows how much leftover pictures take up, and `lexicon tidy-store --no-dry` removes them. It never removes a version. `lexicon check-store` confirms that every stored file is there.
