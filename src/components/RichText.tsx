import type { ReactNode } from 'react'

// Lightweight formatting for notes:
//   "- item" / "* item" / "• item"  → bullet
//   "1. item"                        → numbered item
//   "# Heading"                      → heading
//   "**bold**"                       → bold
// Arabic inside English / Roman Urdu text is shown in the Arabic font, right-to-left.

const ARABIC_RUN = /([؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]+(?:[\s،؟]+[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]+)*[؟]?)/g

/** Lines that are mostly Arabic read right-to-left; everything else left-to-right. */
function lineDir(text: string): 'rtl' | 'ltr' {
  const ar = (text.match(/[؀-ۿ]/g) ?? []).length
  const lat = (text.match(/[A-Za-z]/g) ?? []).length
  return ar > lat ? 'rtl' : 'ltr'
}

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = []
  text.split(/(\*\*[^*]+\*\*)/g).forEach((part, i) => {
    if (!part) return
    const bold = part.startsWith('**') && part.endsWith('**') && part.length > 4
    const content = bold ? part.slice(2, -2) : part
    const pieces = content.split(ARABIC_RUN).map((seg, j) =>
      j % 2 === 1 ? (
        <bdi key={`${keyBase}-${i}-${j}`} dir="rtl" lang="ar" className="font-arabic text-[1.3em] leading-[1.6]">
          {seg}
        </bdi>
      ) : (
        seg
      ),
    )
    out.push(bold ? <strong key={`${keyBase}-b${i}`} className="font-black">{pieces}</strong> : <span key={`${keyBase}-s${i}`}>{pieces}</span>)
  })
  return out
}

export function RichText({ text, className = '' }: { text: string; className?: string }) {
  const lines = text.replace(/\r/g, '').split('\n')
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: ReactNode[] } | null = null

  const flush = () => {
    if (!list) return
    const Tag = list.ordered ? 'ol' : 'ul'
    blocks.push(
      <Tag key={`l${blocks.length}`} className={`my-1 space-y-1 ps-5 ${list.ordered ? 'list-decimal' : 'list-disc'} marker:text-brand`}>
        {list.items}
      </Tag>,
    )
    list = null
  }

  lines.forEach((raw, i) => {
    const line = raw.trimEnd()
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    const heading = line.match(/^\s*#{1,3}\s+(.*)$/)
    if (bullet || numbered) {
      const ordered = !!numbered
      if (list && list.ordered !== ordered) flush()
      list ??= { ordered, items: [] }
      list.items.push(
        <li key={i} dir={lineDir(line)}>
          {inline((bullet ?? numbered)![1], `li${i}`)}
        </li>,
      )
      return
    }
    flush()
    if (heading) {
      blocks.push(
        <h3 key={i} dir={lineDir(line)} className="mt-2 text-lg font-black">
          {inline(heading[1], `h${i}`)}
        </h3>,
      )
    } else if (!line.trim()) {
      blocks.push(<div key={i} className="h-2" />)
    } else {
      blocks.push(
        <p key={i} dir={lineDir(line)}>
          {inline(line, `p${i}`)}
        </p>,
      )
    }
  })
  flush()
  return <div className={`leading-relaxed break-words ${className}`}>{blocks}</div>
}
