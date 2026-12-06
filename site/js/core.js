/* Pure protocol and export helpers. Pilot settings approved; main collection awaits pilot review. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FlankerCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PROTOCOL = Object.freeze({
    version: 'flanker-touch-0.2-pilot',
    draft: true,
    input_method: 'touch',
    practice_trials: 12,
    experiment_blocks: 4,
    trials_per_block: 24,
    fixation_ms: 500,
    response_deadline_ms: 1500,
    iti_ms: 300,
    practice_feedback: true,
    experiment_feedback: false
  });

  // In the touch variant, f and j are logical response codes for the left and
  // right buttons respectively. They do not designate physical key presses.
  const PATTERNS = Object.freeze([
    Object.freeze({ stimulus: '>>>>>', target_direction: 'right', congruency: 'congruent', correct_response: 'j' }),
    Object.freeze({ stimulus: '<<<<<', target_direction: 'left', congruency: 'congruent', correct_response: 'f' }),
    Object.freeze({ stimulus: '<<><<', target_direction: 'right', congruency: 'incongruent', correct_response: 'j' }),
    Object.freeze({ stimulus: '>><>>', target_direction: 'left', congruency: 'incongruent', correct_response: 'f' })
  ]);

  const CSV_COLUMNS = Object.freeze([
    'participant_id', 'protocol_version', 'language', 'session_kind', 'input_method',
    'phase', 'block', 'trial_index', 'stimulus', 'target_direction', 'congruency',
    'correct_response', 'response', 'correct', 'rt_ms', 'omission', 'interrupted',
    'interruption_reason', 'interruption_stage', 'stimulus_presented', 'fixation_actual_ms'
  ]);

  /** Fisher-Yates shuffle; never mutates its input. RNG must return [0, 1). */
  function shuffle(items, rng = Math.random) {
    const shuffled = Array.from(items);
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const sample = rng();
      if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
        throw new RangeError('The random generator must return a number in [0, 1).');
      }
      const j = Math.floor(sample * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /** Deterministic RNG for reproducible tests; not for participant identifiers. */
  function seededRng(seed) {
    if (!Number.isInteger(seed)) throw new TypeError('The seed must be an integer.');
    let state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeBlock(phase, block, repetitions, trialOffset, rng) {
    const items = [];
    for (let repeat = 0; repeat < repetitions; repeat += 1) {
      PATTERNS.forEach(pattern => items.push({ ...pattern }));
    }
    return shuffle(items, rng).map((pattern, index) => ({
      phase,
      block,
      trial_index: trialOffset + index + 1,
      ...pattern
    }));
  }

  /** Practice is one flat array; the experimental schedule is four block arrays. */
  function buildSchedule(phase, rng = Math.random) {
    if (phase === 'practice') {
      return makeBlock('practice', 0, PROTOCOL.practice_trials / PATTERNS.length, 0, rng);
    }
    if (phase !== 'experimental' && phase !== 'experiment') {
      throw new RangeError('Unknown phase. Use practice or experiment.');
    }
    return Array.from({ length: PROTOCOL.experiment_blocks }, (_, index) =>
      makeBlock('experiment', index + 1, PROTOCOL.trials_per_block / PATTERNS.length,
        index * PROTOCOL.trials_per_block, rng));
  }

  /** Classify the first recorded response; anticipation filtering belongs to analysis. */
  function classifyResponse(pattern, response, rtMs, options = {}) {
    const stimulus = typeof pattern === 'string' ? pattern : pattern && pattern.stimulus;
    const definition = PATTERNS.find(item => item.stimulus === stimulus);
    if (!definition) throw new RangeError('Unknown Flanker stimulus.');
    const interrupted = options.interrupted === true;
    const stimulusPresented = options.stimulus_presented !== false;
    const key = typeof response === 'string' ? response.toLowerCase() : null;
    const hasResponse = stimulusPresented && (key === 'f' || key === 'j') &&
      Number.isFinite(rtMs) && rtMs >= 0 && rtMs <= PROTOCOL.response_deadline_ms;
    // Aborted trials are distinguished from a genuine deadline without a response.
    const omission = !hasResponse && stimulusPresented && !interrupted;
    return {
      response: hasResponse ? key : null,
      correct: hasResponse ? key === definition.correct_response : (omission ? false : null),
      rt_ms: hasResponse ? rtMs : null,
      omission,
      interrupted,
      stimulus_presented: stimulusPresented
    };
  }

  /** No Math.random fallback: identifiers require the browser's secure RNG. */
  function createParticipantId(cryptoSource = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined) {
    if (cryptoSource && typeof cryptoSource.randomUUID === 'function') {
      return cryptoSource.randomUUID();
    }
    if (!cryptoSource || typeof cryptoSource.getRandomValues !== 'function') {
      throw new Error('A secure random generator is required to create a participant ID.');
    }
    const bytes = cryptoSource.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function csvCell(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number' && !Number.isFinite(value)) return '';
    if (!['string', 'number', 'boolean'].includes(typeof value)) {
      throw new TypeError('CSV fields must contain primitive values.');
    }
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  /** Descriptive post-task feedback only; never changes the recorded trials. */
  function summarizePerformance(rows) {
    if (!Array.isArray(rows)) throw new TypeError('Feedback requires trial records.');
    const trials = rows.filter(row => row.phase === 'experiment');
    const score = { total: trials.length, correct: 0, errors: 0, omissions: 0,
      anticipations: 0, interruptions: 0, interrupted_omissions: 0,
      accuracy_pct: null, mean_rt_ms: null, valid_rt_count: 0 };
    let rtSum = 0;
    trials.forEach(row => {
      if (row.omission) {
        score.omissions += 1; score.errors += 1;
        if (row.interrupted) { score.interruptions += 1; score.interrupted_omissions += 1; }
        return;
      }
      if (row.interrupted) { score.interruptions += 1; return; }
      if (row.response !== null && Number.isFinite(row.rt_ms) && row.rt_ms < 200) {
        score.anticipations += 1; return;
      }
      if (!row.stimulus_presented || !['f', 'j'].includes(row.response) ||
          !Number.isFinite(row.rt_ms) || row.rt_ms < 200 || row.rt_ms > 1500 ||
          typeof row.correct !== 'boolean') throw new TypeError('Invalid experimental feedback record.');
      if (row.correct) { score.correct += 1; score.valid_rt_count += 1; rtSum += row.rt_ms; }
      else score.errors += 1;
    });
    if (score.total) score.accuracy_pct = 100 * score.correct / score.total;
    if (score.valid_rt_count) score.mean_rt_ms = Math.round(rtSum / score.valid_rt_count);
    return score;
  }

  /** Explicit allowlist prevents identity or form fields from entering trial CSVs. */
  function toCSV(rows) {
    if (!Array.isArray(rows)) throw new TypeError('CSV export requires an array of trials.');
    const lines = [CSV_COLUMNS.join(',')];
    rows.forEach(row => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new TypeError('Each CSV row must be an object.');
      }
      lines.push(CSV_COLUMNS.map(column => csvCell(row[column])).join(','));
    });
    return `${lines.join('\r\n')}\r\n`;
  }

  return Object.freeze({
    PROTOCOL, PATTERNS, CSV_COLUMNS, shuffle, seededRng, buildSchedule,
    classifyResponse, createParticipantId, toCSV, summarizePerformance
  });
});
