const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../site/js/transport.js');
test('only deployed Google Apps Script endpoints are accepted', () => {
  assert.equal(T.validEndpoint('https://script.google.com/macros/s/ABC_123-xy/exec'), true);
  for (const url of ['http://script.google.com/macros/s/x/exec','https://evil.example/exec','https://script.google.com/macros/s/x/dev','https://script.google.com/macros/s/x/exec?name=Alice','https://user:password@script.google.com/macros/s/x/exec','']) assert.equal(T.validEndpoint(url), false);
});
test('receipt requires a Google origin and matching unpredictable nonce and submission', () => {
  const event = {origin:'https://n-abc-0lu-script.googleusercontent.com',data:{source:'flanker-receipt',nonce:'nonce',id:'id',ok:true}};
  assert.equal(T.acceptsReceipt(event,'nonce','id'), true);
  assert.equal(T.acceptsReceipt({...event,origin:'https://evil.example'},'nonce','id'), false);
  assert.equal(T.acceptsReceipt(event,'different','id'), false);
  assert.equal(T.acceptsReceipt(event,'nonce','different'), false);
  assert.equal(T.acceptsReceipt({...event,data:{...event.data,ok:'true'}},'nonce','id'), false);
  assert.equal(T.isReceiptOrigin('https://script.google.com.evil.example'),false);
});
