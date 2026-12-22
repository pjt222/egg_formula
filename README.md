# eggplotr

An interactive 3D view of the universal egg shape formula by Narushin, Romanov & Griffin.
Move the sliders for the formula's four parameters and see the egg as a surface, a wireframe or a point cloud.

**Live site:** https://pjt222.github.io/egg_formula/

## The formula

The formula describes an egg's profile by four parameters: the egg length `L`, the maximum breadth `B`,
the axis shift `w` (the distance between the position of maximum breadth and half-length), and the
diameter at one quarter of the egg length from the pointed end, D<sub>L/4</sub> (`DL4` in the code).
The site rotates that profile around the long axis. The Info view shows the
equation in short form; the full expressions are in `js/egg-formula.js`.

> Narushin, V. G., Romanov, M. N., & Griffin, D. K. (2021). Egg and math: introducing a universal formula
> for egg shape. *Annals of the New York Academy of Sciences*, 1505(1), 169–177.
> https://doi.org/10.1111/nyas.14680

## Development

The site is a static page built with [Vite](https://vite.dev/) and [Three.js](https://threejs.org/).
The Node version is in `.nvmrc`.

```bash
npm install
npm run dev      # development server
npm test         # unit tests (Vitest)
npm run test:browser  # browser tests (Playwright); once before: npx playwright install --only-shell chromium
npm run build    # production build in dist/
npm run preview  # serve the production build
```

A push to `main` runs the tests and deploys the site to GitHub Pages.

The original R Shiny app is kept in `archive/shiny/eggplotr/` for reference.

## Licence

[MIT](LICENSE)
