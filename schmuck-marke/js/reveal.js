// reveal.js – sanftes Scrollen (Lenis) und Scroll-Effekte (GSAP) über data-reveal
//
// Im HTML genügt ein Datenattribut:
//   data-reveal="zeilen"  Überschrift gleitet zeilenweise aus einer Maske (SplitText)
//   data-reveal="bild"    <figure> mit .bild-rahmen > img: Rahmen wird per clip-path
//                          aufgedeckt, das Bild darin bewegt sich leicht (Parallaxe)
//   data-reveal="liste"   die direkten Kinder erscheinen gestaffelt von unten
//   data-reveal="ware"    Produkte im Raster: blenden kurz und dezent ein, damit man sie sofort sieht
//   data-reveal="fade"    Text blendet mit leichtem Versatz ein
//
// Fortschreitende Verbesserung: Ohne JavaScript (oder bei prefers-reduced-motion) ist alles
// sofort sichtbar. Die Startzustände setzt erst GSAP, kurz bevor die Animation läuft.
// Zeiten und Kurven stammen aus dem Plan (Nachtrag 14.12.2026).

const { gsap, ScrollTrigger, SplitText, Lenis } = window;

export const wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const hatGsap = Boolean(gsap && ScrollTrigger);
export let lenis = null;

if (hatGsap) gsap.registerPlugin(ScrollTrigger, ...(SplitText ? [SplitText] : []));

// ---------- Sanftes Scrollen (nur Mausrad; Touch bleibt nativ) ----------
if (hatGsap && !wenigBewegung && Lenis) {
  lenis = new Lenis({ duration: 1, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((zeit) => lenis.raf(zeit * 1000));
  gsap.ticker.lagSmoothing(0);
}

/** Scrollt sanft zu einem Abschnitt und gibt ihm den Fokus (für Tastatur und Screenreader). */
export function scrolleZu(ziel) {
  if (typeof ziel === 'string') ziel = document.querySelector(ziel);
  if (!ziel) return;
  if (lenis) lenis.scrollTo(ziel, { duration: 1.4 });
  else ziel.scrollIntoView({ behavior: wenigBewegung ? 'auto' : 'smooth', block: 'start' });
  if (!ziel.hasAttribute('tabindex')) ziel.setAttribute('tabindex', '-1');
  ziel.focus({ preventScroll: true });
}

/** Hält das sanfte Scrollen an (z. B. bei offenem Menü) bzw. startet es wieder. */
export function scrollenAnhalten(an) {
  if (!lenis) return;
  if (an) lenis.stop();
  else lenis.start();
}

// ---------- Scroll-Effekte ----------
if (hatGsap && !wenigBewegung) {
  document.documentElement.classList.add('mit-effekten');

  // Überschriften: Zeilen in Masken, innen von unten (yPercent 150 → 0)
  if (SplitText) {
    document.querySelectorAll('[data-reveal="zeilen"]').forEach((el) => {
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true, // teilt nach dem Laden der Schrift und bei Größenänderung neu
        onSplit: (self) => gsap.from(self.lines, {
          yPercent: 150,
          opacity: 0,
          duration: 1.3,
          ease: 'power4.out',
          stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 100%', once: true },
        }),
      });
    });
  }

  // Bilder: Rahmen aufdecken, Bild darin mit Parallaxe
  document.querySelectorAll('[data-reveal="bild"]').forEach((figur) => {
    const rahmen = figur.querySelector('.bild-rahmen');
    const bild = rahmen?.querySelector('img');
    if (!rahmen) return;
    gsap.fromTo(rahmen,
      { clipPath: 'inset(9%)', yPercent: 10 },
      { clipPath: 'inset(0%)', yPercent: 0, duration: 2, ease: 'power4.out',
        scrollTrigger: { trigger: figur, start: 'top 90%', once: true } });
    if (bild) {
      gsap.fromTo(bild, { yPercent: -20 }, {
        yPercent: 0,
        ease: 'none',
        scrollTrigger: { trigger: figur, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    }
  });

  // Listen: Elemente gestaffelt von unten
  document.querySelectorAll('[data-reveal="liste"]').forEach((liste) => {
    gsap.from(liste.children, {
      yPercent: 100,
      opacity: 0,
      duration: 1.8,
      ease: 'power4.out',
      stagger: 0.05,
      scrollTrigger: { trigger: liste, start: 'top 90%', once: true },
    });
  });

  // Produkte: nur das Bild, kurz und ohne großen Weg
  document.querySelectorAll('[data-reveal="ware"]').forEach((el) => {
    gsap.from(el, {
      opacity: 0,
      y: 28,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 98%', once: true },
    });
  });

  // Fließtext: weich einblenden
  document.querySelectorAll('[data-reveal="fade"]').forEach((el) => {
    gsap.from(el, {
      opacity: 0,
      y: 24,
      duration: 1.2,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    });
  });

  // Nach dem Laden der Schriften Positionen neu messen
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
