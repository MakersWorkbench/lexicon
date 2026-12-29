# Changes

## 1.8.0

- **Procedural maps and things:** keep the code that makes an island, a dungeon, a tree or a rock, with its seed, its settings and the results worth keeping. Choose **Add** beside **Procedural**. [How it works](https://github.com/MakersWorkbench/lexicon/wiki/Procedural)
- **Browse GitHub:** paste the address of a repository, look through its models, textures and sounds, and bring in the ones you select. Their license comes along. Any repository works, and you can choose one to open first. [How to import](https://github.com/MakersWorkbench/lexicon/wiki/Import-from-GitHub)

## 1.7.0

- **Teams:** host a Lexicon and invite people with a link. Each person has a name and a role, and Activity shows who did what. No passwords or email server. [How teams work](https://github.com/MakersWorkbench/lexicon/wiki/Teams)
- **Use hosted assets in your own games:** connect the Lexicon app to a team library, look around in it, and choose **Add to my game**. Agents can do the same
- **Several people can send games** to one team library. Sending replaces only the games you send
- **Back up to a USB stick or portable SSD,** with no account or internet. [How backups work](https://github.com/MakersWorkbench/lexicon/wiki/Backup)
- **Back up to iCloud Drive, Google Drive or OneDrive.** Google Drive and OneDrive also make links to share. [Google Drive and OneDrive](https://github.com/MakersWorkbench/lexicon/wiki/Google-Drive-and-OneDrive)
- **TrueNAS and Unraid:** a ready-made Docker image, with a template for each. [How to install them](https://github.com/MakersWorkbench/lexicon/wiki/TrueNAS-and-Unraid)
- **What's new** opens once after an update, and is in the list on the left
- **Join our Discord,** at the bottom left, for help and ideas

## 1.6.0

- **Shorter lists:** parts and working files are left out of lists and counts: what sits inside a model, the separate images of a texture set, raw bakes, and anything tagged `working file`. **Parts and working files** under the search bar shows them, as does `parts` in the API, the command line and for agents

## 1.5.0

- **Skills and tools:** keep AI skills, scripts, generators and other tools for making things, with versions, tags and search. Add a folder or a `.skill` or `.zip` file, write one in the window, or find the skills already on your computer. Put one in any game, or a skill in every project. Agents look there before they work out how to make something

## 1.4.0

- **Update now:** when a new version is out, the app shows what changed, with **Update now** and **Update later**. It downloads and checks the update, closes, and opens again in the new version. If the new version does not start, the one you had is put back
- The install commands keep the version you have until the new one is in place

## 1.3.0

- **Audio:** sound effects, music, voices and ambience are kept, versioned, tagged and searched like everything else. Play them in the window, see their waveform, length and loudness, and find where the code plays each one. What a game plays is linked to its master and its music project
- **Maps:** keep a whole place from a game, such as a city or a canyon, with its land, models, textures and code, its sources and licenses, and how it was built. Copy it to another game with its credits and a list of what to connect
- **Categories** in the list on the left, for whatever you are looking at, with everything Lexicon could not place under **Uncategorized**
- **Downloaded:** a place for assets you bought or downloaded, with their source and license. Files in your games that came from a pack are recognized
- The window keeps answering while Lexicon scans
- A playable's category follows the game's own words first

## 1.2.0

**Playables: models together with their working code.** Lexicon now finds the booths, machines, characters and vehicles in your games, and keeps each one's models, textures, sounds, code, rules and tests together.

- A changed rule is a new version. See the lines that changed, and restore the model and code together
- Search for `claw machine with working code`
- Read the code in the window, on the command line or through an agent
- Copy one to another game with everything it needs, and a list of what to connect
- Make or correct one yourself

**Also new:**

- Small words such as `a` and `with` no longer get in the way of a search
- S3 backups leave out code files that hold a key, and hosted Lexicons get code only when you ask for it

## 1.1.0

**An app for Windows, macOS and Linux.** One command installs it, without administrator rights. It opens in a window of its own and needs no Node.js.

**Files from many more engines:**

- Shown in 3D: Unity prefabs and meshes, Godot scenes, Roblox places, models and meshes, Source and Quake models, and the own formats of Three.js, PlayCanvas, Babylon.js, libGDX, Defold, Stride, Panda3D and Ogre
- Unreal `.uasset` files, with the picture Unreal saved in them
- Collada, USD, STL, 3DS, VRM, X3D, voxels, Blockbench, Gaussian splats and more than 20 other model formats
- Materials from Unity, Godot, Source, Stride, Cocos Creator, CryEngine, O3DE, Ogre and jMonkeyEngine
- Pictures for TGA, PSD, DDS, VTF, HDR, EXR, TIFF, BMP, KTX, PVR and Aseprite textures
- Closed formats, such as Maya and CryEngine models, are listed, tagged and versioned

**Also new:**

- Scenes in Unity, Godot, Unreal and Cocos Creator count as places where an asset is used
- Lexicon recognizes the projects of 26 engines
- A prompt that lets an AI agent install Lexicon
- Models made of several files, such as OBJ with MTL, are kept together in each version

## 1.0.0

The first release.

- 3D viewer for models, Blender files and materials, with skins, liveries, parts, animations and shading modes
- Where each asset is used, down to the line of code
- Every version stored, compared and restored
- Automatic tags on every asset, and search that understands typos, plurals and synonyms
- Obsidian vault search beside your assets
- Command line, REST API and MCP server that can all do the same things
- S3 sharing and backup, git and GitHub, and a hosted mode for Railway, Docker or any server
- Daily update check
