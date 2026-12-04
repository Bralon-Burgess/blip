import { NextResponse } from 'next/server'
import {
  getAppSession,
  loginAppUser,
  logoutAppUser,
  signupAppUser,
  unsubscribeAppUserFromPremium,
  upgradeAppUserToPremium,
} from '@/app/(frontend)/auth-actions'
import {
  createTopicSuggestion,
  loadTopicSuggestions,
  loadUserProgress,
  saveStudyAttempt,
  toggleTopicUpvote,
} from '@/app/(frontend)/progress-actions'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { action, payload } = body as { action: string; payload?: Record<string, any> }

    switch (action) {
      case 'session':
        return NextResponse.json({ success: true, user: await getAppSession() })
      case 'login':
        return NextResponse.json(await loginAppUser(payload as any))
      case 'signup':
        return NextResponse.json(await signupAppUser(payload as any))
      case 'logout':
        await logoutAppUser()
        return NextResponse.json({ success: true })
      case 'progress':
        return NextResponse.json(await loadUserProgress())
      case 'saveAttempt':
        return NextResponse.json(await saveStudyAttempt(payload as any))
      case 'loadSuggestions':
        return NextResponse.json(await loadTopicSuggestions())
      case 'createSuggestion':
        return NextResponse.json(await createTopicSuggestion(payload as any))
      case 'toggleUpvote':
        return NextResponse.json(await toggleTopicUpvote(String(payload?.suggestionId ?? '')))
      case 'upgrade':
        return NextResponse.json(await upgradeAppUserToPremium())
      case 'unsubscribe':
        return NextResponse.json(await unsubscribeAppUserFromPremium())
      default:
        return NextResponse.json({ success: false, error: 'Unknown action.' }, { status: 400 })
    }
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid mobile request.' }, { status: 400 })
  }
}