'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const crypto = require('node:crypto');
const Core = require('../site/js/core.js');
const Transport = require('../site/js/transport.js');

// Reuse existing in-memory test doubles without executing their test cases.
// These helpers simulate APIs only; no request is sent to Google.
function existingHelpers(relativePath, exportsExpression) {
  const filename = path.resolve(__dirname, relativePath);
  const source = fs.readFileSync(filename, 'utf8');
  const firstTest = source.indexOf('\ntest(');
  assert.ok(firstTest > 0, 'test helpers must precede the first test case');
  const context = vm.createContext({ require: createRequire(filename), __dirname: path.dirname(filename) });
  vm.runInContext(source.slice(0, firstTest) + '\nglobalThis.integrationHelpers = ' + exportsExpression, context);
  return context.integrationHelpers;
}
const { harness: pluginHarness } = existingHelpers('trial-plugin.test.cjs', '{ harness }');
const { environment: receiverHarness } = existingHelpers('../backend/receiver.test.cjs', '{ environment }');

function runSession({ kind = 'pilot', method = 'touch', partialAt = null } = {}) {
  const h = pluginHarness();
  const participant = crypto.randomUUID();
  const protocol = kind === 'main' ? 'flanker-touch-1.0' : Core.PROTOCOL.version;
  const schedule = [...Core.buildSchedule('practice', Core.seededRng(12)),
    ...Core.buildSchedule('experiment', Core.seededRng(34)).flat()];
  const selected = partialAt === null ? schedule : schedule.slice(0, partialAt);
  selected.forEach((definition, index) => {
    h.run({ ...definition, participant_id: participant, protocol_version: protocol,
      language: definition.phase === 'practice' ? 'fr' : 'en', session_kind: kind, input_method: method });
    if (index === 1) {
      h.advance(100);
      h.window.emit('blur'); // Interrupted during fixation, before stimulus onset.
      return;
    }
    h.advance(532);
    if (index === 18) {
      h.advance(1550);
      h.window.emit('blur'); // Deadline omission preserved when blur follows in ITI.
    } else if (index === 23) {
      h.advance(1800); // Ordinary experimental omission.
    } else if (index === 30) {
      h.window.emit('flanker-interrupt', { detail: { reason: 'participant_pause' } });
    } else {
      h.advance(250 + index);
      const response = index === 12 ? (definition.correct_response === 'f' ? 'j' : 'f') : definition.correct_response;
      const pointer = { pointerType: method === 'mouse-preview' ? 'mouse' : 'touch' };
      h.pointer('pointerdown', response, pointer);
      h.pointer('pointerup', response, pointer);
      h.advance(definition.phase === 'practice' ? 700 : 300);
    }
  });
  assert.equal(h.results.length, selected.length);
  const rows = h.results.map(row => Object.fromEntries(Core.CSV_COLUMNS.map(column => [column, row[column] ?? null])));
  return {
    action: 'submit', submission_id: crypto.randomUUID(), session_status: partialAt === null ? 'completed' : 'partial',
    participant_id: participant, protocol_version: protocol, language: rows.at(-1)?.language || 'fr',
    session_kind: kind, input_method: method,
    identity: { full_name: 'SYNTHETIC INTEGRATION PERSON', age: 22, occupation: 'prefer_not_to_say' }, trials: rows
  };
}

function transportHarness(receiver, { deliver = true, beforeReceipt } = {}) {
  const listeners = new Set();
  const timers = new Map();
  const requests = [];
  let nextTimer = 0;
  const win = {
    location: { origin: 'https://study.example' }, crypto,
    addEventListener(type, handler) { assert.equal(type, 'message'); listeners.add(handler); },
    removeEventListener(type, handler) { assert.equal(type, 'message'); listeners.delete(handler); },
    setTimeout(callback) { const id = ++nextTimer; timers.set(id, callback); return id; },
    clearTimeout(id) { timers.delete(id); }
  };
  const doc = { body: { children: [], appendChild(element) { this.children.push(element); element.parent = this; } } };
  function emit(origin, data) { for (const listener of [...listeners]) listener({ origin, data }); }
  doc.createElement = tag => ({
    tagName: tag, children: [], setAttribute() {},
    appendChild(child) { this.children.push(child); },
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); },
    submit() {
      assert.equal(tag, 'form');
      assert.equal(this.method, 'POST');
      assert.equal(this.children.length, 1);
      assert.equal(this.children[0].name, 'payload');
      const message = JSON.parse(this.children[0].value);
      requests.push({ endpoint: this.action, message });
      const result = receiver.send(message);
      if (beforeReceipt) beforeReceipt({ emit, message, result, doc });
      if (deliver) {
        const script = result.html.match(/<script>([\s\S]*)<\/script>/)[1];
        // Execute the actual receipt script against a simulated cross-origin top.
        vm.runInNewContext(script, { window: { top: { postMessage(data, targetOrigin) {
          assert.equal(targetOrigin, win.location.origin);
          emit('https://n-example-0lu-script.googleusercontent.com', data);
        } } } });
      }
    }
  });
  return { window: win, document: doc, crypto, requests, timers, listeners };
}
const endpoint = 'https://script.google.com/macros/s/TEST_DEPLOYMENT/exec';

test('real trial plugin → app-shaped payload → form POST → receiver → verified receipt', async () => {
  const receiver = receiverHarness();
  const env = transportHarness(receiver);
  const health = await Transport.post(endpoint, { action: 'health' }, env);
  assert.equal(health.code, 'READY');
  const payload = runSession();
  assert.equal(payload.trials.length, 108);
  const response = await Transport.post(endpoint, payload, env);
  assert.equal(response.code, 'SAVED');
  assert.equal(receiver.sheet('Trials').getLastRow(), 109);
  assert.equal(receiver.sheet('Identity').getRange(2, 2).getValue(), 'SYNTHETIC INTEGRATION PERSON');
  assert.equal(receiver.sheet('Sessions').getRange(2, 3).getValue(), 'committed');
  assert.ok(!JSON.stringify(receiver.sheet('Trials').cells).includes('SYNTHETIC INTEGRATION PERSON'));
  assert.equal(env.requests[1].message.trials[0].language, 'fr');
  assert.equal(env.requests[1].message.trials[12].language, 'en');
  assert.equal(env.requests[1].message.trials[1].stimulus_presented, false);
  assert.equal(env.requests[1].message.trials[18].interrupted, true);
  assert.equal(env.requests[1].message.trials[18].omission, true);
  assert.equal(env.document.body.children.length, 0);
  assert.equal(env.listeners.size, 0);
  assert.equal(env.timers.size, 0);
  assert.ok(!env.requests[1].endpoint.includes('SYNTHETIC'));
  assert.ok(!env.requests[1].endpoint.includes('?'));
});

test('main touch, pilot mouse preview and voluntary partial sessions follow the same data contract', async () => {
  for (const options of [{ kind: 'main' }, { method: 'mouse-preview' }, { partialAt: 33 }]) {
    const receiver = receiverHarness();
    const env = transportHarness(receiver);
    const payload = runSession(options);
    assert.equal((await Transport.post(endpoint, payload, env)).code, 'SAVED');
    assert.equal(receiver.sheet('Trials').getLastRow(), payload.trials.length + 1);
    assert.equal(receiver.sheet('Sessions').getRange(2, 8).getValue(), payload.session_status);
  }
});

test('a missing receipt cannot become success even after the receiver stored data; retry does not duplicate', async () => {
  const receiver = receiverHarness();
  const payload = runSession();
  const lost = transportHarness(receiver, { deliver: false });
  const request = Transport.post(endpoint, payload, lost);
  const rejected = assert.rejects(request, /receipt_timeout/);
  assert.equal(receiver.sheet('Trials').getLastRow(), 109);
  for (const callback of [...lost.timers.values()]) callback();
  await rejected;
  assert.equal(lost.document.body.children.length, 0);
  const retried = transportHarness(receiver);
  assert.equal((await Transport.post(endpoint, payload, retried)).code, 'SAVED');
  assert.equal(receiver.sheet('Trials').getLastRow(), 109);
  assert.equal(receiver.sheet('Identity').getLastRow(), 2);
  assert.notEqual(lost.requests[0].message.reply_nonce, retried.requests[0].message.reply_nonce);
});

test('untrusted, wrong-nonce or wrong-submission messages are ignored before a valid receipt', async () => {
  const receiver = receiverHarness();
  const env = transportHarness(receiver, { beforeReceipt({ emit, message, result, doc }) {
    emit('https://evil.example', result.receipt);
    emit('https://script.google.com', { ...result.receipt, nonce: crypto.randomUUID() });
    emit('https://script.google.com', { ...result.receipt, id: crypto.randomUUID() });
    assert.equal(doc.body.children.length, 2);
    assert.equal(result.receipt.nonce, message.reply_nonce);
  } });
  assert.equal((await Transport.post(endpoint, runSession(), env)).code, 'SAVED');
});

test('server validation failure produces rejection and no success state or private error content', async () => {
  const receiver = receiverHarness();
  const env = transportHarness(receiver);
  const payload = runSession(); payload.trials[0].full_name = 'SYNTHETIC EXTRA PRIVATE FIELD';
  await assert.rejects(Transport.post(endpoint, payload, env), /server_rejected/);
  assert.equal(receiver.sheet('Identity').getLastRow(), 1);
  assert.equal(env.document.body.children.length, 0);
});

function comparableMain(errors,rt) {
  const payload=runSession({kind:'main'});
  payload.trials.forEach(row=>{
    const wrong=row.phase==='experiment'&&row.trial_index<=errors;
    Object.assign(row,Core.classifyResponse(row,wrong?(row.correct_response==='f'?'j':'f'):row.correct_response,rt),
      {interruption_reason:'',interruption_stage:'',fixation_actual_ms:500});
  });
  return payload;
}

test('SAVED then a separate FEEDBACK request produces both strict percentages and preserves every legacy cell',async()=>{
  const receiver=receiverHarness(),env=transportHarness(receiver);
  for(const payload of [comparableMain(6,400),comparableMain(4,500)])await Transport.post(endpoint,payload,env);
  const own=comparableMain(4,450);
  own.trials.filter(r=>r.phase==='practice').forEach(r=>Object.assign(r,Core.classifyResponse(r,null,null)));
  assert.equal((await Transport.post(endpoint,own,env)).code,'SAVED');
  const legacy=JSON.stringify(['Identity','Trials','Sessions'].map(name=>receiver.sheet(name).cells));
  const result=await Transport.post(endpoint,{...own,action:'feedback'},env);
  assert.equal(result.code,'FEEDBACK');
  assert.equal(result.feedback.score.correct,92);assert.equal(result.feedback.score.total,96);
  assert.equal(result.feedback.score.mean_rt_ms,450);
  assert.equal(result.feedback.accuracy.percentile,50);assert.equal(result.feedback.accuracy.tie_pct,50);
  assert.equal(result.feedback.speed.percentile,50);assert.equal(result.feedback.speed.tie_pct,0);
  assert.equal(JSON.stringify(result.feedback.score),JSON.stringify(Transport.sanitizeFeedback({
    ...result.feedback,score:Core.summarizePerformance(own.trials)}).score));
  assert.equal(JSON.stringify(['Identity','Trials','Sessions'].map(name=>receiver.sheet(name).cells)),legacy);
  assert.equal(receiver.sheet('Feedback').getLastRow(),2);
  assert.ok(!JSON.stringify(result.feedback).includes('SYNTHETIC'));
  assert.ok(!Object.hasOwn(result.feedback.accuracy,'n'));
  assert.equal(env.document.body.children.length,0);assert.equal(env.timers.size,0);
});

test('feedback for timeout/interrupted records agrees with local score without adding a fabricated RT',async()=>{
  const receiver=receiverHarness(),env=transportHarness(receiver),own=runSession({kind:'main'});
  await Transport.post(endpoint,own,env);
  const result=await Transport.post(endpoint,{...own,action:'feedback'},env);
  const local=Core.summarizePerformance(own.trials),remote=result.feedback.score;
  for(const key of Object.keys(local))assert.equal(remote[key],local[key],key);
  assert.ok(remote.omissions>0);assert.ok(remote.interrupted_omissions>0);
  assert.equal(result.feedback.accuracy.status,'ineligible');
  assert.equal(result.feedback.speed.status,'no_reference');
});

test('an optional feedback failure cannot damage an already saved main session',async()=>{
  const receiver=receiverHarness(),env=transportHarness(receiver),own=comparableMain(4,450);
  assert.equal((await Transport.post(endpoint,own,env)).code,'SAVED');
  const legacy=JSON.stringify(['Identity','Trials','Sessions'].map(name=>receiver.sheet(name).cells));
  receiver.state.failure={sheet:'Feedback',when:'before'};
  await assert.rejects(Transport.post(endpoint,{...own,action:'feedback'},env),/server_rejected/);
  assert.equal(JSON.stringify(['Identity','Trials','Sessions'].map(name=>receiver.sheet(name).cells)),legacy);
  assert.equal((await Transport.post(endpoint,own,env)).code,'SAVED');
  assert.equal(receiver.sheet('Identity').getLastRow(),2);assert.equal(receiver.sheet('Trials').getLastRow(),109);
});
