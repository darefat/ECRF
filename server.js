const express = require('express');
const db = require('./db');
const { fetchAndStore } = require('./fetcher');
const path = require('path');
const app = express();
app.use(express.json());

// Simple API key auth (header: x-api-key)
const API_KEY = process.env.ECFR_API_KEY || 'changeme';
function requireApiKey(req, res, next){
  const key = req.get('x-api-key') || req.query.api_key;
  if (!key || key !== API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// static UI
app.use('/', express.static(path.join(__dirname, 'public')));

// API: trigger fetch for a specific URL
app.post('/api/fetch', requireApiKey, async (req, res) => {
  const { agency, title, url } = req.body;
  if (!agency || !url) return res.status(400).json({ error: 'agency and url required' });
  try{
    const r = await fetchAndStore({ agency, title: title || '', url });
    res.json({ success: true, id: r.id });
  }catch(e){
    res.status(500).json({ error: e.message });
  }
});

// API: list agencies and latest snapshot
app.get('/api/agencies', (req, res) => {
  db.all(`SELECT agency, id, title, url, checksum, word_count, unique_word_count, lexical_diversity, jaccard_change, fetched_at, readability_score, ngram_drift, topics
          FROM snapshots s
          WHERE fetched_at = (SELECT MAX(fetched_at) FROM snapshots s2 WHERE s2.agency = s.agency)
          ORDER BY agency`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    // parse topics JSON
    rows.forEach(r=>{ try{ r.topics = r.topics ? JSON.parse(r.topics) : []; }catch(e){ r.topics = []; } });
    res.json(rows);
  });
});

// API: get timeline for agency
app.get('/api/agency/:agency/timeline', (req, res) => {
  const agency = req.params.agency;
  db.all('SELECT id, fetched_at, checksum, word_count, unique_word_count, lexical_diversity, jaccard_change, readability_score, ngram_drift FROM snapshots WHERE agency = ? ORDER BY fetched_at', [agency], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// API: get snapshot content
app.get('/api/snapshot/:id', (req, res) => {
  db.get('SELECT id, agency, title, url, fetched_at, content FROM snapshots WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'not found' });
    res.json(row);
  });
});

// API: get latest topics for an agency
app.get('/api/agency/:agency/topics', (req, res) => {
  db.get('SELECT topics FROM snapshots WHERE agency = ? ORDER BY fetched_at DESC LIMIT 1', [req.params.agency], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'not found' });
    try{ row.topics = row.topics ? JSON.parse(row.topics) : []; }catch(e){ row.topics = []; }
    res.json(row);
  });
});

// Scheduled fetches configuration (in DB)
// table: schedules (id, agency, title, url, cron_expr, enabled)
db.run(`CREATE TABLE IF NOT EXISTS schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agency TEXT NOT NULL,
  title TEXT,
  url TEXT NOT NULL,
  cron_expr TEXT NOT NULL,
  enabled INTEGER DEFAULT 1
)`);

// CRUD for schedules (protected)
app.post('/api/schedules', requireApiKey, (req, res) => {
  const { agency, title, url, cron_expr, enabled } = req.body;
  if (!agency || !url || !cron_expr) return res.status(400).json({ error: 'agency, url and cron_expr required' });
  db.run('INSERT INTO schedules (agency, title, url, cron_expr, enabled) VALUES (?, ?, ?, ?, ?)', [agency, title, url, cron_expr, enabled?1:0], function(err){
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID });
  });
});

app.get('/api/schedules', requireApiKey, (req, res) => {
  db.all('SELECT id, agency, title, url, cron_expr, enabled FROM schedules', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.put('/api/schedules/:id', requireApiKey, (req, res) => {
  const id = req.params.id;
  const { agency, title, url, cron_expr, enabled } = req.body;
  db.run('UPDATE schedules SET agency=?, title=?, url=?, cron_expr=?, enabled=? WHERE id=?', [agency, title, url, cron_expr, enabled?1:0, id], function(err){
    if (err) return res.status(500).json({ error: err.message });
    res.json({ changes: this.changes });
  });
});

app.delete('/api/schedules/:id', requireApiKey, (req, res) => {
  db.run('DELETE FROM schedules WHERE id=?', [req.params.id], function(err){
    if (err) return res.status(500).json({ error: err.message });
    res.json({ changes: this.changes });
  });
});

// In-process scheduler using node-cron
const cron = require('node-cron');
const scheduledJobs = new Map();

function scheduleAll(){
  // cancel existing
  for (const [id, job] of scheduledJobs) job.stop();
  scheduledJobs.clear();

  db.all('SELECT id, agency, title, url, cron_expr, enabled FROM schedules WHERE enabled=1', [], (err, rows) => {
    if (err) return console.error('Failed to load schedules', err);
    rows.forEach(r => {
      try{
        const job = cron.schedule(r.cron_expr, async () => {
          console.log('Running scheduled fetch for', r.agency, r.url);
          try{ await fetchAndStore({ agency: r.agency, title: r.title || '', url: r.url }); }
          catch(e){ console.error('Scheduled fetch failed', e.message); }
        });
        scheduledJobs.set(r.id, job);
      }catch(e){ console.error('Invalid cron expression for schedule', r.id, r.cron_expr); }
    });
  });
}

// watch for schedule changes and reload every minute
setInterval(scheduleAll, 60*1000);
// initial schedule load
scheduleAll();

const port = process.env.PORT || 3000;
app.listen(port, ()=>console.log('Server listening on', port));
