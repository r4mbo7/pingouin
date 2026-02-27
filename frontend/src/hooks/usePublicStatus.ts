import { useQuery } from '@tanstack/react-query'
import { fetchPublicHistory, fetchPublicIncidents, fetchPublicStatus } from '../api/status'

export function usePublicStatus() {
  return useQuery({
    queryKey: ['public', 'status'],
    queryFn: fetchPublicStatus,
    refetchInterval: 30_000,
  })
}

export function usePublicHistory(appId: string, hours = 24) {
  return useQuery({
    queryKey: ['public', appId, 'history', hours],
    queryFn: () => fetchPublicHistory(appId, hours),
    refetchInterval: 60_000,
    enabled: !!appId,
  })
}

export function usePublicIncidents(appId: string, hours = 24) {
  return useQuery({
    queryKey: ['public', appId, 'incidents', hours],
    queryFn: () => fetchPublicIncidents(appId, hours),
    refetchInterval: 60_000,
    enabled: !!appId,
  })
}
