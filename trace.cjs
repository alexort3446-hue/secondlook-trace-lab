const S = typeof PRIVATE_BUILD==='undefined'||PRIVATE_BUILD ? require('@sentry/browser') : null;
const {run}=require('./agent.cjs');
const agent = 'SecondLook', name = 'secondlook-action-20';
function connect(dsn,transport){
  if (!/^https:\/\/[0-9a-f]{16,64}@o\d+\.ingest(?:\.(?:us|de))?\.sentry\.io\/\d+$/i.test(dsn))
    throw Error('Use the public https DSN for a Sentry cloud project.');
  return S.init({
    dsn, transport, environment:'demo', release:'secondlook@1.0.0', tracesSampleRate:1,
    traceLifecycle:'static', sendDefaultPii:false, sendClientReports:false,
    defaultIntegrations:false, autoSessionTracking:false,
    beforeSend(){return null;},
    beforeSendTransaction(event){
      delete event.request;delete event.user;delete event.breadcrumbs;delete event.server_name;
      return event;
    }
  });
}
function compare(enabled){
  function span(op,what,attrs,body){
    return enabled ? S.startSpan({op:'gen_ai.'+op,name:op+' '+what,attributes:{
      'gen_ai.operation.name':op,'gen_ai.provider.name':'secondlook_local',
      'gen_ai.agent.name':agent,...attrs}},body) : body(null);
  }
  const results = [];
  for (const mode of ['raw','fixed']) {
    const start = performance.now();
    const execute = () => span('invoke_agent',agent+' '+mode,{'experiment.version':mode,
      'gen_ai.request.model':name},root=>{
      const result=run(mode,(kind,meta,input,call)=>{
        const common = {'offer.fixture':meta.id,'experiment.version':meta.mode};
        if(kind==='tool') return span('execute_tool',input,{...common,'gen_ai.tool.name':input,
          'gen_ai.tool.type':'function'},s=>{
            const value=call();s?.setAttribute('gen_ai.tool.call.result',JSON.stringify(value));return value;
          });
        return span('chat',name,{...common,'gen_ai.request.model':name,
          'gen_ai.response.model':name,'gen_ai.usage.input_tokens':input.length,
          'gen_ai.input.messages':JSON.stringify([{role:'user',content:input.join(' ')}])},s=>{
          const token=call();
          s?.setAttributes({'gen_ai.usage.output_tokens':1,
            'gen_ai.output.messages':JSON.stringify([{role:'assistant',content:token}]),
            'gen_ai.response.finish_reasons':JSON.stringify(['stop'])});
          return token;
        });
      });
      if(root){
        result.traceId=root.spanContext().traceId;
        root.setAttributes({'offers.unique':Object.keys(result.results).length,
          'offers.duplicate_runs':result.duplicates,'offers.cache_hits':result.hits,
          'experiment.tools':result.tools,'experiment.model_calls':result.output});
      }
      return result;
    });
    const stats=enabled ? S.startNewTrace(execute) : execute();
    stats.ms=performance.now()-start;results.push(stats);
  }
  return results;
}
module.exports={connect,compare};
