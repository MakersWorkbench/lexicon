This page takes you from nothing to a working library. It takes a few minutes, plus the time your computer needs to read your game.

## What you need

- **Node.js 24 or newer.** Get it from [nodejs.org](https://nodejs.org). Check with `node --version`.
- **Google Chrome or Microsoft Edge.** Lexicon uses it, unseen, to draw the pictures of your assets.
- **Blender**, only if you want to see inside `.blend` files. Lexicon finds it by itself in the usual places.
- **git** and the **GitHub CLI** (`gh`), only for the [git features](Git-and-GitHub).

Lexicon is built and tested on Windows 11. The code also covers macOS and Linux, but those have had less testing. Please [report](https://github.com/MakersWorkbench/lexicon/issues) anything that goes wrong there.

## Install

```
git clone https://github.com/MakersWorkbench/lexicon.git
cd lexicon
npm install
```

No git? Choose **Code, Download ZIP** on the [repository page](https://github.com/MakersWorkbench/lexicon), unpack it, and run `npm install` in that folder.

## Open it

On Windows, double-click `Start Lexicon.cmd`. Anywhere, run:

```
npm start
```

Your browser opens at `http://localhost:4747`. Keep the terminal open: closing it closes Lexicon. Only your own computer can reach it.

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

## Use the `lexicon` command anywhere

Inside the Lexicon folder, use `.\lexicon` on Windows or `npm run lexicon --` elsewhere. To use plain `lexicon` from any folder, run this once in the Lexicon folder:

```
npm link
```

The rest of this guide writes `lexicon`.

## Next

- [The Window](The-Window) shows what everything on screen does.
- [Adding Games](Adding-Games) explains the settings that help Lexicon understand a game, such as where its code and old builds are.
- [MCP and Agents](MCP-and-Agents) connects Claude Code or another agent.
- Back up the `data` folder. It holds every stored version. See [Versions](Versions#backing-up).
