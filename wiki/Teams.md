A team shares one Lexicon that runs on a server. Everyone opens it in a browser, or connects the Lexicon app to it and puts its assets straight into their own games.

You need a [hosted Lexicon](Local-and-Hosted) first. [TrueNAS and Unraid](TrueNAS-and-Unraid) have templates.

## Invite someone

1. Open the hosted Lexicon and sign in with its owner token.
2. Choose **Members**, then **Invite someone**.
3. Type a name, choose a role, and send the link to that person.

The link works once, for 7 days. There is no password and no email server. Send it privately, because whoever opens it first becomes that member.

Invite yourself too, so Activity shows your name. Keep the owner token for emergencies.

![The members of a team library](images/members.webp)

## Roles

| | Viewer | Editor | Admin |
| --- | --- | --- | --- |
| Search, view, download, add to their own games | Yes | Yes | Yes |
| Tag, collect, write notes, set statuses | No | Yes | Yes |
| Send games | No | Yes | Yes |
| Invite and remove people, change roles, remove games | No | No | Yes |

## Join

Open the link you were sent. Then either:

- **Join in this browser,** to use the library as a web page.
- **Copy the link** and use it in the Lexicon app, as below. The link works once, so do not join in the browser first.

Already joined in a browser and want the app too? On **Members** choose **Connect an app or agent**. It makes a link of your own for the app.

## Use team assets in your games

1. In the Lexicon app, choose **Connect** beside **Team libraries**, and paste the link.
2. Choose the library's name in the list on the left. You see everything in it, and nothing has been copied yet.
3. Open an asset, choose **Add to my game**, and pick the game and folder.

Lexicon fetches the asset with its textures, and with its code and sounds for a [playable](Playables) or [map](Maps). It never replaces a different file. It tells you the license when one is known, and what is left to connect.

**Back to my library** returns to your own.

From a terminal:

```
lexicon remote-add <link>
lexicon team-search crate
lexicon team-copy <id> my-game public/models
```

## Send your games

Editors and admins can send games from the app: **Send and manage**, then **Send games**. Lexicon says how much is new before it sends anything.

Pictures and current files always go. Code, Blender files, sound masters and old versions go only if you tick them.

- **Several people can send different games.** Sending replaces only the games you choose.
- **If someone else sent a game with the same id,** Lexicon stops and tells you. An admin can take it over with `lexicon push --replace`.
- **Check licenses first.** Many store licenses do not let you share the files with other people.

**Bring back tags and notes** merges what the team changed into your own library. The newest change wins.

## Agents

An agent on your computer can use `team_search`, `team_view` and `team_copy` as soon as the app is connected. To connect an agent straight to the server, see [MCP and Agents](MCP-and-Agents#connect-to-a-hosted-lexicon). It gets the role of the person whose key it uses.

## When someone leaves

On **Members** choose **Remove**. They are signed out everywhere at once. The games they sent and their tags stay. Files they already downloaded stay with them.

Lost a laptop? Open the sign-ins under your name and sign that one out.

## What it does not do

- A hosted Lexicon does not read game folders on its own server. Games are sent to it from the app.
- Everyone in a library sees all of it. For something private, run a second Lexicon.
- It is not live co-editing. Two people changing the same tag at once end with the newest one.
