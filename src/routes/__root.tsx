import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { ConvexProvider } from 'convex/react'
import { AuthProvider, convexClient } from '../lib/app'
import appCss from '../styles.css?url'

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
