const { fetchAndStore } = require('../fetcher');

// default list - for demo, fetch two sample titles from eCFR (these can be expanded)
const toFetch = [
  { agency: 'EPA', title: 'EPA eCFR sample', url: 'https://www.ecfr.gov/current/title-40' },
  { agency: 'DOJ', title: 'DOJ eCFR sample', url: 'https://www.ecfr.gov/current/title-28' }
];

(async ()=>{
  for (const item of toFetch){
    try{
      const r = await fetchAndStore(item);
      console.log('Stored', item.agency, r.id);
    }catch(e){
      console.error('Failed', item.agency, e.message);
    }
  }
})();
