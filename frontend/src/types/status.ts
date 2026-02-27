export type AppCurrentStatus = 'up' | 'down' | 'unknown'

export interface UptimeSlot {
  slot_start: string
  probe_count: number
  success_count: number
  avg_response_time_ms: number | null
}

export interface Incident {
  started_at: string
  ended_at: string
  ongoing: boolean
}

export interface AppIncidents {
  app_id: string
  incidents: Incident[]
}

export interface AppStatusSummary {
  id: string
  name: string
  url: string
  is_active: boolean
  current_status: AppCurrentStatus
  uptime_24h_pct: number | null
  last_probed_at: string | null
  last_status_code: number | null
  last_response_time_ms: number | null
}

export interface AppHistory {
  app_id: string
  app_name: string
  slots: UptimeSlot[]
  uptime_pct: number | null
  total_slots: number
  successful_slots: number
}

export interface StatusSummary {
  total_apps: number
  apps_up: number
  apps_down: number
  apps_unknown: number
  overall_uptime_pct: number | null
}

export interface PublicAppStatus {
  id: string
  name: string
  current_status: AppCurrentStatus
  uptime_24h_pct: number | null
  last_probed_at: string | null
}

export interface PublicStatusResponse {
  apps: PublicAppStatus[]
  summary: StatusSummary
}
