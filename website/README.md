# GetLexicon.xyz

The marketing page has its own npm dependencies. From this directory with Node 24, run `npm ci` and `npm run dev`. Use `npm run build` to export the production site into `out/`. Serve that folder at the domain root.

## GitHub Pages

In MakersWorkbench/lexicon, select **Settings → Pages → GitHub Actions**. The Pages workflow builds on changes to the website on main and also runs manually. Only the exported site is uploaded. The desktop library and its database are not used during builds.

The site deploys at https://getlexicon.xyz/ with no repository prefix. Leave NEXT_PUBLIC_BASE_PATH unset for this domain. Run `node verify-export.mjs` after building to check the exported stylesheet and script URLs before deploying.

The three hero scenes are original illustrations. The product tour combines screenshots from Lexicon 1.7.0 with the model, parts, wireframe and note images from the project wiki. The agent diagrams are illustrative examples. Check replacement screenshots for private details before committing.
