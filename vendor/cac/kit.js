import { t as fileDellaScena } from "./src-8EwZr8RC.js";
//#region ../regole/src/testo.ts
/** Lettere Unicode, separate da un solo spazio, apostrofo o trattino. */
var AMMESSO = /^[\p{L}]+([ '\-][\p{L}]+)*$/u;
/**
* 1. NFC; 2. spazi iniziali e finali tolti, spazi multipli ridotti a uno
* (anche tabulazioni, a capo e spazi non separabili incollati da altrove);
* 3. apostrofo tipografico ’ normalizzato a '. Maiuscole invariate.
*/
function normalizzaTesto(testo) {
	return testo.normalize("NFC").trim().replace(/\s+/gu, " ").replace(/’/g, "'");
}
/** Lunghezza in caratteri, spazi compresi: dopo NFC una "è" conta 1. */
function lunghezzaTesto(testoNormalizzato) {
	return [...testoNormalizzato].length;
}
function controllaTesto(testo, maxCaratteri) {
	const t = normalizzaTesto(testo);
	if (t === "") return {
		testo: t,
		errore: { codice: "testo_vuoto" }
	};
	if (!AMMESSO.test(t)) return {
		testo: t,
		errore: { codice: "testo_caratteri" }
	};
	const n = lunghezzaTesto(t);
	if (n > maxCaratteri) return {
		testo: t,
		errore: {
			codice: "testo_lungo",
			massimo: maxCaratteri,
			lunghezza: n
		}
	};
	return {
		testo: t,
		errore: null
	};
}
/** Messaggio per il cliente; `etichetta` è il nome dell'opzione (es. "Ricamo"). */
function messaggioTesto(e, etichetta) {
	switch (e.codice) {
		case "testo_vuoto": return `${etichetta}: scrivi il testo da ricamare.`;
		case "testo_caratteri": return `${etichetta}: sono ammesse solo lettere, separate da un solo spazio, apostrofo o trattino.`;
		case "testo_lungo": return `${etichetta}: al massimo ${e.massimo} caratteri, spazi compresi (ora sono ${e.lunghezza}).`;
	}
}
//#endregion
//#region ../regole/src/collaudo.ts
/** Voce propria di un record: "__proto__" o "constructor" non sono codici del catalogo. */
function voce(r, k) {
	return Object.hasOwn(r, k) ? r[k] : void 0;
}
function ePiano(x) {
	return typeof x === "object" && x !== null && !Array.isArray(x);
}
/** Chiave della compatibilità (modello, opzione, materiale). */
function chiave(modello, opzione, materiale) {
	return `${modello}\u0000${opzione}\u0000${materiale}`;
}
var indici = /* @__PURE__ */ new WeakMap();
function compatibili(catalogo) {
	let s = indici.get(catalogo.compatibilita);
	if (!s) {
		s = new Set(catalogo.compatibilita.map((c) => chiave(c.modello, c.opzione, c.materiale)));
		indici.set(catalogo.compatibilita, s);
	}
	return s;
}
/**
* Materiali che si possono scegliere per un'opzione `materiale`, o per un
* campo di un'opzione `testo` (es. 'filo'): ammessi, della famiglia giusta e
* disponibili (con `gestionale`, anche esauriti), in ordine.
*/
function materialiSceglibili(catalogo, modello, opzione, campo, opzioni = {}) {
	const o = voce(catalogo.modelli, modello)?.opzioni.find((x) => x.id === opzione);
	if (!o) return [];
	const famiglia = o.tipo === "materiale" ? o.famiglia : campo !== void 0 ? voce(o.materiali, campo) : void 0;
	if (famiglia === void 0) return [];
	const ammessi = compatibili(catalogo);
	return Object.values(catalogo.materiali).filter((m) => m.famiglia === famiglia && (m.disponibile || opzioni.gestionale) && ammessi.has(chiave(modello, opzione, m.codice))).sort((a, b) => a.ordinamento - b.ordinamento || a.codice.localeCompare(b.codice));
}
/**
* Collauda una configurazione ricevuta dall'esterno (in crea-checkout arriva
* dal browser: non se ne dà per scontata nemmeno la forma).
*/
function collauda(ricevuta, catalogo, opzioniCollaudo = {}) {
	const errori = [];
	const errore = (codice, opzione, messaggio) => errori.push({
		codice,
		opzione,
		messaggio
	});
	if (!ePiano(ricevuta) || typeof ricevuta.modello !== "string" || typeof ricevuta.versione_scena !== "number" || !ePiano(ricevuta.scelte)) {
		errore("valore_non_valido", null, "Configurazione non valida.");
		return {
			ok: false,
			errori
		};
	}
	const cfg = ricevuta;
	const modello = voce(catalogo.modelli, cfg.modello);
	if (!modello) {
		errore("modello_inesistente", null, "Questo prodotto non esiste.");
		return {
			ok: false,
			errori
		};
	}
	if (!modello.attivo && !opzioniCollaudo.gestionale) errore("modello_non_attivo", null, "Questo prodotto non è in vendita al momento.");
	if (cfg.versione_scena !== modello.versione_scena) errore("versione_scena", null, "Il prodotto è stato aggiornato: ricarica la pagina e ripeti la configurazione.");
	const opzioni = new Map(modello.opzioni.map((o) => [o.id, o]));
	for (const id of Object.keys(cfg.scelte)) if (!opzioni.has(id)) errore("opzione_sconosciuta", id, `La scelta "${id}" non è prevista per questo prodotto.`);
	const scelte = {};
	for (const o of modello.opzioni) {
		const valore = voce(cfg.scelte, o.id);
		if (valore === void 0) {
			if (o.obbligatoria) errore("opzione_mancante", o.id, `Manca una scelta: ${o.etichetta}.`);
			continue;
		}
		const normalizzato = controllaOpzione(o, valore, modello, catalogo, errore, opzioniCollaudo);
		if (normalizzato !== void 0) scelte[o.id] = normalizzato;
	}
	if (errori.length > 0) return {
		ok: false,
		errori
	};
	return {
		ok: true,
		configurazione: {
			modello: cfg.modello,
			versione_scena: cfg.versione_scena,
			scelte
		}
	};
}
/** Controlla un valore; restituisce il valore normalizzato, o undefined se non è valido. */
function controllaOpzione(o, valore, modello, catalogo, errore, opzioniCollaudo) {
	const controllaCodice = (codice, famiglia) => {
		if (typeof codice !== "string") {
			errore("valore_non_valido", o.id, `${o.etichetta}: scelta non valida.`);
			return false;
		}
		const m = voce(catalogo.materiali, codice);
		if (!m) {
			errore("materiale_inesistente", o.id, `${o.etichetta}: il materiale scelto non esiste.`);
			return false;
		}
		if (m.famiglia !== famiglia || !compatibili(catalogo).has(chiave(modello.codice, o.id, codice))) {
			errore("materiale_non_ammesso", o.id, `${o.etichetta}: ${m.nome} non è disponibile per questo prodotto.`);
			return false;
		}
		if (!m.disponibile && !opzioniCollaudo.gestionale) {
			errore("materiale_esaurito", o.id, `${o.etichetta}: ${m.nome} è esaurito.`);
			return false;
		}
		return true;
	};
	switch (o.tipo) {
		case "materiale": return controllaCodice(valore, o.famiglia) ? valore : void 0;
		case "testo": {
			if (!ePiano(valore) || typeof valore.testo !== "string") {
				errore("valore_non_valido", o.id, `${o.etichetta}: scelta non valida.`);
				return;
			}
			const campi = Object.keys(o.materiali);
			if (Object.keys(valore).filter((k) => k !== "testo" && !campi.includes(k)).length > 0) {
				errore("valore_non_valido", o.id, `${o.etichetta}: scelta non valida.`);
				return;
			}
			let valido = true;
			const codici = {};
			for (const campo of campi) {
				const codice = voce(valore, campo);
				if (codice === void 0) {
					errore("valore_non_valido", o.id, `${o.etichetta}: manca la scelta "${campo}".`);
					valido = false;
				} else if (!controllaCodice(codice, o.materiali[campo])) valido = false;
				else codici[campo] = codice;
			}
			const t = controllaTesto(valore.testo, o.max_caratteri);
			if (t.errore) {
				errore(t.errore.codice, o.id, messaggioTesto(t.errore, o.etichetta));
				valido = false;
			}
			if (!valido) return void 0;
			return {
				...codici,
				testo: t.testo
			};
		}
	}
}
//#endregion
//#region ../regole/src/catalogo.ts
var testo = (v) => {
	if (typeof v !== "string") throw new Error(`Catalogo: atteso un testo, trovato ${String(v)}`);
	return v;
};
var testoONull = (v) => v === null || v === void 0 ? null : testo(v);
var numero = (v) => {
	const n = typeof v === "string" ? Number(v) : v;
	if (typeof n !== "number" || !Number.isFinite(n)) throw new Error(`Catalogo: atteso un numero, trovato ${String(v)}`);
	return n;
};
function materiale(r) {
	const comune = {
		codice: testo(r.codice),
		famiglia: testo(r.famiglia),
		nome: testo(r.nome),
		disponibile: r.disponibile !== false,
		sovrapprezzo_cent: numero(r.sovrapprezzo_cent ?? 0),
		ordinamento: numero(r.ordinamento ?? 0)
	};
	switch (r.categoria) {
		case "tessuto": return r.aspetto === "tinta" ? {
			...comune,
			categoria: "tessuto",
			aspetto: "tinta",
			colore_hex: testo(r.colore_hex)
		} : {
			...comune,
			categoria: "tessuto",
			aspetto: "fantasia",
			immagine_path: testo(r.immagine_path),
			ripetizione_l_cm: numero(r.ripetizione_l_cm),
			ripetizione_h_cm: numero(r.ripetizione_h_cm)
		};
		case "accessorio": return {
			...comune,
			categoria: "accessorio",
			resa: r.resa === "metallo" ? "metallo" : "plastica",
			colore_hex: testoONull(r.colore_hex)
		};
		case "filo": return {
			...comune,
			categoria: "filo",
			colore_hex: testo(r.colore_hex)
		};
		case "carattere": return {
			...comune,
			categoria: "carattere",
			font_web: testo(r.font_web),
			font_macchina: testoONull(r.font_macchina),
			font_cap_em: numero(r.font_cap_em)
		};
		default: throw new Error(`Catalogo: categoria sconosciuta ${String(r.categoria)}`);
	}
}
function catalogoDaRighe(r) {
	const materiali = {};
	for (const riga of r.materiali) {
		const m = materiale(riga);
		materiali[m.codice] = m;
	}
	const campi = /* @__PURE__ */ new Map();
	for (const c of r.modello_opzione_campi) {
		const k = `${testo(c.modello_codice)}\u0000${testo(c.opzione_id)}`;
		const voce = campi.get(k) ?? {};
		voce[testo(c.campo)] = testo(c.famiglia);
		campi.set(k, voce);
	}
	const opzioni = /* @__PURE__ */ new Map();
	const ordinate = [...r.modello_opzioni].sort((a, b) => numero(a.ordinamento ?? 0) - numero(b.ordinamento ?? 0));
	for (const o of ordinate) {
		const modello = testo(o.modello_codice), id = testo(o.id);
		const comune = {
			id,
			obbligatoria: o.obbligatoria !== false,
			etichetta: testo(o.etichetta),
			gruppo: testoONull(o.gruppo),
			ordinamento: numero(o.ordinamento ?? 0),
			sovrapprezzo_cent: numero(o.sovrapprezzo_cent ?? 0)
		};
		const opzione = o.tipo === "testo" ? {
			...comune,
			tipo: "testo",
			max_caratteri: numero(o.max_caratteri),
			materiali: campi.get(`${modello}\u0000${id}`) ?? {}
		} : {
			...comune,
			tipo: "materiale",
			famiglia: testo(o.famiglia)
		};
		const elenco = opzioni.get(modello) ?? [];
		elenco.push(opzione);
		opzioni.set(modello, elenco);
	}
	const modelli = {};
	for (const m of r.modelli) {
		const codice = testo(m.codice);
		modelli[codice] = {
			codice,
			nome: testo(m.nome),
			prezzo_base_cent: numero(m.prezzo_base_cent),
			attivo: m.attivo === true,
			versione_scena: m.scena_versione === null || m.scena_versione === void 0 ? null : numero(m.scena_versione),
			opzioni: opzioni.get(codice) ?? []
		};
	}
	return {
		modelli,
		materiali,
		compatibilita: r.modello_materiali.map((c) => ({
			modello: testo(c.modello_codice),
			opzione: testo(c.opzione_id),
			materiale: testo(c.materiale_codice)
		}))
	};
}
//#endregion
//#region ../regole/src/riepilogo.ts
function riepilogo(cfg, catalogo) {
	const modello = catalogo.modelli[cfg.modello];
	if (!modello) throw new Error(`Modello sconosciuto: ${cfg.modello}`);
	const nome = (codice) => catalogo.materiali[codice]?.nome ?? codice;
	const voci = [];
	for (const o of modello.opzioni) {
		const scelta = cfg.scelte[o.id];
		if (scelta === void 0) continue;
		if (typeof scelta === "string") {
			voci.push({
				opzione: o.id,
				etichetta: o.etichetta,
				valore: nome(scelta)
			});
			continue;
		}
		const dettagli = Object.keys(o.tipo === "testo" ? o.materiali : {}).filter((campo) => scelta[campo] !== void 0).map((campo) => {
			const m = catalogo.materiali[scelta[campo]];
			return m?.categoria === "filo" ? `filo ${m.nome}` : nome(scelta[campo]);
		});
		voci.push({
			opzione: o.id,
			etichetta: o.etichetta,
			valore: [`“${scelta.testo}”`, ...dettagli].join(" · ")
		});
	}
	return voci;
}
//#endregion
//#region ../regole/src/scene.ts
function scegliScena(scene, configurazione) {
	const presenti = new Set(Object.keys(configurazione.scelte).filter((k) => configurazione.scelte[k] !== void 0));
	let scelta = null;
	for (const s of scene) {
		const p = s.presuppone ?? [];
		if (!p.every((o) => presenti.has(o))) continue;
		if (scelta === null || p.length > (scelta.presuppone ?? []).length) scelta = s;
	}
	return scelta;
}
//#endregion
export { catalogoDaRighe, collauda, controllaTesto, fileDellaScena, materialiSceglibili, messaggioTesto, riepilogo, scegliScena };
