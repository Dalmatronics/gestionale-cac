import { t as fileDellaScena } from "./src-8EwZr8RC.js";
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
export { catalogoDaRighe, fileDellaScena, riepilogo };
