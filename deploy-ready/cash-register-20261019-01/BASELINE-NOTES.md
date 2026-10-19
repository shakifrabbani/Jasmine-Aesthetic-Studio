# Baseline exceptions

- `app/Http/Resources/CategoryResource.php` — live differs from commit 2861df7 only
  in import style (`@mixin \App\Models\Category` instead of `use App\Models\Category;`),
  i.e. the version deployed before Pint reformatted it. Same code; the live hash is the
  baseline for this one file (checked 2026-10-19 by diffing the live file).
