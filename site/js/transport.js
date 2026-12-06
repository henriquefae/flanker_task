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
        const expectedCode = payload.action === 'health' ? 'READY' : 'SAVED';
        if (event.data.ok && event.data.code === expectedCode) resolve({ ok: true, code: event.data.code });
        else reject(new Error('server_rejected'));
      }
      win.addEventListener('message', receive);
      timeout = win.setTimeout(() => { cleanup(); reject(new Error('receipt_timeout')); }, environment.timeoutMs || 45000);
      doc.body.appendChild(frame);
      doc.body.appendChild(form);
      try { form.submit(); } catch { cleanup(); reject(new Error('post_failed')); }
    });
  }
  return Object.freeze({ post, validEndpoint, isReceiptOrigin, acceptsReceipt });
});
