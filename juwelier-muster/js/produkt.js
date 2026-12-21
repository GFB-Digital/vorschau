// produkt.js – Produkt-Bühne der Kategorie-Seiten (Plan, Nachtrag 7)
//
// Folie 1 = 3D-Beispielstück (vitrine.js), danach Fotos (vorerst Platzhalter „Foto folgt“).
// Aufbau: Die Spur ist ein seitlich scrollender Container mit scroll-snap. Ohne JavaScript lässt sie
// sich so ganz normal seitlich scrollen bzw. wischen. Mit JavaScript kommen dazu:
//   - Pfeile zurück/weiter, Zähler „1 / 4“, Tastatur ← → (auf der ganzen Bühne),
//   - Wischen: auf den Fotos nativ (scroll-snap), auf dem 3D-Modell schnelles Wischen (vitrine.js),
//   - inaktive Folien sind für Screenreader verborgen, die 3D-Bühne ist dann nicht fokussierbar.
// 3D: erst laden, wenn die Bühne in die Nähe kommt (Lazy-Init, dynamischer Import von three.js),
// und nur zeichnen, wenn Folie 1 aktiv und sichtbar ist (Render-on-demand in vitrine.js).

import { wenigBewegung } from './reveal.js';

const html = document.documentElement;
const produkt = document.querySelector('.produkt');
if (produkt) richteEin(produkt);

function richteEin(produkt) {
  const spur = produkt.querySelector('.produkt-spur');
  const folien = [...spur.querySelectorAll(':scope > .produkt-folie')];
  const steuerung = produkt.querySelector('.produkt-steuerung');
  const zurueck = produkt.querySelector('[data-produkt="zurueck"]');
  const weiter = produkt.querySelector('[data-produkt="weiter"]');
  const nr = produkt.querySelector('.produkt-nr');
  const art = produkt.querySelector('[data-produkt="art"]');
  const hinweis = produkt.querySelector('.produkt-hinweis');
  const buehne = produkt.querySelector('.produkt-buehne');
  let index = 0;
  let vitrine = null; // Steuerung der 3D-Bühne, sobald gebaut

  steuerung.hidden = false;
  produkt.classList.add('mit-steuerung');

  // ---------- Folie zeigen ----------
  const breite = () => spur.clientWidth || 1;

  function gehZu(i, { sanft = !wenigBewegung } = {}) {
    i = Math.max(0, Math.min(folien.length - 1, i));
    spur.scrollTo({ left: i * breite(), behavior: sanft ? 'smooth' : 'auto' });
    setzeIndex(i); // sofort melden (Zähler, Knöpfe); der Scroll-Abgleich bestätigt danach
  }

  function setzeIndex(i) {
    if (i === index && nr.textContent === String(i + 1)) return;
    index = i;
    nr.textContent = String(i + 1);
    art.textContent = i === 0 ? ': 3D-Modell' : ': Foto, folgt';
    zurueck.disabled = i === 0;
    weiter.disabled = i === folien.length - 1;
    folien.forEach((f, k) => {
      if (k === i) f.removeAttribute('aria-hidden');
      else f.setAttribute('aria-hidden', 'true');
    });
    if (buehne) buehne.tabIndex = i === 0 ? 0 : -1;
    produkt.dataset.folie = String(i + 1);
    produkt.classList.toggle('auf-3d', i === 0);
    vitrine?.setzeAktiv(i === 0);
  }

  // Wischen bzw. Trackpad: Index aus der Scroll-Position (gerundet), nicht bei jedem Pixel neu setzen
  let warte = 0;
  spur.addEventListener('scroll', () => {
    cancelAnimationFrame(warte);
    warte = requestAnimationFrame(() => setzeIndex(Math.round(spur.scrollLeft / breite())));
  }, { passive: true });
  // Bei Größenänderung die aktuelle Folie festhalten (sonst steht die Spur zwischen zwei Folien)
  new ResizeObserver(() => { spur.scrollLeft = index * breite(); }).observe(spur);

  zurueck.addEventListener('click', () => gehZu(index - 1));
  weiter.addEventListener('click', () => gehZu(index + 1));
  produkt.addEventListener('keydown', (e) => {
    const schritt = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!schritt || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    gehZu(index + schritt);
  });

  index = -1;
  setzeIndex(0);

  // ---------- 3D: erst bauen, wenn die Bühne in die Nähe kommt ----------
  if (!buehne || !html.classList.contains('webgl')) return;
  const ohne3d = (fehler) => {
    if (fehler) console.warn('3D-Bühne nicht verfügbar, zeige Bild:', fehler.message || fehler);
    produkt.classList.add('ohne-3d');
    hinweis?.classList.add('benutzt');
  };
  const nah = new IntersectionObserver((eintraege) => {
    if (!eintraege.some((e) => e.isIntersecting)) return;
    nah.disconnect();
    import('./vitrine.js')
      .then(({ starteVitrine }) => starteVitrine(buehne, produkt.dataset.stueck, {
        hinweis,
        aktiv: index === 0,
        wischen: (richtung) => gehZu(index + richtung),
        fehler: () => ohne3d(),
      }))
      .then((steuer) => { vitrine = steuer; vitrine.setzeAktiv(index === 0); })
      .catch(ohne3d);
  }, { rootMargin: '30% 0px' });
  nah.observe(produkt);
}
