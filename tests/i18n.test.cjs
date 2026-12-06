'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const i18n = require('../site/js/i18n.js');

const variablesOf = value => [...value.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)]
  .map(match => match[1]).sort();

test('all three requested locales have the same complete, nonempty key set', () => {
  assert.deepEqual(i18n.supportedLocales, ['pt-BR', 'fr', 'en']);
  const expected = Object.keys(i18n.languages['pt-BR']).sort();
  assert.ok(expected.length > 100, 'covers the whole participant journey');
  for (const locale of i18n.supportedLocales) {
    assert.deepEqual(Object.keys(i18n.languages[locale]).sort(), expected, locale);
    for (const [key, value] of Object.entries(i18n.languages[locale])) {
      assert.equal(typeof value, 'string', locale + ':' + key);
      assert.ok(value.trim().length > 0, locale + ':' + key);
      assert.ok(!/<\/?[a-z][^>]*>/i.test(value), 'plain text: ' + locale + ':' + key);
      assert.deepEqual(variablesOf(value), variablesOf(i18n.languages['pt-BR'][key]),
        'matching variables: ' + locale + ':' + key);
    }
  }
});

test('interpolation renders progress and researcher-supplied privacy values', () => {
  assert.equal(i18n.t('pt-BR', 'blockLabel', { current: 2, total: 4 }), 'Bloco 2 de 4');
  assert.equal(i18n.t('fr', 'participantCode', { id: 'random-123' }),
    'Code de participation : random-123');
  assert.equal(i18n.t('en', 'privacyContact', { contact: 'supplied by researcher' }),
    'Contact: supplied by researcher');
  assert.equal(i18n.t('en', 'manualDelivery', { channel: '$& <private>' }),
    'Send the files through the private channel provided by the person who invited you: $& <private>.');
});

test('all strings can render when their declared variables are supplied', () => {
  for (const locale of i18n.supportedLocales) {
    for (const [key, value] of Object.entries(i18n.languages[locale])) {
      const variables = Object.fromEntries(variablesOf(value).map(name => [name, 'VALUE']));
      assert.ok(!/\{[A-Za-z]/.test(i18n.t(locale, key, variables)), locale + ':' + key);
    }
  }
});

test('missing keys and missing interpolation values fail explicitly', () => {
  assert.throws(() => i18n.t('en', 'missingKey'), /Unknown translation key/);
  assert.throws(() => i18n.t('fr', 'blockLabel', { current: 1 }), /Missing translation variable: total/);
  assert.throws(() => i18n.t('en', 'toString'), /Unknown translation key/);
  for (const locale of ['unsupported', 'toString', '__proto__']) {
    assert.equal(i18n.t(locale, 'begin'), 'Começar');
  }
});

test('the browser build exposes the same API without a module loader', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../site/js/i18n.js'), 'utf8'), context);
  assert.equal(context.FlankerI18n.t('en', 'begin'), 'Begin');
  assert.ok(Object.isFrozen(context.FlankerI18n.languages.en));
});

test('welcome and instructions do not disclose the directional hypothesis', () => {
  const preTaskKeys = ['welcomeBody', 'instructionsIntro', 'keyboardInstructions', 'touchInstructions',
    'speedInstruction', 'practiceCompleteBody', 'experimentIntroBody'];
  for (const locale of i18n.supportedLocales) {
    for (const key of preTaskKeys) {
      assert.ok(!/incompat|incongr|hypoth|hipótes|diffic|difícil|harder/i.test(i18n.languages[locale][key]),
        locale + ':' + key);
    }
  }
});
