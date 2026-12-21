import { inspectUrl, type UrlReview } from '../engines/url'
import type { Origin } from '../engines/decoder'
import { useState } from 'react'
import { limits } from '../security/policy'
import { blank, type Draft } from '../engines/decoder'
import { newCase, now, uid, type Investigation, type Evidence, type Reference } from '../engines/case'

export type Activity = {
  id: string
  kind: 'analyst'
  time: string
  category: string
  file: string
  evidence: string
  remarks: string
}
export function useInvestigation(notice: (text: string) => void) {
  const [c, set] = useState(newCase),
    [active, activate] = useState(false),
    [events, log] = useState<Activity[]>([])
  const [url, setUrl] = useState<UrlReview>()
  function inspect(original: string, origin?: Origin) {
    try {
      const result = inspectUrl(original)
      setUrl({ id: uid(), inspected: now(), original, origin, result })
      notice('')
      record('URL inspected', origin?.sha256)
      location.hash = 'url'
      return true
    } catch (error) {
      notice(error instanceof Error ? error.message : 'Invalid URL.')
      return false
    }
  }
  const [decoder, setDecoder] = useState<Draft>(blank)
  const [included, include] = useState<string[]>([])
  const [imported, markImported] = useState(false)
  function record(category: string, file = '', evidence = '', remarks = '') {
    const event: Activity = {
      kind: 'analyst',
      id: uid(),
      time: now(),
      category,
      file,
      evidence,
      remarks,
    }
    log((prev) => [event, ...prev].slice(0, limits.events))
    return event.id
  }
  function edit(patch: Partial<Investigation>) {
    const updated = now()
    set((prev) => ({ ...prev, ...patch, updated: updated < prev.created ? prev.created : updated }))
  }
  function bind(selectionId: string, sha256: string) {
    log((prev) => prev.map((x) => (x.id === selectionId ? { ...x, file: sha256 } : x)))
  }
  function attach(ref: Reference, selectionId?: string) {
    if (selectionId) bind(selectionId, ref.sha256)
    const updated = now()
    set((prev) => ({
      ...prev,
      updated: updated < prev.created ? prev.created : updated,
      files: [...prev.files.filter((f) => f.sha256 !== ref.sha256), ref],
    }))
    record('Analysis completed', ref.sha256)
  }
  function add(e: Evidence) {
    if (c.evidence.length >= limits.notes) {
      notice('Notebook full. Remove a bookmark first.')
      return
    }
    if (
      e.sha256 &&
      !c.files.some(
        (f) => f.sha256 === e.sha256 && e.size > 0 && e.offset >= 0 && e.offset + e.size <= f.size,
      )
    ) {
      notice('Source reference unavailable.')
      return
    }
    edit({ evidence: [...c.evidence, e] })
    record('Evidence bookmarked', e.sha256, e.id, e.module)
    notice('Evidence saved to Notebook.')
  }
  function update(
    id: string,
    patch: Partial<Pick<Evidence, 'tags' | 'note' | 'confidence' | 'label'>>,
  ) {
    const e = c.evidence.find((x) => x.id === id)
    if (!e) return
    if (patch.note !== undefined && !e.note && patch.note) record('Note added', e.sha256, id)
    edit({ evidence: c.evidence.map((x) => (x.id === id ? { ...x, ...patch } : x)) })
  }
  function remove(e: Evidence) {
    if (!confirm('Remove this bookmark and its analyst notes?')) return
    edit({ evidence: c.evidence.filter((x) => x.id !== e.id) })
    include(included.filter((x) => x !== e.id))
    record('Evidence removed', e.sha256, e.id)
  }
  function reset(value?: Investigation) {
    set(value ?? newCase())
    activate(!!value)
    include([])
    markImported(!!value)
    log([])
    setUrl(undefined)
    setDecoder(blank())
    if (value) record('Case imported')
  }
  const dirty =
    active ||
    !!c.evidence.length ||
    !!url ||
    !!decoder.input ||
    !!decoder.history.length ||
    events.some((e) => e.remarks && e.category === 'Analyst remark')
  function allow(action: string) {
    return !dirty || confirm(action + ' Unsaved investigation work will be lost. Continue?')
  }
  return {
    c,
    active,
    activate,
    events,
    record,
    edit,
    bind,
    attach,
    add,
    update,
    remove,
    reset,
    url,
    setUrl,
    inspect,
    decoder,
    setDecoder,
    included,
    include,
    imported,
    allow,
    notice,
  }
}
export type Studio = ReturnType<typeof useInvestigation>
