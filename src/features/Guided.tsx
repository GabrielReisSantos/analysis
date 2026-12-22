import { useState } from 'react'
import { Syntax } from './AssemblyTools'
import { bytesHex } from '../engines/binary'
import type { Guide } from '../engines/re/guide'
import type { Row } from '../engines/re/decoder'
import { explain } from '../engines/re/semantics'
import { address } from '../engines/re/mapping'
import { interpret } from '../engines/re/pseudocode'

export function Guided({
  lesson,
  bytes,
  rows,
  active,
  choose,
  open,
}: {
  lesson: Guide
  bytes: Uint8Array
  rows: Row[]
  active: Row
  choose: (row: Row) => void
  open: (row: Row) => void
}) {
  const [step, next] = useState(0)
  const [answers, record] = useState<number[]>([])
  const [hints, reveal] = useState(0)
  const q = lesson.quiz[step]
  const answer = answers[step]
  const score = answers.filter((value, i) => value === lesson.quiz[i].correct).length
  const line = lesson.mapping[rows.indexOf(active)][2]
  const pseudo = interpret(bytes, rows)?.filter((l) => l.rows.includes(active))
  const focusQuestion = (index: number) => {
    choose(rows.find((r) => r.offset === lesson.offset + lesson.quiz[index].at)!)
  }
  return (
    <section className="panel guided">
      <div className="tools">
        <h2>Guided Mode</h2>
        <span>Verified source lines · Static exercise</span>
        <div className="spacer" />
        <button onClick={() => open(active)}>Show selected instruction</button>
      </div>
      <div className="guide-columns">
        <div>
          <h3>Original source · {lesson.source.startsWith('.') ? 'Intel assembly' : 'C'}</h3>
          {lesson.source
            .trimEnd()
            .split('\n')
            .map((code, i) => {
              const index = lesson.mapping.findIndex((m) => m[2] === i + 1)
              return (
                <button
                  key={i}
                  disabled={index < 0}
                  aria-pressed={line === i + 1}
                  onClick={() => choose(rows[index])}
                >
                  <small>{i + 1}</small>
                  <span>{code}</span>
                </button>
              )
            })}
        </div>
        <div>
          <h3>Machine code · Intel syntax</h3>
          {rows.map((r) => (
            <button key={r.offset} aria-pressed={r === active} onClick={() => choose(r)}>
              <small>{address(r.va)}</small>
              <span>{bytesHex(bytes.subarray(r.offset, r.offset + r.size))}</span>
              <span className="instruction">
                <Syntax row={r} />
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="guide-description" aria-live="polite">
        {active.effects && (
          <p>
            <strong>{active.mnemonic.toUpperCase()}</strong> · {explain(active.effects)}
          </p>
        )}
        {pseudo ? (
          pseudo.map((l) => (
            <p key={l.text}>
              <code>{l.text}</code> · {l.note}
            </p>
          ))
        ) : (
          <small>Educational pseudocode is available for the full Loop Example.</small>
        )}
      </div>
      <div className="tools">
        <h3>
          Question {step + 1} of {lesson.quiz.length}
        </h3>
        <button onClick={() => focusQuestion(step)}>
          Locate instruction · {address(q.at + lesson.offset)} file
        </button>
        <div className="spacer" />
        <strong>
          Score {score} / {lesson.quiz.length}
        </strong>
      </div>
      <p>{q.prompt}</p>
      <div className="tools">
        {q.answers.map((a, i) => (
          <button
            key={a}
            aria-pressed={answer === i}
            disabled={answer !== undefined}
            onClick={() => record([...answers, i])}
          >
            {a}
          </button>
        ))}
        {answer === undefined && (
          <button disabled={hints === 2} onClick={() => reveal(hints + 1)}>
            Hint · {hints}/2
          </button>
        )}
      </div>
      <div role="status">
        {q.hints.slice(0, hints).map((h) => (
          <p key={h}>{h}</p>
        ))}
        {answer !== undefined && (
          <div className="tools">
            <strong>
              {answer === q.correct ? 'Correct' : 'Review the answer · ' + q.answers[q.correct]}
            </strong>
            <span>{q.hints[1]}</span>
            {step + 1 < lesson.quiz.length ? (
              <button
                onClick={() => {
                  next(step + 1)
                  reveal(0)
                  focusQuestion(step + 1)
                }}
              >
                Next question
              </button>
            ) : (
              <button
                onClick={() => {
                  record([])
                  next(0)
                  reveal(0)
                  focusQuestion(0)
                }}
              >
                Try again
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
