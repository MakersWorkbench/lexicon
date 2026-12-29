Both can run a hosted Lexicon for you or your [team](Teams). Lexicon has a ready-made Docker image, `ghcr.io/makersworkbench/lexicon`, for Intel, AMD and ARM servers.

These templates are not in the TrueNAS or Unraid app catalogs yet, so you add them by hand.

## First, make a token

You sign in with it the first time. Any long secret of 20 or more characters works. In a terminal, `openssl rand -hex 32` makes one. Keep it in your password manager.

## TrueNAS

For TrueNAS 24.10 or newer.

1. Make a dataset for the library, such as `lexicon`, with the **Apps** preset. That lets the user `apps` (568) write to it.
2. Open **Apps, Discover Apps**, then the menu with three dots, and choose **Install via YAML**.
3. Name it `lexicon` and paste the text of [compose.yaml](https://github.com/MakersWorkbench/lexicon/blob/main/packaging/truenas/compose.yaml).
4. Change the two marked lines: the path of your dataset, and your token.
5. Save, and open `http://your-server:8180`.

## Unraid

1. Open a terminal on the server and fetch the template:

```
curl -fsSL -o /boot/config/plugins/dockerMan/templates-user/my-Lexicon.xml https://raw.githubusercontent.com/MakersWorkbench/lexicon/main/packaging/unraid/lexicon.xml
```

2. On the **Docker** tab choose **Add Container**, and pick **Lexicon** from the templates.
3. Type your token, and choose **Apply**.
4. Open `http://your-server:8180`.

## Then

1. Sign in with the token, choose **Members**, and invite yourself as an admin.
2. In the Lexicon app on your computer, choose **Connect** beside **Team libraries** and paste the link. At home without https, open **With an address and a token** and tick **Allow an address without https on my own network**.
3. [Send your games](Teams#send-your-games).

A hosted Lexicon does not look through the server's own shares. If your games are on the server, add the network folder as a game in the app on your computer and send it.

## From outside your home

Do not open port 8180 to the internet. Without https, anyone on the way can read the token. Use a VPN such as Tailscale or WireGuard, or put a web server with https in front, as in [Local and Hosted](Local-and-Hosted#host-it-with-docker).

## Update

Pull the new image. On Unraid choose **Check for Updates**, and on TrueNAS stop the app, pull the image and start it again. The library is kept, because it is in your dataset or `appdata` folder.

## Back it up

Everything is in the folder you gave it for `/data`. Include it in your server's snapshots or backups.
