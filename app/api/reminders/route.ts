import { timingSafeEqual } from 'node:crypto'
import { sendNotification } from 'web-push'
import { allowed } from '../../../lib/push-policy'
export async function POST(request: Request) {
  const secret = process.env.GYM_PUSH_HOOK
  const publicKey = process.env.NEXT_PUBLIC_GYM_VAPID,
    privateKey = process.env.GYM_VAPID_PRIVATE
  if (!secret || !publicKey || !privateKey) return new Response(null, { status: 503 })
  const bearer = Buffer.from(request.headers.get('authorization') || ''),
    expected = Buffer.from('Bearer ' + secret)
  if (bearer.length !== expected.length || !timingSafeEqual(bearer, expected))
    return new Response(null, { status: 401 })
  try {
    const { endpoint, keys, workout, weigh, upcoming } = await request.json()
    if (!allowed(endpoint) || typeof keys?.auth !== 'string' || typeof keys?.p256dh !== 'string')
      return new Response(null, { status: 400 })
    const text = [
      workout && 'Je hebt vandaag een training.',
      weigh && 'Tijd voor je wekelijkse weegmoment.',
      upcoming && 'Je volgende trainingsweek staat klaar.',
    ]
      .filter(Boolean)
      .join(' ')
    if (!text) return new Response(null, { status: 400 })
    await sendNotification({ endpoint, keys }, JSON.stringify({ text }), {
      TTL: 14400,
      timeout: 9000,
      vapidDetails: { subject: 'https://morwin-gym.vercel.app', publicKey, privateKey },
    })
    return new Response(null, { status: 204 })
  } catch {
    return new Response(null, { status: 502 })
  }
}
