# KayMX • Official Music

Use GitHub to store the source and Render to publish the site. The `docs` folder holds the complete website, including the artist artwork, nine release covers, local fonts, scroll effects and streaming links. It works without an install, a server process or API keys.

## 1. Upload the project to GitHub

1. Extract the ZIP on your device.
2. [Create a GitHub repository](https://github.com/new). A name such as `kaymx-music` works well. A private repository works for Render if you grant Render access.
3. In the repository, select **uploading an existing file** or **Add file → Upload files**. Drag the extracted `docs` folder, `render.yaml` and this `README.md` into the upload area together. Keep the folder structure intact.
4. Commit to the default branch, usually `main`. Confirm that `render.yaml` is at the top of the repository and that the website opens from `docs/index.html`. If you see only a ZIP or an extra enclosing folder, fix the layout before deploying.

## 2. Deploy with Render

1. In the [Render dashboard](https://dashboard.render.com/), select **New → Blueprint**.
2. Connect GitHub, choose this repository and select the branch you uploaded. Leave the Blueprint path as `render.yaml`.
3. Give the Blueprint a name and review the preview. It should show one static site named `kaymx-music`. If your workspace already uses that service name, change the name in `render.yaml` first.
4. Select **Deploy Blueprint**. When deployment finishes, open the assigned `onrender.com` address. Changes pushed to the linked branch trigger a fresh deployment.

### Manual alternative

If you prefer **New → Static Site**, use the settings below instead of creating a Blueprint. Use just one deployment method.

| Render field | Value |
| --- | --- |
| Branch | Your default branch, usually `main` |
| Root directory | Leave blank |
| Build command | `test -s docs/index.html` |
| Publish directory | `docs` |

The command checks that the homepage was uploaded. The HTML, CSS and JavaScript need no compilation.

## 3. Check the live site

- Tap **Listen now** and confirm that Xeno opens with both Spotify and YouTube Music.
- Open **Music** and tap each of the three covers. Select an individual song to check its own listening links.
- Check the singles, the phone menu and the **FX** switch. The links open the streaming services in another tab.

## Optional custom address

Once you control the DNS for `kay.mx`, open your Render static site and choose **Settings → Custom Domains → Add Custom Domain**. Enter `wav.kay.mx`.

At the DNS provider for `kay.mx`, create a **CNAME** with the name `wav` and the exact target shown by Render. Use only the hostname, without `https://` or a path. If the name already has a record, check what it serves before changing it. Return to Render, select **Verify** and wait for the certificate to be issued. Test the HTTPS address.

The project does not reserve a domain or change any DNS records.

## Optional GitHub Pages hosting

GitHub Pages can serve the same files directly. In the repository, go to **Settings → Pages → Build and deployment → Deploy from a branch**. Select your default branch and `/docs`, then save. Open the URL GitHub provides. GitHub Free requires a public repository for Pages. You can skip Pages if you use Render.

## Make updates

| File or folder | What to edit |
| --- | --- |
| `docs/index.html` | Homepage text, featured release, artist biography and artist profile links |
| `docs/catalogue.js` | Release data, credits, track times and service IDs |
| `docs/images/` | Album covers, logos and site photographs |
| `docs/style.css` | Colours, layout, typography and motion |
| `docs/app.js` | Album picker, menus and scrolling behaviour |
| `docs/fonts/` | Local fonts and their accompanying licence notices |

For a new release, follow the format of an existing entry in `catalogue.js`. Save the square cover as a WebP with the matching lowercase release ID. To feature it on the homepage, update the announcement, the main button’s `data-release` value and the social image in `index.html`. For social previews, use the full public URL of the cover once the final hostname is known.

Keep the font licence files with the site. No audio is bundled. Visitors listen through the linked music services.

## Official setup guides

- [Upload files to GitHub](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)
- [Render Blueprints](https://render.com/docs/infrastructure-as-code)
- [Render static sites](https://render.com/docs/static-sites)
- [Render custom domains](https://render.com/docs/custom-domains) and [DNS records](https://render.com/docs/configure-other-dns)
- [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
