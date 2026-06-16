import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { AboutUsSection } from '../components/about-us-section'
import './globals.css'

export const metadata: Metadata = {
  title: 'Verificación y Cumplimiento de Estándares de Calidad en Documentos ULEAM',
  description: 'Sistema de validación de documentos - Aseguramiento de Calidad ULEAM',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/uleam.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es">
      <body className="font-sans antialiased bg-background">
        <div className="flex min-h-screen flex-col">
          <div className="flex-1">{children}</div>
          <AboutUsSection />
        </div>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
