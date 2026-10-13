// Every picture dropped into src/assets/categories is bundled into the app
// at build time. Resolved here rather than imported one by one so a category
// without a photo yet is simply absent — never a broken build.
const files = import.meta.glob('../assets/categories/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { eager: true, query: '?url', import: 'default' })

const photos = new Map(
  Object.entries(files).map(([path, url]) => [
    path
      .split('/')
      .pop()
      .replace(/\.[^.]+$/, '')
      .toLowerCase(),
    url,
  ]),
)

/** The bundled photo for a category (see `menuCategories`), or null when none has been added. */
export const categoryPhoto = (category) => photos.get(category.photo) ?? null
