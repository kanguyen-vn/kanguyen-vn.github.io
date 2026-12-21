# Kiet A. Nguyen · [kiet.here](https://kiet.here)

Edit the **source** branch. GitHub Pages serves **main**, which contains only the generated site. The public repository retains the readable code and its history.

## Make a change

Use Node.js 24. Run the following from the repository root.

```sh
git switch source
npm ci --ignore-scripts
npm run check
```

- Edit the page and its styles in `src/`. The order of scripts and styles in `src/index.html` determines bundle order.
- Edit the publications in `src/publications.js`. Put their thumbnails in `src/assets/work/`.
- Keep the CV at `src/assets/Kiet-Nguyen-CV.pdf` to preserve incoming links.
- Use a local static server to preview `dist/`. Analytics only loads on the public domain.

The build removes development comments, compresses the HTML and styles, and shortens local JavaScript names. It preserves the GSAP license headers and font licenses. Only referenced assets and the Pages domain files are copied. There are no source maps. Keep all secrets out of the source and the build.

## Release

Push your edits to `source`. GitHub Actions builds and tests that revision and saves the portfolio artifact. Review the result, then run `npm run release` from a clean, synchronized `source` checkout with push access. This rebuilds and tests the site and pushes the generated files to `main`. GitHub Pages deploys that commit automatically.

The release script uses a temporary Git index. It leaves your checkout in place, refuses to overwrite unexpected changes to main, and never force pushes. To undo a change, revert the edit on `source`, push, and release again.
