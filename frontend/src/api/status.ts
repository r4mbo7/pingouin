import apiClient from './client'
import publicClient from './publicClient'
import type { AppHistory, AppStatusSummary, PublicStatusResponse, StatusSummary } from '../types/status'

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

export async function fetchPublicStatus(): Promise<PublicStatusResponse> {
  const response = await publicClient.get<PublicStatusResponse>('/public/status')
  return response.data
}

export async function fetchPublicHistory(appId: string, hours = 48): Promise<AppHistory> {
  const response = await publicClient.get<AppHistory>(`/public/status/${appId}/history`, {
    params: { hours },
  })
  return response.data
}
