This page takes you from nothing to a working library. It takes a few minutes, plus the time your computer needs to read your game.

There are three ways to install Lexicon. All of them give you the same Lexicon.

| Way | Good for |
| --- | --- |
| [The app](#install) | Most people. One command, no other programs needed |
| [An AI agent](#let-an-ai-agent-install-it) | Letting Claude Code or another agent do all of it |
| [The code](#install-from-the-code) | Changing Lexicon, or running it with your own Node.js |

You also need **Google Chrome or Microsoft Edge**. Lexicon uses it, unseen, to draw the pictures of your assets. Optional: **Blender** to see inside `.blend` files, and **git** and the **GitHub CLI** (`gh`) for the [git features](Git-and-GitHub).

## Install

**Windows.** Open PowerShell from the Start menu, paste this and press Enter:

```powershell
irm https://github.com/MakersWorkbench/lexicon/releases/latest/download/install.ps1 | iex
```

**macOS and Linux.** Open Terminal, paste this and press Enter:

```sh
curl -fsSL https://github.com/MakersWorkbench/lexicon/releases/latest/download/install.sh | sh
```

Then open **Lexicon** from the Start menu, Launchpad or your list of applications. It opens in its own window. Close the window and Lexicon stops by itself a few seconds later.

It installs for you alone and never asks for an administrator password. It is tested on Windows 11, and by automatic tests on Windows, macOS and Ubuntu. It runs on 64-bit Windows, on Macs with Apple or Intel chips, and on 64-bit Linux.

### Why a command and not a download button?

Windows and macOS warn about any app that is downloaded with a browser and not signed with a paid certificate. Lexicon is free and not signed. Files fetched by a command do not get the mark that causes the warning, which is also how many other developer tools install.

It is still a program from the internet, so you may want to read it first: [install.ps1](https://github.com/MakersWorkbench/lexicon/blob/main/packaging/install.ps1) and [install.sh](https://github.com/MakersWorkbench/lexicon/blob/main/packaging/install.sh). They download Lexicon from its GitHub releases, check that the download is complete, unpack it, and add the shortcut and the `lexicon` command. Do not paste install commands from places you do not trust.

### Where things are

| What | Windows | macOS | Linux |
| --- | --- | --- | --- |
| The app | `%LOCALAPPDATA%\Programs\Lexicon` | `Lexicon.app` in Applications | `~/.local/share/lexicon-app` |
| Your library and settings | `Lexicon` in your user folder | `~/Lexicon` | `~/Lexicon` |

Where this guide says "the Lexicon folder" for `config.json`, `adapters` or `data`, it means the second row. Updates replace only the app.

**To remove Lexicon,** close it and delete the app, its shortcut, and on macOS and Linux `~/.local/bin/lexicon`. Delete your library folder too only if you no longer want your tags and stored versions.

## Let an AI agent install it

Paste this into Claude Code, Codex, Cursor or another agent that can run commands on your computer:

```text
Install Lexicon on this computer for me. It is a free, open source asset manager for games:
https://github.com/MakersWorkbench/lexicon

1. Read the install guide first: https://github.com/MakersWorkbench/lexicon/wiki/Getting-Started
2. Check that Chrome or Edge is installed. If neither is, tell me and stop.
3. Install the app with the command for this system from the guide. Read the install script before you
   run it. Do not use administrator rights, and do not turn off antivirus or any other protection.
   If something blocks it, stop and tell me what it said.
4. In a new terminal, check that "lexicon version" answers.
5. Ask me which game folders to add. For each one, run: lexicon project-add "<folder>" "<name>"
   Lexicon only reads these folders. Do not change anything in them.
6. Run "lexicon connect" and use what it prints to give yourself Lexicon's MCP tools.
   Show me the change before you make it.
7. Open Lexicon, or tell me how to, and run "lexicon search --limit 5" to check that my assets are there.

At the end, tell me in a few lines: where Lexicon is installed, where my library is kept, how many
assets it found in each game, and anything that did not work. Never ask me for passwords or keys.
Lexicon needs none.
```

Start a new agent session afterwards, so it loads the new tools. Then ask something like *what trucks do we have?* [MCP and Agents](MCP-and-Agents) has more.

## Add your first game

1. Choose **Add a game**.
2. Type a name, and the full path of the game's folder, such as `C:/Games/My Game`.
3. Choose **Add game**.

![Adding a game](images/add-game.webp)

Lexicon reads the folder and fills the library. Names and details appear first. Pictures follow, a few at a time, and you can keep working while they are drawn. A big game can take several minutes the first time. After that only changes are read.

From a terminal it is one command:

```
lexicon project-add "C:/Games/My Game" "My Game"
```

**Lexicon only reads your game folder.** It writes there only when you choose Restore or Copy to another game, or commit with git.

Using Unity, Unreal, Roblox or another engine? See [what each engine needs](Adding-Games#what-each-engine-needs).

## Install from the code

You need [Node.js](https://nodejs.org) 24 or newer. Check with `node --version`.

```
git clone https://github.com/MakersWorkbench/lexicon.git
cd lexicon
npm install
npm start
```

Your browser opens at `http://localhost:4747`. Keep the terminal open: closing it closes Lexicon. Only your own computer can reach it. On Windows you can also double-click `Start Lexicon.cmd`.

To use the `lexicon` command from any folder, run `npm link` once in the Lexicon folder. Without that, use `.\lexicon` on Windows or `npm run lexicon --` elsewhere, inside the folder.

Installed this way, your library is in the same folder: `config.json`, `adapters` and `data`.

## Next

- [The Window](The-Window) shows what everything on screen does.
- [Adding Games](Adding-Games) explains the settings that help Lexicon understand a game, such as where its code and old builds are.
- [Import from GitHub](Import-from-GitHub) brings in models, textures and sounds from a repository.
- [Procedural](Procedural) keeps the maps and things your code makes from a seed.
- [MCP and Agents](MCP-and-Agents) connects Claude Code or another agent.
- [Backup](Backup) keeps a second copy on a USB drive, iCloud, Google Drive, OneDrive or S3.
- [Teams](Teams) shares a library with other people.
