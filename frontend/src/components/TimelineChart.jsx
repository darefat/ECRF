import React, { useState, useEffect, useRef } from 'react'
import { Chart, registerables } from 'chart.js'
Chart.register(...registerables)

export default function TimelineChart({ agency }){
  const [timeline, setTimeline] = useState([])
  const [loading, setLoading] = useState(false)
  const canvasRef = useRef(null)
  const chartRef = useRef(null)

  useEffect(()=>{
    async function load(){
      setLoading(true)
      try{ const res = await fetch(`/api/agency/${encodeURIComponent(agency)}/timeline`); const rows = await res.json(); setTimeline(rows.map(r=>({ ...r, fetched_at: new Date(r.fetched_at) }))) }
      catch(e){ console.error(e) }
      finally{ setLoading(false) }
    }
    if (agency) load()
  }, [agency])

  useEffect(()=>{
    if (!canvasRef.current || timeline.length===0) return
    const ctx = canvasRef.current.getContext('2d')
    const labels = timeline.map(t => new Date(t.fetched_at).toLocaleString())
    const wordData = timeline.map(t => t.word_count)
    const uniqueData = timeline.map(t => t.unique_word_count)
    const lexDivData = timeline.map(t => Number(t.lexical_diversity))
    const jaccardData = timeline.map(t => t.jaccard_change===null? null : Number(t.jaccard_change))
    const readData = timeline.map(t => t.readability_score===null? null: Number(t.readability_score))
    const ngramData = timeline.map(t => t.ngram_drift===null? null: Number(t.ngram_drift))

    if (chartRef.current) chartRef.current.destroy()

    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Word count', data: wordData, borderColor: '#1f77b4', backgroundColor:'rgba(31,119,180,0.08)', tension:0.2, yAxisID: 'y' },
          { label: 'Unique words', data: uniqueData, borderColor: '#ff7f0e', backgroundColor:'rgba(255,127,14,0.08)', tension:0.2, yAxisID: 'y' },
          { label: 'Lexical diversity', data: lexDivData, borderColor: '#2ca02c', backgroundColor:'rgba(44,160,44,0.08)', tension:0.2, yAxisID: 'yRight' },
          { label: 'Jaccard similarity', data: jaccardData, borderColor: '#d62728', backgroundColor:'rgba(214,39,40,0.08)', tension:0.2, yAxisID: 'yRight' },
          { label: 'Readability (Flesch)', data: readData, borderColor: '#9467bd', backgroundColor:'rgba(148,103,189,0.08)', tension:0.2, yAxisID: 'yRight' },
          { label: 'N-gram drift', data: ngramData, borderColor: '#8c564b', backgroundColor:'rgba(140,86,75,0.06)', tension:0.2, yAxisID: 'yRight' }
        ]
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        stacked: false,
        plugins: { legend: { position: 'top' } },
        scales: {
          y: { type:'linear', display:true, position:'left', title: { display:true, text:'Counts' } },
          yRight: { type:'linear', display:true, position:'right', title: { display:true, text:'Ratios / Scores' }, grid: { drawOnChartArea:false } }
        }
      }
    })

    return ()=>{ if (chartRef.current) chartRef.current.destroy() }
  }, [timeline])

  if (!agency) return <div className="card"><h3>Timeline</h3><div className="small">Select an agency to view timeline.</div></div>
  return (
    <div className="card">
      <h3>Timeline: {agency}</h3>
      {loading && <div className="small">Loading...</div>}
      {!loading && timeline.length===0 && <div className="small">No snapshots for this agency yet.</div>}
      <div>
        <canvas ref={canvasRef} height={240}></canvas>
      </div>
      <div className="small" style={{marginTop:8}}>Note: Lexical diversity, Jaccard similarity and N-gram drift are ratios (0..1). Readability is Flesch score (higher = easier).</div>
    </div>
  )
}
