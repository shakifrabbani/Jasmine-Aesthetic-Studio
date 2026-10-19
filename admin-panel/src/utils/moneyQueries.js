/**
 * Query-key roots whose figures move whenever a bill, a payment or an
 * appointment's billing changes. One sale touches all of them: voiding an
 * invoice refunds its payments, cancels its appointments and changes every
 * sales, takings and outstanding figure — so they are invalidated together,
 * and no screen keeps showing the numbers from before the change.
 */
export const MONEY_QUERY_ROOTS = ['invoices', 'payments', 'appointments', 'customers', 'finance', 'kiosk', 'dashboard', 'reports', 'cash-sessions']

export function isMoneyQuery(queryKey) {
  const [root, section] = queryKey
  // Of the branch queries only the per-branch sales overview is money; the
  // branch list and its options don't change when a bill does.
  return MONEY_QUERY_ROOTS.includes(root) || (root === 'branches' && section === 'overview')
}

export function invalidateMoneyQueries(queryClient) {
  return queryClient.invalidateQueries({ predicate: (query) => isMoneyQuery(query.queryKey) })
}
