# Service photographs

60 original illustrative service photographs generated with the built-in ImageGen tool: 36 studio services and 24 clinic treatments. The title-specific prompt set and record mapping are in `generation.json`. Images use the site's ivory, maroon and champagne palette; they do not depict actual patients or documented treatment results.

JPEG assets are uploaded to Laravel's public storage and linked through each existing service/treatment `image_path`. Individual services on the homepage, studio, clinic and admin continue to use the CMS records, so administrators can replace images normally. Four representative photographs also supply the clinic homepage's PRP, skin, laser and facial category cards and category fallbacks through `src/skinclinic/treatmentTypes.js`; Vite publishes those as hashed image assets.

The December 2026 release manifest includes SHA-256 checksums. `scripts/service-imagery.php` validates all 60 files and current record paths, saves a private row backup, updates image fields in one transaction and invalidates the studio service cache. Its `rollback` mode restores previous paths only while the generated paths still match. Previous image files are retained.
