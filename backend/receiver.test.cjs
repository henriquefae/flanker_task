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
  const state = { failure: null, busy: false };
  class Range {
    constructor(sheet, row, column, height = 1, width = 1) {
      assert.ok(Number.isInteger(row) && row >= 1);
      this.sheet = sheet; this.row = row; this.column = column; this.height = height; this.width = width;
    }
    cells() {
      return Array.from({ length: this.height }, (_, r) => Array.from({ length: this.width }, (_, c) =>
        this.sheet.cells[this.row + r - 1]?.[this.column + c - 1] || { value: '', formula: '' }));
    }
    getValues() { return this.cells().map(row => row.map(cell => cell.value)); }
    getFormulas() { return this.cells().map(row => row.map(cell => cell.formula)); }
    getValue() { return this.getValues()[0][0]; }
    setValue(value) { return this.setValues([[value]]); }
    setValues(values) {
      const failure = state.failure;
      if (failure && failure.sheet === this.sheet.name && failure.when === 'before') {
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
      if (failure && failure.sheet === this.sheet.name && failure.when === 'after') {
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
