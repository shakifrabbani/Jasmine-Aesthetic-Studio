import { apiClient } from '@/services/api/client'
import { ENDPOINTS } from '@/services/api/endpoints'
import { downloadBlob } from '@/utils/downloadBlob'

const EXTENSION = { csv: 'csv', xlsx: 'xlsx', pdf: 'pdf' }

export const reportsApi = {
  show: async (type, filters = {}) => {
    const { data } = await apiClient.get(ENDPOINTS.REPORTS.show(type), { params: filters })
    return data.data
  },

  export: async (type, format, filters = {}) => {
    const response = await apiClient.get(ENDPOINTS.REPORTS.export(type), {
      params: { ...filters, format },
      responseType: 'blob',
    })
    downloadBlob(response.data, `${type}-report-${new Date().toISOString().slice(0, 10)}.${EXTENSION[format]}`)
  },
}
