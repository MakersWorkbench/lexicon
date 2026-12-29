A playable is a part of your game that works: a carnival booth, an arcade machine, a character or a vehicle. Lexicon keeps its models, textures and sounds together with the code that runs it, its rules, its layout data and its tests.

![Playables in the library](images/playables.webp)

## What you can do with one

- **Find it.** Search for `claw machine with working code`, or choose **Playables** on the left.
- **Read it.** The **Code** tab lists every file. Choose one to read it.
- **Go back.** A changed rule is a new version, just like a changed model. You can see which lines changed, and restore the model and code together.
- **Use it again.** Copy it to another game with everything it needs, and a list of what to connect.

![A playable open in the viewer](images/playable.webp)

## How Lexicon finds them

Every scan looks for code that brings in models of its own, then follows what that code uses: other code, data, sounds and models. Build scripts, tools and tests do not count as playables.

- **JavaScript and TypeScript:** `import`, `require` and `new URL`
- **Lua and Roblox:** `require`
- **Godot:** scenes and scripts, through their `res://` paths
- **Unity and Cocos Creator:** prefabs that hold a model and a script
- **C#, C++ and GDScript:** the classes a file names, one step away
- **Python:** `import`

This works best when each thing has its own file or prefab. If one big file runs the whole game, Lexicon cannot tell the parts apart and may find none. You can [make one yourself](#make-or-correct-one).

One file can also run two games. Lexicon lists both when it can see their names.

## Files of its own, and shared files

Most games share some code, such as a wallet, a prize list or a sound helper. Lexicon marks those files as shared. They come along when you copy or download a playable, because it needs them. A restore leaves them alone, because other games use them too.

## Compare and restore

On the **Versions** tab, **Compare** shows the lines that changed since a version. **View** opens the whole playable as it was, and **Restore** puts it back. Tick **Also put back files that other games use** only if you want the shared files changed as well.

```
lexicon diff <id> 3 4
lexicon restore <id> 3
```

Line endings that git changes on Windows do not count as a change.

## Use one in another game

On the **Share** tab, choose **Copy to another game**. The files keep their places beside each other, so they still find one another. Files that are already there are never replaced. If a different file is in the way, nothing is copied.

Then connect it. The **Connect** tab lists:

- how to start it, and how its own game does that
- packages to install
- what it expects around it, such as page elements, a gamepad or saved scores
- files it shares with the rest of its game
- files that were left out, and files it only names while it runs

A download has the same list in `WHAT-TO-CONNECT.md`.

Lexicon does not do the connecting, and it does not change code for another engine. A copy will usually need some work before it runs. An agent connected to Lexicon can do it from the same list.

## Make or correct one

On a model's **Used in** tab, choose **Make a playable** and pick the file that starts it. On a playable's **Code** tab you can add a file, leave one out, or hide it. **Rename** changes the name.

```
lexicon playable-save --project my-game --entry src/ring-toss.js --title "Ring Toss"
lexicon playable-save <id> --add src/extra.js --leave src/old.js
lexicon playable-hide <id>
```

Your corrections are kept in `config.json`, under `playables` in the [game's settings](Adding-Games#every-setting-for-a-game).

## Your code stays yours

- Lexicon reads your code and stores its versions in the `data` folder on your computer.
- `lexicon push` leaves it out. Add `--code` to send it to a [hosted Lexicon](Local-and-Hosted).
- An [S3 backup](S3-Storage#back-up-every-version) includes it, because a backup holds every version. The bucket is yours.
- Code is checked for keys. **Problems** lists what it finds, and a playable with a key in it cannot be shared, committed or attached to a release. A push or backup leaves those files out and names them.

The check knows the common kinds of key, not every secret. See [Security and Secrets](Security-and-Secrets).

## Places

If a playable is a whole place, such as a city or a canyon, choose **Make it a map** on its **Code** tab. A map also keeps where it is, its sources and licenses, and how it was built. See [Maps](Maps).

## Made from a seed

If the code makes something new from a seed, such as a tree or a building, choose **It is procedural** on its **Code** tab. It then also keeps the seed, the settings and the results worth keeping. See [Procedural](Procedural).

## What it does not do

You cannot play a playable inside Lexicon. You see its model, read its code, and run it in your game.
