Look through the models, textures and sounds in a GitHub repository, select the ones you want, and bring them into your library. You do not need to clone it. The textures and other files a model names come along, with the license.

## Browse a repository

1. Under **Downloaded** on the left, choose **Browse GitHub**.
2. Paste the address of the repository, or of one folder in it, and choose **Browse**. `owner/name` works too.
3. Open folders, or choose **Show folders as one**. Narrow the list with **Models**, **Textures** or **Audio**, or type in **Find in this folder**.
4. Choose a picture to look closer. Models turn in 3D, and sounds play.

Looking adds nothing to your library. What you open goes to a temporary folder, which Lexicon empties after a week. A large model shows **Open it to look** instead of a small picture. Blender files can be looked at after you bring them in.

![Looking through a repository, with one model selected](images/github.webp)

## Choose the repository that opens first

Browse the repository you use most, and choose **Open this repository first**. From then on **Browse GitHub** opens it straight away. You can still paste the address of any other repository, or choose one beside **Also**. To change the first one, browse another and choose **Open this repository first** there. **Stop opening it first** goes back to an empty page.

On the command line, `lexicon github-home owner/name` sets it, and `lexicon github-browse` with no name lists it.

A new repository with no files in it says that it is empty. Choose **Browse** again after files are added to it.

## Bring assets in

Tick the ones you want. You can go through several folders, and what you ticked stays ticked. Then choose **Bring into Lexicon**.

They appear as a pack under **Downloaded**, named after the repository. To put one in a game, open it, and choose **Copy to another game** on the **Share** tab.

On the command line:

```
lexicon github-browse owner/name --kind model
lexicon github-look owner/name props/lamp.glb --out pictures
lexicon github-import owner/name lamp.glb "props/crates/*"
lexicon github-import https://github.com/owner/name/tree/main/props
```

With no files named, it brings every model if there are 100 or fewer. Add `--all` for more.

## Check the license

Anyone can read a public repository, but that does not mean you may use what is in it. Lexicon shows the license GitHub reports, and downloads the license files with your assets. It cannot tell whether the license covers the models or only the code. With no license, the owner keeps all rights.

## If textures are missing

Lexicon finds a texture by its name inside the model file. Some models, often FBX, do not name theirs. Bring those with a pattern:

```
lexicon github-import owner/name chair.fbx --also "textures/chair*"
```

## Import again

Importing from the same repository adds to the pack. Files you already have stay as they are, even if they are newer on GitHub. Add `--replace` to take the ones on GitHub. The files you had are stored as a version first.

## Where they are kept

In `imports`, inside the Lexicon folder. To choose another place the first time, use `--to` with the full path of an empty folder.

## Private repositories

Install the [GitHub CLI](https://cli.github.com) and run `gh auth login`. Lexicon then asks through it, and never sees your key.

## Limits

- One import can be up to 2 GB.
- GitHub answers 60 questions an hour without an account. Opening a repository takes about three, and Lexicon remembers the answer for ten minutes. Choose **Browse** again to ask anew. If you run out, wait, or sign in with `gh auth login`.
- Files kept in Git LFS work for public repositories only.
- GitHub cannot list a very large repository whole. Paste the address of a folder in it.
- Lexicon downloads files and reads them. It never runs anything from a repository.
