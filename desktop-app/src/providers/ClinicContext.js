import { createContext, useContext } from 'react'

export const ClinicContext = createContext(null)

/** The clinic's price list and the bill being built (ClinicProvider). */
export const useClinic = () => useContext(ClinicContext)
