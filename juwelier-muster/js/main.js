// main.js – Seitenwechsel, Menü, Anker-Links, Anfrageformular und eigener Cursor (auf allen Seiten)
import { scrolleZu, scrollenAnhalten, wenigBewegung, hatGsap } from './reveal.js';

const { gsap } = window;
const html = document.documentElement;

// ---------- Kategorie merken: Die Startseite zeigt den Ring bei der Rückkehr auf dieser Kategorie ----------
// Werte: ringe | halsketten | armbaender | ohrringe | anfertigung (steht als data-kategorie am <body>)
if (document.body.dataset.kategorie) {
  try { sessionStorage.setItem('juwelier:kategorie', document.body.dataset.kategorie); } catch (e) { /* privater Modus */ }
}

// ---------- Seitenwechsel: Überblendung im Stil der Inspo-Seite (Plan, Nachtrag 7) ----------
// Raus: Fläche wächst von unten über die Seite (expo.inOut, 0,8 s), dann lädt die neue Seite.
// Rein: Das Kopf-Skript der neuen Seite deckt sofort ab (Klasse „uebergang-rein“), hier zieht die Fläche
// nach oben weg (0,9 s). Nur interne Links auf andere Seiten; reduced-motion oder ohne GSAP = normale Links.
(function seitenwechsel() {
  const decke = document.querySelector('.uebergang');
  if (!decke) return;
  const zu = 'inset(100% 0% 0% 0%)';  // unsichtbar (unten zusammengeschoben)
  const voll = 'inset(0% 0% 0% 0%)';
  const weg = 'inset(0% 0% 100% 0%)'; // unsichtbar (oben zusammengeschoben)

  if (html.classList.contains('uebergang-rein')) {
    if (hatGsap && !wenigBewegung) {
      gsap.fromTo(decke, { clipPath: voll }, {
        clipPath: weg, duration: 0.9, ease: 'expo.inOut', delay: 0.05,
        onStart: () => html.classList.remove('uebergang-rein'),
      });
    } else html.classList.remove('uebergang-rein');
  }

  // View Transition zwischen Dokumenten (CSS @view-transition) nur für den Ring-Übergang Startseite →
  // Kategorie-Seite (ring.js setzt dafür 'juwelier:uebergang' = 'ring', Plan Nachtrag 11). Alle anderen
  // Wechsel überspringen sie und behalten diese Überblendung.
  window.addEventListener('pageswap', (e) => {
    if (!e.viewTransition) return;
    let ring = false;
    try { ring = sessionStorage.getItem('juwelier:uebergang') === 'ring'; } catch (err) { /* privater Modus */ }
    if (!ring || wenigBewegung) e.viewTransition.skipTransition();
  });

  // Zurück-Taste (Seite aus dem bfcache): Die Fläche darf nicht stehen bleiben
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    if (hatGsap) gsap.set(decke, { clipPath: zu });
    html.classList.remove('uebergang-rein');
  });

  if (!hatGsap || wenigBewegung) return;
  let laeuft = false;
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || laeuft || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const ziel = new URL(link.href, window.location.href);
    if (ziel.origin !== window.location.origin || !/\.html$|\/$/.test(ziel.pathname)) return;
    if (ziel.pathname === window.location.pathname) return; // Anker auf derselben Seite: normal
    e.preventDefault();
    laeuft = true;
    try { sessionStorage.setItem('juwelier:uebergang', '1'); } catch (err) { /* dann ohne Rein-Übergang */ }
    gsap.fromTo(decke, { clipPath: zu }, {
      clipPath: voll, duration: 0.8, ease: 'expo.inOut',
      onComplete: () => { laeuft = false; window.location.href = ziel.href; },
    });
  });
})();

// ---------- Anker-Links innerhalb der Seite: sanft scrollen, Fokus mitnehmen ----------
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const id = link.getAttribute('href').slice(1);
  const ziel = id && document.getElementById(id);
  if (!ziel || link.closest('#menue')) return; // Menü-Links behandelt das Menü selbst
  e.preventDefault();
  scrolleZu(ziel);
  history.replaceState(null, '', `#${id}`);
});

// ---------- Kopf: nach dem ersten Scrollen mit dunklem Grund, damit er nichts überdeckt ----------
const kopfPruefen = () => html.classList.toggle('gescrollt', window.scrollY > 40);
window.addEventListener('scroll', kopfPruefen, { passive: true });
kopfPruefen();

// ---------- Vollbild-Menü ----------
(function menue() {
  const knopf = document.querySelector('.menue-knopf');
  const menue = document.getElementById('menue');
  const seite = document.querySelector('.seite');
  const kopf = document.querySelector('.kopf');
  if (!knopf || !menue || !seite) return;

  const knopfText = knopf.querySelector('.menue-knopf-text');
  const links = [...menue.querySelectorAll('.menue-liste a')];
  knopf.hidden = false;
  let offen = false;
  let nachDemSchliessen = null;

  // Ablauf nach dem Rezept: Fläche wächst von oben auf volle Höhe (expo.inOut, ~1 s),
  // Seite dahinter rutscht 200 px nach unten und wird blass, Links kommen gestaffelt von unten.
  // Statt „height“ wird clip-path animiert: gleiches Bild, aber ohne Layout-Neuberechnung.
  const tl = hatGsap ? gsap.timeline({ paused: true, onReverseComplete: geschlossen })
    .fromTo(menue, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.inOut' }, 0)
    .to(seite, { y: 200, opacity: 0.3, duration: 1, ease: 'expo.inOut' }, 0)
    .fromTo(links, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'power4.out', stagger: 0.06 }, 0.45)
    .fromTo('.menue-fuss', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.8) : null;

  function oeffnen() {
    offen = true;
    menue.hidden = false;
    html.classList.add('menue-offen');
    seite.inert = true;
    knopf.setAttribute('aria-expanded', 'true');
    knopfText.textContent = 'Schließen';
    scrollenAnhalten(true);
    if (tl && !wenigBewegung) tl.timeScale(1).play();
    else tl?.progress(1);
    links[0]?.focus({ preventScroll: true });
  }

  function schliessen(danach) {
    if (!offen) return;
    offen = false;
    nachDemSchliessen = danach || null;
    knopf.setAttribute('aria-expanded', 'false');
    knopfText.textContent = 'Menü';
    if (tl && !wenigBewegung) tl.timeScale(1.6).reverse(); // Schließen etwas schneller
    else { tl?.progress(0); geschlossen(); }
  }

  function geschlossen() {
    menue.hidden = true;
    html.classList.remove('menue-offen');
    seite.inert = false;
    scrollenAnhalten(false);
    if (nachDemSchliessen) nachDemSchliessen();
    else knopf.focus({ preventScroll: true });
    nachDemSchliessen = null;
  }

  knopf.addEventListener('click', () => (offen ? schliessen() : oeffnen()));

  // Links im Menü führen auf andere Seiten (Seitenwechsel oben); die Überblendung liegt über dem Menü.
  // Ein Link auf die aktuelle Seite schließt nur das Menü.
  menue.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link) {
      if (link.getAttribute('aria-current') === 'page') { e.preventDefault(); schliessen(); }
      return;
    }
    if (!e.target.closest('.menue-liste, .menue-fuss')) schliessen(); // Klick auf freie Fläche
  });

  document.addEventListener('keydown', (e) => {
    if (!offen) return;
    if (e.key === 'Escape') { e.preventDefault(); schliessen(); return; }
    if (e.key !== 'Tab') return;
    // Fokus bleibt im Kopf und im Menü gefangen
    const fokusierbar = [...kopf.querySelectorAll('a, button'), ...menue.querySelectorAll('a, button')]
      .filter((el) => !el.hidden && el.offsetParent !== null);
    const erstes = fokusierbar[0];
    const letztes = fokusierbar[fokusierbar.length - 1];
    if (e.shiftKey && document.activeElement === erstes) { e.preventDefault(); letztes.focus(); }
    else if (!e.shiftKey && document.activeElement === letztes) { e.preventDefault(); erstes.focus(); }
  });
})();

// ---------- Anfrageformular: prüft, sendet aber nichts ----------
(function formular() {
  const form = document.getElementById('anfrage-formular');
  if (!form) return;
  const senden = form.querySelector('[type="submit"]');
  const status = document.getElementById('formular-status');
  senden.disabled = false; // ohne JavaScript bleibt der Knopf aus (Entwurf sendet nichts)

  const regeln = {
    name: (f) => (f.value.trim().length >= 2 ? '' : 'Bitte geben Sie Ihren Namen an.'),
    email: (f) => (!f.value.trim() ? 'Bitte geben Sie Ihre E-Mail-Adresse an.'
      : f.validity.typeMismatch ? 'Bitte prüfen Sie die E-Mail-Adresse, zum Beispiel name@beispiel.de.' : ''),
    telefon: (f) => (!f.value.trim() || /^[+0-9 ()/-]{6,}$/.test(f.value.trim()) ? '' : 'Bitte nur Ziffern, Leerzeichen und + ( ) / - verwenden.'),
    art: (f) => (f.value ? '' : 'Bitte wählen Sie aus, worum es geht.'),
    nachricht: (f) => (f.value.trim().length >= 10 ? '' : 'Bitte beschreiben Sie Ihren Wunsch in ein paar Worten.'),
    einwilligung: (f) => (f.checked ? '' : 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.'),
  };

  function pruefe(feld) {
    const regel = regeln[feld.name];
    if (!regel) return true;
    const meldung = regel(feld);
    const fehler = document.getElementById(`${feld.id}-fehler`);
    feld.setAttribute('aria-invalid', meldung ? 'true' : 'false');
    if (fehler) {
      fehler.textContent = meldung;
      fehler.hidden = !meldung;
    }
    return !meldung;
  }

  // Erst nach dem ersten Absenden live prüfen, damit niemand beim Tippen ermahnt wird
  let abgeschickt = false;
  form.addEventListener('input', (e) => { if (abgeschickt && e.target.name) pruefe(e.target); });
  form.addEventListener('change', (e) => { if (abgeschickt && e.target.name) pruefe(e.target); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    abgeschickt = true;
    const felder = [...form.elements].filter((f) => regeln[f.name]);
    const falsch = felder.filter((f) => !pruefe(f));
    if (falsch.length) {
      status.textContent = falsch.length === 1 ? 'Ein Feld braucht noch Ihre Angabe.' : `${falsch.length} Felder brauchen noch Ihre Angabe.`;
      status.dataset.art = 'fehler';
      falsch[0].focus();
      return;
    }
    status.textContent = 'Alles vollständig. Dies ist ein Entwurf: Es wurde nichts gesendet und nichts gespeichert.';
    status.dataset.art = 'ok';
    form.reset();
    abgeschickt = false;
    felder.forEach((f) => f.removeAttribute('aria-invalid'));
  });
})();

// ---------- Eigener Cursor (nur Maus, nur wenn Bewegung erwünscht) ----------
(function cursor() {
  const el = document.querySelector('.cursor');
  if (!el || !hatGsap || wenigBewegung || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  el.hidden = false;
  const xZu = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power2.out' });
  const yZu = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power2.out' });
  const gross = 'a, button, label, select';
  let ueberLink = false;
  let amRing = false; // meldet ring.js über das Ereignis „ringzone“
  const aktualisieren = () => el.classList.toggle('gross', ueberLink || amRing);

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    xZu(e.clientX);
    yZu(e.clientY);
    el.classList.add('sichtbar');
  }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    ueberLink = Boolean(e.target.closest?.(gross));
    aktualisieren();
  });
  document.addEventListener('ringzone', (e) => {
    amRing = e.detail;
    aktualisieren();
  });
  document.documentElement.addEventListener('pointerleave', () => el.classList.remove('sichtbar'));
})();
