import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'

export function Markdown({ children }: { children: string }) {
  return <div className="study-chat-answer min-w-0 break-words text-base leading-8"><ReactMarkdown components={{ h1: props => <h4 className="mb-3 mt-5 text-lg font-bold">{props.children}</h4> }} remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[[rehypeKatex, { trust: false, strict: 'ignore', throwOnError: false }]]}>{children}</ReactMarkdown></div>
}
