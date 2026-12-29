Find what you see, and what to do about it.

## Starting

**`node` is not recognized, or a syntax error on start.** Install [Node.js](https://nodejs.org) 24 or newer. Check with `node --version`.

**The app does not open.** Look in `lexicon.log`, in the `Lexicon` folder in your user folder. If Lexicon is already open in a terminal or another window, the app shows that one.

**Windows or macOS says it does not know who made Lexicon.** That happens when the app is downloaded with a browser. Use the [install command](Getting-Started#install) instead.

**Port 4747 is in use by something else.** Set another `"port"` in `config.json`.

**Lexicon says it is already open.** It is. Open `http://localhost:4747`.

**`lexicon` is not recognized.** Open a new terminal. On macOS and Linux, make sure `~/.local/bin` is in your `PATH`. If you installed from the code, run `npm link` in the Lexicon folder.

## Assets

**An asset is missing.** Check that its folder is in `sources` and not covered by `ignore`, and that the type is [supported](File-Formats). Then run `lexicon scan`. It says which files it skipped and why.

**There are too many things that are not assets.** Set `sources` to the folders that matter, and add `ignore` patterns. See [Adding Games](Adding-Games).

**No picture yet.** Pictures are drawn a few at a time. If they never come, make sure Chrome or Edge is installed, then run `lexicon render` to see the reason.

**A model says it will not open.** **Problems** shows the error. A missing texture or a damaged export is the usual cause.

**A Unity model or prefab is missing.** Lexicon reads Unity files that are saved as text. In Unity, open **Edit, Project Settings, Editor** and set **Asset Serialization** to **Force Text**.

**An Unreal asset has no picture.** Lexicon shows the small picture Unreal saves inside the file. Open the asset in Unreal, save it, and scan again. Cooked files have none.

**A Roblox mesh is a plain box.** The mesh is stored on Roblox, not in your file. Save it in your project as its id, such as `123456789.mesh`, or keep the source model there.

**It says "Git LFS placeholder".** The real file was never downloaded. Run `git lfs pull` in the game's folder.

**A model is white.** Its textures were not found, or its material uses a shader with its own names for them. Look for **missing texture** in Problems.

**A model faces the wrong way.** Set `facing` for it in [Adding Games](Adding-Games#every-setting-for-a-game).

**The colors are wrong.** The game probably sets them in code. An [adapter](Adding-Games#adapters) can tell Lexicon.

**An asset is marked unused, but I use it.** Add the folder that uses it to `code`. If the name is built while the game runs, Lexicon cannot see it. See [Where an Asset Is Used](Where-an-Asset-Is-Used#what-it-cannot-know).

**The date it was created is wrong.** Copying a file resets its date. When the game is in git, Lexicon uses the first commit instead.

## Blender

**Blender was not found.** Set `"blender"` in `config.json` to its full path.

**A Blender file has no preview.** It may have been saved by a newer Blender than yours, or hold nothing that can be exported.

## Changes do not show up

Lexicon watches folders only while it is open. Run `lexicon scan` to look now. Network drives often do not report changes, so scan by hand there.

## GitHub

**"That repository is empty."** Nothing has been added to it on GitHub yet. Choose **Browse** again once it has files.

**"There is no public repository" with that name.** Check the spelling. For a private one, install the [GitHub CLI](https://cli.github.com) and run `gh auth login`.

**"GitHub allows only so many questions an hour."** Without an account it answers 60 an hour. Wait, or run `gh auth login`.

**New files do not show.** Lexicon remembers a repository for ten minutes. Choose **Browse** again to ask anew.

**A card says "Open it to look".** The file is too large for a small picture, or it could not be drawn. Choose it to see it or read why.

**An imported model is white.** It did not name its textures. Bring them in [with a pattern](Import-from-GitHub#if-textures-are-missing).

## Procedural

**"… is not a file in" the game.** Give the path from the game's folder, such as `src/island.js`.

**The picture is missing.** Lexicon does not run the code, so it cannot draw a result. Save a screenshot inside the game folder and add it to a [kept result](Procedural#keep-a-good-result).

**A file it needs is missing.** The code may put the file's name together while it runs. Add the file on the **Code** tab.

## Agents

**The agent does not have Lexicon's tools.** Start a new session after connecting. In Claude Code, `claude mcp list` should show `lexicon` as connected. If you moved the Lexicon folder, connect again.

## Hosted

**It will not start.** Set `LEXICON_TOKEN` to at least 20 characters. The log says so.

**It is empty.** Push to it from the computer that has your games: `lexicon push`.

**An invite does not work.** It works once, and for 7 days. Ask an admin for a **New link**.

**The app will not connect to an address without https.** On your own network, open **With an address and a token** and tick the box that allows it. Over the internet, use https.

**The library is gone after a deploy.** The volume is not mounted at `/data`.

**A push stops with 413.** A server in front of Lexicon limits how much can be sent at once. Raise that limit.

## Backup

**My drive is not in the list.** Type its folder instead, such as `E:/`. The list shows drives connected by USB or in a card reader.

**The drive is not plugged in, but it is.** Lexicon looks for its **Lexicon Backup** folder. If that was moved or deleted, choose the drive again.

**A file is too large for the drive.** The drive is formatted as FAT32. Use exFAT.

**Google asks me to sign in every week.** Your registration is still in **Testing**. See [Google Drive](Google-Drive-and-OneDrive#google-drive).

**OneDrive says an administrator has to approve it.** That is a rule of your work or school. Ask them, or use a personal account.

## Space

**The disk is filling up.** See [Disk space](Versions#disk-space).

## Still stuck?

- **Ask on Discord:** [join TheMakersWorkbench](https://discord.gg/rJekcNQzf9) and post in **#lexicon-help**. The **Join our Discord** link at the bottom left of Lexicon goes there too.
- **Report a bug:** [open an issue](https://github.com/MakersWorkbench/lexicon/issues).

Say what you did, what you saw, and your Lexicon, Node.js and system versions. Leave out keys, tokens, invite links to your own library and private paths. Report security problems [privately](Security-and-Secrets#report-a-problem).
