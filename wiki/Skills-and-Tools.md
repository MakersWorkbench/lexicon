Keep the things you make things with: **skills** that teach an AI agent how to do something, and **tools** such as scripts, generators and programs. They belong to no single game, so any game can use them.

| | A skill | A tool |
| --- | --- | --- |
| What it is | Written instructions for an agent, in a `SKILL.md`, with any files they need | A script, a generator, a program, or just a web address |
| Who uses it | Claude Code and other agents that read skills | You, or an agent |
| Where it goes in a game | `.claude/skills/NAME` | `tools/NAME`, or a folder you choose |

## Add one

Choose **Add** beside **Skills and tools** in the list on the left. Then either:

- Give the path of a folder, a `.skill` or `.zip` file, or a single file.
- Leave the path empty and write it in the window.

A download often has extras beside the skill, such as examples or sounds. Lexicon puts the skill's own folder at the top and keeps the extras with it.

```
lexicon toolbox-save --path "C:/Downloads/low-poly-trees.skill"
lexicon toolbox-save --path "C:/scripts/packer" --type tool --run "python pack.py FOLDER"
```

**Find skills on this computer** lists the skills in your home folder and your games, and stores the ones you tick.

Folders such as `node_modules`, and private files such as `.env`, are left out. A file with a key in it is refused, and nothing is stored until you take the key out.

A generator that is part of a game, and makes maps or things while the game runs, fits better under [Procedural](Procedural).

## Find one

Search looks at names, tags, descriptions and the text of the page. `lexicon tools trees` does the same on the command line.

## Use one in a game

Open it and choose **Use in a game**. A skill can also go in **Every project on this computer**, which is `.claude/skills` in your home folder. Start a new agent session afterwards, so the agent sees it.

Use it again later to bring that copy up to date. **A file you changed there is never replaced.** If there is one, nothing is copied, and Lexicon names it.

```
lexicon toolbox-use low-poly-trees my-game
lexicon toolbox-use low-poly-trees --everywhere
```

Lexicon stores and copies tools. It never runs them.

## Versions

Every change to the files is a new version. **Go back to this** makes an earlier one the newest, and the one before it stays. Deleted skills and tools are under **Deleted**, and can be brought back.

## Agents

An agent connected to Lexicon looks here before it works out how to make something, and can offer to keep a method that worked. Ask it:

- *Do we have a skill for making rocks?*
- *Save how you made these trees as a skill in Lexicon.*
- *Put the sprite packer in this game.*

Read a skill you did not write before you use it. An agent follows what it says.

## Backups and hosted copies

An [S3 backup](S3-Storage) includes skills and tools. A [hosted Lexicon](Local-and-Hosted) gets them only when you ask, with `lexicon push --toolbox`. People can read and download them there, and change them only in your own Lexicon.
