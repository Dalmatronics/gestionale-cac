import { n as render, r as fontCss } from "./src-8EwZr8RC.js";
//#region ../renderer/src/worker.ts
var ambito = self;
async function decodifica(url) {
	const risposta = await fetch(url);
	if (!risposta.ok) throw new Error(`${url}: ${risposta.status}`);
	const bmp = await createImageBitmap(await risposta.blob());
	const c = new OffscreenCanvas(bmp.width, bmp.height);
	const x = c.getContext("2d", { willReadFrequently: true });
	if (!x) throw new Error("Canvas 2D non disponibile");
	x.drawImage(bmp, 0, 0);
	bmp.close();
	return x.getImageData(0, 0, c.width, c.height);
}
async function decodificaTutte(urls) {
	const voci = await Promise.all(Object.entries(urls).map(async ([k, u]) => [k, await decodifica(u)]));
	return Object.fromEntries(voci);
}
var stato = null;
async function caricaFontUsati(cfg, materiali) {
	for (const scelta of Object.values(cfg.scelte)) {
		if (typeof scelta === "string") continue;
		for (const codice of Object.values(scelta)) {
			const m = materiali[codice];
			if (m?.categoria !== "carattere") continue;
			const descrittore = fontCss(m, 80);
			await ambito.fonts.load(descrittore);
			if (!ambito.fonts.check(descrittore)) throw new Error(`Font non caricato: ${m.font_web}`);
		}
	}
}
ambito.onmessage = async (e) => {
	const msg = e.data;
	try {
		if (msg.tipo === "carica") {
			for (const f of msg.font) {
				const d = {
					style: f.stile,
					weight: f.peso
				};
				if (f.unicodeRange) d.unicodeRange = f.unicodeRange;
				ambito.fonts.add(new FontFace(f.famiglia, `url(${JSON.stringify(f.url)})`, d));
			}
			const [scena, fantasie] = await Promise.all([decodificaTutte(msg.urlScena), decodificaTutte(msg.urlFantasie)]);
			stato = {
				scena: msg.scena,
				risorse: {
					scena,
					fantasie
				},
				materiali: msg.materiali
			};
			ambito.postMessage({ tipo: "pronto" });
		} else {
			if (!stato) throw new Error("Scena non caricata");
			await caricaFontUsati(msg.configurazione, stato.materiali);
			const immagine = render(stato.scena, stato.risorse, stato.materiali, msg.configurazione);
			ambito.postMessage({
				tipo: "immagine",
				id: msg.id,
				immagine
			}, [immagine.data.buffer]);
		}
	} catch (err) {
		ambito.postMessage({
			tipo: "errore",
			id: msg.tipo === "render" ? msg.id : null,
			messaggio: String(err)
		});
	}
};
//#endregion
