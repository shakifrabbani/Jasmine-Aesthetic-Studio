import { useState } from 'react'
import { useSelector } from 'react-redux'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/app/queryClient'
import { selectAppointmentScope } from '@/services/branch/appointmentScope'

// Every branch/account gets a fresh cache and screen state. Staff, invoices,
// payments and dashboards cannot reuse rows from the previous branch.
export function BranchQueryProvider({ children }) {
  const scope = useSelector(selectAppointmentScope)
  return <QueryScope key={scope}>{children}</QueryScope>
}
function QueryScope({ children }) {
  const [client] = useState(createQueryClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
