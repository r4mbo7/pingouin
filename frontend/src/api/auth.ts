import publicClient from './publicClient'

export async function login(username: string, password: string): Promise<string> {
  const response = await publicClient.post<{ access_token: string }>('/auth/login', {
    username,
    password,
  })
  return response.data.access_token
}
