The window has a list on the left, a search bar at the top, and your assets as pictures.

![The library in the dark theme](images/library-dark.webp)

## The list on the left

- **Library:** models, [playables](Playables), [maps](Maps), [audio](Audio), Blender files, materials, textures, favorites and everything. **Livery sheets** and **Has skins** appear once you have some.
- **Categories:** what the assets on this page show, such as vehicles, buildings and props. Choose one to see only those, and choose it again to see everything. The list follows what you are looking at, so in one game it shows that game's categories. **Uncategorized** holds what Lexicon could not place. See [Categories](Search-and-Tags#categories).
- **Procedural:** maps and things your code makes from a seed. **Add** beside the heading adds one. See [Procedural](Procedural).
- **Skills and tools:** what you make things with. See [Skills and Tools](Skills-and-Tools).
- **Games:** one entry for each game. **Add** beside the heading adds another.
- **Downloaded:** assets you bought or downloaded, apart from your games. **Add** beside the heading adds a folder of them. See [Downloaded Assets](Adding-Games#downloaded-assets).
- **Browse GitHub,** under Downloaded: look through a repository and bring in the assets you select. See [Import from GitHub](Import-from-GitHub).
- **Team libraries:** hosted Lexicons you are connected to. Choose one to look around in it. See [Teams](Teams).
- **Collections:** sets you make yourself. See [Organizing](Organizing).
- **Tags:** the tags people and agents have added.
- **Notes:** your Obsidian vaults. See [Notes and Obsidian](Notes-and-Obsidian).
- **Backup:** USB drives, iCloud, Google Drive, OneDrive and S3. See [Backup](Backup).
- **Members:** on a hosted Lexicon, who is in the team. See [Teams](Teams).
- **Problems:** things worth fixing. See [Organizing](Organizing#problems).
- **Activity:** what you, your agents and Lexicon have done lately.
- **Deleted assets:** files that are gone from a game but still stored. See [Versions](Versions#deleted-assets).
- **API** opens the API docs, and **Guide** opens this guide.
- **What's new:** what the latest version brought. It also opens by itself once after an update.
- **Join our Discord:** help, ideas and news from other people who use Lexicon.
- **Check for updates:** see [Updating](Updating).
- **Switch to dark** or **Switch to light** changes the theme. Lexicon starts in the one your computer uses.

On a small screen the list hides behind the **Library** button.

## Cards

Each card shows a picture, the name and the main facts, such as triangles, size, number of skins and version.

- **Move the mouse across a model** to spin it.
- **Choose the play button on a sound** to hear it.
- **Click** to open it.
- **Star** it to make it a favorite.
- **Tick** cards to select several. Shift-click selects a run, and Ctrl-click adds one.
- **The slider** at the top changes the size of the pictures.
- **The buttons under the search bar** narrow the list by game, category and more.

With assets selected, a bar offers **Tag**, **Add to collection**, **Status**, **Copy ids** and **Commit**.

## An asset's page

![A model open in the viewer](images/model.webp)

The viewer is on the left. See [Viewing Assets](Viewing-Assets). On the right are the tabs:

- **Details:** triangles, vertices, draw calls, dimensions, file, dates, tags, collections, notes, Blender source, materials and textures.
- **Place:** for [maps](Maps), where it is, its sources and licenses, and how it was built.
- **Procedural:** for something [made by code](Procedural), its seed, settings and the results worth keeping.
- **Code** and **Connect:** for [playables](Playables) and maps, its files and what it needs.
- **Used in:** code lines, scenes and other assets that use it. See [Where an Asset Is Used](Where-an-Asset-Is-Used).
- **Parts:** each part of the model. Choose one to see it alone.
- **Versions:** every stored version. See [Versions](Versions).
- **Share:** download, copy to another game, a link to share, and git. In a team library, **Add to my game**.

**Created** says where the date came from: the first git commit when there is one, otherwise the date on the file.

## Keyboard

| Key | Does |
| --- | --- |
| `/` | Search |
| `←` `→` | Previous or next skin |
| `[` `]` | Previous or next asset in the list |
| `Esc` | Back, or clear the selection |

## It keeps itself up to date

While Lexicon is open it watches your game folders. Save a model in Blender or export a new texture, and a few seconds later the new version is stored and its picture redrawn. Anything an agent does shows up right away too.
