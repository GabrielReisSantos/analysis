import type { PdfDetails } from './model'
import type { ByteLocation, FormatModel } from '../model'
export type PdfFinding = {
  ruleId: string
  ruleVersion: string
  title: string
  severity: 'Informational' | 'Low' | 'Medium'
  confidence: 'High' | 'Moderate'
  evidenceIds: string[]
  source?: ByteLocation
  explanation: string
  alternative: string
  limitations: string
}
/** Versioned observations describe declared capabilities, never a malware verdict. */
export function pdfFindings(pdf: PdfDetails, model: FormatModel): PdfFinding[] {
  const rows: PdfFinding[] = []
  const evidence = new Map(model.evidence.map((e) => [e.id, e]))
  for (const a of pdf.actions) {
    const js = a.kind === 'JavaScript',
      uri = a.kind === 'URI'
    rows.push({
      ruleId: js ? 'PDF-001' : 'PDF-002',
      ruleVersion: '1.0',
      title: js ? 'Declared JavaScript action' : 'Declared ' + a.kind + ' action',
      severity: js ? (a.automatic ? 'Medium' : 'Low') : uri ? 'Informational' : 'Medium',
      confidence: 'High',
      evidenceIds: [a.evidenceId],
      source: evidence.get(a.evidenceId)?.location as ByteLocation | undefined,
      explanation:
        'Object ' +
        a.object +
        ' declares ' +
        a.kind +
        (a.automatic ? ' through a resolved automatic trigger' : '') +
        '. ' +
        (js ? 'Inert source classification: ' + a.javascript + '.' : ''),
      alternative:
        js && a.javascript === 'comment-only'
          ? 'The complete inspected source is comment-only; it is consistent with harmless lab or documentation content.'
          : 'Interactive forms, document navigation and ordinary automation can declare these capabilities.',
      limitations:
        'Static declaration only. Nothing was executed and no malicious behavior is established.',
    })
  }
  for (const a of pdf.attachments) {
    const e = model.evidence.find((e) => e.objectId === a.object && e.kind === 'structure')
    rows.push({
      ruleId: a.role === 'provenance' ? 'PDF-004' : 'PDF-003',
      ruleVersion: '1.0',
      title: a.role === 'provenance' ? 'Declared C2PA provenance attachment' : 'Declared embedded file',
      severity: 'Informational',
      confidence: 'High',
      evidenceIds: e ? [e.id] : [],
      source: e?.location as ByteLocation | undefined,
      explanation:
        'Filespec ' +
        a.object +
        ' references stream ' +
        a.streamObject +
        '. Extraction coverage: ' +
        a.coverage +
        '.',
      alternative:
        a.role === 'provenance'
          ? 'Content Credentials can describe legitimate provenance. Their presence is not a malicious indicator.'
          : 'Invoices, forms and reports can include ordinary supporting files.',
      limitations:
        a.role === 'provenance'
          ? 'Authenticity and signatures are unverified. A declaration does not authenticate its contents.'
          : 'An attachment declaration does not establish safety, maliciousness or execution.',
    })
  }
  if (pdf.encryption === 'present')
    rows.push({
      ruleId: 'PDF-005',
      ruleVersion: '1.0',
      title: 'Encryption declaration present',
      severity: 'Informational',
      confidence: 'High',
      evidenceIds: [],
      source: pdf.encryptionSource,
      explanation: 'An inspected trailer declares encryption. Content decoding is disabled.',
      alternative: 'Access control and confidential documents commonly use encryption.',
      limitations: 'No decryption, password attempts or content interpretation are performed.',
    })
  for (const warning of model.warnings)
    rows.push({
      ruleId: 'PDF-006',
      ruleVersion: '1.0',
      title: 'PDF analysis coverage · ' + warning.code,
      severity: warning.code === 'invalid' ? 'Low' : 'Informational',
      confidence: 'High',
      evidenceIds: [],
      source: warning.location,
      explanation: warning.message,
      alternative:
        'Partial transfers, unsupported encodings and resource limits can restrict legitimate documents.',
      limitations: 'Retained evidence is partial. An unavailable observation is not an absent feature.',
    })
  return rows.slice(0, 256)
}
