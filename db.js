const sqlite3 = require('sqlite3');
const path = require('path');
const dbPath = path.join(__dirname, 'data', 'ecfr.sqlite');
const fs = require('fs');

if (!fs.existsSync(path.dirname(dbPath))) fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    agency TEXT NOT NULL,
    title TEXT,
    url TEXT,
    checksum TEXT,
    word_count INTEGER,
    unique_word_count INTEGER,
    lexical_diversity REAL,
    jaccard_change REAL,
    fetched_at INTEGER NOT NULL,
    content TEXT NOT NULL,
    readability_score REAL,
    ngram_drift REAL,
    topics TEXT
  )`);

  db.run(`CREATE INDEX IF NOT EXISTS idx_snapshots_agency ON snapshots(agency)`);

  // Ensure older DBs get new columns if they are missing
  db.all(`PRAGMA table_info('snapshots')`, [], (err, rows) => {
    if (err) return console.error('PRAGMA table_info failed', err);
    const cols = new Set(rows.map(r=>r.name));
    const needed = [
      { name: 'readability_score', def: 'REAL' },
      { name: 'ngram_drift', def: 'REAL' },
      { name: 'topics', def: 'TEXT' }
    ];
    needed.forEach(c => {
      if (!cols.has(c.name)){
        db.run(`ALTER TABLE snapshots ADD COLUMN ${c.name} ${c.def}`,(e)=>{
          if (e) console.error('Failed to add column', c.name, e.message);
          else console.log('Added column', c.name);
        });
      }
    });
  });
});

module.exports = db;
