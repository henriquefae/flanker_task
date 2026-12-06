/* POST through an iframe; a load event is never treated as proof of receipt. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlankerTransport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function isReceiptOrigin(origin) {
    try {
      const url = new URL(origin);
      return url.protocol === 'https:' && (url.hostname === 'script.google.com' ||
        /^(?:script|[a-z0-9-]+-script)\.googleusercontent\.com$/.test(url.hostname));
    } catch { return false; }
  }
  function validEndpoint(endpoint) {
    try {
      const url = new URL(endpoint);
      return url.origin === 'https://script.google.com' && !url.username && !url.password &&
        /^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname) && !url.search && !url.hash;
    } catch { return false; }
  }
  function acceptsReceipt(event, nonce, id) {
    const data = event && event.data;
    return isReceiptOrigin(event.origin) && data && data.source === 'flanker-receipt' &&
      data.nonce === nonce && data.id === id && typeof data.ok === 'boolean';
  }
  function sanitizeFeedback(value) {
    if (!value || value.version !== 'feedback-1.1' || typeof value.prepared_at !== 'string' ||
        value.prepared_at.length > 64 || !Number.isFinite(Date.parse(value.prepared_at))) throw new Error('feedback_unavailable');
    const raw = value.score;
    const countKeys = ['total', 'correct', 'errors', 'omissions', 'anticipations', 'interruptions', 'interrupted_omissions', 'valid_rt_count'];
    if (!raw || countKeys.some(key => !Number.isInteger(raw[key]) || raw[key] < 0 || raw[key] > 96) ||
        raw.total !== 96 || raw.correct + raw.errors + raw.anticipations + raw.interruptions - raw.interrupted_omissions !== 96 ||
        raw.omissions > raw.errors || raw.interrupted_omissions > Math.min(raw.omissions,raw.interruptions) ||
        raw.valid_rt_count !== raw.correct || !Number.isFinite(raw.accuracy_pct) ||
        Math.abs(raw.accuracy_pct - 100 * raw.correct / 96) > .011 ||
        (raw.correct === 0 ? raw.mean_rt_ms !== null :
          !Number.isInteger(raw.mean_rt_ms) || raw.mean_rt_ms < 200 || raw.mean_rt_ms > 1500)) throw new Error('feedback_unavailable');
    const score = Object.fromEntries([...countKeys, 'accuracy_pct', 'mean_rt_ms'].map(key => [key, raw[key]]));
    function ranking(rawRank) {
      if (!rawRank || !['ready', 'no_reference', 'ineligible', 'pilot'].includes(rawRank.status)) throw new Error('feedback_unavailable');
      if (rawRank.status === 'ready') {
        if (![rawRank.percentile, rawRank.tie_pct].every(n => Number.isFinite(n) && n >= 0 && n <= 100) ||
            rawRank.percentile + rawRank.tie_pct > 100.02) throw new Error('feedback_unavailable');
      } else if (rawRank.percentile !== null || rawRank.tie_pct !== null) throw new Error('feedback_unavailable');
      return { status: rawRank.status, percentile: rawRank.percentile, tie_pct: rawRank.tie_pct };
    }
    return { version: value.version, prepared_at: value.prepared_at, score,
      accuracy: ranking(value.accuracy), speed: ranking(value.speed) };
  }
  function post(endpoint, payload, environment = {}) {
    const win = environment.window || window;
    const doc = environment.document || document;
    const cryptoSource = environment.crypto || win.crypto;
    if (!validEndpoint(endpoint)) return Promise.reject(new Error('endpoint_not_configured'));
    const nonce = cryptoSource.randomUUID();
    const id = payload.action === 'health' ? '' : payload.submission_id;
    const message = { ...payload, reply_nonce: nonce, reply_origin: win.location.origin };
    return new Promise((resolve, reject) => {
      const frame = doc.createElement('iframe');
      frame.name = `receipt_${nonce.replaceAll('-', '')}`;
      frame.hidden = true;
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('title', 'Study receipt');
      const form = doc.createElement('form');
      form.hidden = true;
      form.method = 'POST';
      form.action = endpoint;
      form.target = frame.name;
      form.acceptCharset = 'UTF-8';
      const field = doc.createElement('input');
      field.type = 'hidden';
      field.name = 'payload';
      field.value = JSON.stringify(message);
      form.appendChild(field);
      let timeout;
      function cleanup() {
        win.clearTimeout(timeout);
        win.removeEventListener('message', receive);
        form.remove(); frame.remove();
      }
      function receive(event) {
        if (!acceptsReceipt(event, nonce, id)) return;
        cleanup();
        const expectedCode = { health: 'READY', submit: 'SAVED', feedback: 'FEEDBACK' }[payload.action];
        if (event.data.ok && event.data.code === expectedCode) {
          try {
            resolve(payload.action === 'feedback' ? { ok: true, code: event.data.code,
              feedback: sanitizeFeedback(event.data.feedback) } : { ok: true, code: event.data.code });
          } catch { reject(new Error('feedback_unavailable')); }
        } else reject(new Error('server_rejected'));
      }
      win.addEventListener('message', receive);
      timeout = win.setTimeout(() => { cleanup(); reject(new Error('receipt_timeout')); }, environment.timeoutMs || 45000);
      doc.body.appendChild(frame);
      doc.body.appendChild(form);
      try { form.submit(); } catch { cleanup(); reject(new Error('post_failed')); }
    });
  }
  return Object.freeze({ post, validEndpoint, isReceiptOrigin, acceptsReceipt, sanitizeFeedback });
});
