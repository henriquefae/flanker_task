/* Public study configuration. Never put spreadsheet IDs, tokens or passwords here. */
window.FLANKER_CONFIG = Object.freeze({
  researcher: 'Henrique Galizzi Faé',
  contact: 'henrique.fae@polytechnique.edu',
  // Public write-only receiver. Private spreadsheet IDs stay in Apps Script.
  endpoint: 'https://script.google.com/macros/s/AKfycbzqJFlC7MbPhHNIkAgKhOD2my6WJqW3rjXn4MYhcJTwX5H4f_SpDce-wVKSK3XtB8Tm/exec',
  // Keep both false until the smartphone pilot and server receipt check succeed.
  collectionOpen: false,
  protocolFinalized: false,
  finalProtocolVersion: 'flanker-touch-1.0',
  defaultLanguage: 'pt-BR'
});
