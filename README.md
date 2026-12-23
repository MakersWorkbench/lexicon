![Lexicon, the game development asset manager by TheMakersWorkbench](assets/brand/lexicon-header.png)

Lexicon finds every 3D model, Blender file, material and texture in your game folders. It shows each one in 3D, tells you where it is used, and keeps a copy of every version. It runs on your own computer, and AI agents can use it as well as you can.

[Get started](https://github.com/MakersWorkbench/lexicon/wiki/Getting-Started) · [Wiki](https://github.com/MakersWorkbench/lexicon/wiki) · [API](https://github.com/MakersWorkbench/lexicon/wiki/API) · [MCP](https://github.com/MakersWorkbench/lexicon/wiki/MCP-and-Agents) · [Releases](https://github.com/MakersWorkbench/lexicon/releases)

![The library](wiki/images/library-dark.webp)

## What it does

- **See everything in 3D.** Turn models around, scroll through skins and liveries, and check wireframes, parts and animations.
- **Know what depends on what.** Every line of code, scene, model and material that uses an asset.
- **Go back.** Each change to an asset is stored. Compare two versions side by side, or restore one.
- **Find it.** Every asset is tagged automatically, and search understands typos and synonyms. Add your own tags, collections, statuses and notes.
- **Keep your notes close.** Search your Obsidian vaults beside your assets.
- **Work with agents.** An MCP server lets Claude Code and others search, look at, tag and version assets. They can ask Lexicon how it works, too.
- **Script it.** The `lexicon` command and REST API do everything the window does.
- **Share it.** Links through S3, commits and releases through git and GitHub, and a hosted copy for your team.

![A model wearing a livery](wiki/images/livery.webp)

## Install

You need [Node.js](https://nodejs.org) 24 or newer, and Chrome or Edge. Blender, git and the GitHub CLI are optional.

```
git clone https://github.com/MakersWorkbench/lexicon.git
cd lexicon
npm install
npm start
```

Your browser opens at `http://localhost:4747`. Choose **Add a game** and give it a folder. Lexicon only reads your game; it writes there only when you restore, copy or commit something.

It is built and tested on Windows. The tests also run on Linux. macOS should work but has not been tested.

## Connect an agent

```
npm run lexicon -- connect
```

This prints the command that gives Claude Code, or another MCP client, Lexicon's tools in every project.

## What it reads

GLB, glTF, FBX, OBJ and s&box models, Blender files, PNG, JPG, WebP, SVG, KTX2 and TGA textures, and s&box materials. It works with Three.js, PlayCanvas, Babylon.js, Godot, Unity, Unreal, Roblox and s&box projects, or any folder with these files in it. [File Formats](https://github.com/MakersWorkbench/lexicon/wiki/File-Formats) has the details.

## Private by default

Your library stays on your computer, and only your computer can open it. There is no account and no tracking. Lexicon asks GitHub once a day if there is a new version, which you can turn off. [Security and Secrets](https://github.com/MakersWorkbench/lexicon/wiki/Security-and-Secrets) covers how keys are handled.

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md). Report security problems [privately](SECURITY.md).

## License

[Apache 2.0](LICENSE). Made by [TheMakersWorkbench](https://github.com/MakersWorkbench). The games in the screenshots are ours, and their art is not part of this license.
