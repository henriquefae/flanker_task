/**
 * Private, write-only Flanker receiver for Google Apps Script V8.
 * Publish only this script's /exec URL; never publish either spreadsheet.
 * See README.md before deployment. No payloads or participant names are logged.
 */
const STUDY_PROTOCOLS = Object.freeze({ pilot: 'flanker-touch-0.2-pilot', main: 'flanker-touch-1.0' });
const TRIAL_COLUMNS = Object.freeze([
  'participant_id', 'protocol_version', 'language', 'session_kind', 'input_method',
  'phase', 'block', 'trial_index', 'stimulus', 'target_direction', 'congruency',
  'correct_response', 'response', 'correct', 'rt_ms', 'omission', 'interrupted',
  'interruption_reason', 'interruption_stage', 'stimulus_presented', 'fixation_actual_ms'
]);
const IDENTITY_COLUMNS = Object.freeze([
  'participant_id', 'full_name', 'age', 'occupation', 'submission_id',
  'protocol_version', 'session_kind', 'session_status', 'received_at'
]);
const SESSION_COLUMNS = Object.freeze([
  'submission_id', 'participant_id', 'status', 'payload_hash', 'identity_row',
  'trials_start_row', 'trials_count', 'session_status', 'received_at'
]);
const FEEDBACK_VERSION = 'feedback-1.1';
const FEEDBACK_COLUMNS = Object.freeze([
  'submission_id', 'participant_id', 'payload_hash', 'feedback_version', 'prepared_at',
  'accuracy_reference_n', 'accuracy_lower', 'accuracy_ties',
  'speed_reference_n', 'speed_slower', 'speed_ties', 'feedback_json'
]);
const FEEDBACK_MAX_SESSIONS = 200;
const FEEDBACK_MAX_TRIALS = 21600;
const FEEDBACK_BUDGET_MS = 20000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NONCE_RE = /^[A-Za-z0-9_-]{16,128}$/;
const SAFE_ERROR_CODES = Object.freeze([
  'NOT_CONFIGURED', 'ORIGIN_NOT_ALLOWED', 'INVALID_REQUEST', 'INVALID_IDENTITY',
  'INVALID_TRIALS', 'PROTOCOL_MISMATCH', 'INCOMPLETE_SESSION', 'ID_CONFLICT',
  'BUSY', 'STORAGE_CONFLICT', 'STORAGE_UNAVAILABLE', 'FEEDBACK_UNAVAILABLE'
]);

/** Run once, manually, while signed in as the data custodian. Re-running is safe. */
function setupStudy() {
  // Public HTML Service pages expose callable non-private functions. Only an
  // interactive editor execution by the owner may create/configure storage.
  const activeEmail = Session.getActiveUser().getEmail();
  const effectiveEmail = Session.getEffectiveUser().getEmail();
  if (!activeEmail || activeEmail !== effectiveEmail) fail_('NOT_CONFIGURED');
  const properties = PropertiesService.getScriptProperties();
  requireOrigin_(properties.getProperty('ALLOWED_ORIGIN'));
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) fail_('BUSY');
  try {
    let identityId = properties.getProperty('IDENTITY_SPREADSHEET_ID');
    let trialsId = properties.getProperty('TRIALS_SPREADSHEET_ID');
    if (!identityId) {
      const file = SpreadsheetApp.create('Flanker — private identity');
      identityId = file.getId();
      properties.setProperty('IDENTITY_SPREADSHEET_ID', identityId);
      file.getSheets()[0].setName('Identity');
    }
    if (!trialsId) {
      const file = SpreadsheetApp.create('Flanker — private trials');
      trialsId = file.getId();
      properties.setProperty('TRIALS_SPREADSHEET_ID', trialsId);
      file.getSheets()[0].setName('Trials');
    }
    if (identityId === trialsId) fail_('NOT_CONFIGURED');
    const identities = SpreadsheetApp.openById(identityId);
    const trials = SpreadsheetApp.openById(trialsId);
    ensureSheet_(identities, 'Identity', IDENTITY_COLUMNS);
    ensureSheet_(trials, 'Trials', TRIAL_COLUMNS);
    ensureSheet_(trials, 'Sessions', SESSION_COLUMNS);
    SpreadsheetApp.flush();
    return { ok: true, code: 'SETUP_READY' };
  } finally {
    lock.releaseLock();
  }
}

/** GET never reads or writes participant data and accepts no data-bearing URL. */
function doGet() {
  return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><p>Flanker receiver. POST only.</p>');
}

/** Receive an ordinary application/x-www-form-urlencoded form with field payload. */
function doPost(event) {
  let origin = '';
  let nonce = '';
  let id = '';
  let feedbackRequest = false;
  try {
    const config = configuration_();
    origin = config.origin;
    const raw = event && event.parameter && event.parameter.payload;
    if (typeof raw !== 'string' || raw.length > 240000) fail_('INVALID_REQUEST');
    let payload;
    try { payload = JSON.parse(raw); } catch (_) { fail_('INVALID_REQUEST'); }
    if (!isObject_(payload)) fail_('INVALID_REQUEST');
    if (typeof payload.reply_nonce !== 'string' || !NONCE_RE.test(payload.reply_nonce)) fail_('INVALID_REQUEST');
    nonce = payload.reply_nonce;
    if (payload.reply_origin !== origin) fail_('ORIGIN_NOT_ALLOWED');
    if (payload.action === 'health') {
      exactKeys_(payload, ['action', 'reply_nonce', 'reply_origin'], 'INVALID_REQUEST');
      openStorage_(config); // No rows or spreadsheet identifiers are returned.
      return receipt_(origin, nonce, '', true, 'READY');
    }
    if (payload.action !== 'submit' && payload.action !== 'feedback') fail_('INVALID_REQUEST');
    feedbackRequest = payload.action === 'feedback';
    // Keep an otherwise valid receipt ID even if validation later rejects rows.
    if (typeof payload.submission_id === 'string' && UUID_RE.test(payload.submission_id)) id = payload.submission_id;
    const submission = validateSubmission_(payload);
    id = submission.submission_id;
    if (feedbackRequest) {
      const feedback = prepareFeedback_(config, submission);
      return receipt_(origin, nonce, id, true, 'FEEDBACK', feedback);
    }
    storeSubmission_(config, submission);
    return receipt_(origin, nonce, id, true, 'SAVED');
  } catch (error) {
    const code = error && SAFE_ERROR_CODES.indexOf(error.safeCode) !== -1 ? error.safeCode :
      (feedbackRequest ? 'FEEDBACK_UNAVAILABLE' : 'STORAGE_UNAVAILABLE');
    return receipt_(origin, nonce, id, false, code);
  }
}

function configuration_() {
  const props = PropertiesService.getScriptProperties();
  const origin = requireOrigin_(props.getProperty('ALLOWED_ORIGIN'));
  const identityId = props.getProperty('IDENTITY_SPREADSHEET_ID');
  const trialsId = props.getProperty('TRIALS_SPREADSHEET_ID');
  if (!identityId || !trialsId || identityId === trialsId) fail_('NOT_CONFIGURED');
  return { origin: origin, identityId: identityId, trialsId: trialsId };
}

function requireOrigin_(origin) {
  // No path, slash, credentials, query, fragment or wildcard. HTTP is local only.
  const valid = typeof origin === 'string' &&
    (/^https:\/\/[A-Za-z0-9.-]+(?::[0-9]{1,5})?$/.test(origin) ||
     /^http:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?$/.test(origin));
  if (!valid) fail_('NOT_CONFIGURED');
  return origin;
}

function ensureSheet_(file, name, headers) {
  let sheet = file.getSheetByName(name);
  if (!sheet) sheet = file.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([Array.from(headers)]);
    sheet.setFrozenRows(1);
  }
  assertHeader_(sheet, headers);
  return sheet;
}

function assertHeader_(sheet, headers) {
  if (!sheet) fail_('NOT_CONFIGURED');
  const actual = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  if (actual.some(function (value, index) { return value !== headers[index]; })) fail_('NOT_CONFIGURED');
}

function openStorage_(config) {
  const identity = SpreadsheetApp.openById(config.identityId).getSheetByName('Identity');
  const trialsFile = SpreadsheetApp.openById(config.trialsId);
  const trials = trialsFile.getSheetByName('Trials');
  const sessions = trialsFile.getSheetByName('Sessions');
  assertHeader_(identity, IDENTITY_COLUMNS);
  assertHeader_(trials, TRIAL_COLUMNS);
  assertHeader_(sessions, SESSION_COLUMNS);
  return { identity: identity, trials: trials, sessions: sessions };
}

function isObject_(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function fail_(code) { const error = new Error(code); error.safeCode = code; throw error; }
function oneOf_(value, options, code) { if (options.indexOf(value) === -1) fail_(code); return value; }
function exactKeys_(object, allowed, code) {
  if (!isObject_(object) || Object.keys(object).some(function (key) { return allowed.indexOf(key) === -1; })) fail_(code);
}
function integer_(value, minimum, maximum, code) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) fail_(code);
  return value;
}
function finiteOrNull_(value, maximum, code) {
  if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > maximum)) fail_(code);
  return value;
}
function bool_(value) { if (typeof value !== 'boolean') fail_('INVALID_TRIALS'); return value; }

/** Canonical allowlisted object: stable hash ignores nonce and property order. */
function validateSubmission_(payload) {
  exactKeys_(payload, ['action', 'reply_nonce', 'reply_origin', 'submission_id', 'participant_id',
    'protocol_version', 'language', 'session_kind', 'input_method', 'session_status', 'identity', 'trials'], 'INVALID_REQUEST');
  if (!UUID_RE.test(payload.submission_id || '') || !UUID_RE.test(payload.participant_id || '')) fail_('INVALID_REQUEST');
  oneOf_(payload.session_kind, ['pilot', 'main'], 'INVALID_REQUEST');
  if (payload.protocol_version !== STUDY_PROTOCOLS[payload.session_kind]) fail_('PROTOCOL_MISMATCH');
  oneOf_(payload.language, ['pt-BR', 'fr', 'en'], 'INVALID_REQUEST');
  oneOf_(payload.input_method, ['touch', 'mouse-preview'], 'INVALID_REQUEST');
  if (payload.session_kind === 'main' && payload.input_method !== 'touch') fail_('INVALID_REQUEST');
  oneOf_(payload.session_status, ['completed', 'partial'], 'INVALID_REQUEST');
  exactKeys_(payload.identity, ['full_name', 'age', 'occupation'], 'INVALID_IDENTITY');
  const fullName = payload.identity.full_name;
  if (typeof fullName !== 'string' || fullName.trim().length < 1 || fullName.trim().length > 160 || /[\u0000-\u001f]/.test(fullName)) fail_('INVALID_IDENTITY');
  const identity = {
    full_name: fullName.trim(),
    age: integer_(payload.identity.age, 1, 120, 'INVALID_IDENTITY'),
    occupation: payload.identity.occupation === undefined ? '' : payload.identity.occupation
  };
  oneOf_(identity.occupation, ['', 'student', 'professional', 'other', 'prefer_not_to_say'], 'INVALID_IDENTITY');
  if (!Array.isArray(payload.trials) || payload.trials.length > 180) fail_('INVALID_TRIALS');
  const normalized = {
    submission_id: payload.submission_id,
    participant_id: payload.participant_id,
    protocol_version: payload.protocol_version,
    language: payload.language,
    session_kind: payload.session_kind,
    input_method: payload.input_method,
    session_status: payload.session_status,
    identity: identity,
    trials: []
  };
  const counts = {};
  let practiceCount = 0;
  let experimentCount = 0;
  payload.trials.forEach(function (trial) {
    const validated = validateTrial_(trial, normalized);
    if (validated.phase === 'practice') {
      if (experimentCount > 0) fail_('INVALID_TRIALS');
      practiceCount += 1;
      if (validated.trial_index !== practiceCount) fail_('INVALID_TRIALS');
    } else {
      if (practiceCount !== 12) fail_('INVALID_TRIALS');
      experimentCount += 1;
      if (validated.trial_index !== experimentCount) fail_('INVALID_TRIALS');
    }
    const group = validated.phase + ':' + validated.block + ':' + validated.stimulus;
    counts[group] = (counts[group] || 0) + 1;
    if (counts[group] > (validated.phase === 'practice' ? 3 : 6)) fail_('INVALID_TRIALS');
    normalized.trials.push(validated);
  });
  if (payload.session_status === 'completed' && (practiceCount !== 12 || experimentCount !== 96)) fail_('INCOMPLETE_SESSION');
  // A completed schedule plus the per-pattern upper bounds implies exact balance.
  return normalized;
}

function validateTrial_(trial, submission) {
  exactKeys_(trial, TRIAL_COLUMNS, 'INVALID_TRIALS');
  if (TRIAL_COLUMNS.some(function (column) { return !Object.prototype.hasOwnProperty.call(trial, column); })) fail_('INVALID_TRIALS');
  if (trial.participant_id !== submission.participant_id || trial.protocol_version !== submission.protocol_version ||
      trial.session_kind !== submission.session_kind || trial.input_method !== submission.input_method) fail_('INVALID_TRIALS');
  // Language may change between practice and the experimental phase.
  oneOf_(trial.language, ['pt-BR', 'fr', 'en'], 'INVALID_TRIALS');
  oneOf_(trial.phase, ['practice', 'experiment'], 'INVALID_TRIALS');
  if (trial.phase === 'experiment' && trial.language !== submission.language) fail_('INVALID_TRIALS');
  integer_(trial.trial_index, 1, trial.phase === 'practice' ? 12 : 96, 'INVALID_TRIALS');
  const expectedBlock = trial.phase === 'practice' ? 0 : Math.floor((trial.trial_index - 1) / 24) + 1;
  if (trial.block !== expectedBlock) fail_('INVALID_TRIALS');
  const definitions = {
    '>>>>>': ['right', 'congruent', 'j'], '<<<<<': ['left', 'congruent', 'f'],
    '<<><<': ['right', 'incongruent', 'j'], '>><>>': ['left', 'incongruent', 'f']
  };
  const expected = definitions[trial.stimulus];
  if (!expected || trial.target_direction !== expected[0] || trial.congruency !== expected[1] || trial.correct_response !== expected[2]) fail_('INVALID_TRIALS');
  oneOf_(trial.response, [null, 'f', 'j'], 'INVALID_TRIALS');
  if (trial.correct !== null && typeof trial.correct !== 'boolean') fail_('INVALID_TRIALS');
  finiteOrNull_(trial.rt_ms, 1500, 'INVALID_TRIALS');
  finiteOrNull_(trial.fixation_actual_ms, 3600000, 'INVALID_TRIALS');
  bool_(trial.omission); bool_(trial.interrupted); bool_(trial.stimulus_presented);
  const reasons = ['', 'blur', 'hidden', 'visibilitychange', 'orientationchange', 'resize',
    'focus_lost', 'tab_hidden', 'participant_pause', 'participant_stop', 'visibility_hidden',
    'window_blur', 'orientation_landscape', 'viewport_resize'];
  if (typeof trial.interruption_reason !== 'string' || trial.interruption_reason.length > 120 ||
      trial.interruption_reason.split('|').some(function (reason) { return reasons.indexOf(reason) === -1; })) fail_('INVALID_TRIALS');
  oneOf_(trial.interruption_stage, ['', 'fixation', 'stimulus', 'response', 'iti', 'interval', 'feedback'], 'INVALID_TRIALS');
  if (trial.interrupted && (!trial.interruption_reason || !trial.interruption_stage)) fail_('INVALID_TRIALS');
  if (!trial.interrupted && (trial.interruption_reason || trial.interruption_stage)) fail_('INVALID_TRIALS');
  if (!trial.stimulus_presented) {
    if (!trial.interrupted || trial.response !== null || trial.rt_ms !== null || trial.correct !== null || trial.omission) fail_('INVALID_TRIALS');
  } else {
    if (trial.fixation_actual_ms === null) fail_('INVALID_TRIALS');
    if (trial.response !== null) {
      if (trial.rt_ms === null || trial.omission || trial.correct !== (trial.response === trial.correct_response)) fail_('INVALID_TRIALS');
    } else {
      if (trial.rt_ms !== null) fail_('INVALID_TRIALS');
      if (!trial.interrupted) {
        if (!trial.omission || trial.correct !== false) fail_('INVALID_TRIALS');
      } else if (trial.omission) {
        // A deadline may have elapsed before focus is lost during feedback/ITI.
        if (trial.correct !== false || ['feedback', 'iti', 'interval'].indexOf(trial.interruption_stage) === -1) fail_('INVALID_TRIALS');
      } else if (trial.correct !== null) {
        fail_('INVALID_TRIALS');
      }
    }
  }
  const result = {};
  TRIAL_COLUMNS.forEach(function (column) { result[column] = trial[column]; });
  return result;
}

function digest_(submission) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(submission), Utilities.Charset.UTF_8)
    .map(function (byte) { return (byte & 255).toString(16).padStart(2, '0'); }).join('');
}

function storeSubmission_(config, submission) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) fail_('BUSY');
  try {
    const sheets = openStorage_(config);
    const hash = digest_(submission);
    const ledger = sheets.sessions.getLastRow() > 1 ?
      sheets.sessions.getRange(2, 1, sheets.sessions.getLastRow() - 1, SESSION_COLUMNS.length).getValues() : [];
    let entry = null;
    let ledgerRow = 0;
    let identityRow = Math.max(2, sheets.identity.getLastRow() + 1);
    let trialsRow = Math.max(2, sheets.trials.getLastRow() + 1);
    ledger.forEach(function (row, index) {
      if (!UUID_RE.test(row[0]) || !UUID_RE.test(row[1]) ||
          ['pending', 'committed', 'needs_review'].indexOf(row[2]) === -1 ||
          !Number.isInteger(row[4]) || row[4] < 2 || !Number.isInteger(row[5]) || row[5] < 2 ||
          !Number.isInteger(row[6]) || row[6] < 0 || row[6] > 108) fail_('STORAGE_CONFLICT');
      if (row[0] === submission.submission_id) {
        if (entry) fail_('STORAGE_CONFLICT');
        entry = row; ledgerRow = index + 2;
      }
      // Include pending reservations so a later submission cannot reuse their rows.
      identityRow = Math.max(identityRow, Number(row[4]) + 1);
      trialsRow = Math.max(trialsRow, Number(row[5]) + Number(row[6]));
      if (row[1] === submission.participant_id && row[0] !== submission.submission_id) fail_('ID_CONFLICT');
    });
    if (entry && entry[3] !== hash) fail_('ID_CONFLICT');
    if (entry && entry[2] === 'needs_review') fail_('STORAGE_CONFLICT');
    if (!entry) {
      entry = [submission.submission_id, submission.participant_id, 'pending', hash,
        identityRow, trialsRow, submission.trials.length, submission.session_status, new Date().toISOString()];
      ledgerRow = sheets.sessions.getLastRow() + 1;
      ensureRows_(sheets.sessions, ledgerRow);
      sheets.sessions.getRange(ledgerRow, 1, 1, SESSION_COLUMNS.length).setValues([entry]);
      SpreadsheetApp.flush(); // Reservation must persist before either data write.
    }
    const identityValues = [[submission.participant_id, safeSheetText_(submission.identity.full_name),
      submission.identity.age, submission.identity.occupation, submission.submission_id,
      submission.protocol_version, submission.session_kind, submission.session_status, entry[8]]];
    const trialValues = submission.trials.map(function (trial) {
      return TRIAL_COLUMNS.map(function (column) { return trial[column] === null ? '' : trial[column]; });
    });
    try {
      const committed = entry[2] === 'committed';
      writeReserved_(sheets.identity, Number(entry[4]), identityValues, committed);
      if (trialValues.length) writeReserved_(sheets.trials, Number(entry[5]), trialValues, committed);
      SpreadsheetApp.flush();
      verifyReserved_(sheets.identity, Number(entry[4]), identityValues);
      if (trialValues.length) verifyReserved_(sheets.trials, Number(entry[5]), trialValues);
      sheets.sessions.getRange(ledgerRow, 3).setValue('committed');
      SpreadsheetApp.flush();
      if (sheets.sessions.getRange(ledgerRow, 3).getValue() !== 'committed') fail_('STORAGE_UNAVAILABLE');
    } catch (error) {
      if (error.safeCode === 'STORAGE_CONFLICT') {
        sheets.sessions.getRange(ledgerRow, 3).setValue('needs_review');
        SpreadsheetApp.flush();
      }
      throw error;
    }
  } finally {
    lock.releaseLock();
  }
}

function ensureRows_(sheet, lastRow) {
  if (lastRow > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), lastRow - sheet.getMaxRows());
}

function safeSheetText_(text) {
  // Prevent a name from being interpreted as a spreadsheet formula.
  return /^[\s]*['=+\-@]/.test(text) ? "'" + text : text;
}

function equivalentCell_(actual, expected) {
  // Sheets may remove an apostrophe used to force a literal text value.
  return actual === expected ||
    (typeof expected === 'string' && expected[0] === "'" && actual === expected.slice(1));
}

function writeReserved_(sheet, startRow, expected, committed) {
  ensureRows_(sheet, startRow + expected.length - 1);
  const range = sheet.getRange(startRow, 1, expected.length, expected[0].length);
  const actual = range.getValues();
  const formulas = range.getFormulas();
  for (let row = 0; row < expected.length; row += 1) {
    for (let column = 0; column < expected[row].length; column += 1) {
      if (formulas[row][column]) fail_('STORAGE_CONFLICT');
      if (!equivalentCell_(actual[row][column], expected[row][column]) &&
          (committed || actual[row][column] !== '')) fail_('STORAGE_CONFLICT');
    }
  }
  if (!committed) range.setValues(expected);
}

function verifyReserved_(sheet, startRow, expected) {
  const range = sheet.getRange(startRow, 1, expected.length, expected[0].length);
  const actual = range.getValues();
  const formulas = range.getFormulas();
  for (let row = 0; row < expected.length; row += 1) {
    for (let column = 0; column < expected[row].length; column += 1) {
      if (formulas[row][column] || !equivalentCell_(actual[row][column], expected[row][column])) fail_('STORAGE_CONFLICT');
    }
  }
}

function feedbackBudget_(started) {
  if (Date.now() - started > FEEDBACK_BUDGET_MS) fail_('FEEDBACK_UNAVAILABLE');
}

/** Experimental trials only; practice never contributes to either measure. */
function feedbackMetrics_(submission) {
  const score = { total: 96, correct: 0, errors: 0, omissions: 0, anticipations: 0,
    interruptions: 0, interrupted_omissions: 0, accuracy_pct: 0, mean_rt_ms: null, valid_rt_count: 0 };
  let rtSum = 0;
  const byCondition = { congruent: 0, incongruent: 0 };
  submission.trials.filter(function (trial) { return trial.phase === 'experiment'; }).forEach(function (trial) {
    // Every timeout is incorrect, including a deadline followed by an interruption.
    if (trial.omission) {
      score.omissions += 1;
      score.errors += 1;
      if (trial.interrupted) { score.interruptions += 1; score.interrupted_omissions += 1; }
    }
    else if (trial.interrupted) score.interruptions += 1;
    else if (trial.response !== null && trial.rt_ms < 200) score.anticipations += 1;
    else if (trial.correct) {
      score.correct += 1;
      score.valid_rt_count += 1;
      rtSum += trial.rt_ms;
      byCondition[trial.congruency] += 1;
    } else score.errors += 1;
  });
  score.accuracy_pct = 100 * score.correct / score.total;
  if (score.valid_rt_count) score.mean_rt_ms = Math.round(rtSum / score.valid_rt_count);
  const main = submission.session_kind === 'main' && submission.protocol_version === STUDY_PROTOCOLS.main &&
    submission.input_method === 'touch' && submission.session_status === 'completed';
  return { score: score, accuracyEligible: main && score.interruptions === 0 && score.anticipations === 0,
    speedEligible: main && byCondition.congruent >= 12 && byCondition.incongruent >= 12 };
}

function feedbackLedgerValid_(row) {
  return UUID_RE.test(row[0]) && UUID_RE.test(row[1]) && row[2] === 'committed' &&
    typeof row[3] === 'string' && /^[0-9a-f]{64}$/.test(row[3]) &&
    Number.isInteger(row[4]) && row[4] >= 2 && Number.isInteger(row[5]) && row[5] >= 2 &&
    row[6] === 108 && row[7] === 'completed';
}

/** Decode private Sheets cells strictly, without accessing any identity record. */
function feedbackRecordedSession_(values, formulas, entry) {
  if (values.length !== 108 || formulas.some(function (row) { return row.some(Boolean); })) fail_('INVALID_TRIALS');
  const nullable = ['response', 'correct', 'rt_ms', 'fixation_actual_ms'];
  const trials = values.map(function (cells) {
    const row = {};
    TRIAL_COLUMNS.forEach(function (column, index) {
      row[column] = cells[index] === '' && nullable.indexOf(column) !== -1 ? null : cells[index];
    });
    return row;
  });
  const submission = { participant_id: entry[1], protocol_version: STUDY_PROTOCOLS.main,
    language: trials[107].language, session_kind: 'main', input_method: 'touch', session_status: 'completed', trials: [] };
  const counts = {};
  trials.forEach(function (trial, index) {
    const valid = validateTrial_(trial, submission);
    const practice = index < 12;
    if (valid.phase !== (practice ? 'practice' : 'experiment') || valid.trial_index !== (practice ? index + 1 : index - 11)) fail_('INVALID_TRIALS');
    const group = valid.phase + ':' + valid.block + ':' + valid.stimulus;
    counts[group] = (counts[group] || 0) + 1;
    if (counts[group] > (practice ? 3 : 6)) fail_('INVALID_TRIALS');
    submission.trials.push(valid);
  });
  return submission;
}

function feedbackCompare_(eligible, pilot, value, references, lowerIsBetter) {
  const result = { status: pilot ? 'pilot' : !eligible ? 'ineligible' :
    references.length ? 'ready' : 'no_reference', percentile: null, tie_pct: null };
  let lower = 0;
  let ties = 0;
  if (result.status === 'ready') {
    references.forEach(function (other) {
      if (other === value) ties += 1;
      else if (lowerIsBetter ? other > value : other < value) lower += 1;
    });
    result.percentile = 100 * lower / references.length;
    result.tie_pct = 100 * ties / references.length;
  }
  return { public: result, n: result.status === 'ready' ? references.length : 0, lower: lower, ties: ties };
}

/** Validate an allowlisted result before sending it or reusing a stored snapshot. */
function publicFeedback_(value) {
  const code = 'FEEDBACK_UNAVAILABLE';
  exactKeys_(value, ['version', 'prepared_at', 'score', 'accuracy', 'speed'], code);
  if (value.version !== FEEDBACK_VERSION || typeof value.prepared_at !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value.prepared_at) ||
      !Number.isFinite(Date.parse(value.prepared_at))) fail_(code);
  const keys = ['total', 'correct', 'errors', 'omissions', 'anticipations', 'interruptions', 'interrupted_omissions',
    'accuracy_pct', 'mean_rt_ms', 'valid_rt_count'];
  exactKeys_(value.score, keys, code);
  if (value.score.total !== 96) fail_(code);
  ['correct', 'errors', 'omissions', 'anticipations', 'interruptions', 'interrupted_omissions', 'valid_rt_count'].forEach(function (key) {
    integer_(value.score[key], 0, 96, code);
  });
  const score = {};
  keys.forEach(function (key) { score[key] = value.score[key]; });
  if (score.correct + score.errors + score.anticipations + score.interruptions - score.interrupted_omissions !== 96 ||
      score.omissions > score.errors || score.interrupted_omissions > score.omissions || score.interrupted_omissions > score.interruptions ||
      score.valid_rt_count !== score.correct || score.accuracy_pct !== 100 * score.correct / 96) fail_(code);
  if (score.valid_rt_count === 0 ? score.mean_rt_ms !== null :
      !Number.isInteger(score.mean_rt_ms) || score.mean_rt_ms < 200 || score.mean_rt_ms > 1500) fail_(code);
  const result = { version: value.version, prepared_at: value.prepared_at, score: score };
  ['accuracy', 'speed'].forEach(function (metric) {
    const rank = value[metric];
    exactKeys_(rank, ['status', 'percentile', 'tie_pct'], code);
    oneOf_(rank.status, ['ready', 'no_reference', 'ineligible', 'pilot'], code);
    if (rank.status === 'ready') {
      if (typeof rank.percentile !== 'number' || !Number.isFinite(rank.percentile) || rank.percentile < 0 || rank.percentile > 100 ||
          typeof rank.tie_pct !== 'number' || !Number.isFinite(rank.tie_pct) || rank.tie_pct < 0 || rank.tie_pct > 100 ||
          rank.percentile + rank.tie_pct > 100 + 1e-10) fail_(code);
    } else if (rank.percentile !== null || rank.tie_pct !== null) fail_(code);
    result[metric] = { status: rank.status, percentile: rank.percentile, tie_pct: rank.tie_pct };
  });
  return result;
}

function feedbackSnapshot_(file, submission, hash, metrics) {
  const sheet = file.getSheetByName('Feedback');
  if (!sheet) return null;
  // An interrupted first header write may leave a completely empty new tab.
  // It can be initialized later under the short append lock, after authentication.
  if (sheet.getLastRow() === 0) return null;
  assertHeader_(sheet, FEEDBACK_COLUMNS);
  const size = sheet.getLastRow() - 1;
  if (size > FEEDBACK_MAX_SESSIONS) fail_('FEEDBACK_UNAVAILABLE');
  if (size < 1) return null;
  const range = sheet.getRange(2, 1, size, FEEDBACK_COLUMNS.length);
  const values = range.getValues();
  const formulas = range.getFormulas();
  const matches = [];
  values.forEach(function (row, index) { if (row[0] === submission.submission_id) matches.push({ row: row, formulas: formulas[index] }); });
  if (!matches.length) return null;
  if (matches.length !== 1) fail_('FEEDBACK_UNAVAILABLE');
  const row = matches[0].row;
  if (matches[0].formulas.some(Boolean) || row[1] !== submission.participant_id || row[2] !== hash ||
      row[3] !== FEEDBACK_VERSION || typeof row[11] !== 'string' || row[11].length > 5000) fail_('FEEDBACK_UNAVAILABLE');
  let feedback;
  try { feedback = publicFeedback_(JSON.parse(row[11])); } catch (_) { fail_('FEEDBACK_UNAVAILABLE'); }
  if (feedback.prepared_at !== row[4] || JSON.stringify(feedback.score) !== JSON.stringify(metrics.score)) fail_('FEEDBACK_UNAVAILABLE');
  ['accuracy', 'speed'].forEach(function (metric, index) {
    const offset = index === 0 ? 5 : 8;
    const n = integer_(row[offset], 0, FEEDBACK_MAX_SESSIONS - 1, 'FEEDBACK_UNAVAILABLE');
    const lower = integer_(row[offset + 1], 0, n, 'FEEDBACK_UNAVAILABLE');
    const ties = integer_(row[offset + 2], 0, n, 'FEEDBACK_UNAVAILABLE');
    if (lower + ties > n) fail_('FEEDBACK_UNAVAILABLE');
    const rank = feedback[metric];
    const eligible = metric === 'accuracy' ? metrics.accuracyEligible : metrics.speedEligible;
    const expectedStatus = submission.session_kind === 'pilot' ? 'pilot' : !eligible ? 'ineligible' : n ? 'ready' : 'no_reference';
    if (rank.status !== expectedStatus || (n && (rank.percentile !== 100 * lower / n || rank.tie_pct !== 100 * ties / n)) ||
        (!n && (lower || ties))) fail_('FEEDBACK_UNAVAILABLE');
  });
  return feedback;
}

/** Read-only authentication and reference calculation; only the new Feedback tab is written. */
function prepareFeedback_(config, submission) {
  if (submission.session_status !== 'completed') fail_('FEEDBACK_UNAVAILABLE');
  const started = Date.now();
  const file = SpreadsheetApp.openById(config.trialsId);
  const trials = file.getSheetByName('Trials');
  const sessions = file.getSheetByName('Sessions');
  assertHeader_(trials, TRIAL_COLUMNS);
  assertHeader_(sessions, SESSION_COLUMNS);
  const ledgerSize = sessions.getLastRow() - 1;
  const trialsSize = trials.getLastRow() - 1;
  const trialsLastRow = trialsSize + 1;
  if (ledgerSize < 1 || ledgerSize > FEEDBACK_MAX_SESSIONS || trialsSize > FEEDBACK_MAX_TRIALS) fail_('FEEDBACK_UNAVAILABLE');
  const ledgerRange = sessions.getRange(2, 1, ledgerSize, SESSION_COLUMNS.length);
  const entries = ledgerRange.getValues();
  const ledgerFormulas = ledgerRange.getFormulas();
  const idCounts = Object.create(null);
  const participantCounts = Object.create(null);
  entries.forEach(function (row) {
    if (UUID_RE.test(row[0])) idCounts[row[0]] = (idCounts[row[0]] || 0) + 1;
    if (UUID_RE.test(row[1])) participantCounts[row[1]] = (participantCounts[row[1]] || 0) + 1;
  });
  const ownIndex = entries.findIndex(function (row) { return row[0] === submission.submission_id; });
  const own = entries[ownIndex];
  const hash = digest_(submission); // Same normalization/hash as the original submit.
  if (!own || !feedbackLedgerValid_(own) || own[1] !== submission.participant_id || own[3] !== hash ||
      idCounts[own[0]] !== 1 || participantCounts[own[1]] !== 1 || ledgerFormulas[ownIndex].some(Boolean) ||
      own[5] + own[6] - 1 > trialsLastRow) fail_('FEEDBACK_UNAVAILABLE');
  const expected = submission.trials.map(function (trial) {
    return TRIAL_COLUMNS.map(function (column) { return trial[column] === null ? '' : trial[column]; });
  });
  try { verifyReserved_(trials, own[5], expected); } catch (_) { fail_('FEEDBACK_UNAVAILABLE'); }
  feedbackBudget_(started);
  const metrics = feedbackMetrics_(submission);
  const stored = feedbackSnapshot_(file, submission, hash, metrics);
  if (stored) return stored;
  const references = { accuracy: [], speed: [] };
  if (metrics.accuracyEligible || metrics.speedEligible) {
    const range = trials.getRange(2, 1, trialsSize, TRIAL_COLUMNS.length);
    const values = range.getValues();
    const formulas = range.getFormulas();
    feedbackBudget_(started);
    entries.forEach(function (entry, index) {
      feedbackBudget_(started);
      if (index === ownIndex || !feedbackLedgerValid_(entry) || ledgerFormulas[index].some(Boolean) ||
          idCounts[entry[0]] !== 1 || participantCounts[entry[1]] !== 1 || entry[1] === submission.participant_id ||
          entry[5] + entry[6] - 1 > trialsLastRow) return;
      const start = entry[5] - 2;
      let peer;
      try { peer = feedbackMetrics_(feedbackRecordedSession_(values.slice(start, start + entry[6]), formulas.slice(start, start + entry[6]), entry)); }
      catch (_) { return; } // Invalid, partial, pilot and mixed/corrupted rows never enter a reference group.
      if (peer.accuracyEligible) references.accuracy.push(peer.score.correct);
      if (peer.speedEligible) references.speed.push(peer.score.mean_rt_ms);
    });
  }
  const accuracy = feedbackCompare_(metrics.accuracyEligible, submission.session_kind === 'pilot', metrics.score.correct, references.accuracy, false);
  const speed = feedbackCompare_(metrics.speedEligible, submission.session_kind === 'pilot', metrics.score.mean_rt_ms, references.speed, true);
  const feedback = publicFeedback_({ version: FEEDBACK_VERSION, prepared_at: new Date().toISOString(),
    score: metrics.score, accuracy: accuracy.public, speed: speed.public });
  feedbackBudget_(started);
  // Compute outside the lock. A short critical section makes the first snapshot
  // win a race, without holding the save lock while scanning reference trials.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) fail_('FEEDBACK_UNAVAILABLE');
  try {
    feedbackBudget_(started);
    const raced = feedbackSnapshot_(file, submission, hash, metrics);
    if (raced) return raced;
    const currentOwnRange = sessions.getRange(ownIndex + 2, 1, 1, SESSION_COLUMNS.length);
    const currentOwn = currentOwnRange.getValues()[0];
    if (currentOwnRange.getFormulas()[0].some(Boolean) || JSON.stringify(currentOwn) !== JSON.stringify(own)) fail_('FEEDBACK_UNAVAILABLE');
    const sheet = ensureSheet_(file, 'Feedback', FEEDBACK_COLUMNS);
    if (sheet.getLastRow() > FEEDBACK_MAX_SESSIONS) fail_('FEEDBACK_UNAVAILABLE');
    const rowNumber = sheet.getLastRow() + 1;
    ensureRows_(sheet, rowNumber);
    sheet.getRange(rowNumber, 1, 1, FEEDBACK_COLUMNS.length).setValues([[
      submission.submission_id, submission.participant_id, hash, FEEDBACK_VERSION, feedback.prepared_at,
      accuracy.n, accuracy.lower, accuracy.ties, speed.n, speed.lower, speed.ties, JSON.stringify(feedback)
    ]]);
    SpreadsheetApp.flush();
    const verified = feedbackSnapshot_(file, submission, hash, metrics);
    if (!verified) fail_('FEEDBACK_UNAVAILABLE');
    return verified;
  } finally { lock.releaseLock(); }
}

function receipt_(origin, nonce, id, ok, code, feedback) {
  const message = { source: 'flanker-receipt', nonce: nonce, id: id, ok: ok, code: code };
  if (ok && code === 'FEEDBACK') message.feedback = publicFeedback_(feedback);
  // Escape '<' even though all reply values are constrained, preventing script tags.
  const json = JSON.stringify(message).replace(/</g, '\\u003c');
  const target = JSON.stringify(origin).replace(/</g, '\\u003c');
  const script = origin ? '<script>window.top.postMessage(' + json + ',' + target + ');</script>' : '';
  return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><p>Flanker receipt.</p>' + script)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
