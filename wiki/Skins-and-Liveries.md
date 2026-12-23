A skin is a different look for the same model: a paint job, a livery, a color variant. When a model has more than one, they appear in a strip under the viewer. Click one, or press `←` and `→`, to see it on the model.

![A car wearing a livery](images/livery.webp)

## Where skins come from

Lexicon finds these by itself:

- **glTF material variants** inside a `.glb` or `.gltf`
- **s&box material groups** in a `.vmdl`

You can describe others with a rule, or add one by hand.

## A rule for texture files

If a game keeps its skins as separate textures, add `skins` to that game in `config.json`:

```json
"skins": [
  {
    "model": "models/cars/*/car.glb",
    "textures": "paint/{folder}/*.png",
    "material": "Paint",
    "slot": "color"
  }
]
```

- `model` says which models the rule is for. `*` matches a name and `**` matches any folders.
- `textures` says where their skins are. `{folder}` becomes the name of the folder the model is in, and `{name}` becomes the model's file name.
- `material` is the material that changes. Leave it out to change all of them.
- `slot` is `color`, `normal`, `rough`, `metal` or `emissive`. It is `color` when left out.

So `models/cars/truck/car.glb` gets every PNG in `paint/truck` as a skin.

## Blank sheets

A texture with `blank` or `template` in its name is treated as a blank livery: the sheet you paint on. It comes last in the strip, so you can see the bare shape.

![The blank sheet on the same car](images/livery-blank.webp)

**Livery sheets** in the list on the left gathers every livery and blank sheet.

![Livery sheets](images/liveries.webp)

## Making a new livery

1. Find the model's blank sheet and choose **Share, Download**.
2. Paint on it. Keep the size and layout the same.
3. Save it beside the model's other sheets.
4. Lexicon notices, and the new livery appears in the strip.

## Adding a skin by hand

On a model's Details tab, choose **Add a skin**, or:

```
lexicon add-skin <model id> "Night race" --maps '[{"material":"Paint","slot":"color","texture":"<texture id>"}]'
```

This only affects the viewer. To remove one: `lexicon remove-skin <model id> "Night race"`.

## Skins kept in code

Some games set colors in code instead of files. A small [adapter](Adding-Games#adapters) can read them.
