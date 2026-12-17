import { cloud } from './cloud'
import { allowed } from './push-policy'
const key = process.env.NEXT_PUBLIC_GYM_VAPID
export async function currentDevice() {
  if (!('serviceWorker' in navigator && 'PushManager' in window)) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}
export async function subscribe() {
  if (!cloud || !key) throw Error('Pushmeldingen zijn op deze installatie nog niet ingesteld.')
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window))
    throw Error('Voeg Gym op iPhone eerst via Safari toe aan je beginscherm.')
  if ((await Notification.requestPermission()) !== 'granted')
    throw Error('Meldingen zijn niet toegestaan op dit apparaat.')
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration?.active) throw Error('De app wordt nog geïnstalleerd. Probeer het zo opnieuw.')
  const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  if (!allowed(sub.endpoint)) {
    await sub.unsubscribe()
    throw Error('Deze pushdienst is nog niet ondersteund.')
  }
  const { error } = await cloud
    .from('gym_push_subscriptions')
    .upsert({ endpoint: sub.endpoint, keys: sub.toJSON().keys }, { onConflict: 'user_id,endpoint' })
  if (error) {
    await sub.unsubscribe()
    throw Error('Synchroniseer je account en probeer het opnieuw.')
  }
}
export async function unsubscribe() {
  if (!cloud) return
  const sub = await currentDevice()
  if (!sub) return
  const { error } = await cloud.from('gym_push_subscriptions').delete().eq('endpoint', sub.endpoint)
  if (error) throw Error('Kan pushmeldingen nog niet uitschakelen. Controleer je verbinding.')
  await sub.unsubscribe()
}
