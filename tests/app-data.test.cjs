'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const Core = require('../site/js/core.js');
const FlankerTrial = require('../site/js/trial-plugin.js');

const appSource = fs.readFileSync(path.join(__dirname, '../site/js/app.js'), 'utf8');
const vendorSource = fs.readFileSync(path.join(__dirname, '../site/vendor/jspsych-8.3.0.js'), 'utf8');
const backendSource = fs.readFileSync(path.join(__dirname, '../backend/Code.gs'), 'utf8');

// Execute the real application's timeline builder and callbacks. Only the jsPsych
// runner is replaced; this test does not reimplement the app's row export logic.
function timelineHarness(kind = 'pilot') {
  const sectionStart = appSource.indexOf('  class ScreenStep {');
  const sectionEnd = appSource.indexOf('  function practiceReady(){', sectionStart);
  assert.ok(sectionStart >= 0 && sectionEnd > sectionStart);
  let timeline;
  let pauses = 0;
  let overlays = 0;
  const state = { started: false, rows: [], id: crypto.randomUUID(), kind, locale: 'fr' };
  const context = vm.createContext({
    state, Core, FlankerTrial, experiment: {},
    jsPsychModule: { ParameterType: { FUNCTION: 4 } },
    config: { endpoint: '', finalProtocolVersion: 'flanker-touch-1.0' },
    t: key => key, isPhone: () => true,
    pauseOverlay: () => { overlays += 1; },
    initJsPsych: () => ({
      run: captured => { timeline = captured; return Promise.resolve(); },
      pauseExperiment: () => { pauses += 1; }
    })
  });
  vm.runInContext(appSource.slice(sectionStart, sectionEnd) + '\nstartTimeline();', context);
  return { state, timeline, pauses: () => pauses, overlays: () => overlays };
}

// Execute jsPsych 8.3.0's actual processResult method. This deliberately reproduces
// the reserved trial_index overwrite that the old app incorrectly exported.
const processMatch = vendorSource.match(/  processResult\(result\) \{([\s\S]*?)\r?\n\t  \}\r?\n\t  \/\*\*/);
assert.ok(processMatch, 'vendored jsPsych processResult must be located for this regression');
const processResult = vm.runInNewContext('({ processResult(result) {' + processMatch[1] + '} }).processResult');
function jsPsychResult(record, globalIndex) {
  return processResult.call({
    index: globalIndex,
    pluginInfo: { name: 'flanker-touch', version: '0.2.0', parameters: {} },
    getParameterValue: () => undefined,
    getDataParameter: () => ({})
  }, record);
}

function pluginResult(planned, options = {}) {
  return {
    ...planned,
    ...Core.classifyResponse(planned, planned.correct_response, 410, options),
    interruption_reason: options.interrupted ? 'window_blur' : '',
    interruption_stage: options.interrupted ? 'iti' : '',
    fixation_actual_ms: 516,
    full_name: 'SYNTHETIC PRIVATE FIELD MUST BE EXCLUDED'
  };
}

test('real app callbacks restore phase indices after actual jsPsych overwrites them with global indices', () => {
  const h = timelineHarness();
  assert.equal(h.timeline.length, 112); // 108 trials plus practice-ready and 3 pauses.
  const globalIndices = [];
  h.timeline.forEach((entry, globalIndex) => {
    if (entry.type !== FlankerTrial) {
      assert.equal(entry.record_data, false);
      assert.deepEqual(Object.keys(entry.type.info.data), []);
      return;
    }
    if (globalIndex === 13) h.state.locale = 'en';
    const planned = entry.record();
    const processed = jsPsychResult(pluginResult(planned), globalIndex);
    assert.equal(processed.trial_index, globalIndex);
    globalIndices.push(globalIndex);
    entry.on_finish(processed); // Actual callback captured from app.js.
  });
  assert.equal(h.state.rows.length, 108);
  assert.equal(globalIndices.at(-1), 111);
  const practice = h.state.rows.filter(row => row.phase === 'practice');
  const experiment = h.state.rows.filter(row => row.phase === 'experiment');
  assert.deepEqual(Array.from(practice, row => row.trial_index), Array.from({ length: 12 }, (_, i) => i + 1));
  assert.deepEqual(Array.from(experiment, row => row.trial_index), Array.from({ length: 96 }, (_, i) => i + 1));
  assert.equal(practice[0].language, 'fr');
  assert.equal(experiment[0].language, 'en');
  assert.equal(experiment[0].trial_index, 1);
  assert.equal(experiment.at(-1).trial_index, 96);
  assert.ok(h.state.rows.every(row => !Object.hasOwn(row, 'full_name')));
  assert.ok(!Core.toCSV(h.state.rows).includes('SYNTHETIC PRIVATE FIELD'));

  // The actual backend validator must accept the resulting app-shaped payload.
  const backend = vm.createContext({});
  vm.runInContext(backendSource, backend);
  const payload = {
    action: 'submit', reply_nonce: crypto.randomUUID(), reply_origin: 'https://study.example',
    submission_id: crypto.randomUUID(), participant_id: h.state.id,
    protocol_version: Core.PROTOCOL.version, language: 'en', session_kind: 'pilot', input_method: 'touch',
    session_status: 'completed', identity: { full_name: 'SYNTHETIC APP REGRESSION', age: 22, occupation: '' },
    trials: h.state.rows
  };
  assert.equal(backend.validateSubmission_(payload).trials.length, 108);
});

test('the real callback restores index before pausing an interrupted experimental trial', () => {
  const h = timelineHarness('main');
  const entry = h.timeline[38]; // First trial after practice-ready and the first block pause.
  const planned = entry.record();
  assert.equal(planned.phase, 'experiment');
  assert.equal(planned.block, 2);
  assert.equal(planned.trial_index, 25);
  const processed = jsPsychResult(pluginResult(planned, { interrupted: true }), 38);
  assert.equal(processed.trial_index, 38);
  entry.on_finish(processed);
  assert.equal(h.state.rows[0].trial_index, 25);
  assert.equal(h.state.rows[0].protocol_version, 'flanker-touch-1.0');
  assert.equal(h.state.rows[0].interrupted, true);
  assert.equal(h.pauses(), 1);
  assert.equal(h.overlays(), 1);
});
