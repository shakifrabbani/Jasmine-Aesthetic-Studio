// Matches PHP's Carbon::dayOfWeek (0 = Sunday .. 6 = Saturday) — the value
// staff_working_hours.day_of_week is compared against in
// BookingAvailabilityService, so this order/numbering must stay in sync.
export const WEEKDAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' },
]
