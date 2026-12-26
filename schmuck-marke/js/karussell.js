// karussell.js – Startseite: Reihe mit Kollektionen und Kategorien-Karussell
import { wenigBewegung } from './reveal.js';

// ---------- Reihe: scrollt von selbst (Wischen, Trackpad), die Pfeile schieben um eine Bildbreite ----------
document.querySelectorAll('.reihe').forEach((reihe) => {
  const spur = reihe.querySelector('.reihe-spur');
  const knoepfe = [...reihe.querySelectorAll('[data-richtung]')];
  const pruefen = () => {
    const ende = spur.scrollWidth - spur.clientWidth;
    knoepfe.forEach((k) => {
      k.hidden = false;
      k.disabled = k.dataset.richtung === '-1' ? spur.scrollLeft < 4 : spur.scrollLeft > ende - 4;
    });
  };
  knoepfe.forEach((k) => k.addEventListener('click', () => {
    spur.scrollBy({ left: Number(k.dataset.richtung) * spur.firstElementChild.offsetWidth, behavior: wenigBewegung ? 'auto' : 'smooth' });
  }));
  spur.addEventListener('scroll', pruefen, { passive: true });
  window.addEventListener('resize', pruefen);
  pruefen();
});

// ---------- Kategorien: läuft im Kreis. Klick auf einen Nachbarn holt ihn in die Mitte ----------
document.querySelectorAll('.karussell').forEach((karussell) => {
  const spur = karussell.querySelector('.karussell-spur');
  const folien = [...spur.children];
  const punkte = [...karussell.querySelectorAll('.punkte button')];
  const n = folien.length;
  let nr = 0;
  let plaetze = folien.map((_, i) => i);

  // Platz -1 = links angeschnitten, 0 = Mitte, 1 = rechts angeschnitten; alles andere wartet unsichtbar
  function zeigen(neu, versatz = 0) {
    nr = (neu + n) % n;
    folien.forEach((folie, i) => {
      let platz = (i - nr + n) % n;
      if (platz > n / 2) platz -= n;
      // Wer von ganz rechts nach ganz links springt, tut das ohne Fahrt durch das Bild
      const sprung = Math.abs(platz - plaetze[i]) > 1;
      if (sprung) folie.style.transition = 'none';
      folie.style.setProperty('--platz', platz + versatz);
      if (sprung) { folie.getBoundingClientRect(); folie.style.transition = ''; }
      plaetze[i] = platz;
      folie.classList.toggle('aktiv', platz === 0);
      folie.classList.toggle('weit', Math.abs(platz) > 1);
      folie.querySelector('a').tabIndex = platz === 0 ? 0 : -1;
      folie.setAttribute('aria-hidden', String(platz !== 0));
    });
    punkte.forEach((p, i) => p.setAttribute('aria-current', String(i === nr)));
  }

  punkte.forEach((p, i) => p.addEventListener('click', () => zeigen(i)));
  karussell.querySelector('.punkte').hidden = false;
  karussell.classList.add('bereit');
  karussell.classList.toggle('sofort', wenigBewegung);
  zeigen(0);

  // Ziehen und Wischen
  let start = null;
  let gezogen = false;
  spur.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    start = { x: e.clientX, id: e.pointerId };
    gezogen = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const weg = e.clientX - start.x;
    if (!gezogen && Math.abs(weg) < 8) return;
    gezogen = true;
    spur.classList.add('zieht');
    karussell.classList.add('sofort');
    folien.forEach((f, i) => f.style.setProperty('--platz', plaetze[i] + weg / spur.clientWidth));
  });
  const ende = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const weg = e.clientX - start.x;
    start = null;
    if (!gezogen) return;
    spur.classList.remove('zieht');
    spur.getBoundingClientRect();
    karussell.classList.toggle('sofort', wenigBewegung);
    zeigen(e.type === 'pointerup' && Math.abs(weg) > 50 ? nr - Math.sign(weg) : nr);
  };
  window.addEventListener('pointerup', ende);
  window.addEventListener('pointercancel', ende);
  spur.addEventListener('dragstart', (e) => e.preventDefault());

  // Links und rechts der Mitte: weiterblättern statt Seite öffnen. In der Mitte öffnet der Klick die Kategorie.
  spur.addEventListener('click', (e) => {
    if (gezogen) { e.preventDefault(); e.stopPropagation(); gezogen = false; return; }
    const mitte = spur.getBoundingClientRect();
    const x = (e.clientX - mitte.left) / mitte.width;
    if (e.detail === 0 || (x > 0.2 && x < 0.8)) {
      const link = folien[nr].querySelector('a');
      if (e.target.closest('a') !== link) { e.preventDefault(); e.stopPropagation(); link.click(); }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    zeigen(nr + (x < 0.5 ? -1 : 1));
  }, true);
  spur.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    zeigen(nr + (e.key === 'ArrowLeft' ? -1 : 1));
    folien[nr].querySelector('a').focus({ preventScroll: true });
  });
});
