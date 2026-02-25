import apiClient from './client'
import type { App, AppCreate, AppUpdate } from '../types/app'

export async function fetchApps(): Promise<App[]> {
  const response = await apiClient.get<{ apps: App[] }>('/apps/')
  return response.data.apps
}

export async function createApp(data: AppCreate): Promise<App> {
  const response = await apiClient.post<{ app: App }>('/apps/', data)
  return response.data.app
}

export async function updateApp(id: string, data: AppUpdate): Promise<App> {
  const response = await apiClient.put<{ app: App }>(`/apps/${id}`, data)
  return response.data.app
}

export async function deleteApp(id: string): Promise<void> {
  await apiClient.delete(`/apps/${id}`)
}
