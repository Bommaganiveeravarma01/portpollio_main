# Veera Varma Bommagani · Meridian

My portfolio at NIT Warangal, Class of 2029. A flowering tree connects seven sections covering my background, competitive programming, technical skills, projects, highlights, education and contact details.

![Meridian on desktop with the spring canopy, butterfly and koi](docs/preview.jpg)

[Mobile preview](docs/mobile.jpg) · [LabelIQ walkthrough](docs/project.jpg) · [Interaction guide](docs/controls.md)

## Explore

Scroll to turn the tree, or open a branch to jump to a section. In **Projects**, select a step to see how [LabelIQ](https://github.com/Bommaganiveeravarma01/LabelIQ) reads a package label, checks its lettering and prepares a report for review.

The scene combines Three.js, GLSL, Canvas 2D and Web Audio. Visitors can change the season, rotate the tree, pause motion and save a picture. A simpler canvas rendering is available when WebGL is unavailable. Fonts, graphics and runtime scripts are included in the repository.

## Run locally

The static site is ready to serve. From the repository root, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local portfolio](http://127.0.0.1:8000/). Press Ctrl+C in the terminal to stop the server.

## Edit

| File or folder | Purpose |
| --- | --- |
| [index.html](index.html) | Portfolio text, links, navigation and inline illustrations |
| [app.js](app.js) | Menu, audio, motion preferences, badges and project walkthrough |
| [src/scene](src/scene) | Tree geometry, shaders, camera, seasonal scenery, butterfly and animation |
| [src/styles](src/styles) | Page layout, typography, branch labels and responsive styles |
| [assets](assets) | Fonts, icons, achievement images and third-party licenses |
| [tools](tools) | Source builder, validation, offline exporter and Screen Studio template |

Edit the HTML and app script directly. After changing a file in `src/`, rebuild and commit the updated `tree.js` and `style.css` alongside the source. The optional tools use only Python 3 and its standard library.

```sh
python3 tools/build.py
python3 tools/build.py --check
```

The check compares the generated files with their sources and verifies local file references and HTML IDs. To create portable copies of the website and Screen Studio, run `python3 tools/export.py`. Open either HTML file from the generated `export/` directory. Screen Studio lets you compare the site at different viewport sizes.

## GitHub Pages

The publishing entry point is [index.html](index.html) in the repository root. The [publishing guide](docs/publishing.md) covers uploads and GitHub Pages settings.

## Credits

[Three.js](assets/THREE-LICENSE.txt) is distributed under the MIT license. [DM Sans](assets/DM-Sans-LICENSE.txt) and [Space Grotesk](assets/Space-Grotesk-LICENSE.txt) use the SIL Open Font License. Platform icons and badge artwork belong to their respective owners. See [artwork notes](Artwork.txt) for details about the scene.
