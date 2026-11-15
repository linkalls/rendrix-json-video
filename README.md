# Rendrix JSON Video

A **separate, CPU-first JSON authoring plugin** for [Rendrix](https://github.com/linkalls/Rendrix). Write a schema-checked JSON script and render an MP4 with **Bun + Zod + React/TSX + native Rust CPU**. No Chromium, automatic video-generation AI, arbitrary HTML execution or GPU dependencies.

**Status:** private preview. Rendrix is currently an unpublished workspace package. Link to the Rendrix CPU-stability branch before using this plugin. GPU is still experimental and deliberately opt-in only in the native core.

## Local setup

Clone both private repositories as sibling directories (`Rendrix/` and `rendrix-json-video/`). **Use Rendrix's CPU stabilization branch** until its PR is merged:

```sh
git clone --branch codex/cpu-stable-export-and-process-lifecycle https://github.com/linkalls/Rendrix.git
git clone https://github.com/linkalls/rendrix-json-video.git
```

Then run:

```sh
cd Rendrix
bun install --frozen-lockfile
cargo build --release --locked -p rendrix-engine
cd ../rendrix-json-video
bun install --frozen-lockfile
# JSON validation/inspection require only Bun + Zod, not a Rust build.
bun run validate
bun run inspect
# Native rendering needs the unpublished Rendrix workspace package.
bun add --dev 'rendrix@file:../Rendrix/packages/rendrix'
```

The local `bun add --dev` command installs the unpublished Rendrix package from the sibling checkout. It changes your local development manifest and lockfile; this private preview does not hardcode a machine-specific `file:` dependency in Git. Once Rendrix is published, this can become a normal peer dependency. JSON Video imports only public package entry points (`rendrix` and `rendrix/render`).

## Generate an MP4

```sh
bun src/cli.ts render examples/explainer.json --out artifacts/explainer.mp4 --engine ../Rendrix/target/release/rendrix-engine
```

On Windows, the engine path may omit `.exe`. You can also provide `RENDRIX_ENGINE`. The adapter **always selects CPU** even if the native binary has experimental GPU support.

## JSON v1

`examples/explainer.json` is a working 3-scene example. Supported scene types:

| `kind` | Fields | Typical use |
| --- | --- | --- |
| `title` | `title`, `subtitle?` | Opening or chapter card |
| `bullets` | `title`, `bullets` | Explainer steps |
| `quote` | `quote`, `attribution?` | Callout or conclusion |
| `image` | `title`, `src`, `description?` | Image-backed explanation |

Each scene has an exact integer `durationInFrames`, a unique `id`, optional per-scene `caption`, `background`, `accent` and `motion` (`none`, `fade`, `slide`, `scale`). Supply `voice:{src,volume}` for recorded narration on a scene, `music:{src,volume}` for BGM, or a local `fonts` array. Audio/TTS files must already exist; **TTS and translation are not implemented here**.

The Zod schema rejects unknown properties, duplicate IDs, unsupported colors, missing assets, invalid timings, project lengths over 36,000 frames and local asset traversal. Strings render as React text, not executable HTML. JSON validation and inspection do not load the native renderer or require Rendrix to be installed. Asset paths are resolved relative to the JSON file, never the plugin installation directory.

## Programmatic API

```ts
import {loadProject,renderJsonFile} from "@rendrix/json-video";

const project=await loadProject("examples/explainer.json");
console.log(project.durationInFrames);
await renderJsonFile({
  input:"examples/explainer.json",
  out:"artifacts/example.mp4",
  engine:"../Rendrix/target/release/rendrix-engine",
  overwrite:false,
});
```

## Architecture

**JSON file → Zod validation → reusable React/TSX templates → Rendrix render API → native CPU + FFmpeg → MP4**.

The plugin never generates or evaluates user-supplied TSX, never embeds Rust code and never patches the native engine. Rendrix core only needs the public `durationInFrames` override and `rendrix/render` package entry point. Future separate modules may add TTS, translations, slide libraries and a Web UI.
