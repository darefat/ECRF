import React, { useState } from 'react'
import FetchForm from './components/FetchForm'
import AgencyList from './components/AgencyList'
import TimelineChart from './components/TimelineChart'
import SnapshotViewer from './components/SnapshotViewer'

export default function App(){
  const [selectedAgency, setSelectedAgency] = useState(null)
  const [selectedSnapshot, setSelectedSnapshot] = useState(null)

  function onSelect(agency, snapshotId){
    if (snapshotId) setSelectedSnapshot(snapshotId)
    setSelectedAgency(agency)
  }

  return (
    <div className="container">
      <header><h1>eCFR Analytics</h1></header>
      <div className="grid">
        <div>
          <FetchForm onDone={() => window._reloadAgencies && window._reloadAgencies()} />
          <div style={{height:20}} />
          <AgencyList onSelect={onSelect} />
        </div>
        <div>
          <TimelineChart agency={selectedAgency} />
          <div style={{height:12}} />
          <SnapshotViewer snapshotId={selectedSnapshot} />
        </div>
      </div>
    </div>
  )
}
