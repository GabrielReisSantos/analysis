import { overlaps, current, type Workspace, type Page } from '../app/model'
import type { Span } from '../engines/binary'
import { hex } from '../engines/binary'

export function EvidenceLinks({ w, span }: { w: Workspace; span: Span }) {
  const page = current()
  const related = (s: Span) => overlaps(s, span)
  const link = (to: Page, label: string) =>
    page !== to && <button onClick={() => w.follow(to, span)}>{label}</button>
  const { structure: s, strings } = w.data
  return (
    <div className="tools related">
      {page === 'findings' && (
        <button className="link mono" onClick={() => w.jump(span)}>
          0x{hex(span.offset)} · {span.size} B
        </button>
      )}
      {link('entropy', 'Entropy')}
      {strings.rows.some(related) && link('strings', 'Strings')}
      {strings.indicators.some(related) && link('ioc', 'IOCs')}
      {w.findings.some((f) => f.source && related(f.source)) && link('findings', 'Findings')}
      {([s.fields, s.directories, s.programs, s.symbols, s.sections].some((rows) =>
        rows.some((f) => related(f) || (!!f.target && related(f.target))),
      ) ||
        s.sections.some((f) => f.raw && related(f.raw))) &&
        link(
          'structure',
          w.data.identity.format === 'ELF'
            ? 'ELF Inspector'
            : w.data.identity.format === 'Windows PE'
              ? 'PE Inspector'
              : 'Structure',
        )}
      {w.bookmarks.some(related) && link('notebook', 'Notebook')}
    </div>
  )
}
