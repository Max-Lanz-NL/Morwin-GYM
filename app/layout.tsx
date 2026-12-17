import './globals.css'
export const metadata = {
  title: 'Morwin Gym',
  description: 'Je weekrooster, trainingen en progressie op één plek.',
  manifest: '/manifest.webmanifest',
  applicationName: 'Morwin Gym',
  appleWebApp: { capable: true, title: 'Morwin Gym', statusBarStyle: 'default' },
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
}
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#141414' },
  ],
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}</body>
    </html>
  )
}
