import EntryForm from './EntryForm.jsx'
import EntryList from './EntryList.jsx'

export default function LinesTab({ D, C, submit, pend, del, onEdit, editing, onCancel }) {
  return (
    <>
      <EntryForm D={D} kind="lines" submit={submit} editing={editing} onCancel={onCancel} />
      <EntryList D={D} C={C} kind="lines" pend={pend} del={del} onEdit={onEdit} />
    </>
  )
}
