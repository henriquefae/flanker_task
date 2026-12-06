(function () {
  'use strict';
  const Core = window.FlankerCore, I18n = window.FlankerI18n, config = window.FLANKER_CONFIG, T = window.FlankerTransport;
  const app = document.getElementById('app'), experiment = document.getElementById('experiment');
  if (!Core || !I18n || !config || !T || !window.initJsPsych || !window.FlankerTrial) {
    app.textContent = 'Não foi possível carregar a tarefa. / La tâche n’a pas pu être chargée. / The task could not be loaded.';
    return;
  }
  const state = {
    locale: config.defaultLanguage, screen: 'welcome', kind: 'pilot', id: null,
    submissionId: null, identity: {}, rows: [], started: false, experimentalStarted: false,
    complete: false, sending: false, sendFailed: false, sent: false, instance: null, paused: false, screenDone: null,
    feedback: null, feedbackLoading: false, feedbackFailed: false
  };
  const mainAvailable = config.collectionOpen && config.protocolFinalized && T.validEndpoint(config.endpoint);
  if (mainAvailable && !new URLSearchParams(location.search).has('pilot')) state.kind = 'main';
  const t = (key, vars) => I18n.t(state.locale, key, vars);
  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function para(parent, key, vars, cls) { const p = el('p', t(key, vars), cls); parent.append(p); return p; }
  function button(parent, key, callback, cls) {
    const b = el('button', t(key), cls); b.type = 'button'; b.addEventListener('click', callback); parent.append(b); return b;
  }
  function actions(parent) { const a = el('div', undefined, 'actions'); parent.append(a); return a; }
  function card(titleKey, introKey) {
    app.replaceChildren();
    const step = el('p', state.kind === 'pilot' ? t('sessionPilot') : t('sessionMain'), 'eyebrow'); app.append(step);
    const c = el('section', undefined, 'card'); c.append(el('h1', t(titleKey)));
    if (introKey) para(c, introKey, undefined, 'intro');
    app.append(c); state.card = c; return c;
  }
  function isPhone() { return navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 600; }
  function portrait() { return innerHeight >= innerWidth; }
  function languageControl() {
    const area = document.getElementById('language-control'); area.replaceChildren();
    const label = el('label', undefined, 'language-label'); label.htmlFor = 'language'; label.append(el('span', t('languageLabel')));
    const select = el('select', undefined, 'language-select'); select.id = 'language';
    I18n.supportedLocales.forEach(locale => {
      const option = el('option', I18n.languageNames[locale]); option.value = locale; select.append(option);
    });
    select.value = state.locale; select.disabled = state.experimentalStarted;
    if (select.disabled) select.title = t('languageLocked');
    select.addEventListener('change', () => {
      if (state.experimentalStarted || document.body.classList.contains('task-mode')) return;
      if (state.screen === 'form') rememberForm();
      state.locale = select.value; render();
    });
    label.append(select); area.append(label);
    document.documentElement.lang = state.locale; document.title = `${t('appTitle')} · HSS_51H05_EP`;
    document.querySelector('.brand-subtitle').textContent=t('studyLabel');
    document.querySelector('.brand').setAttribute('aria-label',t('appTitle'));
  }
  function standardScreen() {
    document.body.classList.remove('task-mode'); experiment.hidden = true;
    document.getElementById('task-header')?.remove();
    languageControl(); app.focus({preventScroll:true}); scrollTo(0,0);
  }
  function render() {
    standardScreen();
    ({welcome, privacy, form, instructions, practiceReady, breakScreen, finish}[state.screen] || welcome)();
  }
  function go(screenName) { state.screen = screenName; render(); }
  function welcome() {
    app.replaceChildren();
    if (state.kind === 'pilot') para(app, 'previewOnly', undefined, 'notice');
    const hero = el('section', undefined, 'hero');
    hero.append(el('p', t('studyLabel'), 'eyebrow'), el('div', '>>>>>', 'hero-motif'), el('h1', t('welcomeTitle')));
    para(hero, 'welcomeBody', undefined, 'intro'); app.append(hero);
    const c = el('section', undefined, 'card facts');
    for (const [title, body] of [['durationTitle','durationBody'],['requirementsTitle','requirementsBody']]) {
      const item = el('div'); item.append(el('h3',t(title))); para(item,body); c.append(item);
    }
    app.append(c); para(app,'participationBody'); para(app,'notClinical',undefined,'note');
    const a=actions(app);
    button(a, state.kind === 'main' ? 'begin' : 'pilotPreview', () => {
      if (state.kind === 'main' && (!isPhone() || !portrait())) {
        const error=el('p',t(!isPhone()?'deviceRequired':'portraitRequired'),'error'); app.append(error); return;
      }
      go('privacy');
    });
    if(T.validEndpoint(config.endpoint)&&state.kind==='pilot'){
      const status=el('p','','note');status.setAttribute('role','status');app.append(status);
      const check=button(a,'connectionCheck',async()=>{
        check.disabled=true;status.textContent=t('checkingConnection');
        try{await T.post(config.endpoint,{action:'health'});status.textContent=t('serverReady');}
        catch{status.textContent=t('healthFailed');}
        check.disabled=false;
      },'secondary');
    }
    if (!mainAvailable) para(app,T.validEndpoint(config.endpoint)?'mainDisabled':'connectionNotConfigured',undefined,'note');
    else if (state.kind === 'main' && !isPhone()) para(app,'deviceRequired',undefined,'notice');
  }
  function privacy() {
    const c=card('privacyTitle','privacyIntro');
    ['privacyIdentity','privacyTrials','privacyPublic','privacyStorage','privacyHosting','retentionPolicy','privacyVoluntary'].forEach(key=>para(c,key));
    para(c,'privacyResearcher',{researcher:config.researcher}); para(c,'privacyContact',{contact:config.contact});
    const contact=el('a',config.contact); contact.href=`mailto:${config.contact}`; c.append(contact);
    const label=el('label',undefined,'consent'); const box=el('input'); box.type='checkbox'; box.id='consent';
    label.append(box,el('span',t('consentLabel'))); c.append(label);
    const error=el('p','','error'); error.setAttribute('role','status'); c.append(error);
    const a=actions(c); const next=button(a,'continue',async()=>{
      if(!box.checked){error.textContent=t('consentRequired');return;}
      if(state.kind==='main'){
        next.disabled=true;error.textContent=t('checkingConnection');
        try{await T.post(config.endpoint,{action:'health'});}catch{error.textContent=t('healthFailed');next.disabled=false;return;}
      }
      if(!state.id){state.id=Core.createParticipantId();state.submissionId=Core.createParticipantId();}
      go('form');
    });
    button(a,'declineParticipation',()=>{app.replaceChildren(el('h1',t('declinedTitle')),el('p',t('declinedBody')));},'quiet');
  }
  function rememberForm() {
    const name=document.getElementById('full-name'), age=document.getElementById('age'), occupation=document.getElementById('occupation');
    if(name)state.identity={full_name:name.value.trim(),age:age.value,occupation:occupation.value};
  }
  function form() {
    const c=card('formTitle','formIntro');
    function field(key,id,type,value){const label=el('label',undefined,'field'); label.htmlFor=id;label.append(el('span',`${t(key)} · ${t('requiredLabel')}`));const input=el('input');input.id=id;input.name=id;input.type=type;input.required=true;input.value=value||'';label.append(input);c.append(label);return input;}
    const name=field('fullNameLabel','full-name','text',state.identity.full_name); name.autocomplete='name';name.maxLength=120;
    const age=field('ageLabel','age','number',state.identity.age);age.min='1';age.max='120';age.step='1';age.inputMode='numeric';
    para(c,'ageHint',undefined,'note');
    const label=el('label',undefined,'field');label.htmlFor='occupation';label.append(el('span',`${t('occupationLabel')} · ${t('optionalLabel')}`));
    const occupation=el('select',undefined,'form-select');occupation.id='occupation';
    [['','selectOption'],['student','occupationStudent'],['professional','occupationProfessional'],['other','occupationOther'],['prefer_not_to_say','preferNotToSay']].forEach(([value,key])=>{const o=el('option',t(key));o.value=value;occupation.append(o);});
    occupation.value=state.identity.occupation||'';label.append(occupation);c.append(label);
    const error=el('p','','error');error.setAttribute('role','status');c.append(error);
    const a=actions(c);button(a,'continue',()=>{
      rememberForm();
      if(!state.identity.full_name || state.identity.full_name.length>120){error.textContent=t('errorName');name.focus();return;}
      const n=Number(state.identity.age);
      if(!Number.isInteger(n)||n<1||n>120){error.textContent=t('errorAge');age.focus();return;}
      state.identity.age=n;go('instructions');
    });button(a,'back',()=>{rememberForm();go('privacy');},'secondary');
  }
  function instructions(){
    const c=card('instructionsTitle','instructionsIntro');
    ['touchInstructions','touchHint','speedInstruction','timeLimitInstruction','focusInstruction'].forEach(key=>para(c,key));
    [['<<<<<','exampleLeft'],['>>>>>','exampleRight']].forEach(([pattern,key])=>{const example=el('div',undefined,'example');example.append(el('span',pattern,'example-pattern'),el('p',t(key)));c.append(example);});
    para(c,'practiceNotice',undefined,'note');para(c,'protocolSummary');
    const error=el('p','','error');c.append(error);
    button(actions(c),'startPractice',()=>{
      if(state.kind==='main'&&(!isPhone()||!portrait())){error.textContent=t(!isPhone()?'deviceRequired':'portraitRequired');return;}
      startTimeline();
    });
  }
  class ScreenStep {
    constructor(jsPsych){this.jsPsych=jsPsych;}
    static info={name:'flanker-screen',version:'1.0.0',parameters:{show:{type:jsPsychModule.ParameterType.FUNCTION}},data:{}};
    trial(display,trial){trial.show(()=>this.jsPsych.finishTrial({}));}
  }
  function startTimeline(){
    if(state.started)return;
    state.started=true;state.rows=[];FlankerTrial.resetInputState();
    const instance=initJsPsych({display_element:experiment,on_finish:()=>{
      state.complete=state.rows.filter(r=>r.phase==='experiment').length===96;
      state.started=false;state.paused=false;document.getElementById('overlay').hidden=true;
      go('finish');
      if(state.complete&&T.validEndpoint(config.endpoint))send();
    }}); state.instance=instance;
    function trial(definition){
      return {type:FlankerTrial,record:()=>({...definition,participant_id:state.id,
        protocol_version:state.kind==='main'?config.finalProtocolVersion:Core.PROTOCOL.version,
        language:state.locale,session_kind:state.kind,input_method:isPhone()?'touch':'mouse-preview'}),translate:t,
        on_start:()=>{
          document.body.classList.add('task-mode');experiment.hidden=false;
          document.getElementById('task-header')?.remove();
          const h=el('div',undefined,'task-header');h.id='task-header';
          h.append(el('span',definition.phase==='practice'?t('practiceProgress',{current:definition.trial_index,total:12}):t('blockLabel',{current:definition.block,total:4})));
          button(h,'stop',()=>{window.dispatchEvent(new CustomEvent('flanker-interrupt',{detail:{reason:'participant_pause'}}));},'quiet');
          document.body.append(h);
        },
        on_finish:(data)=>{
          // jsPsych reserves trial_index for its global timeline position, which
          // also counts instruction/pause screens. Export the planned phase index.
          data.trial_index=definition.trial_index;
          state.rows.push(Object.fromEntries(Core.CSV_COLUMNS.map(k=>[k,data[k]??null])));
          if(data.interrupted){instance.pauseExperiment();pauseOverlay();}
        }};
    }
    const timeline=Core.buildSchedule('practice').map(trial);
    timeline.push({type:ScreenStep,show:done=>{state.screenDone=done;go('practiceReady');},record_data:false});
    Core.buildSchedule('experiment').forEach((block,index)=>{
      timeline.push(...block.map(trial));
      if(index<3)timeline.push({type:ScreenStep,show:done=>{state.finishedBlock=index+1;state.screenDone=done;go('breakScreen');},record_data:false});
    });
    instance.run(timeline).catch(()=>{state.started=false;state.complete=false;go('finish');para(state.card,'errorGeneric',undefined,'error');});
  }
  function practiceReady(){
    const c=card('practiceCompleteTitle','practiceCompleteBody');para(c,'experimentIntroBody');para(c,'experimentNotice',undefined,'note');
    button(actions(c),'startExperiment',()=>{
      if(!portrait()&&state.kind==='main'){para(c,'portraitRequired',undefined,'error');return;}
      state.experimentalStarted=true;state.screenDone();
    });
  }
  function breakScreen(){
    const c=card('breakTitle');para(c,'breakBody',{current:state.finishedBlock,total:4});
    button(actions(c),'nextBlock',()=>{
      if(!portrait()&&state.kind==='main'){para(c,'portraitRequired',undefined,'error');return;}
      state.screenDone();
    });
    button(actions(c),'stop',()=>{state.instance.pauseExperiment();pauseOverlay();},'quiet');
  }
  function pauseOverlay(){
    state.paused=true;const overlay=document.getElementById('overlay');overlay.replaceChildren();overlay.hidden=false;
    const c=el('section',undefined,'card');c.append(el('h2',t('interruptionTitle')));
    para(c,'interruptionBody');para(c,'releaseTouch');para(c,'readyToResume');
    const error=el('p','','error');c.append(error);
    button(actions(c),'resume',()=>{
      if(document.hidden||(!portrait()&&state.kind==='main')){error.textContent=t('portraitRequired');return;}
      if(FlankerTrial.getInputState().heldPointerCount){error.textContent=t('releaseTouch');return;}
      overlay.hidden=true;state.paused=false;state.instance.resumeExperiment();
    });
    button(actions(c),'confirmStop',()=>{overlay.hidden=true;state.started=false;state.complete=false;state.instance.abortExperiment();},'danger');
    overlay.append(c);
  }
  function finish(){
    const c=card(state.complete?'completionTitle':'partialTitle',state.complete?'completionBody':'partialBody');
    if(state.complete)performanceResults(c);
    c.append(el('h2',t('debriefTitle')));para(c,'debriefBody');para(c,'debriefNoClinical');
    para(c,'participantCode',{id:state.id||''},'code');para(c,'saveIDNote');
    if(state.kind==='pilot')para(c,'pilotDataNotice',undefined,'notice');
    c.append(el('h2',t('autoSaveTitle')));
    const status=el('div','', 'status');status.id='save-status';status.setAttribute('role','status');c.append(status);
    const a=actions(c);
    state.sendButton=button(a,state.sendFailed?'retrySend':'sendData',()=>send());state.sendButton.hidden=state.sent||!T.validEndpoint(config.endpoint)||!state.rows.length;
    button(a,'downloadTrials',()=>download(Core.toCSV(state.rows),`flanker-${state.id}-${state.kind}.csv`,'text/csv;charset=utf-8'),'secondary');
    button(a,'downloadIdentity',()=>download(JSON.stringify({participant_id:state.id,session_kind:state.kind,...state.identity},null,2),`identity-${state.id}-${state.kind}.json`,'application/json'),'secondary');
    para(c,'backupNotice',undefined,'note');para(c,'identityBackupNotice');
    button(actions(c),'newSession',()=>{state.identity={};state.rows=[];location.reload();},'quiet');
    updateSaveStatus();
  }
  function number(value, digits=1){return new Intl.NumberFormat(state.locale,{maximumFractionDigits:digits}).format(value);}
  function performanceResults(parent){
    let score;
    try{score=Core.summarizePerformance(state.rows);}catch{return;}
    if(score.total!==96)return;
    const section=el('section',undefined,'performance-results');
    section.append(el('h2',t('resultTitle')));
    para(section,'resultScore',{correct:score.correct,total:score.total,percent:number(score.accuracy_pct)},'result-score');
    const counts=el('dl',undefined,'result-counts');
    [['correct','resultCorrect'],['errors','resultErrors'],['omissions','resultOmissions'],
      ['anticipations','resultAnticipations'],['interruptions','resultInterruptions']].forEach(([key,label])=>{
      const item=el('div');item.append(el('dt',t(label)),el('dd',number(score[key],0)));counts.append(item);
    });
    section.append(counts);
    para(section,score.mean_rt_ms===null?'resultNoMeanRT':'resultMeanRT',{ms:number(score.mean_rt_ms,0)});
    para(section,'resultCountsNote',undefined,'note');
    const rankings=el('div',undefined,'ranking-grid');rankings.id='performance-rankings';section.append(rankings);
    para(section,'rankingProvisional',undefined,'note');parent.append(section);updateFeedbackStatus();
  }
  function updateFeedbackStatus(){
    const box=document.getElementById('performance-rankings');if(!box)return;
    box.replaceChildren();
    for(const [metric,title,ready] of [['accuracy','accuracyRankingTitle','accuracyRankingReady'],['speed','speedRankingTitle','speedRankingReady']]){
      const item=el('section',undefined,'ranking-result');item.append(el('h3',t(title)));
      const rank=state.feedback?.[metric];
      if(state.kind==='pilot')para(item,'rankingPilot');
      else if(state.feedbackFailed||state.sendFailed)para(item,'rankingUnavailable');
      else if(!state.sent||state.feedbackLoading||!rank)para(item,'rankingLoading');
      else if(rank.status==='ready'){
        para(item,ready,{percent:number(rank.percentile)});
        if(rank.tie_pct>0)para(item,'rankingTies',{percent:number(rank.tie_pct)},'ranking-ties');
      }else para(item,{pilot:'rankingPilot',no_reference:'rankingNoReference',ineligible:'rankingIneligible'}[rank.status]||'rankingUnavailable');
      box.append(item);
    }
    if(state.sent&&state.feedbackFailed&&!state.feedbackLoading)button(box,'retryRanking',()=>loadFeedback(),'secondary');
  }
  function updateSaveStatus(){
    const box=document.getElementById('save-status');if(!box)return;
    box.textContent=t(state.sent?'saveConfirmed':state.sending?'sending':state.sendFailed?'saveFailed':T.validEndpoint(config.endpoint)?'notSent':'connectionNotConfigured');
    box.className=`status${state.sent?' success':!state.sending?' failure':''}`;
    if(state.sendButton){state.sendButton.textContent=t(state.sendFailed?'retrySend':'sendData');state.sendButton.hidden=state.sent||!T.validEndpoint(config.endpoint)||!state.rows.length;state.sendButton.disabled=state.sending;}
    updateFeedbackStatus();
  }
  function submissionPayload(action='submit'){
    return {action,submission_id:state.submissionId,session_status:state.complete?'completed':'partial',
      participant_id:state.id,protocol_version:state.rows[0].protocol_version,language:state.rows.at(-1).language,
      session_kind:state.kind,input_method:state.rows[0].input_method,identity:{...state.identity},trials:state.rows};
  }
  async function send(){
    if(state.sending||state.sent||!state.rows.length)return;
    state.sending=true;state.sendFailed=false;updateSaveStatus();
    try{
      await T.post(config.endpoint,submissionPayload());
      state.sent=true;
    }catch{state.sent=false;state.sendFailed=true;}
    state.sending=false;updateSaveStatus();
    if(state.sent&&state.complete)loadFeedback();
  }
  async function loadFeedback(){
    if(!state.sent||!state.complete||state.kind==='pilot'||state.feedbackLoading||state.feedback)return;
    state.feedbackLoading=true;state.feedbackFailed=false;updateFeedbackStatus();
    try{const response=await T.post(config.endpoint,submissionPayload('feedback'));state.feedback=response.feedback;}
    catch{state.feedback=null;state.feedbackFailed=true;}
    state.feedbackLoading=false;updateFeedbackStatus();
  }
  function download(text,filename,mime){
    try{const url=URL.createObjectURL(new Blob([text],{type:mime}));const a=el('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);para(state.card,'downloadStarted',undefined,'note');}
    catch{para(state.card,'errorDownload',undefined,'error');}
  }
  window.addEventListener('beforeunload',event=>{if((state.started||state.rows.length)&&!state.sent){event.preventDefault();event.returnValue='';}});
  render();
})();
