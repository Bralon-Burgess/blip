'use server'

import { appAuth } from '@/lib/app-auth'
import config from '@/payload.config'
import { getPayload } from 'payload'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const usernamePattern = /^[A-Za-z0-9_-]{3,30}$/

function appUser(user: {
  id: string | number
  email?: string | null
  username?: string | null
  isPremium?: boolean | null
}) {
  const email = user.email ?? ''
  return {
    id: String(user.id),
    email,
    username: String(user.username ?? ''),
    isPremium: Boolean(user.isPremium),
  }
}

export async function getAppSession() {
  const user = await appAuth.currentUser()
  return user ? appUser(user) : null
}

export async function loginAppUser(input: { email: string; password: string }) {
  try {
    const user = await appAuth.login(input.email.trim().toLowerCase(), input.password)
    return {
      success: true as const,
      user: appUser(user),
    }
  } catch {
    return { success: false as const, error: 'Email or password was incorrect.' }
  }
}

export async function signupAppUser(input: { email: string; password: string; username: string }) {
  const email = input.email.trim().toLowerCase()
  const username = input.username.trim()
  if (!emailPattern.test(email) || !usernamePattern.test(username) || input.password.length < 8) {
    return {
      success: false as const,
      error: 'Use a valid email, a 3–30 character username, and an 8+ character password.',
    }
  }
  try {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'users',
      data: { email, password: input.password, username },
      draft: false,
      overrideAccess: true,
    })
    const user = await appAuth.login(email, input.password)
    return {
      success: true as const,
      user: appUser(user),
    }
  } catch (err) {
    console.error('Error creating user:', err)
    return { success: false as const, error: 'That email or username is already in use.' }
  }
}

export async function upgradeAppUserToPremium() {
  const user = await appAuth.currentUser()
  if (!user) return { success: false as const, error: 'Sign in to upgrade your account.' }

  try {
    const payload = await getPayload({ config })
    const updatedUser = await payload.update({
      collection: 'users',
      id: user.id,
      data: { isPremium: true },
      overrideAccess: false,
      user,
    })
    return { success: true as const, user: appUser(updatedUser) }
  } catch {
    return { success: false as const, error: 'Your account could not be upgraded right now.' }
  }
}

export async function unsubscribeAppUserFromPremium() {
  const user = await appAuth.currentUser()
  if (!user) return { success: false as const, error: 'Sign in to manage your subscription.' }

  try {
    const payload = await getPayload({ config })
    const updatedUser = await payload.update({
      collection: 'users',
      id: user.id,
      data: { isPremium: false },
      overrideAccess: false,
      user,
    })
    return { success: true as const, user: appUser(updatedUser) }
  } catch {
    return { success: false as const, error: 'Your subscription could not be updated right now.' }
  }
}

export async function logoutAppUser() {
  await appAuth.logout()
  return { success: true as const }
}
