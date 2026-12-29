Lexicon was made for AI agents as much as for people. Through [MCP](https://modelcontextprotocol.io), an agent can search your library, look at pictures of your assets, check where they are used, tag them, and store versions of its own work.

No Lexicon yet? An agent can [install it for you](Getting-Started#let-an-ai-agent-install-it).

## Connect Claude Code

**In every project:** run `lexicon connect`. It prints a `claude mcp add` command with the right path. Run that command.

**In one game only:**

```
lexicon connect "C:/Games/My Game"
```

This writes `.mcp.json` in that folder and adds Lexicon's skills.

**In the Lexicon folder itself** there is nothing to do.

Start a new session, then ask something like *what trucks do we have?*

## Connect another agent

Most MCP programs take a JSON setting like this. `lexicon connect` prints it with your real path:

```json
{
  "mcpServers": {
    "lexicon": {
      "command": "node",
      "args": ["--disable-warning=ExperimentalWarning", "C:/path/to/lexicon/src/mcp.js"]
    }
  }
}
```

A Lexicon that is open also serves MCP over HTTP at `http://localhost:4747/mcp`.

## Connect to a hosted Lexicon

```
claude mcp add lexicon --transport http https://your-address/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

This saves the token in Claude Code's own settings file. Get one of your own: on the hosted Lexicon choose **Members, Connect an app or agent**, and use the part of the link after the `#`. The agent gets your role, and a viewer's agent sees only the tools that change nothing.

To put team assets in your games, connect the agent to the Lexicon on your computer instead, and [connect that to the team](Teams#use-team-assets-in-your-games). Only that one can write in your game folders.

## Things to ask

- *Find a tree in any of my games that would suit a snowy level.*
- *Which models are too heavy, and why?*
- *What breaks if I rename the wheel part on this truck?*
- *Do we already have an explosion sound under two seconds?*
- *Add the canyon level to Lexicon as a map, with its sources and licenses.*
- *Add my island generator to Lexicon as a procedural map, and write down what each setting does.*
- *Look through this GitHub repository and show me the trees. Bring in the two that fit my game.*
- *Tag everything in this game by what it is.*
- *What changed between these two versions? Show me.*
- *What do my notes say about the booths?*
- *How do I back Lexicon up?*

## What an agent can do

There is one tool for each thing Lexicon does. These matter most:

| Tool | For |
| --- | --- |
| `overview`, `search`, `get` | Finding things |
| `view`, `compare` | Seeing them. These return pictures |
| `usage` | What depends on an asset |
| `versions`, `compare_versions`, `save_version`, `restore` | History |
| `organize`, `collection_save` | Tags, statuses, collections |
| `notes_search`, `note_get`, `notes_about` | Your Obsidian notes |
| `playable_save`, `map_save`, `procedural_save` | Keeping [working parts](Playables), [maps](Maps), and things [made by code](Procedural) with their seed and settings |
| `github_browse`, `github_look`, `github_import` | Finding assets in a [GitHub repository](Import-from-GitHub), seeing them, and bringing them in |
| `toolbox`, `toolbox_get`, `toolbox_save`, `toolbox_use` | [Skills and tools](Skills-and-Tools) for making things |
| `team_search`, `team_view`, `team_copy` | A [team](Teams) library, and putting its assets in your game |
| `cloud_status`, `cloud_backup` | [Backups](Backup) |
| `guide` | How to use Lexicon, from these pages |

The [MCP Reference](MCP-Reference) has all of them.

**Resources:** `lexicon://overview`, `lexicon://asset/{id}` and `lexicon://guide/{page}`.

**Prompts:** *Find an asset for a job*, *Tidy a project*, *Check before changing an asset* and *How do I do this in Lexicon?*

## Lexicon's own skills

Three skills in `.claude/skills` teach Claude Code how to use the tools well:

- **lexicon:** find before making, check use before changing, reuse across games
- **lexicon-tidy:** tag, group and audit a game's assets
- **lexicon-versions:** compare, restore, commit and share

`lexicon connect <folder>` copies them into a game. To have them in every project, copy them to `.claude/skills` in your home folder.

## Staying in control

- Each tool says whether it only reads, whether it replaces something, and whether it sends something off your computer. Your agent program uses that to decide when to ask you.
- Agents are told not to share, push or restore unless you asked, to bring in from GitHub only what you asked for, and to tell you its license.
- What an agent does appears in **Activity** under its name. Set the name with the `LEXICON_AGENT` environment variable.
- Agents cannot set or read keys and tokens. See [Security and Secrets](Security-and-Secrets).
- An agent can read everything in the library, including notes from any vault you add.
