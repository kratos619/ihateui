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

## Components

- [`<ihui-beam>`](docs/beam.md): an animated border light for AI prompt boxes, cards and buttons.

## Status

Early foundation. Nothing is published, and no support guarantees or performance results exist yet.

Development needs Node 24.24.0 (`.nvmrc`) and Corepack (`corepack enable`):

```sh
pnpm install
pnpm test    # unit tests
pnpm smoke   # build, pack and type-check the packed core artifact
``` A license will be selected before public distribution.
