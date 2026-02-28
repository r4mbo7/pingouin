import axios from 'axios'

// Plain axios instance for unauthenticated public endpoints.
// Does NOT attach Authorization headers or redirect on 401.
const publicClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

export default publicClient
