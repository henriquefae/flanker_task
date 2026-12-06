'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const core = require('../site/js/core.js');

test('proposal is explicitly draft and preserves requested timing', () => {
  assert.equal(core.PROTOCOL.draft, true);
  assert.equal(core.PROTOCOL.version, 'flanker-touch-0.2-pilot');
  assert.equal(core.PROTOCOL.input_method, 'touch');
  assert.equal(core.PROTOCOL.fixation_ms, 500);
  assert.equal(core.PROTOCOL.response_deadline_ms, 1500);
  assert.equal(core.PROTOCOL.iti_ms, 300);
  assert.equal(core.PROTOCOL.practice_feedback, true);
  assert.equal(core.PROTOCOL.experiment_feedback, false);
});

test('each experimental block has six of each exact pattern and 12 of each condition', () => {
  for (let seed = 0; seed < 100; seed += 1) {
    const blocks = core.buildSchedule('experiment', core.seededRng(seed));
    assert.equal(blocks.length, 4);
    blocks.forEach((block, index) => {
      assert.equal(block.length, 24);
      core.PATTERNS.forEach(pattern => {
        assert.equal(block.filter(trial => trial.stimulus === pattern.stimulus).length, 6);
      });
      assert.equal(block.filter(trial => trial.congruency === 'congruent').length, 12);
      block.forEach((trial, withinBlock) => {
        assert.equal(trial.block, index + 1);
        assert.equal(trial.trial_index, index * 24 + withinBlock + 1);
        assert.equal(trial.phase, 'experiment');
      });
    });
  }
});

test('central arrow determines key and congruence without extra cues', () => {
  const expected = { '>>>>>': 'j', '<<<<<': 'f', '<<><<': 'j', '>><>>': 'f' };
  core.PATTERNS.forEach(pattern => {
    assert.equal(pattern.correct_response, expected[pattern.stimulus]);
    assert.equal(pattern.target_direction, pattern.stimulus[2] === '<' ? 'left' : 'right');
    const same = Array.from(pattern.stimulus).every(char => char === pattern.stimulus[2]);
    assert.equal(pattern.congruency, same ? 'congruent' : 'incongruent');
    assert.equal(core.classifyResponse(pattern, expected[pattern.stimulus], 450).correct, true);
    assert.equal(core.classifyResponse(pattern, expected[pattern.stimulus] === 'f' ? 'j' : 'f', 450).correct, false);
  });
});

test('practice is balanced, indexed independently and separated from experimental trials', () => {
  const practice = core.buildSchedule('practice', core.seededRng(7));
  assert.equal(practice.length, 12);
  core.PATTERNS.forEach(pattern => {
    assert.equal(practice.filter(trial => trial.stimulus === pattern.stimulus).length, 3);
  });
  practice.forEach((trial, index) => {
    assert.equal(trial.phase, 'practice');
    assert.equal(trial.block, 0);
    assert.equal(trial.trial_index, index + 1);
  });
  assert.deepEqual(core.buildSchedule('experiment', core.seededRng(7)), core.buildSchedule('experimental', core.seededRng(7)));
  assert.throws(() => core.buildSchedule('unknown'), /Unknown phase/);
});

test('seeded order is reproducible and shuffle leaves input unchanged', () => {
  const first = core.buildSchedule('experimental', core.seededRng(42));
  assert.deepEqual(first, core.buildSchedule('experimental', core.seededRng(42)));
  assert.notDeepEqual(first, core.buildSchedule('experimental', core.seededRng(43)));
  const values = [1, 2, 3, 4];
  const shuffled = core.shuffle(values, () => 0);
  assert.deepEqual(values, [1, 2, 3, 4]);
  assert.deepEqual(shuffled, [2, 3, 4, 1]);
  assert.throws(() => core.shuffle(values, () => 1), /random generator/);
  assert.throws(() => core.seededRng('42'), /integer/);
});

test('response classification preserves anticipations and accepts uppercase keys', () => {
  assert.deepEqual(core.classifyResponse('<<><<', 'J', 75), {
    response: 'j', correct: true, rt_ms: 75, omission: false,
    interrupted: false, stimulus_presented: true
  });
  assert.equal(core.classifyResponse('<<><<', 'j', 1500).correct, true);
  assert.equal(core.classifyResponse('<<><<', 'j', 1500.1).omission, true);
  assert.throws(() => core.classifyResponse('?????', 'j', 400), /Unknown Flanker/);
});

test('deadlines and invalid keys become omissions, with no fabricated reaction time', () => {
  for (const [response, rt] of [[null, null], ['x', 400], ['f', -1], ['f', NaN]]) {
    const result = core.classifyResponse('<<<<<', response, rt);
    assert.equal(result.response, null);
    assert.equal(result.rt_ms, null);
    assert.equal(result.omission, true);
    assert.equal(result.correct, false);
  }
});

test('interruption is distinct from omission and preserves any completed response', () => {
  const aborted = core.classifyResponse('<<<<<', null, null, { interrupted: true });
  assert.equal(aborted.omission, false);
  assert.equal(aborted.interrupted, true);
  assert.equal(aborted.correct, null);
  const fixation = core.classifyResponse('<<<<<', null, null, {
    interrupted: true, stimulus_presented: false
  });
  assert.equal(fixation.stimulus_presented, false);
  assert.equal(fixation.omission, false);
  const completed = core.classifyResponse('<<<<<', 'f', 430, { interrupted: true });
  assert.equal(completed.correct, true);
  assert.equal(completed.rt_ms, 430);
  assert.equal(completed.interrupted, true);
});

test('CSV has exact public schema, drops private fields and escapes data', () => {
  const csv = core.toCSV([{
    participant_id: 'p-123', name: 'PRIVATE FULL NAME', age: 99,
    email: 'private@example.invalid', phase: 'practice', rt_ms: null,
    omission: true, interruption_reason: 'blur,"hidden"\nreturn'
  }]);
  const expectedHeader = 'participant_id,protocol_version,language,session_kind,input_method,phase,block,trial_index,stimulus,target_direction,congruency,correct_response,response,correct,rt_ms,omission,interrupted,interruption_reason,interruption_stage,stimulus_presented,fixation_actual_ms';
  assert.equal(csv.split('\r\n')[0], expectedHeader);
  assert.ok(csv.includes('"blur,""hidden""\nreturn"'));
  assert.ok(csv.includes(',true,'));
  assert.ok(!csv.includes('PRIVATE'));
  assert.ok(!csv.includes('private@example'));
  assert.ok(!csv.includes('99'));
  assert.ok(!csv.includes('null'));
  assert.equal(core.toCSV([]), `${expectedHeader}\r\n`);
  assert.throws(() => core.toCSV([{ participant_id: { name: 'private' } }]), /primitive/);
  assert.throws(() => core.toCSV(null), /array/);
});

test('participant IDs use secure UUID or a secure UUID-v4 fallback', () => {
  assert.equal(core.createParticipantId({ randomUUID: () => 'secure-uuid' }), 'secure-uuid');
  const fallback = core.createParticipantId({ getRandomValues: bytes => bytes.fill(255) });
  assert.match(fallback, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.throws(() => core.createParticipantId({}), /secure random generator/);
});

test('UMD exports the same API in a browser context without a module system', () => {
  const browser = {};
  vm.createContext(browser);
  vm.runInContext(fs.readFileSync(require.resolve('../site/js/core.js'), 'utf8'), browser);
  assert.equal(browser.FlankerCore.PROTOCOL.draft, true);
  assert.equal(browser.FlankerCore.buildSchedule('practice').length, 12);
});
