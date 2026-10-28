import { useEffect, useState } from 'react'
import { CalendarCheck, CalendarPlus, Check, X as XIcon, Ban, Clock } from 'lucide-react'
import { Drawer } from '@/components/ui/Drawer'
import { Button, Input, Select, Badge, Spinner, EmptyState } from '@/components/ui'
import {
  useStaffAttendance,
  useMarkAttendance,
  useStaffLeaves,
  useRequestLeave,
  useUpdateLeaveStatus,
  useCancelLeave,
  useStaffWorkingHours,
  useUpdateStaffWorkingHours,
} from '@/hooks/useStaff'
import { useToast } from '@/hooks/useToast'
import { SalaryProfileSection } from '@/components/payroll/SalaryProfileSection'
import { formatDate } from '@/utils/format'
import { WEEKDAYS } from '@/constants/weekdays'

const ATTENDANCE_OPTIONS = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Late' },
  { value: 'half_day', label: 'Half Day' },
]

const LEAVE_TYPE_OPTIONS = [
  { value: 'annual', label: 'Annual' },
  { value: 'sick', label: 'Sick' },
  { value: 'casual', label: 'Casual' },
  { value: 'unpaid', label: 'Unpaid' },
]

const ATTENDANCE_VARIANT = { present: 'success', absent: 'danger', late: 'warning', half_day: 'info' }
const LEAVE_VARIANT = { pending: 'warning', approved: 'success', rejected: 'danger', cancelled: 'default' }

const today = () => new Date().toISOString().slice(0, 10)

function AttendanceSection({ staffUuid }) {
  const { data: records, isLoading } = useStaffAttendance(staffUuid, true)
  const markAttendance = useMarkAttendance(staffUuid)
  const toast = useToast()
  const [date, setDate] = useState(today())
  const [status, setStatus] = useState('present')

  const submit = () => {
    markAttendance.mutate(
      { date, status },
      {
        onSuccess: () => toast.success('Attendance marked'),
        onError: () => toast.error('Failed to mark attendance'),
      },
    )
  }

  return (
    <div>
      <div className="flex items-end gap-2">
        <Input label="Date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className="flex-1" />
        <Select
          label="Status"
          options={ATTENDANCE_OPTIONS}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="flex-1"
        />
        <Button size="sm" onClick={submit} isLoading={markAttendance.isPending} leadingIcon={CalendarCheck}>
          Mark
        </Button>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <Spinner size="sm" />
        ) : !records?.length ? (
          <p className="text-sm text-gray-400">No attendance records yet.</p>
        ) : (
          <ul className="max-h-48 space-y-2 overflow-y-auto">
            {records.map((r) => (
              <li key={r.uuid} className="flex items-center justify-between text-sm">
                <span className="text-gray-700">{formatDate(r.date)}</span>
                <Badge variant={ATTENDANCE_VARIANT[r.status]}>{r.status.replace('_', ' ')}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function LeaveSection({ staffUuid }) {
  const { data: leaves, isLoading } = useStaffLeaves(staffUuid, true)
  const requestLeave = useRequestLeave(staffUuid)
  const updateStatus = useUpdateLeaveStatus(staffUuid)
  const cancelLeave = useCancelLeave(staffUuid)
  const toast = useToast()

  const [leaveType, setLeaveType] = useState('annual')
  const [startDate, setStartDate] = useState(today())
  const [endDate, setEndDate] = useState(today())

  const submit = () => {
    requestLeave.mutate(
      { leave_type: leaveType, start_date: startDate, end_date: endDate },
      {
        onSuccess: () => toast.success('Leave requested'),
        onError: () => toast.error('Failed to request leave'),
      },
    )
  }

  const decide = (leaveUuid, status) => {
    updateStatus.mutate(
      { leaveUuid, status },
      {
        onSuccess: () => toast.success(`Leave ${status}`),
        onError: () => toast.error('Failed to update leave'),
      },
    )
  }

  const cancel = (leaveUuid) => {
    cancelLeave.mutate(leaveUuid, {
      onSuccess: () => toast.success('Leave cancelled'),
      onError: () => toast.error('Failed to cancel leave'),
    })
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        <Select label="Type" options={LEAVE_TYPE_OPTIONS} value={leaveType} onChange={(e) => setLeaveType(e.target.value)} />
        <Input label="From" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <Input label="To" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
      </div>
      <Button size="sm" className="mt-2" onClick={submit} isLoading={requestLeave.isPending} leadingIcon={CalendarPlus}>
        Request leave
      </Button>

      <div className="mt-4">
        {isLoading ? (
          <Spinner size="sm" />
        ) : !leaves?.length ? (
          <p className="text-sm text-gray-400">No leave requests yet.</p>
        ) : (
          <ul className="max-h-56 space-y-2 overflow-y-auto">
            {leaves.map((leave) => (
              <li key={leave.uuid} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <span className="text-gray-700">
                    {formatDate(leave.start_date)} – {formatDate(leave.end_date)}
                  </span>
                  <span className="ml-1.5 text-xs text-gray-400">({leave.leave_type})</span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge variant={LEAVE_VARIANT[leave.status]}>{leave.status}</Badge>
                  {leave.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => decide(leave.uuid, 'approved')}
                        className="rounded p-1 text-green-600 hover:bg-green-50"
                        aria-label="Approve"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => decide(leave.uuid, 'rejected')}
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                        aria-label="Reject"
                      >
                        <XIcon size={14} />
                      </button>
                    </>
                  )}
                  {(leave.status === 'pending' || leave.status === 'approved') && (
                    <button
                      type="button"
                      onClick={() => cancel(leave.uuid)}
                      className="rounded p-1 text-gray-500 hover:bg-gray-100"
                      aria-label="Cancel leave"
                      title="Cancel"
                    >
                      <Ban size={14} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

const emptyHours = { start_time: '', end_time: '', break_start: '', break_end: '' }

/**
 * Work days and hours are entered separately — pick which days apply, then
 * one shared start/end/break time for all of them, instead of repeating the
 * same hours on every day's own row. A staff member whose Monday and Friday
 * genuinely differ still needs two saves (pick Monday, set its hours, save;
 * then Friday, its hours, save) — this trades that rarer case for the far
 * more common one being much less repetitive.
 */
function WorkingHoursSection({ staffUuid, isOpen }) {
  const { data: hours, isLoading } = useStaffWorkingHours(staffUuid, isOpen)
  const updateHours = useUpdateStaffWorkingHours(staffUuid)
  const toast = useToast()

  const [selectedDays, setSelectedDays] = useState([])
  const [shared, setShared] = useState(emptyHours)

  useEffect(() => {
    if (!isOpen) return
    const rows = (hours ?? []).filter((row) => row.is_available)
    setSelectedDays(rows.map((row) => row.day_of_week))
    setShared(
      rows[0]
        ? {
            start_time: (rows[0].start_time ?? '').slice(0, 5),
            end_time: (rows[0].end_time ?? '').slice(0, 5),
            break_start: (rows[0].break_start ?? '').slice(0, 5),
            break_end: (rows[0].break_end ?? '').slice(0, 5),
          }
        : emptyHours,
    )
  }, [isOpen, hours])

  const toggleDay = (day) =>
    setSelectedDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]))

  const save = () => {
    const payload = selectedDays.map((day) => ({
      day_of_week: day,
      start_time: shared.start_time,
      end_time: shared.end_time,
      break_start: shared.break_start || null,
      break_end: shared.break_end || null,
      is_available: true,
    }))

    updateHours.mutate(payload, {
      onSuccess: () => toast.success('Working hours updated'),
      onError: () => toast.error('Failed to update working hours', 'Pick at least one day and set a start and end time.'),
    })
  }

  if (isLoading) return <Spinner size="sm" />

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-xs font-medium text-gray-500">Work days</p>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => toggleDay(value)}
              aria-pressed={selectedDays.includes(value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedDays.includes(value)
                  ? 'border-primary bg-primary text-white'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {label.slice(0, 3)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-gray-500">Hours for every selected day</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Input aria-label="Start time" type="time" value={shared.start_time} onChange={(e) => setShared((s) => ({ ...s, start_time: e.target.value }))} />
          <Input aria-label="End time" type="time" value={shared.end_time} onChange={(e) => setShared((s) => ({ ...s, end_time: e.target.value }))} />
          <Input aria-label="Break start" type="time" value={shared.break_start} onChange={(e) => setShared((s) => ({ ...s, break_start: e.target.value }))} />
          <Input aria-label="Break end" type="time" value={shared.break_end} onChange={(e) => setShared((s) => ({ ...s, break_end: e.target.value }))} />
        </div>
      </div>

      <Button
        size="sm"
        onClick={save}
        isLoading={updateHours.isPending}
        disabled={selectedDays.length === 0}
        leadingIcon={Clock}
      >
        Save working hours
      </Button>
    </div>
  )
}

export function StaffDetailDrawer({ isOpen, onClose, staff }) {
  return (
    <Drawer isOpen={isOpen} onClose={onClose} title={staff?.name ?? 'Staff Details'}>
      {!staff ? (
        <EmptyState title="No staff selected" />
      ) : (
        <div className="space-y-6">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Salary &amp; Incentives</h3>
            <SalaryProfileSection staff={staff} isOpen={isOpen} />
          </div>
          <div className="border-t border-gray-100 pt-5">
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Working Hours</h3>
            <WorkingHoursSection staffUuid={staff.uuid} isOpen={isOpen} />
          </div>
          <div className="border-t border-gray-100 pt-5">
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Attendance</h3>
            <AttendanceSection staffUuid={staff.uuid} />
          </div>
          <div className="border-t border-gray-100 pt-5">
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Leave</h3>
            <LeaveSection staffUuid={staff.uuid} />
          </div>
        </div>
      )}
    </Drawer>
  )
}
