/**
 * One key per sale, sent with every checkout. When the server's reply is
 * lost (a dropped connection) the till can't tell whether the sale went
 * through, and the cashier presses Charge again: the same key lets the
 * server return the bill it already issued instead of ringing it up twice.
 *
 * The key follows what is being charged — retry the same bill and it keeps
 * its key; change the bill and it is a different sale with a new one. The
 * payment (method, reference) is deliberately not part of that: switching
 * from cash to card on a retry is still the same sale.
 */
export function createSaleKeys(generate = () => globalThis.crypto?.randomUUID?.()) {
  let fingerprint = null
  let key

  return {
    /** The key for this sale's contents (anything JSON-serialisable). */
    for(sale) {
      const next = JSON.stringify(sale)
      if (next !== fingerprint) {
        fingerprint = next
        key = generate()
      }
      return key
    },
    /** The sale is done (or abandoned): the next one is new even if identical. */
    reset() {
      fingerprint = null
      key = undefined
    },
  }
}
