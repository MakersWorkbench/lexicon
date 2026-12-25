What Lexicon reads, and how much it can do with each kind of file.

- **Shown in 3D** means you can turn it around, and see its parts, triangles, size and materials.
- **Saved picture** means Lexicon shows the small picture the engine stored in the file.
- **Listed** means Lexicon finds it, tags it, tracks where it is used and keeps every version, but cannot draw it. These are closed or compiled formats.

- **Played** means you can listen to it, see its waveform, and read its length and loudness.

Nothing needs to be installed for any of this, except Blender for `.blend` files. Lexicon never changes the original.

## By engine

| Engine | Shown in 3D | Materials and textures | Saved picture or listed |
| --- | --- | --- | --- |
| Unity | `.prefab`, and `.asset` meshes | `.mat` | |
| Unreal | `.psk`, `.pskx` | | Saved picture: `.uasset` meshes, textures and materials |
| Godot | `.tscn`, `.escn` | `.tres` | Listed: `.scn`, `.mesh` |
| Roblox | `.rbxm`, `.rbxmx`, `.rbxl`, `.rbxlx`, `.mesh` | Colors and textures inside them | |
| Source, GoldSrc | `.mdl`, `.smd`, `.dmx` | `.vmt`, `.vtf`. Skin families become [skins](Skins-and-Liveries) | |
| s&box, Source 2 | `.vmdl`, from its source mesh | `.vmat`, `.tmat` | |
| PlayCanvas | `.glb`, and its older `.json` models | Inside models | |
| Three.js | `.glb`, and its `.json` scenes and geometry | Inside models | |
| Babylon.js | `.babylon` | Inside models | |
| libGDX | `.g3dj`, `.g3db` | Inside models | |
| Defold | `.model` | From the `.model` file | Listed: `.glbc` |
| Stride | `.sdm3d` | `.sdmat`, `.sdtex` | |
| Panda3D | `.egg` | Inside models | Listed: `.bam` |
| Ogre | `.mesh` | `.material` | |
| Cocos Creator, Cocos2d-x | `.glb`, `.gltf`, `.fbx` | `.mtl` | Listed: `.c3b`, `.c3t` |
| CryEngine | Its source models | `.mtl` | Listed: `.cgf`, `.cga`, `.chr`, `.skin` |
| O3DE | Its source models | `.material` | Listed: `.azmodel` |
| jMonkeyEngine | Its source models | `.j3m` | Listed: `.j3o` |
| Quake and id Tech | `.mdl`, `.md2`, `.md3`, `.mdc`, `.md5mesh`, `.iqm` | | Listed: `.mdr`, `.mdx`, `.iqe` |
| Minecraft and block games | `.bbmodel`, `.blockymodel`, Bedrock `.json` | Inside models | |
| GameMaker | `.obj`, `.fbx` and other exports | | Listed: `.d3d`, `.vbuff` |
| MonoGame | Its source models | | Listed: `.xnb` |
| Wicked Engine, Gamebryo, RenderWare | | | Listed: `.wiscene`, `.nif`, `.dff` |
| Bevy, Flax, raylib, LÖVE and others | `.glb`, `.gltf`, `.fbx`, `.obj` | Inside models | Listed: `.m3d` |

[Adding Games](Adding-Games#what-each-engine-needs) says which folder to choose and what to set for each engine.

## Models from any program

| Format | Shown in 3D | Notes |
| --- | --- | --- |
| `.glb`, `.gltf`, `.vrm` | Yes | Everything: parts, materials, textures, animations, variants. Draco and KTX2 compression work. The first glTF, 1.0, does not |
| `.fbx`, `.obj` | Yes | If a `.glb` of the same name is beside it, the two count as one asset |
| `.dae`, `.zae`, `.usd`, `.usda`, `.usdc`, `.usdz` | Yes | |
| `.stl`, `.3mf`, `.amf`, `.ply` | Yes | |
| `.3ds`, `.ase`, `.x`, `.lwo`, `.lws`, `.lxo`, `.ac`, `.cob`, `.off`, `.b3d`, `.ogex`, `.ms3d`, `.q3o`, `.hmp`, `.ndo` | Yes | |
| `.x3d`, `.wrl` | Yes | |
| `.vox`, `.qb` | Yes | Voxels |
| `.pmx` | Yes | |
| `.splat`, `.spz`, `.ksplat`, and `.ply` splats | Yes, as colored points | |
| `.ma`, `.mb`, `.max`, `.c4d`, `.ztl`, `.skp`, `.3dm`, `.abc` | Listed | Export a `.glb` or `.fbx` beside it to see it |

## Blender

`.blend` files are shown in 3D when Blender is installed. Lexicon also reads their objects, materials and the Blender version, and pairs each file with the models made from it.

A match is made from names, folders, export scripts and shared part names. If it is wrong, choose **Change** under Blender source, or use `lexicon link-source`.

## Textures

| Format | Picture |
| --- | --- |
| `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.avif`, `.svg` | Yes |
| `.tga`, `.bmp`, `.tif`, `.tiff`, `.psd`, `.psb`, `.pcx` | Yes |
| `.hdr`, `.exr` | Yes, brightened or darkened to fit a screen |
| `.dds`, `.vtf`, `.ktx2`, `.ktx`, `.pvr` | Yes, except cube maps |
| `.ase`, `.aseprite` | Yes, the first frame |
| `.astc`, `.basis`, `.pkm`, `.kra`, `.xcf`, `.afphoto` | Listed |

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

## Sounds and music

| Format | Played | Notes |
| --- | --- | --- |
| `.wav`, `.mp3`, `.ogg`, `.oga`, `.opus`, `.flac`, `.m4a`, `.aac`, `.weba` | Yes | |
| `.aif`, `.aiff` | Yes | Lexicon makes a WAV copy with the same samples to play |
| `.loop`, `.loopproj`, `.scsession`, `.scraft`, `.als`, `.flp`, `.rpp`, `.aup3`, `.cpr`, `.ptx` | Listed | Projects from LoopCraft, SoundCraft, Ableton Live, FL Studio, Reaper, Audacity, Cubase and Pro Tools |
| `.xm`, `.s3m`, `.it`, `.mod`, `.mid`, `.midi`, `.sf2`, `.sfz`, `.wma` | Listed | |
| `.wem`, `.bnk`, `.bank`, `.fsb` | Listed | Wwise and FMOD |
| `.sound`, `.vsnd` | Listed | s&box and Source 2. A `.sound` file is linked to the recordings it plays |

Unreal sounds inside `.uasset` files are listed too. The recordings that a LoopCraft, SoundCraft or Reaper project names are kept with that project, not as assets of their own. [Audio](Audio) has the rest.

## Materials

- Materials inside models
- Texture sets
- The material files in the engine table above
- `.sbs` and `.tcraft` graphs, linked to the textures they made

A material shows its colors, textures, roughness and metalness. Effects written in a custom shader are not run, so those can look plainer than in the game.

## Files that belong together

Some models are spread over several files, such as `.mdl` with `.vvd` and `.vtx`, `.gltf` with `.bin`, or `.obj` with `.mtl`. Lexicon treats them as one asset. When any of them changes, that is a new version of the model.

## Limits

- **Unity** files must be saved as text. Materials with a custom shader may show without their textures.
- **Unreal** meshes inside `.uasset` cannot be turned around. Unreal does not document how they are stored. A cooked file has no saved picture.
- **Roblox** meshes and pictures that are stored on Roblox are not in your file, so those parts show as boxes.
- **Splats** are drawn as points, not as soft blobs.
- `.psk`, `.qb`, Aseprite, `.pcx`, `.ksplat`, Unity `.asset` meshes, Bedrock and PlayCanvas `.json` models, and Cocos Creator, CryEngine, O3DE, Ogre and jMonkeyEngine materials were built from how those formats are described, and tested only with small files we made. If one of yours looks wrong, please [send it to us](https://github.com/MakersWorkbench/lexicon/issues).

## Notes

Markdown files in the [vaults](Notes-and-Obsidian) you add.

## Not covered

Video, fonts, compiled game packages such as `.pak`, `.vpk` and `.pck`, Unreal levels and Unity asset bundles are not read.
