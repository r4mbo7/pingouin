import { useQuery } from '@tanstack/react-query'
import { fetchAppHistory, fetchAppIncidents, fetchStatus, fetchStatusSummary } from '../api/status'

export function useStatus() {
  return useQuery({
    queryKey: ['status'],
    queryFn: fetchStatus,
    refetchInterval: 30_000,
  })
}

export function useStatusSummary() {
  return useQuery({
    queryKey: ['status', 'summary'],
    queryFn: fetchStatusSummary,
    refetchInterval: 30_000,
  })
}

export function useAppHistory(appId: string, hours = 48) {
  return useQuery({
    queryKey: ['status', appId, 'history', hours],
    queryFn: () => fetchAppHistory(appId, hours),
    refetchInterval: 60_000,
    enabled: !!appId,
  })
}

export function useIncidents(appId: string, hours = 24) {
  return useQuery({
    queryKey: ['status', appId, 'incidents', hours],
    queryFn: () => fetchAppIncidents(appId, hours),
    refetchInterval: 60_000,
    enabled: !!appId,
  })
}
