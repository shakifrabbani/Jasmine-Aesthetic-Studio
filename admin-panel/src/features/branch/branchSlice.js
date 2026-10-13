import { setCredentials, logout } from '@/features/auth/authSlice'
import { createSlice } from '@reduxjs/toolkit'
import { branchStorage } from '@/services/branch/branchStorage'

/**
 * The Super Admin's branch focus. `selectedBranchUuid: null` means "All
 * branches" — the API returns every branch's data. A uuid makes the axios
 * client send `X-Branch: <uuid>` on every request, and the backend
 * (ResolveBranchContext) narrows staff, appointments, sales, expenses,
 * dashboards and reports to that one branch.
 */
const branchSlice = createSlice({
  name: 'branch',
  initialState: {
    selectedBranchUuid: branchStorage.get(),
  },
  extraReducers: (builder) => {
    const reset = (state) => {
      state.selectedBranchUuid = null
      branchStorage.set(null)
    }
    builder.addCase(setCredentials, reset).addCase(logout, reset)
  },
  reducers: {
    selectBranch(state, action) {
      state.selectedBranchUuid = action.payload || null
      branchStorage.set(state.selectedBranchUuid)
    },
  },
})

export const { selectBranch } = branchSlice.actions
export default branchSlice.reducer
