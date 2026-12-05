import EntryForm from './EntryForm.jsx'
import EntryList from './EntryList.jsx'

export default function LinesTab({ D, C, submit, pend, del }) {
  return (
    <>
      <EntryForm D={D} kind="lines" submit={submit} />
      <EntryList D={D} C={C} kind="lines" pend={pend} del={del} />
    </>
  )
}
