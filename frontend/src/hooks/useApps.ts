import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createApp, deleteApp, fetchApps, updateApp } from '../api/apps'
import type { AppCreate, AppUpdate } from '../types/app'

export const APPS_QUERY_KEY = ['apps']

export function useApps() {
  return useQuery({
    queryKey: APPS_QUERY_KEY,
    queryFn: fetchApps,
  })
}

export function useCreateApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: AppCreate) => createApp(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: APPS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: ['status'] })
    },
  })
}

export function useUpdateApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AppUpdate }) => updateApp(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: APPS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: ['status'] })
    },
  })
}

export function useDeleteApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteApp(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: APPS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: ['status'] })
    },
  })
}
