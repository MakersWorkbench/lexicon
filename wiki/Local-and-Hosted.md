Lexicon runs in one of two ways. Most people need only the first.

| | Local | Hosted |
| --- | --- | --- |
| Runs on | Your computer | A server, such as Railway |
| Who can open it | Only that computer | People you [invite](Teams), and anyone with a token |
| Reads game folders and stores versions | Yes | No, it receives them from the app |
| Search, view in 3D, compare versions | Yes | Yes |
| Tags, collections, statuses, notes | Yes | Yes |
| Download, API, MCP | Yes | Yes |
| Put an asset in a game on your computer | Yes | Yes, [through the app](Teams#use-team-assets-in-your-games) |
| See [procedural](Procedural) maps and things | Yes | Yes. Their code only when sent with `--code` |
| Add or change something procedural | Yes | No, do it in the app and send it again |
| [Browse GitHub](Import-from-GitHub) and bring in assets | Yes | No, do it in the app and send the pack |
| Restore, git, Blender | Yes | No |

The app on your computer reads your games and sends them to the hosted one. It also brings assets from there into your games. [Teams](Teams) explains how people work together on it.

## Local

`npm start` is all there is. It answers only `localhost`, needs no account and sends nothing anywhere, apart from the [update check](Updating), which you can turn off.

To use another port, set `"port"` in `config.json` or run `lexicon serve --port 5000`.

## Host it on Railway

1. Fork the [Lexicon repository](https://github.com/MakersWorkbench/lexicon) on GitHub.
2. On [Railway](https://railway.com), make a new project from your fork. It finds `railway.json` and the `Dockerfile` by itself.
3. Add a **volume** to the service, with the mount path `/data`.
4. Add a variable named `LEXICON_TOKEN`. Its value is a long secret that you make up. See below.
5. Under **Networking**, generate a domain.
6. Open the address and sign in with the token.

## Host it on TrueNAS or Unraid

See [TrueNAS and Unraid](TrueNAS-and-Unraid).

## Host it with Docker

On any server with Docker:

```
git clone https://github.com/MakersWorkbench/lexicon.git
cd lexicon
echo "LEXICON_TOKEN=$(openssl rand -hex 32)" > .env
chmod 600 .env
docker compose up -d
```

It listens on port 8080 of that server only. Put a web server with https in front of it. With [Caddy](https://caddyserver.com), the whole configuration is:

```
lexicon.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

## Host it without Docker

With Node.js 24 on the server:

```
npm ci --omit=dev
LEXICON_MODE=hosted LEXICON_DATA=/var/lib/lexicon LEXICON_TOKEN_FILE=/etc/lexicon/token npm run server
```

## Tokens

Make one with `openssl rand -hex 32`, or:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- `LEXICON_TOKEN` can do everything. It needs at least 20 characters, and a hosted Lexicon will not start without it.
- `LEXICON_READ_TOKEN` is optional. It can look and download but change nothing. It has no name, so for people it is better to [invite](Teams#invite-someone) them.

These two are shared, so nobody can tell who used them. Use the owner token to set things up, then invite people by name, yourself too.

Changing a token and restarting signs out everyone who used that token. Members keep their own keys. Remove them under **Members**.

## Send your library to it

In the app, choose **Connect** beside **Team libraries**, paste an [invite link](Teams#join), and then choose **Send and manage, Send games**.

With the owner token instead, on the computer that has the games:

```
lexicon remote-add web https://your-address
lexicon push --dry
lexicon push
```

`remote-add` asks for the token without showing it, and your operating system keeps it safe. See [Security and Secrets](Security-and-Secrets).

A push sends the catalog, the pictures and the current files. Add what else you want there:

| Option | Also sends |
| --- | --- |
| `--games one,two` | Not an extra: sends only these games |
| `--history` | Every old version |
| `--sources` | Blender files, and the masters and projects of sounds |
| `--code` | The code of your [playables](Playables) and [maps](Maps), and the files that built a map. Without it, the hosted Lexicon shows them and their models, but not their code |
| `--notes` | The text of your Obsidian notes |

Later pushes send only what is new. The paths of your folders are not sent.

## Bring changes back

```
lexicon pull
```

This merges tags, notes, statuses and collections made on the hosted copy. If both sides changed the same asset, the newest change wins.

## More than one person

Invite people, and each has a name and a role. Several people can send games: sending replaces only the games you send. See [Teams](Teams).

## Use it with an agent or a script

Point a script at `https://your-address/api/v1`, and an agent at `https://your-address/mcp`. Send the token with each request. See [API](API) and [MCP and Agents](MCP-and-Agents#connect-to-a-hosted-lexicon).
