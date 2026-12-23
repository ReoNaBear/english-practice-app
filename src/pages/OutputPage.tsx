import { useState } from 'react'
import { Link } from 'react-router-dom'
import RecordButton from '../components/RecordButton'
import SpeechButton from '../components/SpeechButton'
import WordLookup, { Words } from '../components/WordLookup'
import { OUTPUT_KINDS, OUTPUT_TASKS, type OutputKind, type OutputTask } from '../data/output_tasks'
import { clearKept, useKept } from '../lib/keep'
import { finishOutput, wordCount, writingHints } from '../lib/output'
import { useProgress } from '../store/ProgressContext'

const MODES = { speak: '口說', write: '寫作' } as const

export default function OutputPage() {
  const { progress } = useProgress()
  const [mode, setMode] = useKept<'speak' | 'write'>('output', 'mode', 'speak')
  const [activeId, setActiveId] = useKept<string | null>('output', 'activeId', null)
  const task = OUTPUT_TASKS.find((t) => t.id === activeId)
  if (task) return <TaskView key={task.id} task={task} onBack={() => setActiveId(null)} />

  return (
    <section className="space-y-6 rounded-xl border border-line bg-surface p-5 md:p-8">
      <header className="space-y-2">
        <h1 className="text-2xl text-strong">口說與寫作</h1>
        <p className="text-base leading-7">多益聽讀 990 不考這兩項，但真的要用英文時會需要。這裡沒有自動評分：先自己做，再對照範例和檢查清單。</p>
      </header>
      <div role="tablist" aria-label="練習種類" className="grid grid-cols-2 gap-2">
        {(['speak', 'write'] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
            className={`min-h-11 rounded-xl border text-strong ${mode === m ? 'border-accent bg-accent-soft' : 'border-line bg-surface2'}`}>{MODES[m]}</button>
        ))}
      </div>
      {(Object.keys(OUTPUT_KINDS) as OutputKind[]).filter((k) => OUTPUT_KINDS[k].mode === mode).map((k) => (
        <div key={k} className="space-y-3">
          <h2 className="text-lg text-strong">{OUTPUT_KINDS[k].label}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {OUTPUT_TASKS.filter((t) => t.kind === k).map((t) => {
              const n = progress.outputDone?.[t.id] ?? 0
              return (
                <button key={t.id} type="button" onClick={() => setActiveId(t.id)} className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-bg px-4 py-2 text-left hover:bg-surface2">
                  <span className="text-strong">{t.title}</span>
                  {n > 0 && <span className="shrink-0 text-sm text-muted">做過 {n} 次</span>}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </section>
  )
}

function TaskView({ task, onBack }: { task: OutputTask; onBack: () => void }) {
  const { update } = useProgress()
  const kind = OUTPUT_KINDS[task.kind]
  const slot = `output:${task.id}`
  const [text, setText] = useKept(slot, 'text', '')
  const [shown, setShown] = useKept(slot, 'shown', false)
  const [ticks, setTicks] = useKept<number[]>(slot, 'ticks', [])
  const [done, setDone] = useState(false)
  const [copied, setCopied] = useState('')
  const writing = kind.mode === 'write'
  const aloud = task.kind === 'aloud'
  const hints = writing && shown ? writingHints(text, task, kind.minWords) : []

  const finish = () => {
    if (done) return
    setDone(true)
    update((p) => finishOutput(p, task.id))
  }
  const back = () => {
    if (done) clearKept(slot)
    onBack()
  }
  const copy = () => navigator.clipboard.writeText(`題目：${task.prompt}\n\n我寫的：\n${text}`).then(() => setCopied('已複製'), () => setCopied('沒辦法自動複製，請手動選取'))

  return (
    <div className="space-y-5">
      <button type="button" onClick={back} className="min-h-11 rounded-xl border border-line bg-surface px-4 text-strong">← 回列表</button>
      <section className="space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6">
        <header>
          <p className="text-sm text-muted">{kind.label}</p>
          <h1 className="text-2xl text-strong">{task.title}</h1>
          <p className="mt-1 text-base">{kind.how}</p>
        </header>
        {task.image && <img src={`./${task.image}`} alt="題目圖片" className="w-full max-w-lg rounded-xl border border-line bg-bg" />}
        {task.kind !== 'picture' && (
          <WordLookup hint={task.kind !== 'sentence'}><p className="whitespace-pre-line rounded-xl bg-bg p-4 text-lg leading-8 text-strong"><Words text={task.prompt} /></p></WordLookup>
        )}
        <details><summary className="min-h-8 cursor-pointer text-accent">看中文說明</summary><p className="mt-2 leading-7">{task.zh}</p></details>
        {writing ? (
          <label className="block text-base">寫在這裡（{wordCount(text)} 個字，離開再回來也會留著）
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={task.kind === 'sentence' ? 3 : 10} spellCheck={false}
              className="mt-2 w-full rounded-xl border border-line bg-bg px-4 py-3 text-lg leading-8 text-strong" />
          </label>
        ) : (
          <RecordButton text={task.sample} hideSample={!aloud && !shown} />
        )}
        {!shown && <button type="button" disabled={writing && !text.trim()} onClick={() => setShown(true)} className="min-h-12 w-full rounded-xl bg-accent px-6 text-bg disabled:opacity-50 md:w-auto">{aloud ? '念完了，檢查一下' : writing ? '寫好了，對照範例' : '說完了，對照範例'}</button>}
      </section>

      {shown && (
        <section className="space-y-4 rounded-xl border border-line bg-surface p-5 md:p-6">
          {writing && (hints.length > 0
            ? <ul className="space-y-1 rounded-xl bg-warn-soft p-4 text-strong">{hints.map((h) => <li key={h}>{h}</li>)}</ul>
            : <p className="rounded-xl bg-good-soft p-4 text-strong">字數、大寫和標點都沒問題，再看看內容和文法。</p>)}
          {!aloud && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3"><h2 className="text-lg text-strong">範例</h2>{writing && <SpeechButton text={task.sample} />}</div>
              <WordLookup><p className="whitespace-pre-line rounded-xl bg-bg p-4 leading-8 text-strong"><Words text={task.sample} /></p></WordLookup>
              <p className="text-sm text-muted">範例只是其中一種寫法，和你的不一樣不代表你錯。</p>
            </div>
          )}
          <fieldset className="space-y-2">
            <legend className="text-lg text-strong">自己檢查</legend>
            {kind.checks.map((c, i) => (
              <label key={c} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-bg px-4 py-2 text-strong">
                <input type="checkbox" className="h-5 w-5 shrink-0" checked={ticks.includes(i)} onChange={() => setTicks((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]))} />{c}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            {done ? <><p role="status" className="text-strong">記下來了，辛苦啦！</p><button type="button" onClick={back} className="min-h-12 rounded-xl bg-accent px-6 text-bg">選下一題</button></>
              : <button type="button" onClick={finish} className="min-h-12 rounded-xl bg-accent px-6 text-bg">完成這題</button>}
            {writing && <button type="button" onClick={() => void copy()} className="min-h-12 rounded-xl border border-line bg-surface2 px-5 text-strong">{copied || '複製給老師看'}</button>}
          </div>
        </section>
      )}
      <Link to="/learn" className="inline-block min-h-11 text-muted underline">回學習選單</Link>
    </div>
  )
}
