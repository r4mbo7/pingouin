import { http, HttpResponse } from 'msw'

const BASE = '/api/v1'

export const defaultApps = [
  {
    id: 'app-1',
    name: 'Test App',
    url: 'https://example.com',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

export const handlers = [
  http.post(`${BASE}/auth/login`, async ({ request }) => {
    const body = await request.json() as { username?: string; password?: string }
    if (body.username === 'admin' && body.password === 'admin') {
      return HttpResponse.json({ access_token: 'test-token', token_type: 'bearer' })
    }
    return HttpResponse.json({ error: 'Invalid credentials' }, { status: 401 })
  }),

  http.get(`${BASE}/apps/`, () => {
    return HttpResponse.json({ apps: defaultApps })
  }),

  http.post(`${BASE}/apps/`, async ({ request }) => {
    const body = await request.json() as { name: string; url: string }
    return HttpResponse.json(
      {
        app: {
          id: 'new-app-id',
          name: body.name,
          url: body.url,
          is_active: true,
          created_at: '2026-01-02T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
        },
      },
      { status: 201 }
    )
  }),

  http.put(`${BASE}/apps/:id`, async ({ request, params }) => {
    const body = await request.json() as Record<string, unknown>
    return HttpResponse.json({
      app: { ...defaultApps[0], id: params.id, ...body },
    })
  }),

  http.delete(`${BASE}/apps/:id`, () => {
    return new HttpResponse(null, { status: 204 })
  }),

  http.get(`${BASE}/status/`, () => {
    return HttpResponse.json({ apps: [] })
  }),

  http.get(`${BASE}/status/summary`, () => {
    return HttpResponse.json({
      total_apps: 0,
      apps_up: 0,
      apps_down: 0,
      apps_unknown: 0,
      overall_uptime_pct: null,
    })
  }),
]
