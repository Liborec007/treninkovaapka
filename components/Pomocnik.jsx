'use client'
import { useState } from 'react'
import { sendToBox } from '@/lib/box.js'
import { parseCode } from '@/lib/crypto.js'
import { count } from '@/lib/format.js'
import { readParcel } from '@/lib/garmin.js'

// Ruční vložení dat z Garminu. Používá ho pomocník, který umí jen vyplnit stránku v prohlížeči (viz README).
export default function Pomocnik() {
  const [code, setCode] = useState('')
  const [text, setText] = useState('')
  const [state, setState] = useState(null)

  const send = async (e) => {
    e.preventDefault()
    if (!parseCode(code)) return setState({ bad: 'Kód nesedí. Má 20 znaků.' })
    const { parcel, error, skipped } = readParcel(text)
    if (error) return setState({ bad: error })
    setState({ busy: true })
    try {
      const r = await sendToBox(code, parcel)
      setText('')
      setState({ ok: `Odesláno: ${count(parcel.activities.length, 'aktivita', 'aktivity', 'aktivit')}.${skipped ? ` Přeskočeno: ${skipped} (odpočinek, nebo kratší než minuta).` : ''} Na vyzvednutí v appce teď čeká ${count(r.ceka, 'aktivita', 'aktivity', 'aktivit')}.` })
    } catch (err) {
      setState({ bad: `Neodesláno: ${err.message}` })
    }
  }

  return (
    <main className="screen bare">
      <h1 style={{ margin: '18px 0 8px', fontSize: 25 }}>Vložit data z hodinek</h1>
      <p className="muted">Data se zašifrují už tady v prohlížeči. Přečte je jen appka, která má stejný kód.</p>
      <form onSubmit={send} style={{ marginTop: 20 }}>
        <label className="field"><span>Kód pro napojení</span><input id="kod" className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" /></label>
        <label className="field" style={{ marginTop: 16 }}><span>Data (JSON)</span><textarea id="data" className="input" rows={9} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} style={{ fontFamily: 'var(--mono)', fontSize: 14 }} /></label>
        <button className="btn primary wide" style={{ marginTop: 16 }} disabled={state?.busy || !code.trim() || !text.trim()}>{state?.busy ? 'Odesílám…' : 'Odeslat do appky'}</button>
      </form>
      <div role="status" style={{ marginTop: 16 }}>
        {state?.ok && <p className="note">{state.ok}</p>}
        {state?.bad && <p className="note bad">{state.bad}</p>}
      </div>
    </main>
  )
}
