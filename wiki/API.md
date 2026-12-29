The API does everything the window, command line and agents do. It speaks JSON over HTTP at `/api/v1`.

Your own Lexicon has live docs at [localhost:4747/docs](http://localhost:4747/docs), and an OpenAPI 3.1 file at `/api/v1/openapi.json` that most tools can turn into a client.

![The API docs](images/docs.webp)

## Try it

With Lexicon open:

```
curl "http://localhost:4747/api/v1/assets?query=truck&kind=model"
```

## Two ways to call

**Addresses** for the common things:

```
GET   /api/v1/assets?query=truck
GET   /api/v1/assets/{id}
PATCH /api/v1/assets/{id}
GET   /api/v1/github?repo=owner/name
POST  /api/v1/github
PUT   /api/v1/github
```

The last three list the assets in a [GitHub repository](Import-from-GitHub), import the ones you name, and choose the repository that opens first. Something [procedural](Procedural) is saved with the operation `procedural_save`.

**Operations** for everything. Each has a name, and takes its input as JSON:

```
curl -X POST http://localhost:4747/api/v1/ops/organize \
  -H "Content-Type: application/json" \
  -d '{"ids":["my-game:models/crate.glb"],"addTags":["prop"]}'
```

Operations that change nothing can also be called with GET.

## Asset ids in an address

Ids contain `:` and `/`, so encode them:

```js
const id = 'my-game:models/crate.glb';
const asset = await fetch(`http://localhost:4747/api/v1/assets/${encodeURIComponent(id)}`).then(r => r.json());
```

## Lists, numbers, yes and no

In an address, separate a list with commas (`kind=model,texture`) and use `true` or `false`. In JSON, use real lists and booleans. Dates are milliseconds since 1970.

## Signing in

A **local** Lexicon needs no token, because it only answers your own computer.

A **hosted** one needs a token with every request:

```
curl -H "Authorization: Bearer $LEXICON_TOKEN" https://your-address/api/v1/overview
```

The token can be a shared one or a member's own key, from **Members, Connect an app or agent**. A member's key allows what their [role](Teams#roles) allows, and Activity shows their name.

Never put a token in the address itself. Addresses end up in logs.

## Pictures and files

```
GET /api/v1/assets/{id}/picture?angle=front&size=800
GET /api/v1/assets/{id}/file
```

`picture` returns WebP, drawn as you ask: any `angle`, `skin`, `version`, `part`, `shading` or `size`. Only a local Lexicon can draw. `file` returns the asset, or a zip when it needs textures beside it.

`GET /api/v1/github/picture?repo=owner/name&path=props/lamp.glb` returns a small picture of an asset that is still on GitHub.

## Live events

`GET /api/v1/events` is a stream of server-sent events. `activity` says what someone did, `changed` says the library is different, and `work` says what Lexicon is busy with.

```js
const events = new EventSource('http://localhost:4747/api/v1/events');
events.addEventListener('activity', e => console.log(JSON.parse(e.data).text));
```

## Say who you are

Send `X-Lexicon-Agent: Build script`, and that name appears in the activity list.

## Errors

An error is JSON with one message: `{ "error": "No asset called ..." }`.

| Status | Means |
| --- | --- |
| 400 | Something in the input is wrong. The message says what |
| 401 | A token is needed |
| 403 | This token can only read, or the request came from another site |
| 404 | There is no such thing |
| 409 | It cannot be done here or now, such as restoring on a hosted copy |
| 415 | Send `Content-Type: application/json` |
| 422 | A file was refused because it holds a key |
| 429 | Too many sign-in tries |

## From a web page

A page on another site cannot change anything through the API, and browsers will not let it read answers. Call it from a script, a server or a desktop app instead.

Every address and input is in the [API Reference](API-Reference).
