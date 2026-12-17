# Player Studio

A static, Chinese-language open-source audio player selector, published at https://xiaoyamao.github.io/players/ . No analytics, remote audio, CDN scripts or third-party frames. Preview frames run locally bundled real components; AmplitudeJS uses a custom skin. Browser favorites use localStorage. Comparison is session-only.

## Sources and versions

`sources.json` records repository metadata, exact GitHub license links, and collection time. `catalog.js` records official demonstration URLs, feature notes and pinned preview versions. Stars are snapshots, not a live ranking. Plyr is explicitly labeled deprecated, based on its official README.

The preview uses APlayer 1.10.1, Shikwasa 2.2.1, wavesurfer.js 7.12.1, React H5 Audio Player 3.9.3, AmplitudeJS 5.3.2, MediaElement.js 7.0.7, Plyr 3.8.3 and React / ReactDOM 18.3.1. Preview versions may differ from current upstream releases. The controls are actual library-rendered interfaces, with constrained preview sizing and color configuration; these are not screenshots or claims of exact official demo appearance.

## Assets and licensing

`assets/studio.wav` is an original synthesized 12-second chord sequence created for this page; `assets/cover.svg` is an original geometric record illustration. Both are released under CC0-1.0. No commercial recordings or borrowed album covers are included.

Bundled third-party copyright and license files are preserved in `THIRD_PARTY_NOTICES.txt`, and esbuild preserves applicable legal comments in the generated assets. The Plyr SVG sprite is copied from its npm distribution (MIT). wavesurfer.js is BSD-3-Clause; the other seven directly used player/runtime projects are MIT. Transitive dependency notices are included as supplied by npm packages. Source links and each player's license link are visible in the catalog.

## Rebuild

`preview-entry.js` is the original bundle entry. In a separate build directory, install the pinned packages above plus esbuild 0.28.2, then:

```
esbuild preview-entry.js --bundle --minify --outdir=assets --loader:.svg=dataurl --loader:.png=dataurl --loader:.woff=dataurl --loader:.ttf=dataurl
```

Rename the generated JS/CSS to `preview.js` / `preview.css` if the entry name differs. Copy `plyr/dist/plyr.svg` from node_modules into assets. Static hosting needs no npm install or build step. To preview: `python -m http.server 8765` from the repository root, then open `/players/`.
