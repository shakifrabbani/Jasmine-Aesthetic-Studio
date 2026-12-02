/**
 * The first page of a PDF as a JPEG file, drawn here in the browser with
 * pdf.js, so a scanned certificate can be uploaded where the API takes
 * pictures only. pdf.js is loaded the first time a PDF is chosen, never with
 * the panel itself.
 *
 * @param {File} file a PDF
 * @param {{ width?: number }} [options] width of the picture in pixels
 * @returns {Promise<File>}
 */
export async function pdfFirstPageAsImage(file, { width = 1800 } = {}) {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const pdf = await task.promise
  try {
    const page = await pdf.getPage(1)
    const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    const context = canvas.getContext('2d')
    // A PDF page has no background of its own: paper is white, not see-through.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: context, viewport, canvas }).promise

    const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The PDF could not be turned into a picture.'))), 'image/jpeg', 0.9))
    return new File([blob], `${file.name.replace(/\.pdf$/i, '') || 'certificate'}.jpg`, { type: 'image/jpeg' })
  } finally {
    // The loading task owns the document and its worker (pdf.js 6 has no PDFDocumentProxy.destroy).
    task.destroy()
  }
}
