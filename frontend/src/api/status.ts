import apiClient from './client'
import publicClient from './publicClient'
import type { AppHistory, AppIncidents, AppStatusSummary, PublicAppStatus, PublicStatusResponse, StatusSummary } from '../types/status'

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

export async function fetchAppIncidents(appId: string, hours = 24): Promise<AppIncidents> {
  const response = await apiClient.get<AppIncidents>(`/status/${appId}/incidents`, {
    params: { hours },
  })
  return response.data
}

export async function fetchPublicHistory(appId: string, hours = 48): Promise<AppHistory> {
  const response = await publicClient.get<AppHistory>(`/public/status/${appId}/history`, {
    params: { hours },
  })
  return response.data
}

export async function fetchPublicIncidents(appId: string, hours = 24): Promise<AppIncidents> {
  const response = await publicClient.get<AppIncidents>(`/public/status/${appId}/incidents`, {
    params: { hours },
  })
  return response.data
}

export async function fetchPublicAppSummary(appId: string): Promise<PublicAppStatus> {
  const response = await publicClient.get<PublicAppStatus>(`/public/status/${appId}`)
  return response.data
}
