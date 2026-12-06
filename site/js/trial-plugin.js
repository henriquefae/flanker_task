/* jsPsych plugin for a touch-only Flanker trial.
 * f/j are logical button codes, never keyboard listeners.
 * A pointer held through fixation or from the previous trial cannot respond.
 */
(function (root, factory) {
  'use strict';
  const Plugin = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = Plugin;
  root.FlankerTrial = Plugin;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const types = root.jsPsychModule ? root.jsPsychModule.ParameterType : { INT: 2, FUNCTION: 4, OBJECT: 12 };
  const fields = [
    'participant_id', 'protocol_version', 'language', 'session_kind', 'input_method',
    'phase', 'block', 'trial_index', 'stimulus', 'target_direction', 'congruency',
    'correct_response', 'response', 'correct', 'rt_ms', 'omission', 'interrupted',
    'interruption_reason', 'interruption_stage', 'stimulus_presented', 'fixation_actual_ms'
  ];
  const heldPointers = new Set();
  let boundDocument = null;
  let boundWindow = null;
  let active = null;

  function pointerDown(event) {
    const alreadyHeld = heldPointers.has(event.pointerId);
    const otherHeld = heldPointers.size > (alreadyHeld ? 1 : 0);
    heldPointers.add(event.pointerId);
    if (active) active.down(event, alreadyHeld, otherHeld);
  }

  function pointerUp(event) {
    heldPointers.delete(event.pointerId);
    if (active) active.released();
  }

  function forgetPointers() {
    heldPointers.clear();
  }

  function bindPointerTracker(document, window) {
    if (boundDocument === document) return;
    if (boundDocument) {
      boundDocument.removeEventListener('pointerdown', pointerDown, true);
      boundDocument.removeEventListener('pointerup', pointerUp, true);
      boundDocument.removeEventListener('pointercancel', pointerUp, true);
      boundWindow.removeEventListener('blur', forgetPointers, true);
    }
    heldPointers.clear();
    boundDocument = document;
    boundWindow = window;
    document.addEventListener('pointerdown', pointerDown, { capture: true, passive: false });
    document.addEventListener('pointerup', pointerUp, true);
    document.addEventListener('pointercancel', pointerUp, true);
    window.addEventListener('blur', forgetPointers, true);
  }

  const rounded = number => Math.round(number * 1000) / 1000;

  class FlankerTrial {
    static info = {
      name: 'flanker-touch',
      version: '0.2.0',
      parameters: {
        record: { type: types.OBJECT, default: undefined },
        translate: { type: types.FUNCTION, default: undefined },
        fixation_ms: { type: types.INT, default: 500 },
        response_deadline_ms: { type: types.INT, default: 1500 },
        iti_ms: { type: types.INT, default: 300 },
        feedback_ms: { type: types.INT, default: 400 }
      },
      data: {}
    };

    static resetInputState() {
      heldPointers.clear();
    }

    static getInputState() {
      return Object.freeze({ heldPointerCount: heldPointers.size });
    }

    constructor(jsPsych) {
      this.jsPsych = jsPsych;
    }

    trial(display, trial) {
      const document = display.ownerDocument || root.document;
      const window = document.defaultView || root.window || root;
      const clock = window.performance || root.performance;
      const translate = trial.translate;
      const source = trial.record;
      if (!source || typeof translate !== 'function') {
        throw new TypeError('FlankerTrial requires a record and a translate function.');
      }
      if (!['>>>>>', '<<<<<', '<<><<', '>><>>'].includes(source.stimulus) ||
          source.correct_response !== (source.stimulus[2] === '<' ? 'f' : 'j')) {
        throw new TypeError('Invalid Flanker trial definition.');
      }

      const row = {};
      fields.forEach(field => {
        if (Object.prototype.hasOwnProperty.call(source, field)) row[field] = source[field];
      });
      Object.assign(row, {
        response: null, correct: null, rt_ms: null, omission: false, interrupted: false,
        interruption_reason: '', interruption_stage: '', stimulus_presented: false,
        fixation_actual_ms: null
      });
      const fixationMs = trial.fixation_ms ?? 500;
      const deadlineMs = trial.response_deadline_ms ?? 1500;
      const itiMs = trial.iti_ms ?? 300;
      const feedbackMs = trial.feedback_ms ?? 400;
      const initialWidth = window.innerWidth;
      const initialHeight = window.innerHeight;
      const enforcePortrait = source.session_kind !== 'pilot' || initialHeight >= initialWidth;
      const timers = new Set();
      const frames = new Set();
      let stage = 'fixation';
      let done = false;
      let waitingForRelease = false;
      let fixationStarted = null;
      let stimulusStarted = null;
      let responseTimer = null;
      let deadlineElapsed = false;

      const stageNode = document.createElement('div');
      stageNode.className = 'task-stage';
      const stimulus = document.createElement('span');
      stimulus.id = 'stimulus';
      stimulus.className = 'flanker-stimulus';
      stimulus.setAttribute('aria-hidden', 'true');
      const feedback = document.createElement('p');
      feedback.className = 'task-feedback';
      feedback.setAttribute('aria-live', 'polite');
      const hint = document.createElement('p');
      hint.id = 'task-input-hint';
      hint.className = 'task-input-hint';
      hint.hidden = true;
      hint.textContent = translate('releaseTouch');
      const controls = document.createElement('div');
      controls.className = 'task-controls';
      for (const [response, label, side] of [['f', 'touchLeft', 'left'], ['j', 'touchRight', 'right']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'task-' + side;
        button.dataset.response = response;
        button.textContent = translate(label);
        button.style.touchAction = 'none';
        button.style.userSelect = 'none';
        controls.appendChild(button);
      }
      stageNode.append(stimulus, feedback, hint, controls);
      display.replaceChildren(stageNode);

      function later(callback, milliseconds) {
        const id = window.setTimeout(function () {
          timers.delete(id);
          if (!done) callback();
        }, milliseconds);
        timers.add(id);
        return id;
      }

      function paint(callback) {
        const id = window.requestAnimationFrame(function () {
          frames.delete(id);
          if (!done) callback();
        });
        frames.add(id);
      }

      function cleanup() {
        timers.forEach(id => window.clearTimeout(id));
        frames.forEach(id => window.cancelAnimationFrame(id));
        timers.clear();
        frames.clear();
        if (active === inputHandlers) active = null;
        document.removeEventListener('visibilitychange', visibilityChanged);
        window.removeEventListener('blur', lostFocus);
        window.removeEventListener('resize', resized);
        window.removeEventListener('orientationchange', orientationChanged);
        window.removeEventListener('flanker-interrupt', externalInterrupt);
      }

      const finish = () => {
        if (done) return;
        done = true;
        cleanup();
        this.jsPsych.finishTrial(row);
      };

      function interrupt(reason) {
        if (done) return;
        row.interrupted = true;
        row.interruption_reason = reason;
        row.interruption_stage = stage;
        if (row.response === null && !deadlineElapsed) {
          row.omission = false;
          row.correct = null;
        }
        stimulus.textContent = '';
        feedback.textContent = '';
        finish();
      }

      function visibilityChanged() {
        if (document.hidden || document.visibilityState === 'hidden') {
          heldPointers.clear();
          interrupt('visibility_hidden');
        }
      }

      function lostFocus() {
        heldPointers.clear();
        interrupt('window_blur');
      }

      function orientationChanged() {
        if (enforcePortrait && window.innerWidth > window.innerHeight) interrupt('orientation_landscape');
      }

      function resized() {
        if (enforcePortrait && window.innerWidth > window.innerHeight) {
          interrupt('orientation_landscape');
        } else if (Math.abs(window.innerWidth - initialWidth) >= 80 ||
            Math.abs(window.innerHeight - initialHeight) >= 160) {
          // Small height changes from a mobile address bar do not abort a trial.
          interrupt('viewport_resize');
        }
      }

      function externalInterrupt(event) {
        const allowed = ['participant_pause', 'participant_stop'];
        const requested = event.detail && event.detail.reason;
        interrupt(allowed.includes(requested) ? requested : 'participant_pause');
      }

      function showBlank() {
        stage = 'iti';
        stimulus.textContent = '';
        feedback.textContent = '';
        later(finish, itiMs);
      }

      function afterResponse() {
        if (responseTimer !== null) {
          window.clearTimeout(responseTimer);
          timers.delete(responseTimer);
          responseTimer = null;
        }
        stimulus.textContent = '';
        if (source.phase === 'practice') {
          stage = 'feedback';
          feedback.textContent = translate(row.omission ? 'practiceFeedbackOmission' :
            (row.correct ? 'practiceFeedbackCorrect' : 'practiceFeedbackIncorrect'));
          later(showBlank, feedbackMs);
        } else {
          showBlank();
        }
      }

      function showStimulus() {
        stage = 'response';
        stimulus.textContent = source.stimulus;
        stimulusStarted = clock.now();
        row.stimulus_presented = true;
        row.fixation_actual_ms = rounded(stimulusStarted - fixationStarted);
        responseTimer = later(function () {
          deadlineElapsed = true;
          row.omission = true;
          row.correct = false;
          afterResponse();
        }, deadlineMs);
      }

      function beginFixation() {
        if (done || heldPointers.size) return;
        waitingForRelease = false;
        hint.hidden = true;
        paint(function () {
          if (heldPointers.size) {
            waitingForRelease = true;
            hint.hidden = false;
            return;
          }
          stage = 'fixation';
          stimulus.textContent = '+';
          fixationStarted = clock.now();
          later(() => paint(showStimulus), fixationMs);
        });
      }

      const inputHandlers = {
        down(event, alreadyHeld, otherHeld) {
          const button = event.target && typeof event.target.closest === 'function'
            ? event.target.closest('[data-response]') : null;
          if (!button || !controls.contains(button)) return;
          if (typeof event.preventDefault === 'function') event.preventDefault();
          if (done || stage !== 'response' || alreadyHeld || otherHeld) return;
          if (event.pointerType !== 'touch' &&
              !(source.session_kind === 'pilot' && event.pointerType === 'mouse')) return;
          if (event.button !== undefined && event.button !== 0) return;
          const rt = clock.now() - stimulusStarted;
          if (rt < 0 || rt > deadlineMs) return;
          row.response = button.dataset.response;
          row.correct = row.response === source.correct_response;
          row.rt_ms = rounded(rt);
          afterResponse();
        },
        released() {
          if (waitingForRelease && heldPointers.size === 0) beginFixation();
        }
      };

      bindPointerTracker(document, window);
      active = inputHandlers;
      document.addEventListener('visibilitychange', visibilityChanged);
      window.addEventListener('blur', lostFocus);
      window.addEventListener('resize', resized);
      window.addEventListener('orientationchange', orientationChanged);
      window.addEventListener('flanker-interrupt', externalInterrupt);
      if (document.hidden || document.visibilityState === 'hidden') {
        interrupt('visibility_hidden');
      } else if (enforcePortrait && initialWidth > initialHeight) {
        interrupt('orientation_landscape');
      } else if (heldPointers.size) {
        waitingForRelease = true;
        hint.hidden = false;
      } else {
        beginFixation();
      }
    }
  }

  return FlankerTrial;
});
