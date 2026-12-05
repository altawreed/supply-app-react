import EntryForm from './EntryForm.jsx'
import EntryList from './EntryList.jsx'

export default function PaysTab({ D, C, submit, pend, del }) {
  return (
    <>
      <EntryForm D={D} kind="pays" submit={submit} />
      <EntryList D={D} C={C} kind="pays" pend={pend} del={del} />
    </>
  )
}
