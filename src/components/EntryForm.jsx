import { useEffect, useState } from 'react'
import { forms } from '../forms.js'
import { today } from '../data.js'

function initVals(e) {
  const v = {}
  for (const [id, , ty, o] of e.f) {
    if (ty == 'sel') {
      const opts = typeof o == 'function' ? o() : o
      v[id] = opts.length ? opts[0][0] : ''
    } else if (ty == 'date') v[id] = today()
    else v[id] = ''
  }
  return v
}

// قيم الصف اللي بنعدّله (المفاتيح اللي في الفورم بس)
function fromRow(e, row) {
  const v = initVals(e)
  if (!row) return v
  for (const [id, , ty] of e.f) {
    if (row[id] == null) continue
    v[id] = ty == 'number' ? String(row[id]) : row[id]
  }
  return v
}

export default function EntryForm({ D, kind, submit, editing, onCancel }) {
  const e = forms(D)[kind]
  const [vals, setVals] = useState(() => fromRow(e, editing))
  const [err, setErr] = useState('')

  useEffect(() => {
    setVals(fromRow(forms(D)[kind], editing))
    setErr('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, editing && editing.id])

  const set = (id, v) => setVals((s) => ({ ...s, [id]: v }))

  const onAdd = () => {
    const msg = submit(kind, vals, editing ? editing.id : null)
    if (msg) setErr(msg)
    else if (!editing) {
      setVals(initVals(forms(D)[kind]))
      setErr('')
    }
  }

  return (
    <div className="card">
      <b>{editing ? 'تعديل السجل' : e.t}</b>
      {e.f.map(([id, lb, ty, o]) => (
        <div key={id}>
          <label>{lb}</label>
          {ty == 'sel' ? (
            <select value={vals[id]} onChange={(ev) => set(id, ev.target.value)}>
              {(typeof o == 'function' ? o() : o).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={ty}
              inputMode={ty == 'number' ? 'decimal' : undefined}
              step={ty == 'number' ? 'any' : undefined}
              value={vals[id]}
              onChange={(ev) => set(id, ev.target.value)}
            />
          )}
        </div>
      ))}
      <button className="p" onClick={onAdd}>
        {editing ? 'حفظ التعديل' : 'إضافة'}
      </button>
      {editing ? (
        <button onClick={onCancel} style={{ marginTop: 8 }}>
          إلغاء التعديل
        </button>
      ) : null}
      <div className="err">{err}</div>
    </div>
  )
}
