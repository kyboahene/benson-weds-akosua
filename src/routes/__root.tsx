import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { ConvexProvider } from 'convex/react'
import { AuthProvider, convexClient } from '../lib/app'
import appCss from '../styles.css?url'

// Link-preview crawlers need absolute URLs for the image.
const SITE_URL = 'https://yaw-weds-akosua.netlify.app'
const SHARE_IMAGE = `${SITE_URL}/og-image.jpg`
const SHARE_TITLE = 'Yaw & Akosua are getting married'
const SHARE_DESCRIPTION = '10 January 2027 · Labone S.D.A Church. Register as a guest and download the programme.'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover' },
      { title: 'Yaw & Akosua Wedding — Guest Registration' },
      {
        name: 'description',
        content:
          'Register as a guest for the Yaw & Akosua wedding (Dr. Yaw Obeng Benson & Dr. Akosua Nyanta Yeboah), and download the programme.',
      },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'Yaw & Akosua Wedding' },
      { property: 'og:title', content: SHARE_TITLE },
      { property: 'og:description', content: SHARE_DESCRIPTION },
      { property: 'og:url', content: SITE_URL },
      { property: 'og:image', content: SHARE_IMAGE },
      { property: 'og:image:type', content: 'image/jpeg' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: 'Yaw and Akosua' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: SHARE_TITLE },
      { name: 'twitter:description', content: SHARE_DESCRIPTION },
      { name: 'twitter:image', content: SHARE_IMAGE },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  component: RootComponent,
  shellComponent: RootDocument,
})

function RootComponent() {
  return (
    <ConvexProvider client={convexClient}>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </ConvexProvider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
