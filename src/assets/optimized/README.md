# Responsive website images

Generated from the original artwork and existing public CMS photos by `python scripts/optimize-site-images.py` (Pillow required). This is deterministic resizing and WebP compression, not new image generation. Original photographs are retained.

Service cards use 480px/960px variants; hero photos use smaller sizes appropriate to their displayed width. `manifest.json` maps exact original CMS paths to derivatives. `responsiveImage()` supplies `srcset`, `sizes`, intrinsic dimensions and asynchronous decoding. Unknown URLs, including replacement admin uploads, pass through unchanged. Full-screen gallery and certificate viewers retain the original image.

Vite publishes content-hashed files with the frontend. No CMS database changes or original-image deletion are needed. The supplementary public photo sources are in `scripts/site-image-sources.json`; the optimizer caches downloads in ignored `deploy-out/image-source-cache/`.

The existing brand fonts are self-hosted in `src/assets/fonts`, with their SIL Open Font Licenses, and declared in `src/styles/fonts.css` using `font-display: swap`.
