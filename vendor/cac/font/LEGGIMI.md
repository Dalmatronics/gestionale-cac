# Font dello shop

Copie dei font Google usati dallo shop e dai caratteri del ricamo (Dancing
Script, Fredoka, Playfair Display, Forum, Figtree), identiche a quelle di
`packages/renderer/test/font/`, scaricate il 2026-10-10. Le regole
`@font-face` sono in `src/styles/font.css`.

Sono servite dal sito invece che da Google Fonts: il ricamo viene disegnato
con gli stessi file usati dai test di regressione, e il browser del cliente
non contatta i server di Google.

Tutti i font sono distribuiti con licenza SIL Open Font License 1.1
(https://openfontlicense.org).

## Caratteri dello stile (21 novembre 2026)

Fraunces (titoli) e Nunito (testo), scelti nella guida di stile
(`docs/stile/GUIDA-STILE.md`, 3). Font variabili: un file per stile e
alfabeto copre tutti i pesi. Solo alfabeti latino e latino esteso, scaricati
da Google Fonts il 2026-11-21; regole in `src/styles/font-stile.css`.
Parisienne, indicata dalla guida solo per simulare il ricamo nei mockup, non
serve: l'anteprima usa i caratteri del ricamo del catalogo. Licenza SIL Open
Font License 1.1.
