/** Only the latest request may update a mounted screen. */
export function createLatestRequest() {
  let current = null
  return {
    async run(load, onSuccess, onError) {
      current?.abort()
      const controller = new AbortController()
      current = controller
      try {
        const data = await load({ signal: controller.signal })
        if (!controller.signal.aborted && current === controller) onSuccess(data)
      } catch (error) {
        if (!controller.signal.aborted && current === controller) onError(error)
      }
    },
    cancel() {
      current?.abort()
      current = null
    },
  }
}
