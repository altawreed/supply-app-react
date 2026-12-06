import EntryForm from './EntryForm.jsx'
import EntryList from './EntryList.jsx'

export default function PaysTab({ D, C, submit, pend, del, onEdit, editing, onCancel }) {
  return (
    <>
      <EntryForm D={D} kind="pays" submit={submit} editing={editing} onCancel={onCancel} />
      <EntryList D={D} C={C} kind="pays" pend={pend} del={del} onEdit={onEdit} />
    </>
  )
}
