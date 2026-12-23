const model = require('./weights.json');
// Fictional tasks. Repeated links change attribution, never the underlying offer.
const records = {
  'docs/atlas/8': ['docs eng remote new solo','funded','paypal'],
  'docs/atlas/9': ['docs eng posted entry','pending'],
  'tools/relay/8': ['code spa posted solo','funded','base'],
  'maps/delta/3': ['data spa remote team','fee'],
  'maps/delta/4': ['art eng remote task','funded','eth']
};
const feed = ['docs/atlas/8?utm_source=list','docs/atlas/9','tools/relay/8',
  'docs/atlas/8#discussion','maps/delta/3','maps/delta/4',
  'tools/relay/8?ref=mail','docs/atlas/8'];
function identity(raw) {
  const url = new URL(raw, 'https://example.invalid/');
  if (url.origin !== 'https://example.invalid' ||
      !/^\/[a-z]+\/[a-z]+\/\d+$/.test(url.pathname)) throw Error('Not a fixture');
  for(const name of ['ref','utm_source']) url.searchParams.delete(name);
  url.hash = '';
  return url.pathname.slice(1)+url.search;
}
function predict(tokens) {
  const hidden = Array(model.v.length).fill(0);
  for (const word of tokens) {
    const idx = model.vocab.indexOf(word);
    if (idx < 0) throw Error('Unknown feature');
    model.w[idx].forEach((v,i)=>{ hidden[i]+=v; });
  }
  const scores = model.actions.map((_,i)=>hidden.reduce((sum,v,j)=>sum+Math.tanh(v)*model.v[j][i],0));
  return model.actions[scores.indexOf(Math.max(...scores))];
}
function run(mode,trace,links=feed){
  const stats = {mode,events:[],results:{},hits:0,input:0,output:0,tools:0,duplicates:0};
  const cache = new Map();
  for (const url of links) {
    const id = identity(url), row=records[id];
    if (!row) throw Error('No local record');
    const key = mode === 'fixed' ? id : url;
    const meta = {id, mode};
    if (cache.has(key)) {stats.hits++; stats.events.push({kind:'reuse',id});continue;}
    if (stats.results[id]) stats.duplicates++;
    let tokens = ['listing', ...row[0].split(' ')];
    for(let i=0;i<3;i++){
      const action = trace('model',meta,tokens,()=>predict(tokens));
      stats.input += tokens.length; stats.output++;
      stats.events.push({kind:'model',id,action,n:tokens.length});
      if (['hold','skip','review'].includes(action)){
        stats.results[id] = action; cache.set(key,action); break;
      }
      if ((i===0 && action!=='inspect') || (i===1 && action!=='rail') || i===2)
        throw Error('Unexpected action');
      const term = trace('tool',meta,action,()=>row[i+1]);
      stats.events.push({kind:'tool',id,action,term}); stats.tools++;
      tokens = [i===0?'terms':'payment',...row[0].split(' '),term];
    }
  }
  return stats;
}
module.exports = {run,predict,identity,feed};
