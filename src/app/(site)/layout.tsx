import { Inter } from 'next/font/google'
import '../globals.css'
import { AuthProvider } from '@/components/auth-provider'
import { LanguageProvider } from '@/lib/i18n'
import { Toaster } from '@/components/ui/toaster'
import { siteMetadata } from '@/lib/site-metadata'
import { DocumentImportProvider } from '@/components/document-import'

const inter = Inter({ subsets: ['latin'] })

export const metadata = siteMetadata

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr" data-scroll-behavior="smooth">
      <body className={inter.className}>
        <AuthProvider>
          <LanguageProvider>
            <DocumentImportProvider>{children}</DocumentImportProvider>
            <Toaster />
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
