import apiClient from './client'
import type { AppHistory, AppStatusSummary, StatusSummary } from '../types/status'

export async function fetchStatus(): Promise<AppStatusSummary[]> {
  const response = await apiClient.get<{ apps: AppStatusSummary[] }>('/status/')
  return response.data.apps
}

export async function fetchStatusSummary(): Promise<StatusSummary> {
  const response = await apiClient.get<StatusSummary>('/status/summary')
  return response.data
}

export async function fetchAppHistory(appId: string, hours = 48): Promise<AppHistory> {
  const response = await apiClient.get<AppHistory>(`/status/${appId}/history`, {
    params: { hours },
  })
  return response.data
}
