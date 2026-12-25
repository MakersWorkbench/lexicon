Open any asset to look at it closely. Models and Blender files turn in 3D, materials are shown on a ball, and textures can be zoomed. Sounds and music play, with their waveform: see [Audio](Audio).

## Moving around a model

- **Drag** to turn it.
- **Scroll** to move closer or further.
- **Right-drag** to slide it sideways.
- **Spin** turns it slowly by itself.
- **Reset view** goes back to the start.
- **Save picture** saves what you see as a PNG.

## Ways to look at it

The menu at the top of the viewer changes how the model is drawn.

| Shading | Good for |
| --- | --- |
| Material | How it looks in a game |
| Clay | Judging shape without paint |
| Wireframe | Seeing where the triangles are |
| Normals | Finding flipped or badly smoothed faces |
| UV checker | Checking texture layout and stretching |
| By material | Seeing which faces use which material, one color each |

![A wireframe view](images/wire.webp)

## Parts

**Parts** lists each part by the name it has in the file, with how often your code mentions it. Choose one to see it alone. **Spread parts** lays the parts out side by side, which helps with files that hold a whole kit of pieces.

![The parts of a model](images/parts.webp)

If a model is a kit, Lexicon can lay it out that way every time. See `kits` in [Adding Games](Adding-Games#every-setting-for-a-game).

## Animations

When a model has animations, a menu lets you pick one and play it.

## Materials and textures

Choose any material or texture on a model's page to open it. Materials can be shown on a sphere, cube, flat sheet or knot, repeated up to 8 times. A material lists its color, roughness, metalness and maps, and every model that uses it. A texture shows its size, format and type.

![Materials](images/materials.webp)

Many textures live inside a model file. Lexicon lists those too, marked **inside a model**.

## Blender files

Lexicon opens a copy of each `.blend` in the background with its scripts turned off, and keeps a preview. You see the scene without starting Blender. **Open in Blender** opens the real file.

If a scene stands on a very large floor, the floor stays visible but the view frames the subject.

## From the command line, a script or an agent

```
lexicon view "Big Truck" --angles front,left,top
lexicon view "Big Truck" --skin "Blank sheet" --shading wireframe --out pictures
lexicon compare id1 id2 id3
```

`view` draws any angle, skin, version, part or shading. `compare` puts up to 36 assets on one numbered sheet. Agents use the same two tools to see your assets.
