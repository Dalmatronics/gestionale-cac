//#region ../renderer/src/mappatura.ts
function calcolaUV(m, area) {
	if (m.cuciture.length !== 1 || m.cuciture[0].v_cm !== 0) throw new Error("Mappatura: è supportata una sola cucitura, a v = 0");
	const [X0, Y0, X1, Y1] = area, BW = X1 - X0, BH = Y1 - Y0;
	const H = m.matrice, c = m.cuciture[0].correzione;
	const lut = c.valori, st = c.passo_cm, HJ = c.peso_nullo_a_v_cm, n = lut.length;
	const H0 = H[0], H1 = H[1], H2 = H[2], H3 = H[3], H4 = H[4], H5 = H[5], H6 = H[6], H7 = H[7], H8 = H[8];
	const U = new Float32Array(BW * BH), V = new Float32Array(BW * BH);
	for (let j = 0; j < BH; j++) {
		const y = Y0 + j - .5;
		for (let i = 0; i < BW; i++) {
			const x = X0 + i - .5;
			const d = H6 * x + H7 * y + H8;
			const u = (H0 * x + H1 * y + H2) / d, v0 = (H3 * x + H4 * y + H5) / d;
			let f = u / st;
			if (f < 0) f = 0;
			if (f > n - 1.001) f = n - 1.001;
			const k = f | 0, dv = lut[k] + (lut[k + 1] - lut[k]) * (f - k);
			let w = 1 - v0 / HJ;
			if (w > 1) w = 1;
			if (w < 0) w = 0;
			U[j * BW + i] = u;
			V[j * BW + i] = v0 - dv * w;
		}
	}
	return {
		U,
		V
	};
}
//#endregion
//#region ../renderer/src/accessorio.ts
/** Coordinate nel sistema in cui l'ellisse diventa un cerchio, e distanza dal centro. */
function locale(f, x, y) {
	const q = f.rapporto_assi || 1, a = (f.angolo_gradi || 0) * Math.PI / 180;
	const dx = x - f.centro_px[0], dy = y - f.centro_px[1];
	const lx = dx * Math.cos(a) + dy * Math.sin(a), ly = (-dx * Math.sin(a) + dy * Math.cos(a)) / q;
	return [
		lx,
		ly,
		Math.hypot(lx, ly)
	];
}
function bottonePlastica(f, x, y, col) {
	const r = f.semiasse_px, rm = f.semiasse_maschera_px, [dx, dy, d] = locale(f, x, y);
	if (d >= r) return { shadow: .62 + .38 * Math.min(1, (d - r) / (rm - r)) };
	const nx = dx / r, ny = dy / r, rr = nx * nx + ny * ny;
	const nz = Math.sqrt(1 - rr) * .55 + .45, len = Math.hypot(nx * .8, ny * .8, nz);
	const ax = nx * .8 / len, ay = ny * .8 / len, az = nz / len;
	const lx = -.45, ly = -.55;
	const diff = Math.max(0, ax * lx + ay * ly + az * .7);
	const spec = Math.pow(Math.max(0, (ax * lx + ay * ly + az * 1.7) / Math.hypot(lx, ly, 1.7)), 28) * .3;
	let rim = rr > .8 ? .82 : 1;
	if (rr > .55 && rr < .66) rim = .92;
	const aa = Math.min(1, (r - d) * 1.5);
	const k = (.5 + .62 * diff) * rim;
	return {
		c: [
			col[0] * k + 255 * spec,
			col[1] * k + 255 * spec,
			col[2] * k + 255 * spec
		],
		a: aa
	};
}
function campiona(a, w, h, x, y) {
	if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return 0;
	const i = x | 0, j = y | 0, fx = x - i, fy = y - j, o = j * w + i;
	return (a[o] * (1 - fx) + a[o + 1] * fx) * (1 - fy) + (a[o + w] * (1 - fx) + a[o + w + 1] * fx) * fy;
}
function sfocaturaScatola(src, w, h, r) {
	const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1;
	for (let y = 0; y < h; y++) {
		let s = 0;
		for (let x = -r; x <= r; x++) s += src[y * w + Math.min(w - 1, Math.max(0, x))];
		for (let x = 0; x < w; x++) {
			tmp[y * w + x] = s / n;
			s += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)];
		}
	}
	for (let x = 0; x < w; x++) {
		let s = 0;
		for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
		for (let y = 0; y < h; y++) {
			out[y * w + x] = s / n;
			s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
		}
	}
	return out;
}
/** "700 'Dancing Script'" + 100 -> "700 100px 'Dancing Script'". */
function fontCss(c, px) {
	const i = c.font_web.indexOf("'");
	if (i < 0) throw new Error(`font_web senza nome di famiglia tra apici: ${c.font_web}`);
	return `${c.font_web.slice(0, i)}${px}px ${c.font_web.slice(i)}`;
}
function contesto2d(w, h) {
	const c = typeof document !== "undefined" ? document.createElement("canvas") : new OffscreenCanvas(w, h);
	c.width = w;
	c.height = h;
	const x = c.getContext("2d", { willReadFrequently: true });
	if (!x) throw new Error("Canvas 2D non disponibile");
	return x;
}
/** Il font del carattere deve essere già caricato da chi chiama il renderer. */
function telaRicamo(s, larghezzaCm, testo, carattere) {
	const text = testo.trim();
	if (!text) return null;
	const EU0 = 0, EV0 = s.fascia_v_cm[0];
	const EW = Math.round(larghezzaCm * 40), EH = Math.round((s.fascia_v_cm[1] - EV0) * 40);
	const x = contesto2d(EW, EH);
	const [uC, vC] = s.centro_cm;
	let size = "em_cm" in s.dimensione ? s.dimensione.em_cm * 40 : s.dimensione.maiuscole_cm / carattere.font_cap_em * 40;
	x.font = fontCss(carattere, size);
	const maxW = s.larghezza_max_cm * 40, mw = x.measureText(text).width;
	if (mw > maxW) {
		size *= maxW / mw;
		x.font = fontCss(carattere, size);
	}
	x.textAlign = "center";
	x.textBaseline = "middle";
	x.fillStyle = "#fff";
	x.fillText(text, (uC - EU0) * 40, (vC - EV0) * 40);
	const d = x.getImageData(0, 0, EW, EH).data;
	const EA = new Float32Array(EW * EH);
	for (let i = 0; i < EA.length; i++) EA[i] = d[i * 4 + 3] / 255;
	return {
		EA,
		EB: sfocaturaScatola(sfocaturaScatola(EA, EW, EH, 2), EW, EH, 2),
		EW,
		EH,
		EU0,
		EV0
	};
}
//#endregion
//#region ../renderer/src/index.ts
/** File dello scene pack usati dalla scena: quelli da scaricare. */
function fileDellaScena(scena) {
	const file = /* @__PURE__ */ new Set([scena.immagine.file]);
	for (const rif of Object.values(scena.maschere)) file.add(rif.split(":")[0]);
	for (const s of scena.strati) switch (s.effetto) {
		case "tessuto":
			for (const o of s.ombre) file.add(o.mappa);
			if (s.rilievo) file.add(s.rilievo);
			break;
		case "ricamo":
			file.add(s.ombre);
			file.add(s.rilievo);
			break;
		case "contorno": file.add(s.sfondo);
	}
	return [...file].sort();
}
var SCALA_OMBRE = 160;
var SCALA_RILIEVO = 128;
function rgb(hex) {
	const n = parseInt(hex.slice(1), 16);
	return [
		n >> 16 & 255,
		n >> 8 & 255,
		n & 255
	];
}
var cacheUV = /* @__PURE__ */ new WeakMap();
function campoUV(scena, nome) {
	let perScena = cacheUV.get(scena);
	if (!perScena) {
		perScena = /* @__PURE__ */ new Map();
		cacheUV.set(scena, perScena);
	}
	let uv = perScena.get(nome);
	if (!uv) {
		const m = scena.mappature[nome];
		if (!m) throw new Error(`Scena: mappatura inesistente "${nome}"`);
		uv = calcolaUV(m, scena.immagine.area);
		perScena.set(nome, uv);
	}
	return uv;
}
function materiale(materiali, codice) {
	const m = materiali[codice];
	if (!m) throw new Error(`Materiale sconosciuto: ${codice}`);
	return m;
}
/** Materiali collegati a un testo, cercati per categoria tra i codici della scelta. */
function materialiTesto(materiali, v) {
	let carattere = null, filo = null;
	for (const [campo, codice] of Object.entries(v)) {
		if (campo === "testo") continue;
		const m = materiale(materiali, codice);
		if (m.categoria === "carattere") carattere = m;
		else if (m.categoria === "filo") filo = rgb(m.colore_hex);
	}
	if (!carattere || !filo) throw new Error("Ricamo: servono un carattere e un filo");
	return {
		carattere,
		filo
	};
}
function prepara(scena, risorse, materiali, cfg) {
	const [X0, Y0, X1, Y1] = scena.immagine.area, BW = X1 - X0, BH = Y1 - Y0;
	const mappa = (nome) => {
		const img = risorse.scena[nome];
		if (!img) throw new Error(`Scene pack: manca ${nome}`);
		if (img.width !== BW || img.height !== BH) throw new Error(`Scene pack: ${nome} è ${img.width}×${img.height}, l'area è ${BW}×${BH}`);
		return img.data;
	};
	const canale = (nome) => {
		const rif = scena.maschere[nome];
		if (!rif) throw new Error(`Scena: maschera inesistente "${nome}"`);
		const [file, c] = rif.split(":");
		return {
			data: mappa(file),
			k: {
				R: 0,
				G: 1,
				B: 2
			}[c]
		};
	};
	const strati = scena.strati;
	const ultimo = strati[strati.length - 1];
	if (ultimo?.effetto !== "contorno" || strati.filter((s) => s.effetto === "contorno").length !== 1) throw new Error("Scena: serve un solo strato \"contorno\", in fondo");
	const spostamenti = /* @__PURE__ */ new Map();
	for (const s of strati) if (s.effetto === "ricamo" && s.sposta_cucitura && cfg.scelte[s.opzione] !== void 0) spostamenti.set(s.sposta_cucitura.id, s.sposta_cucitura);
	const passi = [];
	const indiciCucitura = /* @__PURE__ */ new Map();
	let tessutiFiniti = false;
	for (const s of strati) {
		if (s.effetto !== "tessuto") tessutiFiniti = true;
		else if (tessutiFiniti) throw new Error("Scena: gli strati \"tessuto\" devono precedere gli altri");
		switch (s.effetto) {
			case "tessuto":
				if (s.regione.maschera !== ultimo.maschera) throw new Error("Scena: regioni con maschera diversa da quella del prodotto non ancora supportate");
				passi.push(passoTessuto(s, scena, materiali, cfg, risorse.fantasie, mappa, indiciCucitura, spostamenti));
				break;
			case "ricamo": {
				const scelta = cfg.scelte[s.opzione];
				if (scelta === void 0) break;
				if (typeof scelta === "string") throw new Error(`Opzione "${s.opzione}": atteso un testo`);
				const { carattere, filo } = materialiTesto(materiali, scelta);
				const m = scena.mappature[s.mappatura];
				if (!m) throw new Error(`Scena: mappatura inesistente "${s.mappatura}"`);
				const tela = telaRicamo(s, m.larghezza_cm, scelta.testo, carattere);
				if (!tela) break;
				passi.push({
					effetto: "ricamo",
					uv: campoUV(scena, s.mappatura),
					tela,
					filo,
					ombre: mappa(s.ombre),
					rilievo: mappa(s.rilievo)
				});
				break;
			}
			case "accessorio": {
				const codice = cfg.scelte[s.opzione];
				if (codice === void 0) break;
				if (typeof codice !== "string") throw new Error(`Opzione "${s.opzione}": atteso un codice`);
				const m = materiale(materiali, codice);
				if (m.categoria !== "accessorio") throw new Error(`${codice} non è un accessorio`);
				if (m.resa === "plastica" && !m.colore_hex) throw new Error(`${codice}: la plastica richiede un colore`);
				passi.push({
					effetto: "accessorio",
					maschera: canale(s.maschera),
					forma: s.forma,
					metallo: m.resa === "metallo",
					colore: m.colore_hex ? rgb(m.colore_hex) : [
						0,
						0,
						0
					]
				});
				break;
			}
			case "fotografico":
			case "primo_piano": passi.push({
				effetto: s.effetto,
				maschera: canale(s.maschera)
			});
		}
	}
	return {
		X0,
		Y0,
		BW,
		BH,
		prodotto: canale(ultimo.maschera),
		sfondo: mappa(ultimo.sfondo),
		passi,
		numeroCuciture: indiciCucitura.size
	};
}
function passoTessuto(s, scena, materiali, cfg, fantasie, mappa, indiciCucitura, spostamenti) {
	const m = scena.mappature[s.mappatura];
	if (!m) throw new Error(`Scena: mappatura inesistente "${s.mappatura}"`);
	let cucitura = -1, primo = true, vCucitura = 0, ombraCucitura = false;
	const sopra = s.regione.lato === "sopra";
	if (s.regione.cucitura !== void 0) {
		const c = m.cuciture.find((c) => c.id === s.regione.cucitura);
		if (!c) throw new Error(`Scena: cucitura inesistente "${s.regione.cucitura}"`);
		if (indiciCucitura.has(c.id)) {
			cucitura = indiciCucitura.get(c.id);
			primo = false;
		} else {
			cucitura = indiciCucitura.size;
			indiciCucitura.set(c.id, cucitura);
		}
		vCucitura = c.v_cm;
		const sp = spostamenti.get(c.id);
		if (sp) {
			vCucitura = sp.a_v_cm;
			ombraCucitura = sp.ombra && sopra === sp.a_v_cm > c.v_cm;
		}
	}
	if (s.ombre.length === 0) throw new Error("Strato tessuto senza ombre");
	const ombre = s.ombre.map((o) => ({
		data: mappa(o.mappa),
		da: o.da_v_cm ?? -Infinity
	}));
	let aspetto = { tipo: "foto" };
	const codice = cfg.scelte[s.opzione];
	if (codice !== void 0) {
		if (typeof codice !== "string") throw new Error(`Opzione "${s.opzione}": atteso un codice`);
		const mat = materiale(materiali, codice);
		if (mat.categoria !== "tessuto") throw new Error(`${codice} non è un tessuto`);
		if (mat.aspetto === "tinta") aspetto = {
			tipo: "tinta",
			colore: rgb(mat.colore_hex)
		};
		else {
			const img = fantasie[mat.immagine_path];
			if (!img) throw new Error(`Fantasia non caricata: ${mat.immagine_path}`);
			aspetto = {
				tipo: "fantasia",
				img,
				pxPerCm: img.width / mat.ripetizione_l_cm,
				larghezzaCm: m.larghezza_cm
			};
		}
	}
	return {
		effetto: "tessuto",
		uv: campoUV(scena, s.mappatura),
		cucitura,
		primo,
		sopra,
		vCucitura,
		ombraCucitura,
		pxPerCm: m.px_per_cm,
		ombre,
		rilievo: s.rilievo ? mappa(s.rilievo) : null,
		esposizione: s.esposizione,
		aspetto
	};
}
function render(scena, risorse, materiali, configurazione) {
	const base = risorse.scena[scena.immagine.file];
	if (!base) throw new Error(`Scene pack: manca ${scena.immagine.file}`);
	const W = base.width;
	const { X0, Y0, BW, BH, prodotto, sfondo, passi, numeroCuciture } = prepara(scena, risorse, materiali, configurazione);
	const src = base.data, out = new Uint8ClampedArray(src);
	const coperture = new Float64Array(numeroCuciture);
	const m = prodotto.data, km = prodotto.k;
	for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
		const q = j * BW + i, q4 = q * 4;
		const a = m[q4 + km] / 255;
		if (a === 0) continue;
		const p4 = ((Y0 + j) * W + X0 + i) * 4;
		const br = src[p4], bg = src[p4 + 1], bb = src[p4 + 2];
		let r = 0, g = 0, b = 0;
		for (const p of passi) switch (p.effetto) {
			case "tessuto": {
				const v = p.uv.V[q];
				let c = 1;
				if (p.cucitura >= 0) {
					if (p.primo) {
						let cov = (p.sopra ? p.vCucitura - v : v - p.vCucitura) * p.pxPerCm + .5;
						cov = cov < 0 ? 0 : cov > 1 ? 1 : cov;
						coperture[p.cucitura] = cov;
						c = cov;
					} else c = 1 - coperture[p.cucitura];
				}
				if (!(c > 0)) break;
				let om = p.ombre[0];
				for (let k = 1; k < p.ombre.length; k++) if (v >= p.ombre[k].da) om = p.ombre[k];
				const S = om.data[q4] / SCALA_OMBRE;
				const asp = p.aspetto;
				if (asp.tipo === "tinta") {
					let k = S;
					if (p.rilievo) k = k * (p.rilievo[q4] / SCALA_RILIEVO);
					if (p.ombraCucitura) {
						const e = (v - p.vCucitura) * p.pxPerCm;
						k = k * (1 - .22 * Math.exp(-e * e / 1.6) + .06 * Math.exp(-(e + 2.2) * (e + 2.2) / 2.5));
					}
					k = k * p.esposizione;
					const col = asp.colore;
					r += col[0] * k * c;
					g += col[1] * k * c;
					b += col[2] * k * c;
				} else if (asp.tipo === "fantasia") {
					const u = p.uv.U[q], ppc = asp.pxPerCm, tw = asp.img.width, th = asp.img.height, td = asp.img.data;
					let tx = (u - asp.larghezzaCm / 2) * ppc + tw / 2, ty = v * ppc;
					tx = (tx % tw + tw) % tw;
					ty = (ty % th + th) % th;
					const ix = tx | 0, iy = ty | 0, fx = tx - ix, fy = ty - iy, ix1 = (ix + 1) % tw, iy1 = (iy + 1) % th;
					const o00 = (iy * tw + ix) * 4, o10 = (iy * tw + ix1) * 4, o01 = (iy1 * tw + ix) * 4, o11 = (iy1 * tw + ix1) * 4;
					const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
					const k = S * p.esposizione;
					const jr = (td[o00] * w00 + td[o10] * w10 + td[o01] * w01 + td[o11] * w11) * k;
					const jg = (td[o00 + 1] * w00 + td[o10 + 1] * w10 + td[o01 + 1] * w01 + td[o11 + 1] * w11) * k;
					const jb = (td[o00 + 2] * w00 + td[o10 + 2] * w10 + td[o01 + 2] * w01 + td[o11 + 2] * w11) * k;
					r += jr * c;
					g += jg * c;
					b += jb * c;
				} else {
					r += br * c;
					g += bg * c;
					b += bb * c;
				}
				break;
			}
			case "ricamo": {
				const t = p.tela, u = p.uv.U[q], v = p.uv.V[q];
				const ex = (u - t.EU0) * 40, ey = (v - t.EV0) * 40;
				if (ex >= 0 && ey >= 0 && ex < t.EW && ey < t.EH) {
					const sa = campiona(t.EB, t.EW, t.EH, ex - 1.4, ey - 1.8);
					const ea = campiona(t.EA, t.EW, t.EH, ex, ey);
					if (sa > .002) {
						const f = 1 - .38 * sa * (1 - ea);
						r *= f;
						g *= f;
						b *= f;
					}
					if (ea > .002) {
						const S = p.ombre[q4] / SCALA_OMBRE, D = p.rilievo[q4] / SCALA_RILIEVO;
						const em = campiona(t.EB, t.EW, t.EH, ex - 1.2, ey - 1.2) - campiona(t.EB, t.EW, t.EH, ex + 1.2, ey + 1.2);
						const stitch = .94 + .09 * Math.sin((u * .7071 + v * .7071) * 2 * Math.PI * 9);
						const k = S * (.9 + .1 * Math.pow(D, .4)) * (1 + .9 * em) * stitch * 1.04;
						const tc = p.filo;
						r = r * (1 - ea) + tc[0] * k * ea;
						g = g * (1 - ea) + tc[1] * k * ea;
						b = b * (1 - ea) + tc[2] * k * ea;
					}
				}
				break;
			}
			case "fotografico":
			case "primo_piano": {
				const tr = p.maschera.data[q4 + p.maschera.k] / 255;
				if (tr > 0) {
					r = r * (1 - tr) + br * tr;
					g = g * (1 - tr) + bg * tr;
					b = b * (1 - tr) + bb * tr;
				}
				break;
			}
			case "accessorio": {
				const bt = p.maschera.data[q4 + p.maschera.k] / 255;
				if (!(bt > 0)) break;
				let pr = br, pg = bg, pb = bb;
				const x = X0 + i + .5, y = Y0 + j + .5;
				if (p.metallo) {
					const rm = p.forma.semiasse_maschera_px, rmet = p.forma.semiasse_metallo_px, d = locale(p.forma, x, y)[2];
					if (d > rmet) {
						const t = Math.min(1, (d - rmet) / 2), f = .8 + .2 * Math.min(1, (d - rmet) / (rm - rmet));
						pr = br * (1 - t) + r * f * t;
						pg = bg * (1 - t) + g * f * t;
						pb = bb * (1 - t) + b * f * t;
					}
				} else {
					const pc = bottonePlastica(p.forma, x, y, p.colore);
					const f = "shadow" in pc ? pc.shadow : .62;
					pr = r * f;
					pg = g * f;
					pb = b * f;
					if ("c" in pc) {
						pr = pc.c[0] * pc.a + pr * (1 - pc.a);
						pg = pc.c[1] * pc.a + pg * (1 - pc.a);
						pb = pc.c[2] * pc.a + pb * (1 - pc.a);
					}
				}
				r = r * (1 - bt) + pr * bt;
				g = g * (1 - bt) + pg * bt;
				b = b * (1 - bt) + pb * bt;
				break;
			}
		}
		if (a < 1) {
			out[p4] = sfondo[q4] * (1 - a) + r * a;
			out[p4 + 1] = sfondo[q4 + 1] * (1 - a) + g * a;
			out[p4 + 2] = sfondo[q4 + 2] * (1 - a) + b * a;
		} else {
			out[p4] = r;
			out[p4 + 1] = g;
			out[p4 + 2] = b;
		}
	}
	return {
		width: W,
		height: base.height,
		data: out
	};
}
//#endregion
export { render as n, fontCss as r, fileDellaScena as t };
