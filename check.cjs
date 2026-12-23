const assert = require('node:assert/strict');
const {identity,run,feed}=require('./agent.cjs');
const {compare,connect}=require('./trace.cjs');
const direct = (kind,meta,input,call)=>call();
async function check(){
  const [a,b]=compare(false);
  assert.deepEqual(a.results,b.results);
  assert.deepEqual(b.results,{'docs/atlas/8':'review','docs/atlas/9':'hold','tools/relay/8':'hold','maps/delta/3':'skip','maps/delta/4':'review'});
  assert.deepEqual([a.input,a.output,a.tools,b.input,b.output,b.tools],[133,22,14,76,13,8]);
  assert.notEqual(identity('docs/atlas/8?version=2'),identity('docs/atlas/8?version=3'));
  assert.throws(()=>identity('https://other.invalid/docs/atlas/8'));
  assert.equal(run('fixed',direct,[...feed,...feed]).output,13);
  assert.deepEqual(run('fixed',direct,feed.slice().reverse()).results,b.results);
  assert.throws(()=>connect('https://fake.invalid/foo'));
  // Inject a memory-only transport. No requests or external account are used here.
  const packets=[];
  const client=connect('https://00000000000000000000000000000000@o0.ingest.sentry.io/1',
    ()=>({send:async packet=>{packets.push(packet);return {statusCode:200}},flush:async()=>true}));
  const pair=compare(true);
  await client.flush(2500);
  const json=JSON.stringify(packets);
  assert.equal(new Set(pair.map(x=>x.traceId)).size,2);
  for (const s of pair) assert.ok(json.includes(s.traceId));
  assert.equal(packets.length,2);
  for(const [,payload] of packets){
    const root=payload.find(([h])=>h.type==='transaction')[1].contexts.trace;
    const spans=payload.find(([h])=>h.type==='span')[1].items;
    const record=pair.find(x=>x.traceId===root.trace_id);
    assert.equal(root.op,'gen_ai.invoke_agent');
    assert.ok(spans.every(s=>s.parent_span_id===root.span_id && s.trace_id===root.trace_id));
    const count = op => spans.filter(s=>s.attributes['sentry.op'].value===op).length;
    assert.equal(count('gen_ai.chat'),record.output);
    assert.equal(count('gen_ai.execute_tool'),record.tools);
    for(const field of ['input','output']){
      const total=spans.reduce((n,s)=>n+(s.attributes['gen_ai.usage.'+field+'_tokens']?.value||0),0);
      assert.equal(total,record[field]);
    }
  }
  assert.ok(!json.includes('file:///') && !json.includes('ASUS'));
  console.log('PASS. Local and SDK results match. In-memory envelopes:',packets.length);
  console.log('Per run: model calls, tools, input tokens, output tokens');
  for (const s of pair) console.log(s.mode,s.output,s.tools,s.input,s.output);
}
check().catch(e=>{console.error(e);process.exitCode=1});
