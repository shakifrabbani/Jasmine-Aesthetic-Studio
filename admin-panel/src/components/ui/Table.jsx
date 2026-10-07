import { cn } from '@/utils/cn'

export function Table({ className, children, ...props }) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-gray-200">
      <table className={cn('w-full min-w-max text-left text-sm', className)} {...props}>
        {children}
      </table>
    </div>
  )
}

Table.Head = function TableHead({ className, children, ...props }) {
  return (
    <thead className={cn('bg-gray-50 text-xs uppercase tracking-wide text-gray-500', className)} {...props}>
      {children}
    </thead>
  )
}

Table.Body = function TableBody({ className, children, ...props }) {
  return (
    <tbody className={cn('divide-y divide-gray-100', className)} {...props}>
      {children}
    </tbody>
  )
}

Table.Row = function TableRow({ className, children, ...props }) {
  return (
    <tr className={cn('hover:bg-gray-50', className)} {...props}>
      {children}
    </tr>
  )
}

Table.HeaderCell = function TableHeaderCell({ className, children, ...props }) {
  return (
    <th className={cn('whitespace-nowrap px-4 py-3 font-medium', className)} {...props}>
      {children}
    </th>
  )
}

Table.Cell = function TableCell({ className, children, ...props }) {
  return (
    <td className={cn('whitespace-nowrap px-4 py-3 text-gray-700', className)} {...props}>
      {children}
    </td>
  )
}
