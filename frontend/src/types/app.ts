export interface App {
  id: string
  name: string
  url: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface AppCreate {
  name: string
  url: string
}

export interface AppUpdate {
  name?: string
  url?: string
  is_active?: boolean
}
