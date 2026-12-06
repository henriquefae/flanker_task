'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Core = require('../site/js/core.js');
const Transport = require('../site/js/transport.js');
const I18n = require('../site/js/i18n.js');

function session() {
  return [...Core.buildSchedule('practice',Core.seededRng(1)),...Core.buildSchedule('experiment',Core.seededRng(2)).flat()]
    .map(row=>({...row,...Core.classifyResponse(row,row.correct_response,410),fixation_actual_ms:500,
      interruption_reason:'',interruption_stage:''}));
}
function feedback(score=Core.summarizePerformance(session())) {
  return {version:'feedback-1.1',prepared_at:'2026-12-06T18:00:00.000Z',score,
    accuracy:{status:'ready',percentile:75,tie_pct:25},speed:{status:'ready',percentile:50,tie_pct:0}};
}

test('feedback ignores all 12 practice trials and never mutates or extends the 96 experimental records',()=>{
  const rows=session();
  rows.filter(r=>r.phase==='practice').forEach(r=>Object.assign(r,Core.classifyResponse(r,null,null)));
  const before=JSON.stringify(rows);
  const score=Core.summarizePerformance(rows);
  assert.equal(score.total,96);assert.equal(score.correct,96);assert.equal(score.errors,0);
  assert.equal(score.accuracy_pct,100);assert.equal(score.mean_rt_ms,410);
  assert.equal(JSON.stringify(rows),before);
});

test('timeouts count as incorrect, including timeouts followed by an interruption; RT stays absent',()=>{
  const rows=session(), experiment=rows.filter(r=>r.phase==='experiment');
  Object.assign(experiment[0],Core.classifyResponse(experiment[0],null,null));
  Object.assign(experiment[1],Core.classifyResponse(experiment[1],null,null),
    {interrupted:true,interruption_reason:'window_blur',interruption_stage:'iti'});
  Object.assign(experiment[2],Core.classifyResponse(experiment[2],null,null,{interrupted:true,stimulus_presented:false}));
  Object.assign(experiment[3],Core.classifyResponse(experiment[3],experiment[3].correct_response,199.99));
  const wrong=experiment[4].correct_response==='f'?'j':'f';
  Object.assign(experiment[4],Core.classifyResponse(experiment[4],wrong,450));
  const score=Core.summarizePerformance(rows);
  assert.equal(score.correct,91);assert.equal(score.errors,3);assert.equal(score.omissions,2);
  assert.equal(score.interruptions,2);assert.equal(score.interrupted_omissions,1);assert.equal(score.anticipations,1);
  assert.equal(score.correct+score.errors+score.anticipations+score.interruptions-score.interrupted_omissions,96);
  assert.equal(score.mean_rt_ms,410);assert.equal(score.valid_rt_count,91);
  assert.equal(experiment[0].rt_ms,null);assert.equal(experiment[1].rt_ms,null);
  assert.equal(experiment[0].correct,false);assert.equal(experiment[0].omission,true);
});

test('correct RT feedback includes 200 and 1500 ms and rounds only after averaging',()=>{
  const rows=session().filter(r=>r.phase==='experiment');
  rows.forEach(r=>Object.assign(r,Core.classifyResponse(r,null,null)));
  [200,1500,200.8].forEach((rt,i)=>Object.assign(rows[i],Core.classifyResponse(rows[i],rows[i].correct_response,rt)));
  const score=Core.summarizePerformance(rows);
  assert.equal(score.correct,3);assert.equal(score.errors,93);assert.equal(score.omissions,93);
  assert.equal(score.mean_rt_ms,634);assert.equal(score.accuracy_pct,3.125);
  assert.equal(Core.summarizePerformance(rows.slice(3)).mean_rt_ms,null);
});

test('feedback transport strips unexpected private fields and refuses incoherent statistics',()=>{
  const input=feedback();input.full_name='SYNTHETIC PRIVATE FIELD';
  input.accuracy.other_scores=[90,95];input.score.participant_id='SHOULD NOT PASS';
  const safe=Transport.sanitizeFeedback(input);
  assert.ok(!JSON.stringify(safe).includes('SYNTHETIC'));assert.ok(!JSON.stringify(safe).includes('SHOULD NOT'));
  assert.ok(!Object.hasOwn(safe.accuracy,'other_scores'));
  for(const change of [r=>r.score.total=108,r=>r.score.errors=1,r=>r.score.mean_rt_ms=0,
    r=>r.accuracy.percentile=101,r=>r.accuracy.tie_pct=50,r=>r.score.interrupted_omissions=1,
    r=>r.speed.status='untrusted',r=>r.prepared_at='bad']){
    const invalid=feedback();change(invalid);assert.throws(()=>Transport.sanitizeFeedback(invalid),/feedback_unavailable/);
  }
});

function appHarness(post,{complete=true,kind='main'}={}) {
  const source=fs.readFileSync(path.join(__dirname,'../site/js/app.js'),'utf8');
  const start=source.indexOf('  function submissionPayload('),end=source.indexOf('  function download(',start);
  assert.ok(start>0&&end>start);
  const state={sending:false,sent:false,sendFailed:false,complete,kind,rows:session(),
    submissionId:'submission-id',id:'participant-id',identity:{full_name:'SYNTHETIC EXAMPLE',age:20},
    feedback:null,feedbackLoading:false,feedbackFailed:false};
  state.rows.forEach(r=>Object.assign(r,{protocol_version:'flanker-touch-1.0',language:'fr',input_method:'touch'}));
  const events=[];
  const context=vm.createContext({state,T:{post},config:{endpoint:'EXAMPLE'},
    updateSaveStatus:()=>events.push({event:'save',sent:state.sent,failed:state.sendFailed}),
    updateFeedbackStatus:()=>events.push({event:'feedback',sent:state.sent,failed:state.feedbackFailed})});
  vm.runInContext(source.slice(start,end)+'\nglobalThis.testSend=send;globalThis.testFeedback=loadFeedback;',context);
  return {state,events,send:context.testSend,retry:context.testFeedback};
}

test('the real app waits for SAVED before requesting rankings; failed ranking cannot undo saved state',async()=>{
  const calls=[];let confirmSave;let failRanking=true;
  const h=appHarness((_,payload)=>{
    calls.push(payload);
    if(payload.action==='submit')return new Promise(resolve=>{confirmSave=resolve;});
    return failRanking?Promise.reject(new Error('ranking service unavailable')):Promise.resolve({feedback:feedback()});
  });
  const before=JSON.stringify(h.state.rows),saving=h.send();
  assert.deepEqual(calls.map(p=>p.action),['submit']);assert.equal(h.state.sent,false);
  confirmSave({ok:true,code:'SAVED'});await saving;await new Promise(setImmediate);
  assert.deepEqual(calls.map(p=>p.action),['submit','feedback']);
  assert.equal(h.state.sent,true);assert.equal(h.state.sendFailed,false);assert.equal(h.state.feedbackFailed,true);
  assert.ok(h.events.filter(e=>e.event==='feedback').every(e=>e.sent));
  assert.equal(JSON.stringify(h.state.rows),before);
  assert.equal(JSON.stringify({...calls[1],action:'submit'}),JSON.stringify(calls[0]));
  failRanking=false;await h.retry();
  assert.deepEqual(calls.map(p=>p.action),['submit','feedback','feedback']);assert.equal(h.state.sent,true);
  assert.equal(h.state.feedbackFailed,false);assert.equal(h.state.feedback.accuracy.percentile,75);
});

test('partial sessions and pilots retain saving without automatic comparison requests',async()=>{
  for(const options of [{complete:false},{kind:'pilot'}]){
    const actions=[];const h=appHarness((_,payload)=>{actions.push(payload.action);return Promise.resolve({ok:true,code:'SAVED'});},options);
    await h.send();assert.deepEqual(actions,['submit']);assert.equal(h.state.sent,true);
  }
});

test('the real result renderer shows both percentages and timeout errors without exposing identities or group size',()=>{
  class Element {
    constructor(tag){this.tagName=tag;this.children=[];this.value='';}
    append(...children){this.children.push(...children);}
    replaceChildren(...children){this.children=[...children];}
    setAttribute(){}
    addEventListener(){}
    set textContent(value){this.value=String(value);this.children=[];}
    get textContent(){return this.value+this.children.map(c=>c.textContent).join(' ');}
  }
  for(const locale of I18n.supportedLocales){
    const app=new Element('main');
    const document={createElement:tag=>new Element(tag),getElementById:id=>{
      function find(node){if(node.id===id)return node;for(const c of node.children){const found=find(c);if(found)return found;}return null;}
      return find(app);
    }};
    const rows=session(),own=rows.filter(r=>r.phase==='experiment');
    Object.assign(own[0],Core.classifyResponse(own[0],null,null));
    const state={locale,rows,kind:'main',sent:true,sendFailed:false,feedbackLoading:false,feedbackFailed:false,
      identity:{full_name:'SYNTHETIC PRIVATE IDENTITY'},feedback:Transport.sanitizeFeedback(feedback(Core.summarizePerformance(rows)))};
    const source=fs.readFileSync(path.join(__dirname,'../site/js/app.js'),'utf8');
    const helperStart=source.indexOf('  function el('),helperEnd=source.indexOf('  function isPhone(',helperStart);
    const start=source.indexOf('  function number('),end=source.indexOf('  function updateSaveStatus(',start);
    const context=vm.createContext({document,app,state,Core,Intl,t:(key,vars)=>I18n.t(locale,key,vars)});
    vm.runInContext(source.slice(helperStart,helperEnd)+source.slice(start,end)+'\nperformanceResults(app);',context);
    const box=document.getElementById('performance-rankings');
    assert.equal(box.children.length,2);
    assert.ok(box.children[0].textContent.includes('75'));
    assert.ok(box.children[0].textContent.includes('25'));
    assert.ok(box.children[1].textContent.includes('50'));
    assert.ok(app.textContent.includes(I18n.t(locale,'resultErrors')));
    assert.ok(app.textContent.includes(I18n.t(locale,'resultOmissions')));
    assert.ok(!app.textContent.includes('SYNTHETIC PRIVATE IDENTITY'));
    assert.ok(!/reference_n|participant_id|submission_id/.test(app.textContent));
    state.feedbackFailed=true;context.updateFeedbackStatus();
    assert.ok(box.textContent.includes(I18n.t(locale,'rankingUnavailable')));
    assert.ok(box.textContent.includes(I18n.t(locale,'retryRanking')));
    assert.equal(state.sent,true);
  }
});
