"""Build responsive WebP derivatives; originals and CMS records stay editable.
Run: python scripts/optimize-site-images.py (requires Pillow).
"""
import json
import urllib.request
from urllib.parse import urlparse
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/assets/optimized'
OUT.mkdir(parents=True, exist_ok=True)
services = json.loads((ROOT / 'src/assets/service-imagery/generation.json').read_text(encoding='utf-8'))['items']
sources = [(item['slug'], ROOT / 'src/assets/service-imagery' / item['file'], '/backend/storage/' + item['new_path'], [480, 960]) for item in services]
sources += [(p.stem, p, '/hero/' + p.name, [320, 640]) for p in (ROOT / 'public/hero').glob('jasmine*.webp')]
sources += [('gateway-' + p.stem, p, None, [480, 960]) for p in (ROOT / 'src/assets/gateway').glob('*-editorial.jpg')]
cache = ROOT / 'deploy-out/image-source-cache'
cache.mkdir(parents=True, exist_ok=True)
for item in json.loads((ROOT / 'scripts/site-image-sources.json').read_text()):
    source = cache / (item['key'] + '.webp')
    if not source.exists():
        with urllib.request.urlopen(item['url'], timeout=30) as response:
            source.write_bytes(response.read())
    sources.append((item['key'], source, urlparse(item['url']).path, [480, 960]))
manifest = {}
original_bytes = derivative_bytes = 0
for key, source, url, widths in sources:
    with Image.open(source) as image:
        image = ImageOps.exif_transpose(image).convert('RGB')
        variants = []
        for width in sorted({min(width, image.width) for width in widths}):
            height = round(image.height * width / image.width)
            target = OUT / f'{key}-{width}.webp'
            image.resize((width, height), Image.Resampling.LANCZOS).save(target, 'WEBP', quality=78, method=6)
            variants.append({'file': target.name, 'width': width, 'height': height, 'bytes': target.stat().st_size})
        manifest[key] = {'original': url, 'variants': variants}
        original_bytes += source.stat().st_size
        derivative_bytes += variants[-1]['bytes']
(OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
print(f'{len(sources)} photos: originals {original_bytes:,} bytes; largest WebP versions {derivative_bytes:,} bytes ({100 * (1 - derivative_bytes/original_bytes):.1f}% smaller).')
