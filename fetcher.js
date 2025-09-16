const fetch = require('node-fetch');
const cheerio = require('cheerio');
const db = require('./db');
const crypto = require('crypto');

async function fetchUrl(url){
  const res = await fetch(url, { timeout: 30000 });
  if (!res.ok) throw new Error(`Fetch failed ${res.status} ${res.statusText}`);
  return await res.text();
}

function checksum(content){
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

function tokenize(text){
  const cleaned = text.replace(/<[^>]*>/g, ' ').replace(/[\W_]+/g, ' ').toLowerCase();
  const words = cleaned.split(/\s+/).filter(Boolean);
  return words;
}

function analyzeText(text){
  const words = tokenize(text);
  const wordCount = words.length;
  const uniq = new Set(words);
  const uniqueWordCount = uniq.size;
  const lexicalDiversity = wordCount ? (uniqueWordCount / wordCount) : 0;
  const topics = extractTopics(words);
  return { wordCount, uniqueWordCount, lexicalDiversity, words, topics };
}

function extractTopics(words, topN=10){
  const freq = Object.create(null);
  for (const w of words){
    if (w.length <= 3) continue; // skip short words
    freq[w] = (freq[w] || 0) + 1;
  }
  const arr = Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0, topN).map(x=>x[0]);
  return arr;
}

function jaccard(prevSet, curSet){
  if (!prevSet || !curSet) return null;
  const intersection = [...prevSet].filter(x => curSet.has(x)).length;
  const union = new Set([...prevSet, ...curSet]).size;
  return union ? (intersection / union) : 0;
}

function ngrams(words, n=3){
  const out = [];
  for (let i=0;i+ n <= words.length;i++) out.push(words.slice(i,i+n).join(' '));
  return out;
}

function extractMainTextFromHTML(html){
  const $ = cheerio.load(html);

  // remove common noisy elements
  $('script, style, noscript, iframe, svg, form').remove();

  // remove elements with classes/ids commonly used for navigation/ads
  const noisySelectors = [
    'nav', 'header', 'footer', 'aside',
    '[class*=nav]', '[class*=breadcrumb]', '[class*=sidebar]', '[class*=menu]', '[class*=header]', '[class*=footer]',
    '[id*=nav]', '[id*=breadcrumb]', '[id*=sidebar]', '[id*=menu]', '[id*=header]', '[id*=footer]',
    '.skip', '.search', '.toc', '.related', '.promo', '.breadcrumbs'
  ];
  $(noisySelectors.join(',')).remove();

  // preferred selectors for main/regulation content
  const mainSelectors = ['main[role="main"]', 'main', '[role="main"]', '#main', '.main-content', '.content', '.ecfr-content', 'article', '.regulation', '#regulation', '.document-body'];

  for (const sel of mainSelectors){
    const el = $(sel);
    if (el && el.length){
      // If element contains many words, assume this is the main content
      const text = el.text().trim();
      if ((text.split(/\s+/).length) > 100) return text;
    }
  }

  // fallback: largest text-containing element under body
  let best = '';
  $('body *').each((i, el) => {
    const t = $(el).text().trim();
    if (t.length > best.length && t.split(/\s+/).length > 50){
      best = t;
    }
  });

  if (best) return best;

  // last resort - whole body text
  return $('body').text().trim();
}

async function fetchAndStore({agency, title, url}){
  const html = await fetchUrl(url);
  // improved extraction of main regulation text
  const content = extractMainTextFromHTML(html);
  const cs = checksum(content);
  const analysis = analyzeText(content);

  // find latest snapshot for agency
  const prev = await new Promise((resolve, reject) => {
    db.get('SELECT content FROM snapshots WHERE agency = ? ORDER BY fetched_at DESC LIMIT 1', [agency], (err, row) => {
      if (err) return reject(err);
      resolve(row && row.content);
    });
  });

  let prevWords = null;
  if (prev) prevWords = tokenize(prev);

  // Jaccard on token sets (existing metric)
  const jaccardChange = prevWords ? jaccard(new Set(prevWords), new Set(analysis.words)) : null;

  // n-gram drift: compute jaccard on 3-grams
  const prevN = prevWords ? new Set(ngrams(prevWords, 3)) : null;
  const curN = new Set(ngrams(analysis.words, 3));
  const ngramDrift = prevN ? (1 - jaccard(prevN, curN)) : null; // drift = 1 - similarity

  // Simple readability: Flesch reading ease approximation
  function syllableCount(word){
    word = word.toLowerCase();
    if(word.length <= 3) return 1;
    const syl = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const matches = syl.match(/[aeiouy]{1,2}/g);
    return matches ? matches.length : 1;
  }
  const sentences = Math.max(1, (content.match(/[.!?]+/g) || []).length);
  const syllables = analysis.words.reduce((s,w)=>s+syllableCount(w), 0);
  const ASL = analysis.wordCount / sentences; // average sentence length
  const ASW = syllables / Math.max(1, analysis.wordCount); // average syllables per word
  const flesch = 206.835 - (1.015 * ASL) - (84.6 * ASW);

  // topics stored as JSON
  const topics = analysis.topics;

  return new Promise((resolve, reject) => {
    db.run(`INSERT INTO snapshots (agency, title, url, checksum, word_count, unique_word_count, lexical_diversity, jaccard_change, fetched_at, content, readability_score, ngram_drift, topics)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [agency, title, url, cs, analysis.wordCount, analysis.uniqueWordCount, analysis.lexicalDiversity, jaccardChange, Date.now(), content, flesch, ngramDrift, JSON.stringify(topics)],
      function(err){
        if (err) return reject(err);
        resolve({ id: this.lastID });
      });
  });
}

module.exports = { fetchAndStore, fetchUrl, analyzeText, checksum };
