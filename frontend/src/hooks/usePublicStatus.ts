import { useQuery } from '@tanstack/react-query'
import { fetchPublicAppSummary, fetchPublicHistory, fetchPublicIncidents, fetchPublicStatus } from '../api/status'

export function usePublicStatus() {
  return useQuery({
    queryKey: ['public', 'status'],
    queryFn: fetchPublicStatus,
    refetchInterval: 30_000,
  })
}

export function usePublicHistory(appId: string, hours = 24, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['public', appId, 'history', hours],
    queryFn: () => fetchPublicHistory(appId, hours),
    refetchInterval: 60_000,
    enabled: !!appId && (options?.enabled ?? true),
  })
}

export function usePublicIncidents(appId: string, hours = 24, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['public', appId, 'incidents', hours],
    queryFn: () => fetchPublicIncidents(appId, hours),
    refetchInterval: 60_000,
    enabled: !!appId && (options?.enabled ?? true),
  })
}

export function usePublicAppSummary(appId: string) {
  return useQuery({
    queryKey: ['public', appId, 'summary'],
    queryFn: () => fetchPublicAppSummary(appId),
    refetchInterval: 30_000,
    enabled: !!appId,
  })
}
