Lexicon uses the `git` and `gh` programs you already have, signed in as you. It has no GitHub account or token of its own.

## Set up

1. Install [git](https://git-scm.com) and, for GitHub, the [GitHub CLI](https://cli.github.com).
2. Run `gh auth login` once.

Your game must be in a git repository. It can also be in a folder inside one.

## See where an asset stands

The **Share** tab shows the branch, whether the asset's files are committed, and its recent commits.

![Git on the Share tab](images/share.webp)

```
lexicon status <id>
```

## Commit

Choose **Commit** on the Share tab, or tick several assets and choose **Commit** in the bar.

```
lexicon commit <id> <id> --message "New wheels"
lexicon commit <id> --message "New wheels" --branch new-wheels
```

**Only the files of the assets you name are committed.** Anything else you have changed or staged is left alone. A file that looks like it holds a key is refused.

## Push

```
lexicon git-push <id>
```

This pushes the current branch, with every commit on it that has not been pushed.

## Open a pull request

```
lexicon github-pr <id> --title "New wheels"
```

It starts as a draft. Add `--no-draft` for one that is ready for review.

## Attach assets to a release

```
lexicon github-release v1.2 --ids <id>,<id>
```

Each asset is packed with the textures it needs. A new release starts as a draft, so you can look before anyone else does.

## Bring in models from a repository

See [Import from GitHub](Import-from-GitHub).

## Lexicon's versions and git

They do different jobs. Lexicon stores every saved change to an asset, even ones you never commit, and reads old versions from git history too. Git holds your whole project, with messages, and shares it with others. Use both.

Every option is in the [CLI Reference](CLI-Reference#git).
