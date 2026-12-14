import { ContentFooter } from '@/components/content-footer'
import { Navbar } from '@/components/navbar'

export default function ContentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      {children}
      <ContentFooter />
    </>
  )
}
