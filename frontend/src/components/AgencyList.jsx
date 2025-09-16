import React, { useState, useEffect } from 'react'

export default function AgencyList({ onSelect }){
  const [agencies, setAgencies] = useState([])
  const [loading, setLoading] = useState(true)

  async function load(){
    setLoading(true)
    try{ const res = await fetch('/api/agencies'); const rows = await res.json(); setAgencies(rows) }
    catch(e){ console.error(e) }
    finally{ setLoading(false) }
  }

  useEffect(()=>{ load() }, [])
  useEffect(()=>{ window._reloadAgencies = load }, [])

  return (
    <div className="card">
      <h3>Agencies (latest)</h3>
      <div style={{maxHeight:380, overflow:'auto'}}>
        {loading && <div className="small">Loading...</div>}
        {!loading && agencies.length===0 && <div className="small">No data yet.</div>}
        {agencies.map(r=> (
          <div key={r.agency} className="agency-row">
            <div style={{flex:1}}>
              <strong>{r.agency}</strong><div className="small">{r.title || ''}</div>
              <div className="small">{new Date(r.fetched_at).toLocaleString()}</div>
            </div>
            <div style={{textAlign:'right',minWidth:200}}>
              <div className="small">Words: {r.word_count}</div>
              <div className="small">Unique: {r.unique_word_count}</div>
              <div className="small">LexDiv: {Number(r.lexical_diversity).toFixed(3)}</div>
              <div className="small">Jaccard: {r.jaccard_change===null? 'n/a' : Number(r.jaccard_change).toFixed(3)}</div>
              <div className="small">Readability: {r.readability_score? Number(r.readability_score).toFixed(1) : 'n/a'}</div>
              <div className="small">N-gram drift: {r.ngram_drift===null? 'n/a' : Number(r.ngram_drift).toFixed(3)}</div>
              <div className="small">Topics: {r.topics && r.topics.length? r.topics.join(', ') : 'n/a'}</div>
              <div style={{marginTop:6}}>
                <button onClick={()=>onSelect(r.agency)}>Timeline</button>
                <button onClick={async ()=>{ const s = await fetch(`/api/snapshot/${r.id}`); const j = await s.json(); onSelect(r.agency, j.id); }}>View</button>
                <button onClick={async ()=>{ const t = await fetch(`/api/agency/${encodeURIComponent(r.agency)}/topics`); const j = await t.json(); alert('Topics: '+(j.topics? JSON.parse(j.topics).join(', '): 'n/a'))}}>Topics</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={{marginTop:8}}>
        <button onClick={load}>Refresh</button>
      </div>
    </div>
  )
}
