import React, { useState } from 'react'

export default function FetchForm({ onDone }){
  const [agency, setAgency] = useState('')
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  async function submit(){
    if(!agency || !url) return alert('agency and url required')
    setLoading(true); setResult(null)
    try{
      const res = await fetch('/api/fetch', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({agency,title,url})})
      const j = await res.json()
      setResult(j)
      onDone && onDone()
    }catch(e){ setResult({ error: e.message }) }
    finally{ setLoading(false) }
  }

  return (
    <div className="card">
      <h3>Fetch</h3>
      <input placeholder="Agency (e.g. EPA)" value={agency} onChange={e=>setAgency(e.target.value)} style={{width:200}} />
      <input placeholder="Title (optional)" value={title} onChange={e=>setTitle(e.target.value)} style={{width:320}} />
      <input placeholder="https://www.ecfr.gov/current/title-40" value={url} onChange={e=>setUrl(e.target.value)} style={{width:420}} />
      <div>
        <button onClick={submit} disabled={loading}>{loading? 'Fetching...' : 'Fetch & Store'}</button>
      </div>
      <div className="small" style={{marginTop:8}}>{result && <pre>{JSON.stringify(result, null, 2)}</pre>}</div>
    </div>
  )
}
