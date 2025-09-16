import React, { useEffect, useState } from 'react'

export default function SnapshotViewer({ snapshotId }){
  const [snapshot, setSnapshot] = useState(null)
  useEffect(()=>{
    if (!snapshotId) return setSnapshot(null)
    (async ()=>{ const res = await fetch(`/api/snapshot/${snapshotId}`); const j = await res.json(); setSnapshot(j) })()
  }, [snapshotId])

  if (!snapshotId) return <div className="card"><h3>Snapshot viewer</h3><div className="small">Select a snapshot to view its content.</div></div>
  if (!snapshot) return <div className="card"><h3>Snapshot viewer</h3><div className="small">Loading...</div></div>

  return (
    <div className="card">
      <h3>{snapshot.agency} snapshot</h3>
      <div className="small">{new Date(snapshot.fetched_at).toLocaleString()} • {snapshot.title || ''}</div>
      <pre>{snapshot.content.slice(0, 20000)}</pre>
    </div>
  )
}
