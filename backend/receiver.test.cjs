'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const core = require('../site/js/core.js');

// Test-only Apps Script stand-ins. They do not connect to Google or store real data.
function environment() {
  const files = new Map();
  const properties = new Map([['ALLOWED_ORIGIN', 'https://study.example']]);
  const state = { failure: null, busy: false, reads: [], writes: [] };
  class Range {
    constructor(sheet, row, column, height = 1, width = 1) {
      assert.ok(Number.isInteger(row) && row >= 1);
      this.sheet = sheet; this.row = row; this.column = column; this.height = height; this.width = width;
    }
    cells() {
      return Array.from({ length: this.height }, (_, r) => Array.from({ length: this.width }, (_, c) =>
        this.sheet.cells[this.row + r - 1]?.[this.column + c - 1] || { value: '', formula: '' }));
    }
    getValues() {
      state.reads.push({ sheet: this.sheet.name, row: this.row, column: this.column, height: this.height, width: this.width });
      if (state.failure && state.failure.sheet === this.sheet.name && state.failure.when === 'read') {
        state.failure = null; throw new Error('Failure containing SYNTHETIC PRIVATE NAME');
      }
      return this.cells().map(row => row.map(cell => cell.value));
    }
    getFormulas() { return this.cells().map(row => row.map(cell => cell.formula)); }
    getValue() { return this.getValues()[0][0]; }
    setValue(value) { return this.setValues([[value]]); }
    setValues(values) {
      state.writes.push({ sheet: this.sheet.name, row: this.row, column: this.column, height: this.height, width: this.width });
      const failure = state.failure;
      if (failure && failure.sheet === this.sheet.name && failure.when === 'before' && (!failure.row || failure.row === this.row)) {
        state.failure = null; throw new Error('Failure containing SYNTHETIC PRIVATE NAME');
      }
      for (let r = 0; r < this.height; r += 1) {
        const index = this.row + r - 1;
        if (!this.sheet.cells[index]) this.sheet.cells[index] = [];
        for (let c = 0; c < this.width; c += 1) {
          let value = values[r][c];
          let formula = typeof value === 'string' && value.startsWith('=') ? value : '';
          if (typeof value === 'string' && value.startsWith("'")) value = value.slice(1);
          this.sheet.cells[index][this.column + c - 1] = { value, formula };
        }
      }
      if (failure && failure.sheet === this.sheet.name && failure.when === 'after' && (!failure.row || failure.row === this.row)) {
        state.failure = null; throw new Error('Failure containing SYNTHETIC PRIVATE NAME');
      }
      return this;
    }
  }
  class Sheet {
    constructor(name) { this.name = name; this.cells = []; this.maxRows = 1000; }
    setName(name) { this.name = name; return this; }
    getRange(...args) { return new Range(this, ...args); }
    getLastRow() {
      for (let index = this.cells.length - 1; index >= 0; index -= 1) {
        if (this.cells[index]?.some(cell => cell && cell.value !== '')) return index + 1;
      }
      return 0;
    }
    setFrozenRows() {}
    getMaxRows() { return this.maxRows; }
    insertRowsAfter(_, count) { this.maxRows += count; }
  }
  class File {
    constructor(id) { this.id = id; this.sheets = [new Sheet('Sheet1')]; }
    getId() { return this.id; }
    getSheets() { return this.sheets; }
    getSheetByName(name) { return this.sheets.find(sheet => sheet.name === name); }
    insertSheet(name) { const sheet = new Sheet(name); this.sheets.push(sheet); return sheet; }
  }
  const sandbox = {
    Session: {
      getActiveUser: () => ({ getEmail: () => state.anonymous ? '' : 'owner@example.invalid' }),
      getEffectiveUser: () => ({ getEmail: () => 'owner@example.invalid' })
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: key => properties.get(key) || null,
      setProperty: (key, value) => properties.set(key, value)
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !state.busy, releaseLock() {} }) },
    SpreadsheetApp: {
      create: () => { const id = `private-file-${files.size + 1}`; const file = new File(id); files.set(id, file); return file; },
      openById: id => { if (!files.has(id)) throw new Error('NOT FOUND'); return files.get(id); },
      flush() {}
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
      computeDigest: (_, data) => Array.from(crypto.createHash('sha256').update(data).digest())
    },
    HtmlService: {
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
      createHtmlOutput: content => ({ content, setXFrameOptionsMode() { return this; } })
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8'), sandbox);
  sandbox.setupStudy();
  function sheet(name) {
    for (const file of files.values()) { const found = file.getSheetByName(name); if (found) return found; }
  }
  function send(payload) {
    const output = sandbox.doPost({ parameter: { payload: JSON.stringify(payload) } });
    const match = output.content.match(/window\.top\.postMessage\((\{.*\}),"https:\/\/study.example"\)/);
    assert.ok(match, 'receipt is addressed to the exact configured origin');
    return { receipt: JSON.parse(match[1]), html: output.content };
  }
  return { sandbox, files, properties, state, sheet, send };
}

function payload(index = 1) {
  const participant = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
  const submission = `10000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
  const trials = [...core.buildSchedule('practice', core.seededRng(index)),
    ...core.buildSchedule('experiment', core.seededRng(index)).flat()].map(trial => ({
      participant_id: participant, protocol_version: core.PROTOCOL.version,
      language: 'pt-BR', session_kind: 'pilot', input_method: 'touch', ...trial,
      ...core.classifyResponse(trial, trial.correct_response, 410),
      interruption_reason: '', interruption_stage: '', fixation_actual_ms: 500
    }));
  return {
    action: 'submit', reply_origin: 'https://study.example', reply_nonce: crypto.randomUUID(),
    submission_id: submission, participant_id: participant, protocol_version: core.PROTOCOL.version,
    language: 'pt-BR', session_kind: 'pilot', input_method: 'touch', session_status: 'completed',
    identity: { full_name: 'SYNTHETIC PRIVATE NAME', age: 20, occupation: 'student' }, trials
  };
}

test('setup is idempotent and health returns no private spreadsheet information', () => {
  const env = environment();
  env.sandbox.setupStudy();
  assert.equal(env.files.size, 2);
  const { receipt, html } = env.send({ action: 'health', reply_origin: 'https://study.example', reply_nonce: crypto.randomUUID() });
  assert.equal(receipt.ok, true);
  assert.equal(receipt.code, 'READY');
  assert.equal(receipt.id, '');
  assert.ok(!html.includes('private-file-'));
  assert.equal(env.sheet('Identity').getLastRow(), 1);
  assert.equal(env.sheet('Trials').getLastRow(), 1);
});

test('complete submission stores identity separately, exact trial schema, and an acknowledged ledger', () => {
  const env = environment();
  const input = payload();
  const { receipt, html } = env.send(input);
  assert.equal(receipt.ok, true);
  assert.equal(receipt.code, 'SAVED');
  assert.equal(receipt.id, input.submission_id);
  assert.equal(env.sheet('Identity').getLastRow(), 2);
  assert.equal(env.sheet('Trials').getLastRow(), 109);
  assert.equal(env.sheet('Sessions').getRange(2, 3).getValue(), 'committed');
  assert.deepEqual(env.sheet('Trials').getRange(1, 1, 1, 21).getValues()[0], Array.from(core.CSV_COLUMNS));
  assert.ok(!JSON.stringify(env.sheet('Trials').cells).includes('SYNTHETIC PRIVATE NAME'));
  assert.ok(!html.includes('SYNTHETIC PRIVATE NAME'));
});

test('retry with a new receipt nonce is idempotent and changed content conflicts', () => {
  const env = environment();
  const input = payload();
  assert.equal(env.send(input).receipt.ok, true);
  input.reply_nonce = crypto.randomUUID();
  assert.equal(env.send(input).receipt.ok, true);
  assert.equal(env.sheet('Trials').getLastRow(), 109);
  assert.equal(env.sheet('Identity').getLastRow(), 2);
  input.identity.age = 21;
  assert.equal(env.send(input).receipt.code, 'ID_CONFLICT');
  assert.equal(env.sheet('Identity').getRange(2, 3).getValue(), 20);
});

test('pending reservation survives a partial failure and cannot overlap a subsequent submission', () => {
  const env = environment();
  const first = payload(1);
  env.state.failure = { sheet: 'Trials', when: 'before' };
  const failed = env.send(first);
  assert.equal(failed.receipt.ok, false);
  assert.equal(failed.receipt.code, 'STORAGE_UNAVAILABLE');
  assert.ok(!failed.html.includes('SYNTHETIC PRIVATE NAME'));
  assert.equal(env.sheet('Sessions').getRange(2, 3).getValue(), 'pending');
  assert.equal(env.send(payload(2)).receipt.ok, true);
  assert.equal(env.sheet('Sessions').getRange(3, 5).getValue(), 3);
  assert.equal(env.sheet('Sessions').getRange(3, 6).getValue(), 110);
  first.reply_nonce = crypto.randomUUID();
  assert.equal(env.send(first).receipt.ok, true);
  assert.equal(env.sheet('Trials').getLastRow(), 217);
  assert.equal(env.sheet('Identity').getLastRow(), 3);
  assert.equal(env.sheet('Trials').getRange(2, 1).getValue(), first.participant_id);
});

test('a write that succeeded before throwing is safely verified on retry', () => {
  const env = environment();
  const input = payload();
  env.state.failure = { sheet: 'Trials', when: 'after' };
  assert.equal(env.send(input).receipt.ok, false);
  assert.equal(env.sheet('Trials').getLastRow(), 109);
  assert.equal(env.send(input).receipt.ok, true);
  assert.equal(env.sheet('Trials').getLastRow(), 109);
});

test('inconsistent or extra personal trial fields, wrong direction and unbalanced blocks are rejected', () => {
  for (const mutate of [
    input => { input.trials[0].full_name = 'SYNTHETIC PRIVATE NAME'; },
    input => { input.trials[0].target_direction = 'invalid'; },
    input => { input.trials[0].correct = false; },
    input => { input.trials[0].rt_ms = 1501; },
    input => { input.trials[0].trial_index = 2; },
    input => { input.trials[12].block = 4; },
    input => { input.trials[0].omission = true; },
    input => { input.trials[0].interrupted = 'false'; },
    input => {
      const pattern = core.PATTERNS[0];
      input.trials.slice(12, 36).forEach(trial => {
        Object.assign(trial, pattern, core.classifyResponse(pattern, pattern.correct_response, 400));
      });
    }
  ]) {
    const env = environment(); const input = payload(); mutate(input);
    assert.equal(env.send(input).receipt.code, 'INVALID_TRIALS');
    assert.equal(env.sheet('Identity').getLastRow(), 1);
  }
});

test('origin mismatch, invalid identity and malformed JSON never leak content or save data', () => {
  const env = environment();
  const input = payload(); input.reply_origin = 'https://attacker.example';
  assert.equal(env.send(input).receipt.code, 'ORIGIN_NOT_ALLOWED');
  input.reply_origin = 'https://study.example'; input.identity.age = 20.5;
  assert.equal(env.send(input).receipt.code, 'INVALID_IDENTITY');
  const malformed = env.sandbox.doPost({ parameter: { payload: '{"name":"SYNTHETIC PRIVATE NAME"' } });
  assert.ok(malformed.content.includes('INVALID_REQUEST'));
  assert.ok(!malformed.content.includes('SYNTHETIC PRIVATE NAME'));
  assert.equal(env.sheet('Identity').getLastRow(), 1);
  assert.ok(!env.sandbox.doGet().content.includes('PRIVATE'));
});

test('partial prefixes, omissions, interruptions and language changes remain explicit', () => {
  const env = environment(); const input = payload();
  input.session_status = 'partial'; input.trials = input.trials.slice(0, 15);
  Object.assign(input.trials[0], core.classifyResponse(input.trials[0], null, null));
  Object.assign(input.trials[1], core.classifyResponse(input.trials[1], null, null, {
    interrupted: true, stimulus_presented: false
  }), { interruption_reason: 'participant_pause', interruption_stage: 'fixation', fixation_actual_ms: null });
  input.trials[0].language = 'fr';
  assert.equal(env.send(input).receipt.ok, true);
  assert.equal(env.sheet('Sessions').getRange(2, 8).getValue(), 'partial');
  assert.equal(env.sheet('Trials').getLastRow(), 16);
  const incomplete = payload(2); incomplete.trials = incomplete.trials.slice(0, 15);
  assert.equal(env.send(incomplete).receipt.code, 'INCOMPLETE_SESSION');
});

test('names that resemble formulas remain literal private text', () => {
  for (const name of ['=1+1', '+TEST', '-TEST', '@TEST', '  =SYNTHETIC', "'SYNTHETIC"]) {
    const env = environment(); const input = payload(); input.identity.full_name = name;
    assert.equal(env.send(input).receipt.ok, true);
    assert.equal(env.sheet('Identity').getRange(2, 2).getValue(), name.trim());
    assert.equal(env.sheet('Identity').getRange(2, 2).getFormulas()[0][0], '');
  }
});

test('unexpected edits to committed data return review conflict instead of overwriting', () => {
  const env = environment(); const input = payload();
  assert.equal(env.send(input).receipt.ok, true);
  env.sheet('Trials').getRange(2, 15).setValue(999);
  assert.equal(env.send(input).receipt.code, 'STORAGE_CONFLICT');
  assert.equal(env.sheet('Sessions').getRange(2, 3).getValue(), 'needs_review');
  assert.equal(env.sheet('Trials').getRange(2, 15).getValue(), 999);
});

test('a new submission ID cannot duplicate a previously received participant', () => {
  const env = environment(); const input = payload();
  assert.equal(env.send(input).receipt.ok, true);
  input.submission_id = crypto.randomUUID();
  assert.equal(env.send(input).receipt.code, 'ID_CONFLICT');
  assert.equal(env.sheet('Trials').getLastRow(), 109);
});

test('lock contention yields a safe retryable error', () => {
  const env = environment(); env.state.busy = true;
  assert.equal(env.send(payload()).receipt.code, 'BUSY');
  assert.equal(env.sheet('Trials').getLastRow(), 1);
});

test('anonymous HTML-service callers cannot invoke setup', () => {
  const env = environment(); env.state.anonymous = true;
  assert.throws(() => env.sandbox.setupStudy(), /NOT_CONFIGURED/);
  assert.equal(env.files.size, 2);
});

test('mouse preview is restricted to pilot sessions and experiment language stays fixed', () => {
  const env = environment(); const input = payload();
  input.input_method = 'mouse-preview'; input.trials.forEach(trial => { trial.input_method = 'mouse-preview'; });
  assert.equal(env.send(input).receipt.ok, true);
  const main = payload(2); main.session_kind = 'main'; main.input_method = 'mouse-preview';
  main.protocol_version = 'flanker-touch-1.0';
  main.trials.forEach(trial => {
    trial.session_kind = 'main'; trial.input_method = 'mouse-preview'; trial.protocol_version = 'flanker-touch-1.0';
  });
  const rejected = env.send(main).receipt;
  assert.equal(rejected.code, 'INVALID_REQUEST');
  assert.equal(rejected.id, main.submission_id);
  const locale = payload(3); locale.trials[12].language = 'fr';
  assert.equal(env.send(locale).receipt.code, 'INVALID_TRIALS');
});

test('main touch protocol has its own version and interruption codes match the runtime plugin', () => {
  const env = environment(); const input = payload();
  input.session_kind = 'main'; input.protocol_version = 'flanker-touch-1.0';
  input.trials.forEach(trial => { trial.session_kind = 'main'; trial.protocol_version = 'flanker-touch-1.0'; });
  const reasons = ['visibility_hidden', 'window_blur', 'orientation_landscape', 'viewport_resize', 'participant_stop'];
  reasons.forEach((reason, index) => {
    Object.assign(input.trials[index], core.classifyResponse(input.trials[index], null, null, { interrupted: true }), {
      interruption_reason: reason, interruption_stage: 'response'
    });
  });
  Object.assign(input.trials[6], core.classifyResponse(input.trials[6], null, null), {
    interrupted: true, interruption_reason: 'window_blur', interruption_stage: 'iti'
  });
  assert.equal(env.send(input).receipt.ok, true);
  const wrongVersion = payload(2); wrongVersion.protocol_version = 'flanker-touch-1.0';
  assert.equal(env.send(wrongVersion).receipt.code, 'PROTOCOL_MISMATCH');
});

function mainPayload(index, rt = 400) {
  const input = payload(index);
  input.session_kind = 'main'; input.protocol_version = 'flanker-touch-1.0';
  input.trials.forEach(trial => {
    trial.session_kind = 'main'; trial.protocol_version = 'flanker-touch-1.0';
    Object.assign(trial, core.classifyResponse(trial, trial.correct_response, rt));
  });
  return input;
}
function experimental(input) { return input.trials.filter(trial => trial.phase === 'experiment'); }
function incorrect(trial, rt = 400) {
  Object.assign(trial, core.classifyResponse(trial, trial.correct_response === 'f' ? 'j' : 'f', rt));
}
function feedbackRequest(input) { return { ...input, action: 'feedback', reply_nonce: crypto.randomUUID() }; }
function legacyCells(env) {
  return JSON.stringify(['Identity', 'Trials', 'Sessions'].map(name => env.sheet(name).cells));
}
function save(env, input) { assert.equal(env.send(input).receipt.code, 'SAVED'); }

test('feedback authenticates a committed legacy payload and only writes the new private snapshot sheet', () => {
  const env = environment(); const input = mainPayload(10);
  save(env, input);
  assert.equal(env.sheet('Feedback'), undefined);
  const before = legacyCells(env);
  const oldProperties = JSON.stringify([...env.properties]);
  env.state.reads = []; env.state.writes = [];
  const result = env.send(feedbackRequest(input));
  assert.equal(result.receipt.ok, true);
  assert.equal(result.receipt.code, 'FEEDBACK');
  const feedback = result.receipt.feedback;
  assert.equal(feedback.version, 'feedback-1.1');
  assert.equal(feedback.score.total, 96);
  assert.equal(feedback.score.correct, 96);
  assert.equal(feedback.score.mean_rt_ms, 400);
  assert.equal(feedback.accuracy.status, 'no_reference');
  assert.equal(feedback.speed.status, 'no_reference');
  assert.equal(legacyCells(env), before);
  assert.equal(JSON.stringify([...env.properties]), oldProperties);
  assert.ok(env.state.writes.every(operation => operation.sheet === 'Feedback'));
  assert.ok(!env.state.reads.some(operation => operation.sheet === 'Identity'));
  assert.equal(env.sheet('Feedback').getLastRow(), 2);
  assert.ok(!result.html.includes(input.identity.full_name));
  assert.ok(!JSON.stringify(feedback).includes('reference_n'));
  assert.ok(!JSON.stringify(feedback).includes(input.participant_id));
  assert.ok(!JSON.stringify(env.sheet('Feedback').cells).includes(input.identity.full_name));
});

test('feedback counts experimental trials only, prioritizes interruptions/anticipations and treats timeouts as incorrect', () => {
  const env = environment(); const input = mainPayload(11);
  input.trials.filter(trial => trial.phase === 'practice').forEach(trial => incorrect(trial, 40));
  const rows = experimental(input);
  Object.assign(rows[0], core.classifyResponse(rows[0], null, null), {
    interrupted: true, interruption_reason: 'window_blur', interruption_stage: 'iti'
  });
  incorrect(rows[1], 199.999);
  Object.assign(rows[2], core.classifyResponse(rows[2], null, null));
  incorrect(rows[3], 350);
  Object.assign(rows[4], core.classifyResponse(rows[4], rows[4].correct_response, 200));
  Object.assign(rows[5], core.classifyResponse(rows[5], rows[5].correct_response, 1500));
  save(env, input);
  const score = env.send(feedbackRequest(input)).receipt.feedback.score;
  assert.equal(score.correct, 92);
  assert.equal(score.errors, 3); // One wrong answer plus both timeouts, including an interrupted timeout.
  assert.equal(score.omissions, 2); // Subset of incorrect answers, not another additive category.
  assert.equal(score.anticipations, 1);
  assert.equal(score.interruptions, 1);
  assert.equal(score.interrupted_omissions, 1);
  assert.equal(score.valid_rt_count, 92);
  assert.equal(score.correct + score.errors + score.anticipations + score.interruptions - score.interrupted_omissions, 96);
  assert.ok(score.omissions <= score.errors);
  assert.equal(score.accuracy_pct, 100 * 92 / 96);
  assert.equal(score.mean_rt_ms, Math.round((90 * 400 + 200 + 1500) / 92));
});

test('two strict percentile directions and ties use other sessions with millisecond rounding', () => {
  const env = environment();
  const worseAccuracySlower = mainPayload(20, 600);
  experimental(worseAccuracySlower).slice(0, 10).forEach(trial => incorrect(trial, 600));
  const tied = mainPayload(21, 400.49);
  const faster = mainPayload(22, 300);
  const current = mainPayload(23, 400.4);
  [worseAccuracySlower, tied, faster, current].forEach(input => save(env, input));
  const feedback = env.send(feedbackRequest(current)).receipt.feedback;
  assert.equal(feedback.score.mean_rt_ms, 400);
  assert.equal(feedback.accuracy.status, 'ready');
  assert.equal(feedback.accuracy.percentile, 100 / 3);
  assert.equal(feedback.accuracy.tie_pct, 200 / 3);
  assert.equal(feedback.speed.status, 'ready');
  assert.equal(feedback.speed.percentile, 100 / 3);
  assert.equal(feedback.speed.tie_pct, 100 / 3);
  const snapshot = env.sheet('Feedback').getRange(2, 1, 1, 12).getValues()[0];
  assert.deepEqual(snapshot.slice(5, 11), [3, 1, 2, 3, 1, 1]);
});

test('accuracy and speed reference populations and eligibility remain independent', () => {
  const env = environment();
  const accuracyOnly = mainPayload(30, 500);
  experimental(accuracyOnly).filter(trial => trial.congruency === 'incongruent').forEach(trial => incorrect(trial, 500));
  const speedOnly = mainPayload(31, 600);
  const speedRows = experimental(speedOnly);
  Object.assign(speedRows[0], core.classifyResponse(speedRows[0], speedRows[0].correct_response, 100));
  Object.assign(speedRows[1], core.classifyResponse(speedRows[1], null, null, { interrupted: true }), {
    interruption_reason: 'window_blur', interruption_stage: 'response'
  });
  const current = mainPayload(32, 400);
  [accuracyOnly, speedOnly, current].forEach(input => save(env, input));
  const currentFeedback = env.send(feedbackRequest(current)).receipt.feedback;
  assert.equal(currentFeedback.accuracy.percentile, 100);
  assert.equal(currentFeedback.speed.percentile, 100);
  assert.deepEqual(env.sheet('Feedback').getRange(2, 6, 1, 6).getValues()[0], [1, 1, 0, 1, 1, 0]);
  const speedFeedback = env.send(feedbackRequest(speedOnly)).receipt.feedback;
  assert.equal(speedFeedback.accuracy.status, 'ineligible');
  assert.equal(speedFeedback.speed.status, 'ready'); // I/A elsewhere do not disqualify admissible RTs.
  const accuracyFeedback = env.send(feedbackRequest(accuracyOnly)).receipt.feedback;
  assert.equal(accuracyFeedback.accuracy.status, 'ready');
  assert.equal(accuracyFeedback.speed.status, 'ineligible');
});

test('pilots, partial, duplicated, invalid, formula and unsupported rows cannot enter reference groups', () => {
  const env = environment();
  const pilot = payload(40); save(env, pilot);
  const partial = mainPayload(41); partial.session_status = 'partial'; partial.trials = partial.trials.slice(0, 50); save(env, partial);
  const duplicated = mainPayload(42); save(env, duplicated);
  const invalid = mainPayload(43); save(env, invalid);
  const formula = mainPayload(44); save(env, formula);
  const unsupported = mainPayload(45); save(env, unsupported);
  const current = mainPayload(46); save(env, current);
  const sessions = env.sheet('Sessions');
  // Duplicate a peer's ledger entry. Every occurrence is excluded; nothing is repaired.
  sessions.getRange(sessions.getLastRow() + 1, 1, 1, 9).setValues(sessions.getRange(4, 1, 1, 9).getValues());
  const invalidStart = sessions.getRange(5, 6).getValue();
  env.sheet('Trials').getRange(invalidStart + 12, 10).setValue('wrong-direction');
  const formulaStart = sessions.getRange(6, 6).getValue();
  env.sheet('Trials').getRange(formulaStart + 12, 15).setValue('=400');
  const unsupportedStart = sessions.getRange(7, 6).getValue();
  env.sheet('Trials').getRange(unsupportedStart + 12, 2).setValue('synthetic-version');
  const before = legacyCells(env);
  const feedback = env.send(feedbackRequest(current)).receipt.feedback;
  assert.equal(feedback.accuracy.status, 'no_reference');
  assert.equal(feedback.speed.status, 'no_reference');
  assert.equal(legacyCells(env), before);
  const pilotFeedback = env.send(feedbackRequest(pilot)).receipt.feedback;
  assert.equal(pilotFeedback.score.total, 96);
  assert.equal(pilotFeedback.accuracy.status, 'pilot');
  assert.equal(pilotFeedback.speed.status, 'pilot');
});

test('feedback requires an unchanged committed completed submission and creates no tab on rejection', () => {
  for (const mode of ['unsaved', 'partial', 'hash', 'trial-edit', 'pending']) {
    const env = environment(); const input = mainPayload(50);
    if (mode === 'partial') { input.session_status = 'partial'; input.trials = input.trials.slice(0, 50); }
    if (mode !== 'unsaved') save(env, input);
    if (mode === 'hash') input.identity.age = 21;
    if (mode === 'trial-edit') env.sheet('Trials').getRange(14, 15).setValue(999);
    if (mode === 'pending') env.sheet('Sessions').getRange(2, 3).setValue('pending');
    const before = legacyCells(env);
    const result = env.send(feedbackRequest(input));
    assert.equal(result.receipt.ok, false, mode);
    assert.equal(result.receipt.code, 'FEEDBACK_UNAVAILABLE', mode);
    assert.equal(env.sheet('Feedback'), undefined, mode);
    assert.equal(legacyCells(env), before, mode);
  }
});

test('the first feedback snapshot is idempotent and preparation is not recorded as viewing', () => {
  const env = environment(); const input = mainPayload(60); save(env, input);
  const first = env.send(feedbackRequest(input)).receipt.feedback;
  const originalSnapshot = JSON.stringify(env.sheet('Feedback').cells);
  const peer = mainPayload(61, 800); save(env, peer);
  env.state.writes = [];
  const second = env.send(feedbackRequest(input)).receipt.feedback;
  assert.deepEqual(second, first);
  assert.equal(second.accuracy.status, 'no_reference');
  assert.equal(JSON.stringify(env.sheet('Feedback').cells), originalSnapshot);
  assert.equal(env.state.writes.length, 0);
  const headers = env.sheet('Feedback').getRange(1, 1, 1, 12).getValues()[0];
  assert.ok(headers.includes('prepared_at'));
  assert.ok(!headers.some(header => /seen|viewed/.test(header)));
  assert.equal(env.send({ action: 'health', reply_origin: input.reply_origin, reply_nonce: crypto.randomUUID() }).receipt.code, 'READY');
});

test('a saved snapshot is validated on reuse and corruption never rewrites legacy data', () => {
  const env = environment(); const input = mainPayload(70); save(env, input);
  assert.equal(env.send(feedbackRequest(input)).receipt.ok, true);
  const snapshot = JSON.parse(env.sheet('Feedback').getRange(2, 12).getValue());
  snapshot.score.correct = 1;
  env.sheet('Feedback').getRange(2, 12).setValue(JSON.stringify(snapshot));
  const before = legacyCells(env);
  assert.equal(env.send(feedbackRequest(input)).receipt.code, 'FEEDBACK_UNAVAILABLE');
  assert.equal(legacyCells(env), before);
});

test('feedback failures, lock contention and time budget cannot change a successful SAVED receipt', () => {
  for (const mode of ['read', 'snapshot-write', 'lock', 'timeout', 'sessions-bound', 'trials-bound']) {
    const env = environment(); const input = mainPayload(80); save(env, input);
    const before = legacyCells(env);
    if (mode === 'read') env.state.failure = { sheet: 'Trials', when: 'read' };
    if (mode === 'snapshot-write') env.state.failure = { sheet: 'Feedback', when: 'before' };
    if (mode === 'lock') env.state.busy = true;
    if (mode === 'timeout') {
      let ticks = 0;
      env.sandbox.Date = class extends Date { static now() { return ticks++ ? 21000 : 0; } };
    }
    if (mode === 'sessions-bound') env.sheet('Sessions').getLastRow = () => 202;
    if (mode === 'trials-bound') env.sheet('Trials').getLastRow = () => 21602;
    const result = env.send(feedbackRequest(input));
    assert.equal(result.receipt.ok, false, mode);
    assert.equal(result.receipt.code, 'FEEDBACK_UNAVAILABLE', mode);
    assert.equal(legacyCells(env), before, mode);
    assert.equal(env.sheet('Sessions').getRange(2, 3).getValue(), 'committed', mode);
    if (mode === 'read' || mode === 'snapshot-write' || mode === 'timeout') {
      env.state.failure = null; env.sandbox.Date = Date;
      assert.equal(env.send(input).receipt.code, 'SAVED', mode);
    }
  }
});

test('feedback snapshot write completed before a transport failure is reused without duplication', () => {
  const env = environment(); const input = mainPayload(90); save(env, input);
  // First create the header through a failed write; the next failure is after its data write.
  env.state.failure = { sheet: 'Feedback', row: 2, when: 'before' };
  assert.equal(env.send(feedbackRequest(input)).receipt.ok, false);
  env.state.failure = { sheet: 'Feedback', row: 2, when: 'after' };
  assert.equal(env.send(feedbackRequest(input)).receipt.ok, false);
  const result = env.send(feedbackRequest(input));
  assert.equal(result.receipt.code, 'FEEDBACK');
  assert.equal(env.sheet('Feedback').getLastRow(), 2);
});

test('backend feedback score agrees with the real browser Core across mixed valid outcomes without mutating trials or hashes', () => {
  const env = environment();
  for (let seed = 0; seed < 30; seed += 1) {
    const input = mainPayload(100 + seed);
    const random = core.seededRng(seed);
    experimental(input).forEach(trial => {
      switch (Math.floor(random() * 8)) {
        case 0: Object.assign(trial, core.classifyResponse(trial, trial.correct_response, 200)); break;
        case 1: Object.assign(trial, core.classifyResponse(trial, trial.correct_response, 1500)); break;
        case 2: incorrect(trial, 199.999); break;
        case 3: incorrect(trial, 400); break;
        case 4: Object.assign(trial, core.classifyResponse(trial, null, null)); break;
        case 5: Object.assign(trial, core.classifyResponse(trial, null, null, { interrupted: true }), {
          interruption_reason: 'window_blur', interruption_stage: 'response'
        }); break;
        case 6: Object.assign(trial, core.classifyResponse(trial, null, null), {
          interrupted: true, interruption_reason: 'window_blur', interruption_stage: 'iti'
        }); break;
        default: Object.assign(trial, core.classifyResponse(trial, trial.correct_response, 400.49));
      }
    });
    input.trials.filter(trial => trial.phase === 'practice').forEach(trial => incorrect(trial, 40));
    const original = JSON.stringify(input.trials);
    const normalized = env.sandbox.validateSubmission_(input);
    const originalHash = env.sandbox.digest_(normalized);
    const browser = core.summarizePerformance(input.trials);
    const server = JSON.parse(JSON.stringify(env.sandbox.feedbackMetrics_(normalized).score));
    assert.deepEqual(server, browser, `seed ${seed}`);
    assert.equal(JSON.stringify(input.trials), original);
    assert.equal(env.sandbox.digest_(normalized), originalHash);
  }
});

test('an interrupted first snapshot header write can be retried without modifying original records', () => {
  const env = environment(); const input = mainPayload(140); save(env, input);
  const before = legacyCells(env);
  env.state.failure = { sheet: 'Feedback', row: 1, when: 'before' };
  assert.equal(env.send(feedbackRequest(input)).receipt.code, 'FEEDBACK_UNAVAILABLE');
  assert.equal(env.sheet('Feedback').getLastRow(), 0);
  assert.equal(env.send(feedbackRequest(input)).receipt.code, 'FEEDBACK');
  assert.equal(env.sheet('Feedback').getLastRow(), 2);
  assert.equal(legacyCells(env), before);
});
