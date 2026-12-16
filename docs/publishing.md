# Uploading the portfolio

## Before you share it

The Contact section in [index.html](../index.html) includes the author’s phone number and email address. A public repository makes these details visible to anyone. Review them **before the first public commit**. Choose a private repository if you only want to store the project.

## Store the files on GitHub

1. Create a [new repository](https://github.com/new). A name such as `portfolio` works well. This project already includes a README and a Git ignore file.
2. Open the extracted project folder. The first level should contain `index.html`, `app.js`, `three.js`, `tree.js`, `style.css`, `assets/`, `docs/`, `src/` and `tools/`.
3. Use the repository’s [file upload](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) and drag the contents of that folder into the upload window. Include `.nojekyll`, `.gitattributes` and `.gitignore` if hidden files are available. On macOS, Command+Shift+Period toggles hidden files in Finder. Leave out any `.git` directory.
4. Commit the files to `main`. Confirm that `index.html` appears alongside the README on the repository’s front page.

The ZIP and wallpaper downloads can stay on your computer. The website already includes everything it needs.

## Optional public website

Skip this section if the repository is for storage only. A published Pages website can be public even when the repository is private.

1. Open **Settings → Pages** in the repository.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose **main** and **/(root)**. Save the selection.
4. Once deployment finishes, use **Visit site** in the Pages settings. Open Projects and try a LabelIQ step to confirm that the scripts loaded.

GitHub documents [publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [site visibility and availability](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).
