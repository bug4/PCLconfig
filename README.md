# Prodclas — Configurator atelier (Blat + Lavoar)

Două configuratoare într-o singură aplicație, cu un comutator sus (Blat / Lavoar).
Stack: Vite + React + Tailwind v4 + lucide-react.

## Rulare locală

```bash
npm install
npm run dev
```
Se deschide pe http://localhost:5173

## Build pentru online (deploy)

```bash
npm run build
```
Rezultatul e în folderul `dist/`. E un site static — îl poți pune pe orice hosting:

### Varianta cea mai simplă — Netlify (drag & drop)
1. `npm run build`
2. Intri pe https://app.netlify.com/drop
3. Tragi folderul `dist/` în pagină → primești instant un domeniu (ex. `ceva.netlify.app`).
4. La Domain settings poți lega domeniul tău propriu.

### Vercel
1. Pui proiectul pe GitHub.
2. Pe https://vercel.com → New Project → importi repo-ul.
3. Framework: Vite. Build command: `npm run build`. Output: `dist`. Deploy.

### Pe propriul server / cPanel
Urci conținutul din `dist/` în folderul public (ex. `public_html`). Gata.

## Structură

```
src/
  App.jsx                 -> comutatorul Blat / Lavoar
  BlatConfigurator.jsx    -> configuratorul de blat
  LavuarConfigurator.jsx  -> configuratorul de lavoar
  main.jsx, index.css
```

PDF-ul folosește jsPDF încărcat de pe CDN (cdnjs) în momentul exportului — deci ai nevoie de internet la generarea fișei. Dacă vrei să meargă 100% offline, îmi spui și îl trecem pe pachet local.
