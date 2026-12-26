# I Hate UI

> Hate building UI. Love using it.

An independent, web-first component library for expressive, customizable UI motion. The aim is to provide self-contained effects and interactive components that can coexist with existing application styling and frameworks.

## Repository layout

- `packages/`: universal core and optional framework adapters.
- `apps/`: consumer playgrounds.
- `tests/`: integration, compatibility, accessibility and visual tests.
- `benchmarks/`: reproducible measurement tools.
- `scripts/`: development and release utilities.
- `docs/`: public technical and consumer documentation.
- `site/`: the website, in plain HTML, CSS and JavaScript.

## Components

- [`<ihui-beam>`](docs/beam.md): an animated border light for AI prompt boxes, cards and buttons. Packages for [React](packages/react/README.md), [Vue](packages/vue/README.md) and [Angular](packages/angular/README.md).
- [`<ihui-orb>`](docs/orb.md): a small orb of fine dots that shows what your AI is doing. In the same packages.
- [`<ihui-wave>`](docs/wave.md): carries one view into the next with a wave of glass and coloured light, from where it was pressed. In the same packages.
- [`<ihui-goo>`](docs/goo.md): liquid motion for a menu button, a status card or tabs, whose marker swallows unread badges. In the same packages.
- [`<ihui-vox>`](docs/vox.md): light that rises from the edge of a chat input, a call card or a screen with a voice. In the same packages.
- [`<ihui-halo>`](docs/halo.md): a ring of light for voice, with room for a button or a picture in the middle. In the same packages.

## Status

Early alpha, published on npm under the `alpha` tag. Names and defaults may still change, and there are no support guarantees.

Development needs Node 24.24.0 (`.nvmrc`) and Corepack (`corepack enable`):

```sh
pnpm install
pnpm test    # unit tests
pnpm smoke   # build, pack and type-check the packed packages
pnpm site    # build and open the website on http://127.0.0.1:4174/
```

## Licence

[MIT](LICENSE)
