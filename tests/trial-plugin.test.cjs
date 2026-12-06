'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Core = require('../site/js/core.js');

const pluginSource = fs.readFileSync(path.join(__dirname, '../site/js/trial-plugin.js'), 'utf8');

class Emitter {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(handler);
  }
  removeEventListener(type, handler) { this.listeners.get(type)?.delete(handler); }
  emit(type, properties = {}) {
    const event = { type, preventDefault() {}, ...properties };
    for (const listener of [...(this.listeners.get(type) || [])]) listener(event);
  }
  count(type) { return this.listeners.get(type)?.size || 0; }
}

class Element {
  constructor(document, tagName) {
    this.ownerDocument = document;
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.attributes = {};
    this.textContent = '';
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  appendChild(element) {
    this.children.push(element);
    element.parentElement = this;
    return element;
  }
  append(...elements) { elements.forEach(element => this.appendChild(element)); }
  replaceChildren(...elements) {
    this.children = [];
    this.append(...elements);
  }
  contains(element) { return this === element || this.children.some(child => child.contains(element)); }
  closest(selector) {
    if (selector === '[data-response]' && this.dataset.response) return this;
    return this.parentElement?.closest(selector) || null;
  }
}

function find(element, predicate) {
  if (predicate(element)) return element;
  for (const child of element.children) {
    const found = find(child, predicate);
    if (found) return found;
  }
  return null;
}

function harness({ width = 390, height = 844 } = {}) {
  const document = new Emitter();
  const window = new Emitter();
  document.hidden = false;
  document.visibilityState = 'visible';
  document.defaultView = window;
  document.createElement = tag => new Element(document, tag);
  window.innerWidth = width;
  window.innerHeight = height;
  let now = 0;
  let nextId = 0;
  const jobs = new Map();
  window.performance = { now: () => now };
  window.setTimeout = (callback, delay) => {
    const id = ++nextId;
    jobs.set(id, { time: now + delay, callback });
    return id;
  };
  window.clearTimeout = id => jobs.delete(id);
  window.requestAnimationFrame = callback => window.setTimeout(() => callback(now), 16);
  window.cancelAnimationFrame = window.clearTimeout;
  const context = vm.createContext({ window, document });
  vm.runInContext(pluginSource, context);
  const Plugin = context.FlankerTrial;
  const display = document.createElement('main');
  const results = [];
  const plugin = new Plugin({ finishTrial: row => results.push({ ...row }) });
  function advance(milliseconds) {
    const end = now + milliseconds;
    let safety = 0;
    while (true) {
      const job = [...jobs.entries()].sort((a, b) => a[1].time - b[1].time || a[0] - b[0])[0];
      if (!job || job[1].time > end) break;
      assert.ok(++safety < 1000, 'clock should not loop indefinitely');
      jobs.delete(job[0]);
      now = job[1].time;
      job[1].callback();
    }
    now = end;
  }
  function run(record = {}) {
    plugin.trial(display, {
      record: {
        participant_id: 'random-id', protocol_version: 'flanker-touch-0.2-pilot',
        language: 'en', session_kind: 'main', input_method: 'touch',
        phase: 'experiment', block: 1, trial_index: 1, stimulus: '>>>>>',
        target_direction: 'right', congruency: 'congruent', correct_response: 'j', ...record
      },
      translate: key => key
    });
  }
  function pointer(type, response = 'j', { id = 1, pointerType = 'touch', button = 0 } = {}) {
    const target = find(display, element => element.dataset.response === response);
    document.emit(type, { target, pointerId: id, pointerType, button });
  }
  return { document, window, display, Plugin, results, jobs, advance, run, pointer,
    stimulus: () => find(display, element => element.id === 'stimulus').textContent,
    feedback: () => find(display, element => element.className === 'task-feedback').textContent,
    hint: () => find(display, element => element.className === 'task-input-hint') };
}

test('fixation, arrow, first response and ITI finish with measured times', () => {
  const h = harness();
  h.run({ full_name: 'PRIVATE MUST NOT LEAK' });
  h.advance(16);
  assert.equal(h.stimulus(), '+');
  h.advance(516);
  assert.equal(h.stimulus(), '>>>>>');
  h.advance(125);
  h.pointer('pointerdown');
  h.pointer('pointerdown', 'f', { id: 2 });
  h.advance(299);
  assert.equal(h.results.length, 0);
  h.advance(1);
  const row = h.results[0];
  assert.equal(row.response, 'j');
  assert.equal(row.correct, true);
  assert.equal(row.rt_ms, 125);
  assert.equal(row.fixation_actual_ms, 516);
  assert.equal(row.stimulus_presented, true);
  assert.equal(row.omission, false);
  assert.equal(row.interrupted, false);
  assert.ok(!Object.hasOwn(row, 'full_name'));
  assert.equal(h.jobs.size, 0);
  assert.equal(h.window.count('flanker-interrupt'), 0);
  assert.equal(h.document.count('visibilitychange'), 0);
});

test('an omission keeps response and RT empty instead of assigning the deadline', () => {
  const h = harness();
  h.run();
  h.advance(532 + 1500 + 300);
  assert.equal(h.results.length, 1);
  assert.equal(h.results[0].response, null);
  assert.equal(h.results[0].rt_ms, null);
  assert.equal(h.results[0].omission, true);
  assert.equal(h.results[0].correct, false);
});

test('practice feedback lasts 400 ms and is separate from the 300 ms ITI', () => {
  const h = harness();
  h.run({ phase: 'practice' });
  h.advance(532 + 100);
  h.pointer('pointerdown', 'f');
  assert.equal(h.feedback(), 'practiceFeedbackIncorrect');
  h.advance(399);
  assert.equal(h.feedback(), 'practiceFeedbackIncorrect');
  h.advance(1);
  assert.equal(h.feedback(), '');
  h.advance(299);
  assert.equal(h.results.length, 0);
  h.advance(1);
  assert.equal(h.results[0].correct, false);
});

test('a pointer held during fixation cannot respond until it is released', () => {
  const h = harness();
  h.run();
  h.advance(100);
  h.pointer('pointerdown');
  h.advance(432);
  h.pointer('pointerdown');
  assert.equal(h.stimulus(), '>>>>>');
  h.pointer('pointerup');
  h.advance(40);
  h.pointer('pointerdown', 'j', { id: 2 });
  h.advance(300);
  assert.equal(h.results[0].rt_ms, 40);
});

test('held pointer state persists across trials and gates the next fixation', () => {
  const h = harness();
  h.run();
  h.advance(632);
  h.pointer('pointerdown');
  h.advance(300);
  h.run({ trial_index: 2 });
  h.advance(1000);
  assert.equal(h.stimulus(), '');
  assert.equal(h.hint().hidden, false);
  assert.equal(h.Plugin.getInputState().heldPointerCount, 1);
  h.pointer('pointerup');
  h.advance(532 + 80);
  h.pointer('pointerdown', 'j', { id: 2 });
  h.advance(300);
  assert.equal(h.results.length, 2);
  assert.equal(h.results[1].rt_ms, 80);
});

test('main collection ignores mouse, pen and keyboard, while pilot preview accepts mouse', () => {
  const h = harness();
  h.run();
  h.advance(532);
  for (const pointerType of ['mouse', 'pen']) {
    h.pointer('pointerdown', 'j', { pointerType });
    h.pointer('pointerup', 'j', { pointerType });
  }
  h.document.emit('keydown', { key: 'j' });
  assert.equal(h.stimulus(), '>>>>>');
  h.advance(100);
  h.pointer('pointerdown');
  h.advance(300);
  assert.equal(h.results[0].rt_ms, 100);

  const desktop = harness({ width: 1280, height: 720 });
  desktop.run({ session_kind: 'pilot', input_method: 'mouse-preview' });
  desktop.advance(532 + 90);
  desktop.pointer('pointerdown', 'j', { pointerType: 'mouse' });
  desktop.advance(300);
  assert.equal(desktop.results[0].rt_ms, 90);
  assert.equal(desktop.results[0].session_kind, 'pilot');
  assert.equal(desktop.results[0].input_method, 'mouse-preview');
});

test('focus loss during fixation aborts once and clears future timers', () => {
  const h = harness();
  h.run();
  h.advance(100);
  h.window.emit('blur');
  assert.equal(h.results.length, 1);
  assert.equal(h.results[0].interrupted, true);
  assert.equal(h.results[0].interruption_stage, 'fixation');
  assert.equal(h.results[0].stimulus_presented, false);
  assert.equal(h.results[0].omission, false);
  assert.equal(h.results[0].correct, null);
  assert.equal(h.jobs.size, 0);
  h.advance(5000);
  h.window.emit('blur');
  assert.equal(h.results.length, 1);
});

test('hidden page during response is interrupted, not a timed-out omission', () => {
  const h = harness();
  h.run();
  h.advance(600);
  h.document.hidden = true;
  h.document.visibilityState = 'hidden';
  h.document.emit('visibilitychange');
  assert.equal(h.results[0].interruption_reason, 'visibility_hidden');
  assert.equal(h.results[0].interruption_stage, 'response');
  assert.equal(h.results[0].omission, false);
  assert.equal(h.results[0].rt_ms, null);
});

test('a page already hidden at trial start aborts before fixation or stimulus', () => {
  const h = harness();
  h.document.hidden = true;
  h.document.visibilityState = 'hidden';
  h.run();
  assert.equal(h.results.length, 1);
  assert.equal(h.results[0].interruption_reason, 'visibility_hidden');
  assert.equal(h.results[0].interruption_stage, 'fixation');
  assert.equal(h.results[0].stimulus_presented, false);
  assert.equal(h.results[0].fixation_actual_ms, null);
  assert.equal(h.results[0].omission, false);
  assert.equal(h.jobs.size, 0);
});

test('a pointer arriving before the fixation paint waits for release or cancellation', () => {
  const h = harness();
  h.run();
  h.pointer('pointerdown');
  h.advance(1000);
  assert.equal(h.stimulus(), '');
  assert.equal(h.hint().hidden, false);
  h.pointer('pointercancel');
  h.advance(16);
  assert.equal(h.stimulus(), '+');
  assert.equal(h.hint().hidden, true);
  assert.equal(h.Plugin.getInputState().heldPointerCount, 0);
});

test('interruptions during feedback and ITI preserve the recorded response', () => {
  for (const phase of ['practice', 'experiment']) {
    const h = harness();
    h.run({ phase });
    h.advance(532 + 75);
    h.pointer('pointerdown');
    h.window.emit('flanker-interrupt', { detail: { reason: 'participant_pause' } });
    const row = h.results[0];
    assert.equal(row.interrupted, true);
    assert.equal(row.interruption_reason, 'participant_pause');
    assert.equal(row.interruption_stage, phase === 'practice' ? 'feedback' : 'iti');
    assert.equal(row.response, 'j');
    assert.equal(row.correct, true);
    assert.equal(row.rt_ms, 75);
  }
});

test('landscape and substantial viewport changes interrupt, small address-bar changes do not', () => {
  const h = harness();
  h.run();
  h.advance(100);
  h.window.innerHeight -= 60;
  h.window.emit('resize');
  assert.equal(h.results.length, 0);
  h.window.innerWidth = 844;
  h.window.innerHeight = 390;
  h.window.emit('orientationchange');
  assert.equal(h.results[0].interruption_reason, 'orientation_landscape');

  const resized = harness();
  resized.run();
  resized.advance(100);
  resized.window.innerWidth += 100;
  resized.window.emit('resize');
  assert.equal(resized.results[0].interruption_reason, 'viewport_resize');
});

test('invalid central-arrow mapping fails before a trial can start', () => {
  const h = harness();
  assert.throws(() => h.run({ stimulus: '<<><<', correct_response: 'f' }), /Invalid Flanker/);
  assert.throws(() => h.run({ stimulus: '>><<>', correct_response: 'f' }), /Invalid Flanker/);
});

test('a complete synthetic 12 + 96 session produces a valid CSV with correct flags and mappings', () => {
  const h = harness();
  const schedule = [
    ...Core.buildSchedule('practice', Core.seededRng(13)),
    ...Core.buildSchedule('experiment', Core.seededRng(29)).flat()
  ];
  assert.equal(schedule.length, 108);
  schedule.forEach((definition, index) => {
    h.run({ ...definition, participant_id: 'synthetic-session-only', session_kind: 'synthetic', input_method: 'touch' });
    h.advance(532);
    if (index === 45) {
      h.advance(1500 + 300); // A genuine omission during an experimental trial.
    } else if (index === 68) {
      h.advance(80);
      h.window.emit('flanker-interrupt', { detail: { reason: 'participant_pause' } });
    } else {
      h.advance(320 + index % 55);
      const response = index === 15
        ? (definition.correct_response === 'f' ? 'j' : 'f') : definition.correct_response;
      h.pointer('pointerdown', response);
      h.pointer('pointerup', response);
      if (index === 89) {
        h.window.emit('flanker-interrupt', { detail: { reason: 'participant_pause' } });
      } else {
        h.advance(definition.phase === 'practice' ? 700 : 300);
      }
    }
    assert.equal(h.results.length, index + 1, 'each planned trial finishes exactly once');
  });
  assert.equal(h.results.filter(row => row.phase === 'practice').length, 12);
  assert.equal(h.results.filter(row => row.phase === 'experiment').length, 96);
  assert.equal(h.results.filter(row => row.omission).length, 1);
  assert.equal(h.results.filter(row => row.interrupted).length, 2);
  h.results.forEach(row => {
    assert.equal(row.correct_response, row.stimulus[2] === '<' ? 'f' : 'j');
    assert.equal(row.input_method, 'touch');
    assert.equal(row.session_kind, 'synthetic');
    if (row.response !== null) assert.equal(row.correct, row.response === row.correct_response);
  });
  const csv = Core.toCSV(h.results);
  const lines = csv.trimEnd().split('\r\n');
  const header = lines[0].split(',');
  assert.equal(lines.length, 109);
  assert.deepEqual(header, Array.from(Core.CSV_COLUMNS));
  const parsed = lines.slice(1).map(line => Object.fromEntries(line.split(',').map((value, i) => [header[i], value])));
  assert.ok(parsed.every(row => row.session_kind === 'synthetic'));
  const omission = parsed.find(row => row.omission === 'true');
  assert.equal(omission.response, '');
  assert.equal(omission.rt_ms, '');
  const interruptedBeforeResponse = parsed.find(row => row.interruption_stage === 'response');
  assert.equal(interruptedBeforeResponse.omission, 'false');
  assert.equal(interruptedBeforeResponse.correct, '');
  const interruptedAfterResponse = parsed.find(row => row.interruption_stage === 'iti');
  assert.notEqual(interruptedAfterResponse.response, '');
  assert.equal(interruptedAfterResponse.interrupted, 'true');
  assert.equal(h.jobs.size, 0);
});
