What Lexicon reads, and how much it can tell you about each.

## Models

| Format | Shown in 3D | Notes |
| --- | --- | --- |
| `.glb`, `.gltf` | Yes | Everything: parts, materials, textures, animations, variants. Draco and KTX2 compression work |
| `.fbx`, `.obj` | Yes | If a `.glb` of the same name is beside it, the two count as one asset |
| `.vmdl` | Yes, from its source mesh | s&box and Source 2. Material groups become skins |

## Blender

`.blend` files are shown in 3D when Blender is installed. Lexicon also reads their objects, materials and the Blender version, and pairs each file with the models made from it.

A match is made from names, folders, export scripts and shared part names. If it is wrong, choose **Change** under Blender source, or use `lexicon link-source`.

## Textures

`.png`, `.jpg`, `.webp`, `.svg`, `.ktx2` and `.tga`. TGA files are listed and stored, but have no picture.

Lexicon works out what a texture is for from the end of its name:

| Type | Example |
| --- | --- |
| Color | `brick_color.png`, `brick_albedo.png` |
| Normal | `brick_normal.png` |
| Roughness | `brick_roughness.png` |
| Metalness | `brick_metalness.png` |
| Ambient occlusion | `brick_ao.png` |
| Height | `brick_height.png` |

Textures that share a name become one **texture set**, shown as a material.

## Materials

- Materials inside models
- Texture sets
- `.vmat` and `.tmat` from s&box
- `.sbs` and `.tcraft` graphs, linked to the textures they made

## Notes

Markdown files in the [vaults](Notes-and-Obsidian) you add.

## Not covered

Sound, video, fonts and compiled engine files are not read. Neither are Unity `.prefab` models or Unreal `.uasset` files, though the source models beside them are.
