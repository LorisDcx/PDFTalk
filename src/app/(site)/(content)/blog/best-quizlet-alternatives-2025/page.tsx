import { guideMetadata, QuizletGuide } from './quizlet-guide'

export const metadata = guideMetadata('en')

export default function Guide() {
  return <QuizletGuide locale="en" />
}
