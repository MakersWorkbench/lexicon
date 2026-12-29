# GetLexicon.xyz

The marketing page has its own npm dependencies. From this directory with Node 24, run `npm ci` and `npm run dev`. Use `npm run build` to export the production site into `out/`. Serve that folder at the domain root.

## GitHub Pages

In MakersWorkbench/lexicon, select **Settings → Pages → GitHub Actions**. The Pages workflow builds on changes to the website on main and also runs manually. Only the exported site is uploaded. The desktop library and its database are not used during builds.

The workflow reads the site origin and path from Pages at build time. The default URL is https://makersworkbench.github.io/lexicon/. When switching to `getlexicon.xyz`, set the domain in Pages settings and configure the apex DNS records using [GitHub's custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site). Run the Lexicon website workflow again to rebuild at the domain root. Enable HTTPS after the certificate is ready.

The three hero scenes are original illustrations. The product tour combines screenshots from Lexicon 1.7.0 with the model, parts, wireframe and note images from the project wiki. The agent diagrams are illustrative examples. Check replacement screenshots for private details before committing.
