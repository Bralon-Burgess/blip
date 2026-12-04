import config from '@/payload.config'
import type { User } from '@/payload-types'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'

const sessionCookie = 'app-session'

export function createAppAuth(appUserCollection: 'users') {
  return {
    async currentUser() {
      const token = (await cookies()).get(sessionCookie)?.value
      if (!token) return null
      const payload = await getPayload({ config })
      const headers = new Headers({ Authorization: `JWT ${token}` })
      const { user } = await payload.auth({ headers })
      return user?.collection === appUserCollection ? (user as User) : null
    },
    async login(email: string, password: string) {
      const payload = await getPayload({ config })
      const result = await payload.login({
        collection: appUserCollection,
        data: { email, password },
      })
      if (!result.token || !result.user) {
        throw new Error('Invalid login')
      }
      ;(await cookies()).set(sessionCookie, result.token, {
        httpOnly: true,
        maxAge: 60 * 60 * 24 * 30,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
      })
      return result.user as User
    },
    async logout() {
      ;(await cookies()).delete(sessionCookie)
    },
  }
}

export const appAuth = createAppAuth('users')
