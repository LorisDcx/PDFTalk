'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { signupLink } from '@/lib/signup-attribution'
import { studyOffer } from '@/lib/study-offer-copy'
import { createCourseHref } from '@/lib/workspace-navigation'
import type { StudyPdfLocale } from '@/lib/study-pdf-locales'
import styles from './workshop.module.css'

export function TrialLink({ locale, placement }: { locale: StudyPdfLocale; placement: 'pricing' | 'topic' }) {
  const { user } = useAuth()
  const copy = studyOffer[locale]
  const topic = placement === 'topic'
  return <Link href={user ? (topic ? createCourseHref : '/billing') : signupLink(locale, 'home', placement)}
    className={topic ? styles.inlineAction : styles.primary}>
    {topic ? copy.topicAction : user ? copy.billing : copy.start}
    <ArrowRight size={17} aria-hidden className="rtl:rotate-180" />
  </Link>
}
