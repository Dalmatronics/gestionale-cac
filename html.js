// Funzioni condivise per costruire HTML in sicurezza.
// esc() va usata per ogni dato inserito in un template HTML (innerHTML):
// con l'e-commerce, nomi e indirizzi dei clienti arrivano dall'esterno e un
// testo come "<img onerror=...>" verrebbe altrimenti eseguito come codice.

function esc(valore) {
  return String(valore ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
