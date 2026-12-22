import { useEffect, useState } from 'react'
import { MentorSession, modelAsset } from '../workers/mentor'
import { topics, modelDigest, type Topic, type MentorReply } from '../engines/re/topics'
import { review, lesson, type Context } from '../engines/re/mentor'
import { address } from '../engines/re/mapping'
import { bytesHex } from '../engines/binary'
import { EffectsPanel } from './EffectsPanel'

type Activity = (busy: boolean) => void
function Model({ activity, suggest }: { activity: Activity; suggest: (topic: Topic) => void }) {
  const [session] = useState(() => new MentorSession())
  const [state, set] = useState<'off' | 'loading' | 'checking' | 'ready' | 'asking' | 'failed'>('off')
  const [question, edit] = useState('')
  const [match, show] = useState<Topic | null>()
  const [gpu, status] = useState('Unchecked')
  const busy = state === 'loading' || state === 'checking' || state === 'asking'
  useEffect(
    () => () => {
      session.remove()
      activity(false)
    },
    [session, activity],
  )
  async function check() {
    status('Checking…')
    try {
      const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
      status((await gpu?.requestAdapter()) ? 'Adapter available' : 'No adapter available')
    } catch {
      status('Check unavailable')
    }
  }
  function reply(r: MentorReply) {
    if (r.type === 'match') {
      show(r.topic)
      if (r.topic) suggest(r.topic)
      set('ready')
    } else {
      set(r.type)
      if (r.type === 'failed') activity(false)
    }
  }
  return (
    <aside className="panel">
      <h2>Optional local AI</h2>
      <p>
        Match a question to a lesson using a small CPU classifier. It can suggest the wrong topic.
        Answers come from the static tools.
      </p>
      <details>
        <summary>Model and privacy</summary>
        <p>
          BAS Topics 1 · MIT · 48 original questions, 2,222 bytes of training data. The worker verifies
          SHA-256 before training.
        </p>
        <code>{modelDigest}</code>
        <p>Worker asset · {new URL(modelAsset, location.href).href}</p>
        <p>
          Only your typed question goes to the local worker. No case context, cloud requests or
          persistent model store. Leaving this tab releases the worker. Browser asset caches and the
          offline package may retain the file.
        </p>
        <p>WebGPU · {gpu}. Optional hardware check only.</p>
        <button onClick={check} disabled={gpu === 'Checking…'}>
          Check WebGPU
        </button>
      </details>
      {state === 'off' || state === 'failed' ? (
        <>
          <p>
            Download BAS Topics 1 from this app for this tab only. The Offline Edition uses the local
            package.
          </p>
          <button
            onClick={() => {
              set('loading')
              activity(true)
              session.load(reply)
            }}
          >
            Approve model download
          </button>
          {state === 'failed' && (
            <p role="alert">Model unavailable or verification failed. Choose a lesson manually.</p>
          )}
        </>
      ) : (
        <>
          {busy && (
            <div role="status">
              <progress
                aria-label="Model progress"
                max={2}
                value={state === 'asking' ? undefined : state === 'loading' ? 0 : 1}
              />
              {state === 'asking'
                ? 'Matching question…'
                : state === 'loading'
                  ? 'Downloading model…'
                  : 'Verifying model…'}
            </div>
          )}
          {(state === 'ready' || state === 'asking') && (
            <>
              <p>Verified · In memory only</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (session.ask(question, reply)) set('asking')
                }}
              >
                <label>
                  Question for the local model
                  <textarea
                    maxLength={256}
                    rows={3}
                    value={question}
                    placeholder="Which flags change?"
                    disabled={busy}
                    onChange={(e) => {
                      edit(e.target.value)
                      show(undefined)
                    }}
                  />
                </label>
                <button className="primary" disabled={busy || !question.trim()}>
                  Suggest lesson
                </button>
              </form>
              <p role="status">
                {match === undefined
                  ? ''
                  : match
                    ? 'AI suggestion · ' + match
                    : 'No clear match. Choose a lesson manually.'}
              </p>
            </>
          )}
          <button
            onClick={() => {
              session.remove()
              activity(false)
              set('off')
              edit('')
              show(undefined)
            }}
          >
            {busy ? 'Cancel and remove model' : 'Remove model'}
          </button>
        </>
      )}
    </aside>
  )
}

export function Mentor({
  context,
  activity,
  open,
  learning,
}: {
  context: Context
  activity: Activity
  open: () => void
  learning: boolean
}) {
  const [topic, choose] = useState<Topic>('Instruction')
  const [note, edit] = useState('')
  const [tips, set] = useState<string[]>([])
  const { active: r, bytes } = context
  return (
    <div className="re-mentor">
      <section className="panel">
        <div className="tools">
          <h2>Analysis Mentor</h2>
          <button onClick={open}>Show in assembly</button>
        </div>
        <h3>Observed bytes</h3>
        <code>
          File {address(r.offset)} · {bytesHex(bytes.subarray(r.offset, r.offset + r.size))}
        </code>
        <h3>Static interpretation</h3>
        <code>
          VA {address(r.va)} · {r.mnemonic} {r.operands}
        </code>
        <label>
          Lesson
          <select value={topic} onChange={(e) => choose(e.target.value as Topic)}>
            {topics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {lesson(topic, context).map((text, i) => (
          <p key={i}>{text}</p>
        ))}
        {topic === 'Registers and flags' && r.effects && (
          <EffectsPanel effects={r.effects} learning={learning} />
        )}
        {topic === 'Observation review' && (
          <>
            <label>
              Draft observation
              <textarea
                maxLength={500}
                rows={3}
                value={note}
                onChange={(e) => {
                  edit(e.target.value)
                  set([])
                }}
              />
            </label>
            <button disabled={!note.trim()} onClick={() => set(review(note, r))}>
              Check draft
            </button>
            <p>Local wording checklist only. Drafts are discarded when you leave the mentor.</p>
            <div role="status">
              {tips.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
          </>
        )}
      </section>
      <Model activity={activity} suggest={choose} />
    </div>
  )
}
