/**
 * The salon only offers female services — male-tagged rows (leftover from
 * the original imported price guide, which had a Ladies/Gents split) stay
 * in the database but are filtered out of every customer-facing list.
 * Untagged items (most deals) are kept.
 */
export function excludeMaleServices(services) {
  return (services ?? []).filter((s) => s.gender !== 'male')
}
