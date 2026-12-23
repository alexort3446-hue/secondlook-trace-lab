const {compare,connect}=require('./trace.cjs');
const el=id=>document.getElementById(id);
function display([a,b]) {
  const tokens=r=>r.input+r.output;
  el('drop').textContent=(100*(1-tokens(b)/tokens(a))).toFixed(1)+'%';
  el('summary').textContent=tokens(a)+' → '+tokens(b)+' tokens · '+a.tools+' → '+b.tools+' tool calls';
  el('charts').innerHTML=[a,b].map(r=>`
    <article><h2>${r.mode==='raw'?'Raw links':'Canonical IDs'}<small>${r.ms.toFixed(2)} ms</small></h2>
    <div class="bars">${r.events.map(e=>'<i title="'+e.id+' · '+(e.action||e.kind)+'" class="'+e.kind+'"></i>').join('')}</div>
    <div class="metrics"><div>${r.output}<span>Model calls</span></div><div>${r.tools}<span>Tool calls</span></div><div>${r.input} / ${r.output}<span>Tokens in / out</span></div></div>
    <footer>${r.hits} cache hits · ${r.duplicates} duplicate evaluations</footer>
    ${r.traceId?'<code>'+r.traceId+'</code>':''}</article>`).join('');
  el('cases').innerHTML=Object.entries(b.results).map(([id,verdict])=>`<tr><td>${id}</td><td>${a.events.filter(x=>x.id===id&&x.action==='inspect'&&x.kind==='model').length}</td><td>${a.results[id]}</td><td><b>${verdict}</b></td></tr>`).join('');
  el('log').textContent=[a,b].map(r=>r.mode.toUpperCase()+'\n'+r.events.map(e=>[e.id,e.kind,e.action,e.term,e.n?e.n+' in / 1 out':''].filter(Boolean).join('  ')).join('\n')).join('\n\n');
}
el('run').onclick=()=>display(compare(false));
display(compare(false));
if (PRIVATE_BUILD){
  el('private').hidden=false;
  el('send').onclick=async()=>{
    const status=el('status');
    try {
      const client=connect(el('dsn').value.trim());
      el('dsn').value='';el('send').disabled=true;el('run').disabled=true;
      const codes=[];
      client.on('afterSendEvent',(event,response)=>{if(event.type==='transaction')codes.push(response?.statusCode)});
      status.textContent='Enviando dos pruebas…';
      display(compare(true));
      const ok=await client.flush(12000);
      status.textContent=ok&&codes.length===2&&codes.every(c=>c>=200&&c<300)?
        'Sentry aceptó ambos envíos. Comprueba los dos ID en Traces y guarda las capturas.':
        'Sin confirmación de ambos envíos. Comprueba Traces antes de repetir. Si hace falta, recarga la página.';
    } catch {
      status.textContent='Revisa el DSN público de Sentry. Pega solo la URL sin comillas. Si ya se generaron ID, comprueba Traces antes de repetir.';
    }
  };
}
