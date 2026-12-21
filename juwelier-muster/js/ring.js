// ring.js – 3D-Goldring im Hero: Szene, Intro und Drehrad
//
// Vorbild (Plan, Nachtrag 6, verbindlich): „Goldring in eleganter Drehung.gif“, 1:1 nachgebaut, dazu die Gravur.
//   Phase A (Intro, 4,8 s, läuft von selbst). Der Ring schwebt frei auf reinem Schwarz, kein Boden, keine Bokeh-Lichter.
//     0–0,9 s:   kleiner, dünner, frontaler Ring „o“ wächst zügig (echte Bewegung in z, Kamera steht still).
//     0,9–1,2 s: groß und frontal „O“, heller Lichtblitz oben links am Rand.
//     1,2–2,4 s: elegantes Kippen um die waagerechte Achse (Oberkante kommt nach vorne, man sieht von unten
//                aufs Band wie im GIF), dabei eine leichte Schräglage, die sich wieder auflöst.
//     2,4–3,6 s: läuft genau auf die Kante zu (Blick fast waagerecht, ca. 2,5° von unten), sinkt dabei leicht
//                im Bild und wird etwas kleiner. Danach Ruhe als schmales Goldband „—“.
//     Die Bahn (Größe, Höhe im Bild, Kippung, Schräglage) ist Bild für Bild aus dem GIF gemessen (BAHN) und
//     wird monoton kubisch interpoliert: kein Überschwingen, kein Wackeln. Alles folgt aus einer Zeit z.t:
//     Überspringen = Endzeit, reduzierte Bewegung = sofort Ende. Test-Hook: `?zeit=<s>` friert das Intro
//     genau dort ein (für den Bildvergleich mit dem GIF).
//     Scrollen, Klicken, Tippen oder eine Taste überspringen das Intro.
//   Phase B (Drehrad): 5 Stellungen à 72° um die senkrechte Achse des liegenden Rings, jede
//     Kategorie ist ins glatt polierte Außenband eingraviert.
//     - Klick/Tippen auf die rechte Ringhälfte = nächste Kategorie, linke = vorherige.
//       Mit der Maus dreht sich der Ring beim Überfahren als Vorschau leicht zu dieser Seite.
//     - Ziehen mit der Maus bzw. seitlich wischen dreht frei mit und rastet beim Loslassen ein.
//     - Mausrad direkt am Ring: 1 Ruck = 1 Kategorie.
//     - Tastatur: ← → drehen, Enter öffnet; dazu zwei Knöpfe, die nur bei Fokus erscheinen.
//     Zur Kategorie-Seite (ringe.html usw.) führt der echte Link unter dem Ring („Ringe entdecken →“),
//     nicht der Ring selbst. Enter löst denselben Link aus (Seitenübergang macht main.js).
//
// Sitzung: Das Intro läuft bei JEDEM Aufruf der Startseite (Wunsch des Nutzers, 15.12.). Die Vorführung
// der Bedienung danach nur einmal je Sitzung (sessionStorage 'juwelier:vorfuehrung' = '1'). Das Intro
// endet mit der Kategorie vorne, von der der Besucher kommt ('juwelier:kategorie', von den Kategorie-Seiten),
// aber nur bei echter Rückkehr (rueckkehr()); beim Ankommen und Neuladen steht „Ringe“ vorne.
// Der Test-Hook ?zeit= ignoriert beides.
//
// Ring-Zone: Klick, Ziehen und Mausrad wirken nur, wenn der Zeiger auf dem Ring ist oder höchstens
// ZONE_RAND Pixel daneben (nicht im Loch). Überall sonst scrollt das Rad normal die Seite.
//
// Licht wie im GIF (STUDIO.hero): warme, weiche Lichtflächen auf Schwarz als Umgebung, dazu ein gerichtetes
// warmes Hauptlicht von links oben vorne. Der Lichtschein (weiches additives Sprite, kein Bloom-Pass) sitzt
// genau dort, wo dieses Licht gerade wirklich gespiegelt wird (glanzpunkte(), Rechnung auf der CPU,
// keine Pixel-Abfrage). Draw-Calls: Ring + Schein = 2.
//
// Ruhiger Glanz beim Drehen: Der Ring ist rotationssymmetrisch, die Drehung um die eigene Achse ändert
// also nichts an seinen Spiegelungen. Die Glanzpunkte werden darum ohne diese Drehung berechnet: Der
// Schein steht beim Drehen still, statt von Probe zu Probe zu springen (das war das Flackern). Nur die
// Gravur wandert; ihre Kanten bekommen dort, wo die Normalen innerhalb eines Pixels streuen, etwas
// mehr Rauheit (Spiegel-Anti-Aliasing, siehe glanzRuhig()).
//
// Größe nach Bildschirm (groesse(), lageSetzen()): Die Bühne ist der ganze Hero. Der liegende Ring füllt
// am Ende ca. 60 % (Desktop) bis 86 % (Handy) der Breite; die Intro-Bahn skaliert proportional mit und
// wird nur dort weich begrenzt, wo das große „O“ sonst angeschnitten wäre. Link und Hinweis stehen per
// CSS-Variable --ring-unten direkt unter dem Ring.
// Nach dem ersten Intro führt der Ring die Bedienung kurz vor (vorfuehren()).
//
// Gerendert wird nur, wenn sich etwas ändert und der Hero im Bild ist (und keine andere 3D-Bühne
// gerade mehr Platz im Bild hat, siehe buehneMelden in studio-licht.js).
//
// Zwei Größen (Plan, Nachtrag 8), gewählt über das Datenattribut am Behälter:
//   data-ring="gross"  Startseite (.hero): Intro, Vorführung, Link „… entdecken →“. Ein Klick darauf lässt
//                      den Ring zum kleinen Ring werden: View Transition (morphen()), sonst schrumpft er per
//                      GSAP an dessen Stelle (schrumpfen()). Plan, Nachtrag 11.
//   data-ring="klein"  Kategorie-Seiten (.ring-klein, dazu data-kategorie="halsketten" usw.): ganz oben,
//                      nicht fixiert. Kein Intro, keine Vorführung, die eigene Kategorie steht vorne. Gleiche
//                      Bedienung; Drehen wechselt nur das Wort, der Link „<Kategorie> ansehen →“ führt weiter.
//                      Aufbau erst bei Sichtbarkeit. Die Kamera rendert einen Ausschnitt eines gedachten
//                      Vollbilds (setViewOffset): dieselbe Perspektive wie der große Ring, nur kleiner
//                      (blickSetzen(), Plan Nachtrag 11).

import * as THREE from 'three';
import { erzeugeRingGeometrie, erzeugeGravur, RING, GRAVUR_RAUHEIT, GRAVUR_AO } from './ring-form.js';
import { STUDIO, heroUmgebung, erzeugeGold, erzeugeGlanz, buehneMelden, buehneBedient, darfZeichnen } from './studio-licht.js';

// Eigene kleine Helfer statt reveal.js: Die Startseite scrollt nicht mehr, ring.js braucht kein Lenis
const wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sitzungsspeicher (kann gesperrt sein, z. B. privater Modus: dann gilt „nichts gespeichert“)
const SPEICHER = { vorfuehrung: 'juwelier:vorfuehrung', kategorie: 'juwelier:kategorie', uebergang: 'juwelier:uebergang', bild: 'juwelier:ringbild', blick: 'juwelier:ringblick' };
function lies(schluessel) {
  try { return window.sessionStorage.getItem(schluessel); } catch { return null; }
}
function merke(schluessel, wert) {
  try { window.sessionStorage.setItem(schluessel, wert); } catch { /* ohne Speicher: Intro kommt wieder */ }
}

/** true, wenn der Besucher von einer anderen Seite der Website zurückkommt (nicht neu geladen, kein neuer Aufruf). */
function rueckkehr() {
  const art = performance.getEntriesByType?.('navigation')[0]?.type;
  if (art === 'reload') return false;
  if (art === 'back_forward') return true;
  try { return new URL(document.referrer).origin === window.location.origin; } catch { return false; }
}

const KATEGORIEN = [
  { id: 'ringe', name: 'Ringe', kurz: 'Ringe', gravur: 'RINGE', link: 'Ringe entdecken' },
  { id: 'halsketten', name: 'Halsketten', kurz: 'Halsketten', gravur: 'HALSKETTEN', link: 'Halsketten entdecken' },
  { id: 'armbaender', name: 'Armbänder', kurz: 'Armbänder', gravur: 'ARMBÄNDER', link: 'Armbänder entdecken' },
  { id: 'ohrringe', name: 'Ohrringe', kurz: 'Ohrringe', gravur: 'OHRRINGE', link: 'Ohrringe entdecken' },
  { id: 'anfertigung', name: 'Anfertigung nach Wunsch', kurz: 'Anfertigung', gravur: 'ANFERTIGUNG', link: 'Anfertigung anfragen' },
];
const ANZAHL = KATEGORIEN.length;
const SCHRITT = (Math.PI * 2) / ANZAHL;                // 72° je Stellung
const RAD_SCHWELLE = 40;                                // Pixel Mausrad bis zum nächsten Schritt
const RAD_RUHE = 160;                                   // ms ohne Rad-Ereignis = Geste vorbei
const UEBERNAHME_PAUSE = 250;                           // ms Rad-Pause, bevor der Ring der Seite das Rad abnimmt
const ZIEH_SCHWELLE = 8;                                // Pixel, ab denen ein Klick ein Ziehen ist
const ZONE_RAND = { maus: 20, touch: 24 };              // Toleranz um den Ring in Pixeln
const VORSCHAU = 5 / 72;                                // Hover-Vorschau: 5° in Richtung der Ringhälfte

// Bahn aus dem GIF (16 Bilder à 300 ms, 356 × 266 px), gemessen am Umriss des Rings:
// [Zeit s, Außendurchmesser px, Mitte y px (133 = Bildmitte), Kippung ° (0 = frontal, 90 = genau auf der
// Kante, Oberkante kommt nach vorne), Schräglage ° (+ = rechte Seite höher)]. Die erste Zeile liegt vor
// dem GIF-Anfang: Dort blendet die Bühne ein, der Ring ist schon in Bewegung.
// (Mitte y 133 = Bildmitte bei 266 px Bildhöhe; ring.js nutzt die Werte relativ zum Endzustand)
const BAHN = [
  [-0.3, 24, 137, 0, 0],
  [0.0, 53, 137, 0, 0],
  [0.3, 97, 138.5, 0, 0],
  [0.6, 146, 138.5, 0, 0],
  [0.9, 189, 137.5, 2, 0],
  [1.2, 213, 136, 16, 1.5],
  [1.5, 222, 137, 43, 4.5],
  [1.8, 226, 139, 59, 6.5],
  [2.1, 230, 144.5, 72, 5],
  [2.4, 227, 148, 77, 4.5],
  [2.7, 219, 144.5, 82, 2],
  [3.0, 205, 143.5, 85.3, 0.4],
  [3.3, 202, 139.5, 86.9, 0],
  [3.6, 199, 138.5, 87.4, 0],
  [4.2, 197, 138.5, 87.5, 0],
];
const RUHE_DURCHMESSER = BAHN[BAHN.length - 1][1];
const RUHE_MITTE_Y = BAHN[BAHN.length - 1][2];
const BAND = RING.breite / (2 * RING.aussenRadius);    // Bandhöhe je Außendurchmesser

// Ringgröße nach Bildschirm (Endzustand, Anteil an der Fensterbreite): Handy ca. 86 %, Desktop ca. 60 %,
// dazwischen fließend. Begrenzt durch die Höhe; das große „O“ im Intro wird nie angeschnitten.
const ANTEIL = { handy: 0.86, desktop: 0.6, von: 520, bis: 1100 }; // Breiten in CSS-Pixeln
const RAND = 10;                                        // Mindestabstand des Rings zum Bühnenrand (px)
// Kleiner Ring (Kategorie-Seiten): dieselbe Regel mal faktor; nie kleiner als min px, damit die Gravur
// auf dem Handy lesbar bleibt. Seine Bühne: CSS-Variablen --ring-klein-oben / --ring-klein-hoehe.
const KLEIN = { faktor: 0.36, min: 190 };

// Vorführung der Bedienung nach dem ersten Intro: so weit dreht der Ring Richtung nächstes Wort
const VORFUEHR_WEG = 22 / 72;                           // 22°, in Schritten

// Intro-Ablauf in Sekunden
const ABLAUF = {
  vorlauf: 0.3,           // Bahn beginnt bei t = -0,3 s, die Bühne blendet währenddessen ein
  ende: 4.8,              // wie das GIF; ab ca. 3,6 s ruht der Ring
  bedienung: 3.5,         // Link und Hinweis blenden ein
};

const html = document.documentElement;
const { gsap } = window;

// Kleine Helfer für Kurven
const klemm = (x) => Math.min(1, Math.max(0, x));
const glatt = (a, b, x) => { const s = klemm((x - a) / (b - a)); return s * s * (3 - 2 * s); };
const rad = THREE.MathUtils.degToRad;
/** Weiches Minimum: kein Knick in der Bewegung, wenn eine Grenze greift (k = Breite des Übergangs). */
const sanftMin = (a, c, k) => { const h = klemm(0.5 + (0.5 * (c - a)) / k); return c + (a - c) * h - k * h * (1 - h); };
/** Anteil der Fensterbreite, den der liegende große Ring füllt (Handy 86 % bis Desktop 60 %). */
const anteilBei = (w) => ANTEIL.handy - (ANTEIL.handy - ANTEIL.desktop) * glatt(ANTEIL.von, ANTEIL.bis, w);
/**
 * Außendurchmesser des kleinen Rings (px). Nur aus der Fenstergröße (innerWidth/-Height, auf beiden
 * Seiten gleich, mit oder ohne Scrollbalken) und der Höhe seiner Bühne: Startseite (Ziel des
 * Schrumpfens) und Kategorie-Seite kommen so auf genau denselben Wert.
 */
function kleinDurchmesser(buehneHoehe) {
  const w = window.innerWidth;
  const gross = Math.min(anteilBei(w) * w, 1.3 * window.innerHeight);
  return Math.min(Math.max(KLEIN.faktor * gross, KLEIN.min), (buehneHoehe - 2 * RAND) / 0.3, 0.9 * w);
}

/**
 * Misst eine unsichtbare, fixierte Probe mit den gegebenen CSS-Regeln (Fenster-Koordinaten). So lesen
 * Startseite und Kategorie-Seite dieselben CSS-Variablen (--ring-klein-oben, --ring-klein-hoehe).
 */
function messe(css) {
  const probe = document.createElement('div');
  probe.style.cssText = `position:fixed;left:0;top:0;width:1px;visibility:hidden;pointer-events:none;${css}`;
  document.body.append(probe);
  const r = probe.getBoundingClientRect();
  probe.remove();
  return r;
}

// Ausschnitt um den liegenden Ring für Standbild und Morph (je Außendurchmesser, mit Lichtschein): groß
// und klein dieselben Verhältnisse, so ist der Morph eine reine Skalierung. Die Höhe wird zusätzlich auf
// die Bühne des kleinen Rings begrenzt (darüber hinaus zeigt auch sein Canvas nichts).
const KASTEN = { b: 1.5, h: 0.9 };

/** Steigungen für die monotone kubische Interpolation (Fritsch–Carlson): kein Überschwingen. */
const STEIGUNG = (() => {
  const n = BAHN.length;
  const m = BAHN.map(() => [0, 0, 0, 0, 0]);
  for (let s = 1; s < 5; s++) {
    const d = [];
    for (let k = 0; k < n - 1; k++) d.push((BAHN[k + 1][s] - BAHN[k][s]) / (BAHN[k + 1][0] - BAHN[k][0]));
    m[0][s] = d[0];
    m[n - 1][s] = 0; // am Ende ruhig auslaufen
    for (let k = 1; k < n - 1; k++) m[k][s] = d[k - 1] * d[k] <= 0 ? 0 : (d[k - 1] + d[k]) / 2;
    for (let k = 0; k < n - 1; k++) {
      if (d[k] === 0) { m[k][s] = 0; m[k + 1][s] = 0; continue; }
      const a = m[k][s] / d[k];
      const b = m[k + 1][s] / d[k];
      const q = a * a + b * b;
      if (q > 9) { const f = 3 / Math.sqrt(q); m[k][s] = f * a * d[k]; m[k + 1][s] = f * b * d[k]; }
    }
  }
  return m;
})();

/** Werte der Bahn zur Zeit t: [Durchmesser, Mitte y, Kippung, Schräglage] (GIF-Einheiten). */
function bahnBei(t, aus) {
  const n = BAHN.length;
  if (t <= BAHN[0][0] || t >= BAHN[n - 1][0]) {
    const z = t <= BAHN[0][0] ? BAHN[0] : BAHN[n - 1];
    for (let s = 1; s < 5; s++) aus[s - 1] = z[s];
    return aus;
  }
  let k = 0;
  while (BAHN[k + 1][0] <= t) k++;
  const [x0] = BAHN[k];
  const h = BAHN[k + 1][0] - x0;
  const u = (t - x0) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  for (let s = 1; s < 5; s++) {
    aus[s - 1] = (2 * u3 - 3 * u2 + 1) * BAHN[k][s] + (u3 - 2 * u2 + u) * h * STEIGUNG[k][s]
      + (-2 * u3 + 3 * u2) * BAHN[k + 1][s] + (u3 - u2) * h * STEIGUNG[k + 1][s];
  }
  return aus;
}

/**
 * Spiegel-Anti-Aliasing für die Gravur: Wo die Normalen der Normal-Map innerhalb eines Pixels streuen
 * (Buchstabenkanten, schräg gesehene Stellen am Rand des Bandes), wird das Gold dort etwas rauer, statt
 * beim Drehen zu flimmern. Zwei Maße für die Streuung:
 *   - Toksvig: die gemittelte Normale einer kleineren Mip-Stufe ist kürzer als 1,
 *   - Bildschirm-Ableitungen (dFdx/dFdy) der Normale aus der Map (nur die Gravur; die Geometrie
 *     berücksichtigt three.js schon selbst über geometryRoughness).
 * Glatt polierte Flächen (Normale = (0, 0, 1)) bleiben unverändert, also auch der Look des Intros.
 * Vorgehen wie bei Filament (Varianz 0,15, Obergrenze 0,2 auf α²).
 *
 * Dazu die Lesbarkeit der Gravur (vorderes Wort auf einen Blick):
 *   - Patina: In den Buchstaben wird die Goldfarbe dunkel und warm (wirkt bei Metall auch auf die
 *     Spiegelungen), Maske aus R der detail-Textur.
 *   - Lichtkante: Wo die Schräge der Gravur dem Hauptlicht stärker zugewandt ist als das glatte Band,
 *     leuchtet eine feine, helle Kante. Bei Licht von links oben sind das die unteren und rechten
 *     Innenkanten der Buchstaben, so wirkt die Schrift eingraviert (nicht aufgeklebt). Die Kante folgt
 *     der gefilterten Normal-Map (Mipmaps): weich, kein Flimmern beim Drehen.
 */
function glanzRuhig(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */ `
      #include <normal_fragment_maps>
      #ifdef USE_AOMAP
      {
        float gravurMaske = clamp((1.0 - texture2D(aoMap, vAoMapUv).r) / ${GRAVUR_AO.toFixed(3)}, 0.0, 1.0);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.2, 0.14, 0.09), 0.9 * gravurMaske);
      }
      #endif
      #if defined(USE_NORMALMAP_TANGENTSPACE) && NUM_DIR_LIGHTS > 0
      {
        vec3 lichtR = directionalLights[0].direction;
        float kante = dot(normal, lichtR) - dot(nonPerturbedNormal, lichtR);
        totalEmissiveRadiance += vec3(1.0, 0.84, 0.62) * (0.5 * smoothstep(0.04, 0.3, kante));
      }
      #endif
      #ifdef USE_NORMALMAP_TANGENTSPACE
      {
        float laengeN = length(mapN);
        float toksvig = max(0.0, (1.0 - min(laengeN, 1.0)) / max(laengeN, 0.001) - 0.01); // 0,01: Rundung der 8-Bit-Textur
        vec3 nKarte = normalize(mapN);
        vec3 nDx = dFdx(nKarte);
        vec3 nDy = dFdy(nKarte);
        float streuung = 0.15 * (dot(nDx, nDx) + dot(nDy, nDy));
        float alpha = roughnessFactor * roughnessFactor;
        float alpha2 = alpha * alpha + min(2.0 * (streuung + toksvig), 0.2);
        roughnessFactor = min(1.0, sqrt(sqrt(alpha2)));
      }
      #endif`);
  };
}

const behaelter = document.querySelector('[data-ring]');
if (behaelter) einrichten(behaelter);

function einrichten(hero) {
  const klein = hero.dataset.ring === 'klein';
  // Rückfall: Startseite statisches Ringbild + Kategorie-Knöpfe (.ring-ersatz), Kategorie-Seite eine
  // Textnavigation (.ring-klein-ersatz). Dort bleibt die Klasse „webgl“ stehen (Produkt-3D).
  const ohne3d = (fehler) => {
    console.warn('3D-Ring nicht verfügbar, zeige Ersatz:', fehler.message);
    if (klein) { hero.classList.add('ohne-3d'); html.classList.remove('uebergang-ring'); }
    else html.classList.remove('webgl', 'intro-laeuft');
  };
  const los = () => { try { starte(hero, klein); } catch (f) { ohne3d(f); } };
  try {
    if (!gsap) throw new Error('GSAP fehlt');
    if (!html.classList.contains('webgl')) throw new Error('kein WebGL');
    if (!klein || html.classList.contains('uebergang-ring')) { los(); return; }
    // Kleiner Ring: erst aufbauen, wenn er in die Nähe des Bildes kommt
    const nah = new IntersectionObserver((eintraege) => {
      if (!eintraege.some((e) => e.isIntersecting)) return;
      nah.disconnect();
      los();
    }, { rootMargin: '25% 0px' });
    nah.observe(hero);
  } catch (fehler) {
    ohne3d(fehler);
  }
}

function starte(hero, klein) {
  const NAME = 'ring'; // Name bei der Bühnen-Abstimmung (studio-licht.js)
  const buehne = hero.querySelector('.ring-buehne');
  const link = hero.querySelector('#ring-link');
  const linkText = hero.querySelector('#ring-link-text');
  const hinweis = hero.querySelector('#ring-hinweis'); // nur auf der Startseite
  const ansage = hero.querySelector('#ring-ansage');
  const zurueck = hero.querySelector('#ring-zurueck');
  const weiter = hero.querySelector('#ring-weiter');
  const einblenden = klein ? [] : document.querySelectorAll('[data-intro]'); // erscheinen am Ende des Intros
  const eigene = klein ? Math.max(0, KATEGORIEN.findIndex((k) => k.id === hero.dataset.kategorie)) : -1;
  /** true, solange der Ring-Bereich oben ganz im Bild steht. */
  const heroOben = () => hero.getBoundingClientRect().top > -4;

  // Adaptive Qualität: schwache Geräte bekommen weniger Pixel und kleinere Texturen
  const handy = window.matchMedia('(pointer: coarse)').matches;
  const schwach = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const maxPixel = schwach ? 1.5 : handy ? 1.75 : 2;

  // ---------- Renderer, Szene, Licht ----------
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixel));
  renderer.setClearColor(0x000000, 0);                 // durchsichtig über dem schwarzen Hero
  renderer.toneMapping = THREE.NeutralToneMapping;     // hält den Goldton auch in den Lichtern
  renderer.toneMappingExposure = STUDIO.hero.belichtung;
  buehne.prepend(canvas);

  const H = STUDIO.hero;
  const scene = new THREE.Scene();
  scene.environment = heroUmgebung(renderer);          // warme Lichtflächen auf Schwarz (weiche, breite Spiegelungen)
  const hauptlicht = new THREE.DirectionalLight(new THREE.Color().setRGB(...H.licht.farbe), H.licht.staerke);
  const lichtRichtung = new THREE.Vector3(...H.licht.richtung).normalize();
  hauptlicht.position.copy(lichtRichtung).multiplyScalar(10); // Richtung bleibt beim Anflug gleich → Blitz bleibt oben links
  scene.add(hauptlicht);
  scene.add(new THREE.AmbientLight(new THREE.Color().setRGB(...H.aufhell.farbe), H.aufhell.staerke));

  // Kamera steht im Ursprung und blickt nach -z, der Ring bewegt sich davor
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 400);
  const tanHalb = Math.tan(rad(camera.fov / 2));

  // ---------- Ring ----------
  const gold = erzeugeGold({ color: new THREE.Color().setRGB(...H.farbe), roughness: GRAVUR_RAUHEIT.glatt });
  glanzRuhig(gold);
  const ring = new THREE.Mesh(erzeugeRingGeometrie(THREE), gold);
  scene.add(ring);

  const schein = erzeugeGlanz(2);
  scene.add(schein.objekt);

  // Proben für den Lichtschein: Punkte und Normalen auf der Ringoberfläche (ca. 6700 Stück)
  const proben = (() => {
    const pos = ring.geometry.attributes.position;
    const nor = ring.geometry.attributes.normal;
    const P = RING.profilPunkte + 1;
    const liste = [];
    for (let su = 0; su < RING.segmente; su += 3) {
      for (let j = 0; j < P - 1; j++) {   // alle Profilpunkte: die schmalen Kantenrundungen fangen den Blitz
        const i = su * P + j;
        liste.push(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i));
      }
    }
    return new Float32Array(liste);
  })();

  // ---------- Zustand (GSAP animiert z, angewendet wird beim Zeichnen) ----------
  const z = { t: -ABLAUF.vorlauf, drehung: 0, vorschau: 0, funkeln: 0, vorfuehrung: 0 };
  let ringZiel = 400; // Außendurchmesser des liegenden Rings im Endzustand (Bühnenpixel), siehe groesse()
  let ruheY = 300;    // Bühnen-y der Ringmitte im Endzustand
  let ringRadiusPx = 200;
  let breite = 1;     // Bildgröße, auf die sich Lage und Kamera beziehen (Startseite: ganzer Hero;
  let hoehe = 1;      // kleiner Ring: das gedachte Vollbild, von dem seine Bühne ein Ausschnitt ist)
  let versatzY = 0;   // Lage der Leinwand im gedachten Vollbild (Leinwand-y = Vollbild-y − versatzY)
  let blick = null;   // Blick des großen Rings in Ruhe, siehe blickSetzen()
  let bw = 1;         // Größe der Leinwand in CSS-Pixeln (Startseite: = breite/hoehe)
  let bh = 1;

  const ACHSE_X = new THREE.Vector3(1, 0, 0);
  const ACHSE_Z = new THREE.Vector3(0, 0, 1);
  // Wende: Ringachse zeigt von der Kamera weg. Nach dem Kippen (Oberkante nach vorne) zeigt sie dann nach
  // oben, die Gravur steht aufrecht und läuft von links nach rechts.
  const qWende = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const qKipp = new THREE.Quaternion();
  const qRoll = new THREE.Quaternion();
  const qDreh = new THREE.Quaternion();
  // Lage für die Glanzpunkte: wie der Ring, aber ohne die Drehung um die eigene Achse (Drehung 0)
  const qDrehNull = new THREE.Quaternion().setFromAxisAngle(ACHSE_Z, Math.PI);
  const qGlanz = new THREE.Quaternion();
  const glanzMatrix = new THREE.Matrix4();
  const EINS = new THREE.Vector3(1, 1, 1);
  let glanzFuer = '';  // Lage, für die die Glanzpunkte zuletzt berechnet wurden
  const b = [0, 0, 0, 0];
  const scheine = [{ s: 0, p: new THREE.Vector3() }, { s: 0, p: new THREE.Vector3() }];

  /**
   * Setzt den Ring auf seine Lage zur Intro-Zeit t (Bahn aus dem GIF, proportional auf den Endzustand
   * bezogen: am Ende ist er genau ringZiel breit und steht bei ruheY). Gibt die Kippung zurück.
   * Nie angeschnitten: Wo das große „O“ nicht in die Bühne passt (Höhe, auf dem Handy die Breite),
   * wird es weich begrenzt. Senkrechte Ausdehnung je Durchmesser: cos(Kippung) + Band · sin(Kippung);
   * die nach vorne gekippte Kante wirkt durch die Perspektive größer (Faktor 1 / (1 − q · sin),
   * q = R / Abstand = tan(fov/2) · px / Höhe), daraus die geschlossene Grenze unten.
   */
  function lageSetzen(t) {
    bahnBei(t, b);
    const [durchmesser, mitteY, kippung, schraeg] = b;
    const ziel = (durchmesser / RUHE_DURCHMESSER) * ringZiel;
    const anker = hoehe / 2 + (ruheY - hoehe / 2) * glatt(1.5, 3.6, t); // anfangs Bühnenmitte, am Ende ruheY
    const versatz = (mitteY - RUHE_MITTE_Y) / durchmesser;               // Höhe im Bild wie im GIF (je Durchmesser)
    const k = rad(kippung);
    const c = Math.abs(Math.cos(k)) + BAND * Math.sin(k);
    const mitte = anker + versatz * ziel;
    const platz = Math.max(20, Math.min(mitte, hoehe - mitte) - RAND);
    const grenzeHoehe = platz / (c / 2 + (platz * tanHalb * Math.sin(k)) / hoehe);
    const weich = 0.06 * ziel;
    const px = Math.max(1, sanftMin(sanftMin(ziel, grenzeHoehe, weich), breite * 0.95, weich));
    // Bühnenpixel → Abstand: scheinbarer Durchmesser = 2R · (h/2) / (Abstand · tan(fov/2))
    const abstand = (RING.aussenRadius * hoehe) / (tanHalb * px);
    const weltJePixel = (2 * abstand * tanHalb) / hoehe;
    const y = -(anker + versatz * px - hoehe / 2) * weltJePixel;
    ring.position.set(0, y, -abstand);
    // Liegt der Ring unter der Blicklinie, sieht die Kamera leicht von oben: so ausgleichen, dass der
    // Blickwinkel aufs Band dem GIF entspricht (am Ende ca. 2,5° von unten)
    const ausgleich = Math.atan2(-y, abstand) * (kippung / 90);
    qKipp.setFromAxisAngle(ACHSE_X, k - ausgleich);
    qRoll.setFromAxisAngle(ACHSE_Z, rad(schraeg));
    // Kategorie k liegt bei -90° + k·72°; vorne (nach Wende und Kippen) ist +90°
    qDreh.setFromAxisAngle(ACHSE_Z, Math.PI - (z.drehung + z.vorschau * VORSCHAU + z.vorfuehrung) * SCHRITT);
    ring.quaternion.copy(qRoll).multiply(qKipp).multiply(qWende).multiply(qDreh);
    ring.updateMatrixWorld();
    return kippung;
  }

  function anwenden() {
    const kippung = lageSetzen(z.t);
    camera.updateMatrixWorld();

    // Lichtschein genau an den echten Spiegelungen des Hauptlichts: groß und hell beim Anflug und Kippen,
    // dezent in Ruhe wie im GIF (nach dem Einrasten kurz und sanft etwas heller).
    // Die Drehung um die Ringachse ändert die Spiegelungen nicht (rotationssymmetrisch): gerechnet wird
    // mit Drehung 0, nur neu, wenn sich die Lage wirklich ändert. Beim Drehen steht der Schein also ruhig.
    const lage = `${z.t}|${breite}|${hoehe}|${ringZiel}|${ruheY}`;
    if (lage !== glanzFuer) {
      glanzFuer = lage;
      qGlanz.copy(qRoll).multiply(qKipp).multiply(qWende).multiply(qDrehNull);
      glanzMatrix.compose(ring.position, qGlanz, EINS);
      glanzpunkte(glanzMatrix.elements);
    }
    const huelle = (1 - 0.6 * glatt(78, 87, kippung)) * (1 + 0.2 * z.funkeln);
    scheine.forEach((s, i) => {
      const staerke = huelle * glatt(0.2, 0.85, s.s) * [1, 0.55][i];
      const groesse = RING.aussenRadius * (0.8 + 0.3 * s.s) * (1 - 0.3 * glatt(78, 87, kippung));
      schein.setze(i, s.p, groesse, staerke, 0, 0);
    });
    schein.fertig();
  }

  /**
   * Sucht bis zu zwei Glanzpunkte: Ringpunkte, deren Normale fast genau auf dem Halbvektor zwischen
   * Hauptlicht und Kamera liegt (dort spiegelt das Gold das Licht direkt ins Auge). Wert = Ausrichtung
   * hoch 60; obere Stellen zählen etwas mehr (wie im GIF: oben links hell, unten rechts schwächer).
   * Mindestens 0,5 auseinander. Reine Rechnung, keine Pixel-Abfrage. `e` = Weltmatrix (ohne Drehung).
   */
  function glanzpunkte(e) {
    for (const s of scheine) s.s = 0;
    const L = lichtRichtung;
    const R = RING.aussenRadius;
    for (let i = 0; i < proben.length; i += 6) {
      const x = proben[i], y = proben[i + 1], zz = proben[i + 2];
      const px = e[0] * x + e[4] * y + e[8] * zz + e[12];
      const py = e[1] * x + e[5] * y + e[9] * zz + e[13];
      const pz = e[2] * x + e[6] * y + e[10] * zz + e[14];
      const a = proben[i + 3], bb = proben[i + 4], d = proben[i + 5];
      const nx = e[0] * a + e[4] * bb + e[8] * d;
      const ny = e[1] * a + e[5] * bb + e[9] * d;
      const nz = e[2] * a + e[6] * bb + e[10] * d;
      const vl = Math.hypot(px, py, pz) || 1;
      const vx = -px / vl, vy = -py / vl, vz = -pz / vl;     // zur Kamera (Ursprung)
      if (nx * vx + ny * vy + nz * vz < 0.05) continue;        // von der Kamera abgewandt
      if (nx * L.x + ny * L.y + nz * L.z <= 0) continue;       // Licht trifft die Stelle nicht
      const hx = vx + L.x, hy = vy + L.y, hz = vz + L.z;
      const hl = Math.hypot(hx, hy, hz) || 1;
      const nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl);
      const wert = nh ** 60 * (0.7 + 0.3 * klemm(0.5 + (py - e[13]) / (2 * R)));
      if (wert <= scheine[1].s) continue;
      const nah = scheine.findIndex((s) => s.s > 0 && (s.p.x - px) ** 2 + (s.p.y - py) ** 2 + (s.p.z - pz) ** 2 < 0.25);
      if (nah >= 0) {
        if (wert <= scheine[nah].s) continue;
        scheine[nah].s = 0;
        scheine.sort((u, v) => v.s - u.s);
      }
      scheinSetzen(wert, px, py, pz);
    }
    // Schein leicht zur Kamera hin versetzen, damit der Ring ihn nicht selbst verdeckt
    for (const s of scheine) if (s.s > 0) s.p.multiplyScalar(1 - 0.3 / Math.max(0.5, s.p.length()));
  }
  function scheinSetzen(wert, px, py, pz) {
    scheine[1].s = wert;
    scheine[1].p.set(px, py, pz);
    scheine.sort((u, v) => v.s - u.s);
  }

  // ---------- Gravur (vor dem Intro fertig: das Intro startet erst danach) ----------
  const schrift = '"Faculty Glyphic", Georgia, serif';
  const texturenFertig = document.fonts.load(`400 64px ${schrift}`, 'RINGEHALSKETTNÄBDOUFG')
    .catch(() => {})
    .then(() => new Promise((r) => requestAnimationFrame(() => r())))
    .then(() => {
      // Auflösung der Gravur: am PC 8192 Pixel Umfang (scharfe Schrift), Handy 4096, schwache Geräte 2048.
      // Kleiner Ring dieselbe Auflösung (Nachtrag 11): Standbild und Live-Bild müssen gleich aussehen.
      const gravurBreite = Math.min(schwach ? 2048 : handy ? 4096 : 8192,
        renderer.capabilities.maxTextureSize);
      const { normalMap, detail } = erzeugeGravur(THREE, KATEGORIEN.map((k) => k.gravur), schrift, RING, { breite: gravurBreite });
      const aniso = renderer.capabilities.getMaxAnisotropy();
      normalMap.anisotropy = aniso;
      detail.anisotropy = aniso;
      gold.normalMap = normalMap;
      gold.normalScale.set(1, 1);
      gold.aoMap = detail;          // R: Buchstaben dunkler (wirkt auf die Spiegelungen)
      gold.aoMapIntensity = 1;
      gold.roughnessMap = detail;   // G: poliert, nur die Gravur matt
      gold.roughness = 1;
      gold.metalnessMap = detail;   // B: Gravur mit weniger Metallanteil (Patina)
      gold.metalness = 1;
      gold.needsUpdate = true;
      anfordern();
    })
    .catch((f) => console.warn('Gravur nicht möglich:', f.message));

  // ---------- Zeichnen nur bei Bedarf ----------
  let sichtbar = true;
  let veraltet = false;
  let angefordert = false;
  let zoneVeraltet = true;
  let nachZeichnen = null; // meldet das nächste gezeichnete Bild (Test-Hook ?zeit, Erscheinen des kleinen Rings)
  let erstesBild = false;  // schon einmal mit Gravur gezeichnet?

  function anfordern() {
    if (angefordert) return;
    angefordert = true;
    requestAnimationFrame(zeichnen);
  }
  function zeichnen() {
    angefordert = false;
    if (!sichtbar) { veraltet = true; return; }
    veraltet = false;
    anwenden();
    renderer.render(scene, camera);
    zoneVeraltet = true; // Ring hat sich bewegt: Bildschirmfläche bei Bedarf neu berechnen
    if (nachZeichnen) { nachZeichnen(); nachZeichnen = null; }
    if (!erstesBild && gold.normalMap) { erstesBild = true; pruefen(); }
  }

  // Nur zeichnen, wenn der Ring im Bild ist UND keine andere 3D-Bühne (Vitrine) Vorrang hat.
  // Das erste Bild mit Gravur kommt immer (sonst bliebe die Bühne leer, bis sie an der Reihe ist).
  let imBild = true;
  const pruefen = () => {
    sichtbar = imBild && (darfZeichnen(NAME) || !erstesBild);
    if (sichtbar && veraltet) anfordern();
  };
  new IntersectionObserver(([eintrag]) => {
    imBild = eintrag.isIntersecting;
    buehneMelden(NAME, imBild ? Math.max(eintrag.intersectionRatio, 0.001) : 0, pruefen);
    pruefen();
  }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }).observe(klein ? buehne : hero);
  ['pointerenter', 'pointerdown', 'focusin'].forEach((t) => hero.addEventListener(t, () => buehneBedient(NAME)));

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    // Ersatz zeigen statt einer leeren Fläche (Kategorie-Seite: nur der Ring, das Produkt-3D bleibt)
    if (klein) hero.classList.add('ohne-3d');
    else html.classList.remove('webgl');
  });

  // ---------- Größe nach Bildschirm ----------
  // Die Bühne füllt den ganzen Hero (CSS). Der liegende Ring füllt am Ende ANTEIL der Fensterbreite,
  // begrenzt durch die Höhe (Band + Link + Hinweis müssen unter den Kopf passen). Die Kamera rechnet den
  // Abstand daraus (lageSetzen), bei jeder Größenänderung neu. Ring, Link und Hinweis stehen als Gruppe
  // mittig zwischen Kopf und Unterkante; die Unterkante des Rings geht als --ring-unten ans CSS.
  const steuerung = hero.querySelector('.ring-steuerung');
  const kopf = document.querySelector('.kopf');
  let steuerHoehe = 0;
  const vRuhe = new THREE.Vector3();

  /** Senkrechte Ausdehnung des liegenden Rings (Perspektive inklusive), relativ zu ruheY. */
  function ruheAusdehnung() {
    lageSetzen(ABLAUF.ende);
    camera.updateMatrixWorld();
    const pos = ring.geometry.attributes.position;
    let o = Infinity;
    let u = -Infinity;
    for (let i = 0; i < pos.count; i += 7) {
      const y = aufBildschirm(vRuhe.fromBufferAttribute(pos, i))[1];
      o = Math.min(o, y);
      u = Math.max(u, y);
    }
    return [o - ruheY, u - ruheY];
  }

  function groesse() {
    const w = buehne.clientWidth;
    const h = buehne.clientHeight;
    if (!w || !h || wechselt) return;
    bw = w;
    bh = h;
    renderer.setSize(w, h, false);

    if (klein) {
      // Gedachtes Vollbild (Fenstergröße, Bühne beginnt bei x = 0), die Bühne ist ein Ausschnitt davon:
      // derselbe Blick auf den Ring wie auf der Startseite am Ende des Schrumpfens. Bezug ist der
      // Dokumentanfang, Scrollen ändert also nichts.
      breite = window.innerWidth;
      if (!blick) {
        try { blick = JSON.parse(lies(SPEICHER.blick)); } catch { /* unten Ersatz */ }
        // Direkter Aufruf ohne Startseite: Blick aus der Fenstergröße wie dort (ohne Feinheiten des Layouts)
        if (!blick?.q) blick = { q: Math.min(anteilBei(breite) * breite, 1.3 * window.innerHeight) / window.innerHeight, m: 0 };
      }
      blickSetzen(kleinDurchmesser(h), h / 2);
      zoneVeraltet = true;
      anfordern();
      return;
    }

    breite = w;
    hoehe = h;
    camera.aspect = w / h;
    camera.clearViewOffset(); // nach einem Ring-Übergang (blickSetzen()) und Zurück-Taste
    versatzY = 0;
    camera.updateProjectionMatrix();

    const oben = kopf ? Math.max(0, kopf.getBoundingClientRect().bottom - buehne.getBoundingClientRect().top) : 0;
    if (!hinweis.classList.contains('vorfuehrung')) steuerHoehe = steuerung.offsetHeight; // ohne die große Vorführ-Schrift
    const luecke = Math.round(THREE.MathUtils.clamp(h * 0.025, 12, 28));
    const untenRand = 16;
    const anteil = anteilBei(w);
    const platzBand = h - oben - untenRand - luecke - steuerHoehe;
    ringZiel = Math.max(120, Math.min(anteil * w, 1.3 * h, platzBand / 0.3));
    ringRadiusPx = ringZiel / 2;

    ruheY = h / 2;
    const [o, u] = ruheAusdehnung();
    const gruppe = u - o + luecke + steuerHoehe;
    ruheY = oben + Math.max(0, (h - oben - untenRand - gruppe) / 2) - o;
    hero.style.setProperty('--ring-unten', `${Math.round(ruheY + u + luecke)}px`);
    // Blick in Ruhe für den kleinen Ring der Kategorie-Seiten merken (blickSetzen())
    blick = { q: ringZiel / hoehe, m: (ruheY - hoehe / 2) / ringZiel };
    merke(SPEICHER.blick, JSON.stringify(blick));
    zoneVeraltet = true;
    anfordern();
  }
  /**
   * Der kleine Ring ist der verkleinerte große (Plan, Nachtrag 11): dieselbe Perspektive (Ringdurchmesser
   * je Bildhöhe, blick.q) und dieselbe Lage zur Bildmitte (blick.m, in Durchmessern), nur kleiner. Sonst
   * sähe der kleine, weit entfernte Ring flacher aus als der große, nahe („stellt sich um“).
   * Setzt den Ring mit Durchmesser d auf Leinwand-y cy (waagerecht in der Mitte von breite).
   */
  function blickSetzen(d, cy) {
    ringZiel = d;
    ringRadiusPx = d / 2;
    hoehe = d / blick.q;
    ruheY = hoehe / 2 + blick.m * d;
    versatzY = ruheY - cy;
    camera.aspect = breite / hoehe;
    camera.setViewOffset(breite, hoehe, 0, versatzY, bw, bh);
    camera.updateProjectionMatrix();
  }

  let wechselt = false; // Startseite: Ring schrumpft gerade zur Kategorie-Seite (schrumpfen())
  new ResizeObserver(groesse).observe(buehne);
  if (klein) window.addEventListener('resize', groesse); // Fensterhöhe ändert die Bühne nicht, die Größe aber
  groesse();
  document.fonts.ready.then(groesse); // Höhe von Link und Hinweis steht erst mit den Schriften fest

  // ---------- Ring-Zone: echte Bildschirmfläche des Rings ----------
  // Umriss = konvexe Hülle aller projizierten Ringpunkte. Das Loch = Schnittmenge der
  // beiden projizierten Innenkanten (oben und unten), denn nur dort sieht man hindurch.
  // Berechnet wird nur, wenn sich der Ring seit der letzten Abfrage bewegt hat.
  let zone = null;
  const v = new THREE.Vector3();

  function aufBildschirm(punkt) {
    punkt.applyMatrix4(ring.matrixWorld).project(camera);
    return [((punkt.x + 1) / 2) * bw, ((1 - punkt.y) / 2) * bh]; // Leinwand-Pixel
  }

  function zoneBerechnen() {
    anwenden();
    scene.updateMatrixWorld();
    camera.updateMatrixWorld(); // Kamera hängt nicht in der Szene: Blickmatrix selbst aktualisieren
    const pos = ring.geometry.attributes.position;
    const punkte = [];
    for (let i = 0; i < pos.count; i += 5) punkte.push(aufBildschirm(v.fromBufferAttribute(pos, i)));
    const lochKante = (zAchse) => {
      const kreis = [];
      const r = RING.innenRadius + 0.03;
      for (let k = 0; k < 64; k++) {
        const p = (k / 64) * Math.PI * 2;
        kreis.push(aufBildschirm(v.set(Math.cos(p) * r, Math.sin(p) * r, zAchse)));
      }
      return huelle(kreis);
    };
    zone = {
      mitte: aufBildschirm(v.set(0, 0, 0)),
      umriss: huelle(punkte),
      lochOben: lochKante(RING.breite * 0.42),
      lochUnten: lochKante(-RING.breite * 0.42),
    };
    zoneVeraltet = false;
  }

  /** Bildschirm- in Bühnen-Koordinaten (berücksichtigt das Skalieren beim Wegscrollen). */
  function lokal(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return [(clientX - r.left) * (bw / r.width), (clientY - r.top) * (bh / r.height)];
  }

  /** true, wenn der Zeiger auf dem Ring oder höchstens `rand` Pixel daneben ist. */
  function amRing(clientX, clientY, rand) {
    if (!aktiv) return false;
    if (zoneVeraltet || !zone) zoneBerechnen();
    const p = lokal(clientX, clientY);
    if (!p) return false;
    const [x, y] = p;
    if (abstandZuPolygon(zone.umriss, x, y) > rand) return false;
    const imLoch = abstandZuPolygon(zone.lochOben, x, y) < -rand && abstandZuPolygon(zone.lochUnten, x, y) < -rand;
    return !imLoch;
  }

  /** +1 = rechte Ringhälfte (nächste Kategorie), -1 = linke (vorherige). */
  function seite(clientX, clientY) {
    if (zoneVeraltet || !zone) zoneBerechnen();
    const p = lokal(clientX, clientY);
    return p && p[0] >= zone.mitte[0] ? 1 : -1;
  }

  // Zeiger in der Zone: Cursor wird größer (main.js), der Ring dreht sich als Vorschau
  // leicht zu der Hälfte, auf die ein Klick wirken würde.
  let zeigerAmRing = false;
  let vorschauSeite = 0;
  function vorschau(s) {
    if (s === vorschauSeite || wenigBewegung) return;
    vorschauSeite = s;
    gsap.to(z, { vorschau: s, duration: 0.5, ease: 'power2.out', overwrite: 'auto', onUpdate: anfordern });
  }
  function zoneMelden(drin) {
    if (drin === zeigerAmRing) return;
    zeigerAmRing = drin;
    buehne.classList.toggle('am-ring', drin);
    document.dispatchEvent(new CustomEvent('ringzone', { detail: drin }));
  }
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (zug?.gezogen) return;
    const drin = amRing(e.clientX, e.clientY, ZONE_RAND.maus);
    zoneMelden(drin);
    vorschau(drin && heroOben() ? seite(e.clientX, e.clientY) : 0);
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { zoneMelden(false); vorschau(0); });

  // ---------- Kategorie anzeigen ----------
  const stellung = () => ((Math.round(z.drehung) % ANZAHL) + ANZAHL) % ANZAHL;
  let angezeigt = -1;

  /** Text der Ansage (Live-Region) für Kategorie i. */
  const ansageText = (i) => `${KATEGORIEN[i].name}, ${i + 1} von ${ANZAHL}${i === eigene ? ', diese Seite' : ''}`;

  function zeigeKategorie(i, erstesMal = false) {
    if (i === angezeigt) return;
    angezeigt = i;
    const k = KATEGORIEN[i];
    // Eigene Seite je Kategorie (Nachtrag 7). Kleiner Ring auf der eigenen Kategorie: kein Link (Nachtrag 8)
    const hier = i === eigene;
    if (hier) link.removeAttribute('href');
    else link.href = `${k.id}.html`;
    link.classList.toggle('ist-hier', hier);
    const text = !klein ? k.link : hier ? `${k.kurz} · diese Seite` : `${k.kurz} ansehen`;
    if (!erstesMal) ansage.textContent = ansageText(i);
    if (erstesMal || wenigBewegung) { linkText.textContent = text; return; } // Sichtbarkeit steuert das Intro
    gsap.killTweensOf(linkText);
    gsap.timeline()
      .to(linkText, { autoAlpha: 0, y: -10, duration: 0.18, ease: 'power2.in' })
      .add(() => { linkText.textContent = text; })
      .fromTo(linkText, { y: 10 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out' });
  }

  // ---------- Drehen ----------
  let drehTween = null;

  function dreheZu(ziel, dauer = wenigBewegung ? 0.25 : 0.75) {
    drehTween?.kill();
    drehTween = gsap.to(z, {
      drehung: ziel,
      duration: dauer,
      ease: 'power3.out',
      onUpdate: anfordern,
      onComplete: () => { drehTween = null; funkeln(); },
    });
    zeigeKategorie(((ziel % ANZAHL) + ANZAHL) % ANZAHL);
  }
  // Nach dem Einrasten funkeln die Glanzsterne kurz auf (danach wird wieder nichts gezeichnet)
  function funkeln() {
    if (wenigBewegung) return;
    gsap.killTweensOf(z, 'funkeln');
    gsap.timeline({ onUpdate: anfordern })
      .to(z, { funkeln: 1, duration: 0.2, ease: "power2.out" })
      .to(z, { funkeln: 0, duration: 0.9, ease: 'sine.inOut' });
  }
  const schritt = (richtung) => { benutzt(); dreheZu(Math.round(z.drehung) + richtung); };

  // Hinweis passend zum Gerät; nach der ersten Benutzung blendet er aus
  if (hinweis) {
    hinweis.textContent = window.matchMedia('(pointer: coarse)').matches
      ? 'Tippe links oder rechts auf den Ring'
      : 'Klicke links oder rechts auf den Ring';
  }
  let schonBenutzt = false;
  function benutzt() {
    if (schonBenutzt) return;
    schonBenutzt = true;
    if (hinweis) gsap.to(hinweis, { autoAlpha: 0, duration: wenigBewegung ? 0 : 0.6, delay: wenigBewegung ? 0 : 0.4 });
  }

  // ---------- Vorführung der Bedienung (nur direkt nach dem ersten Intro der Sitzung) ----------
  // Ca. 2,6 s: Der Ring dreht sich ein Stück Richtung nächstes Wort und federt zurück, einmal rechts,
  // einmal links; der Hinweis ist währenddessen groß und hell (CSS .vorfuehrung). Keine Pfeile.
  // Jede Eingabe bricht sofort ab. Der Ring bleibt bedienbar: Die Vorführung ist nur ein Versatz
  // (z.vorfuehrung) auf der echten Drehung. Reduzierte Bewegung: nur der hervorgehobene Hinweis.
  const EINGABEN = ['wheel', 'pointerdown', 'keydown', 'touchstart'];
  let vorfuehrung = null;
  function vorfuehrungEnde() {
    if (!vorfuehrung) return;
    vorfuehrung.kill();
    vorfuehrung = null;
    EINGABEN.forEach((t) => window.removeEventListener(t, vorfuehrungEnde, true));
    hinweis.classList.remove('vorfuehrung');
    if (z.vorfuehrung) gsap.to(z, { vorfuehrung: 0, duration: 0.2, ease: 'power2.out', onUpdate: anfordern });
  }
  function vorfuehren(mitBewegung) {
    if (schonBenutzt || vorfuehrung) return;
    hinweis.classList.add('vorfuehrung');
    EINGABEN.forEach((t) => window.addEventListener(t, vorfuehrungEnde, { capture: true, passive: true }));
    const dreh = (wert, dauer, ease) => ({ vorfuehrung: wert, duration: dauer, ease, onUpdate: anfordern });
    vorfuehrung = gsap.timeline({ onComplete: vorfuehrungEnde });
    if (mitBewegung) {
      vorfuehrung
        .to(z, dreh(VORFUEHR_WEG, 0.55, 'power2.inOut'), 0.2)          // rechts: Richtung nächstes Wort
        .to(z, dreh(0, 0.7, 'back.out(2.4)'))                          // federt zurück
        .to(z, dreh(-VORFUEHR_WEG * 0.8, 0.45, 'power2.inOut'), '+=0.05') // einmal links
        .to(z, dreh(0, 0.7, 'back.out(2.4)'));
    } else {
      vorfuehrung.to({}, { duration: 2.6 });
    }
  }

  // Enter am Ring: denselben echten Link auslösen (main.js legt den Seitenübergang darüber)
  function oeffnen() {
    link.click(); // href zeigt immer auf die angezeigte Kategorie (bei laufender Drehung: das Ziel)
  }

  // ---------- Intro ----------
  let aktiv = false;
  let intro = null;
  let ueberspringEreignis = null; // dieses Ereignis hat nur das Intro beendet, nichts weiter
  let uebersprungen = false;      // Intro nicht von selbst zu Ende gelaufen: keine Vorführung
  const UEBERSPRINGEN = ['wheel', 'pointerdown', 'keydown', 'touchstart', 'scroll'];
  // Beim Laden lösen ScrollTrigger und Lenis selbst Scroll-Ereignisse aus (Position 0):
  // Nur echtes Scrollen beendet das Intro.
  const gescrollt = (e) => (e.type !== 'scroll' || window.scrollY > 4 ? ueberspringen(e) : undefined);

  function introFertig() {
    if (aktiv) return;
    aktiv = true;
    intro = null;
    html.classList.remove('intro-laeuft');
    UEBERSPRINGEN.forEach((t) => window.removeEventListener(t, gescrollt, true));
    anfordern();
    // Bedienung kurz vorführen: nur einmal je Sitzung und nur nach einem echten Intro (bei reduzierter
    // Bewegung läuft kein Intro: dann nur der Hinweis, ohne Bewegung)
    if (!testModus && !schonVorgefuehrt && !uebersprungen && (mitIntro || wenigBewegung)) {
      merke(SPEICHER.vorfuehrung, '1');
      vorfuehren(mitIntro);
    }
  }
  function ueberspringen(e) {
    if (aktiv) return;
    uebersprungen = true;
    ueberspringEreignis = e || null;
    if (intro) {
      intro.progress(1); // springt in den Endzustand (z.t = Ende), onComplete ruft introFertig
    } else {
      // Intro noch nicht gestartet (Texturen in Arbeit): direkt in den Endzustand
      z.t = ABLAUF.ende;
      gsap.set([canvas, ...einblenden], { autoAlpha: 1 });
    }
    introFertig();
  }

  // Test-Hook für den Bildvergleich mit dem GIF: ?zeit=<Sekunden> friert das Intro genau dort ein.
  // Er gilt unabhängig vom Sitzungsspeicher (liest und schreibt ihn nicht). Nur Startseite.
  const testZeit = klein ? NaN : parseFloat(new URLSearchParams(window.location.search).get('zeit'));
  const testModus = Number.isFinite(testZeit);

  // Rückkehr: mit der Kategorie vorne starten, von der der Besucher kommt (kleiner Ring: die eigene).
  // Nur bei echter Rückkehr (Link von einer Seite der Website oder Zurück-Taste). Neu laden oder neuer
  // Aufruf = Ankommen: immer „Ringe“ vorne, der Ring im Intro ist ja selbst ein Ring.
  const start = klein ? eigene : testModus || !rueckkehr() ? 0 : Math.max(0, KATEGORIEN.findIndex((k) => k.id === lies(SPEICHER.kategorie)));
  z.drehung = start;
  zeigeKategorie(start, true);
  if (start || klein) ansage.textContent = ansageText(start); // Rückkehr bzw. Kategorie-Seite: Stand nennen

  // Das Intro läuft bei jedem Aufruf der Startseite (Wunsch des Nutzers, 15.12.), wenn das Kopf-Skript es
  // vorgesehen hat (nicht bei reduzierter Bewegung, nicht wenn das Laden zu lange gedauert hat) und die
  // Seite oben steht. Die Vorführung der Bedienung danach kommt nur einmal je Sitzung.
  const schonVorgefuehrt = !testModus && lies(SPEICHER.vorfuehrung) === '1';
  const mitIntro = !klein && html.classList.contains('intro-laeuft') && !wenigBewegung && heroOben();

  if (klein) {
    // Kleiner Ring: sofort bedienbar, kein Intro, keine Vorführung.
    z.t = ABLAUF.ende;
    aktiv = true;
    // Kommt der Besuch über den Ring-Übergang von der Startseite, steht dort schon ein Standbild
    // (#ring-standbild, Kopf-Skript). Der Canvas ersetzt es im selben Bild, sobald er mit Gravur gezeichnet
    // ist, beim Morph (View Transition) aber erst nach dessen Ende: Während des Morphs zeigt der Browser
    // das Standbild, ein schon sichtbarer Canvas stünde doppelt im Bild.
    const direkt = html.classList.contains('uebergang-ring') || wenigBewegung;
    if (html.classList.contains('uebergang-ring') && window.scrollY) window.scrollTo(0, 0); // oben ankommen
    gsap.set(canvas, { autoAlpha: 0 });
    Promise.all([
      Promise.race([texturenFertig, new Promise((r) => setTimeout(r, 2500))]),
      window.ringUebergang,
    ]).then(() => {
      nachZeichnen = () => {
        if (direkt) gsap.set(canvas, { autoAlpha: 1 });
        else gsap.to(canvas, { autoAlpha: 1, duration: 0.4, ease: 'sine.out' });
        html.classList.remove('uebergang-ring');
        document.getElementById('ring-standbild')?.remove();
      };
      anfordern();
    });
  } else if (mitIntro) {
    gsap.set([canvas, ...einblenden], { autoAlpha: 0 });
    html.classList.remove('intro-laeuft'); // ab jetzt steuert GSAP die Sichtbarkeit
    UEBERSPRINGEN.forEach((t) => window.addEventListener(t, gescrollt, { capture: true, passive: true }));

    // Start erst, wenn die Gravur fertig ist (höchstens 2,5 s warten)
    const starteIntro = () => {
      if (aktiv || intro) return;
      const V = ABLAUF.vorlauf;
      // Der ganze Ablauf (Bahn, Licht, Schein) folgt aus z.t, siehe anwenden()
      intro = gsap.timeline({ delay: 0.15, onUpdate: anfordern, onComplete: introFertig })
        .to(canvas, { autoAlpha: 1, duration: V + 0.05, ease: 'sine.out' }, 0)
        .fromTo(z, { t: -V }, { t: ABLAUF.ende, duration: ABLAUF.ende + V, ease: 'none' }, 0)
        .to(einblenden, { autoAlpha: 1, duration: 0.7, ease: 'power2.out', stagger: 0.08 }, ABLAUF.bedienung + V);
      if (testModus) {
        if (testZeit >= ABLAUF.ende) { ueberspringen(); html.dataset.zeit = 'fest'; return; }
        intro.pause().seek(Math.max(0, testZeit + V));
        z.t = Math.max(-V, testZeit);
        gsap.set(canvas, { autoAlpha: 1 });
        nachZeichnen = () => { html.dataset.zeit = 'fest'; };
        anfordern();
      }
    };
    Promise.race([texturenFertig, new Promise((r) => setTimeout(r, 2500))]).then(starteIntro);
  } else {
    z.t = ABLAUF.ende; // sofort der Endzustand: Ring liegt, Gravur vorne
    html.classList.remove('intro-laeuft');
    introFertig();
    // Der Ring erscheint mit fertiger Gravur (sonst kurz ein Ring ohne Wort); höchstens 2,5 s warten
    gsap.set(canvas, { autoAlpha: 0 });
    Promise.race([texturenFertig, new Promise((r) => setTimeout(r, 2500))]).then(() => {
      gsap.to(canvas, { autoAlpha: 1, duration: wenigBewegung ? 0 : 0.4, ease: 'sine.out' });
    });
  }

  // ---------- Mausrad: 1 Ruck = 1 Kategorie, nur in der Ring-Zone ----------
  let radSumme = 0;
  let radLetztes = 0;
  let radGesperrtBis = 0;
  // Zeitpunkt des letzten Rad-Ereignisses, das die SEITE bewegt hat (nicht vom Ring abgefangen).
  // Das Fenster sieht nur Ereignisse, die der Ring durchgelassen hat (sonst stopPropagation).
  // So holt sich der Ring das Rad nicht mitten in einer Geste: weder wenn ein Trackpad nach dem
  // Hochscrollen oben ankommt und nachschwingt, noch direkt nachdem er das Rad an der ersten
  // bzw. letzten Kategorie freigegeben hat.
  let seiteRadUm = -Infinity;
  // (Nicht auf defaultPrevented prüfen: Lenis ruft am Fenster selbst preventDefault auf.)
  window.addEventListener('wheel', () => { seiteRadUm = performance.now(); }, { passive: true });

  hero.addEventListener('wheel', (e) => {
    // Das Ereignis, das das Intro beendet hat, scrollt einfach normal weiter
    if (!aktiv || e === ueberspringEreignis) return;
    if (e.ctrlKey || !heroOben()) return;                     // Zoomen bzw. Seite schon weitergescrollt
    if (!amRing(e.clientX, e.clientY, ZONE_RAND.maus)) { radSumme = 0; return; } // neben dem Ring: Seite scrollt
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
    if (Math.abs(dy) < Math.abs(e.deltaX)) return;           // seitliches Wischen: nicht abfangen
    const jetzt = performance.now();

    // Gesperrt, solange die Drehung läuft und das Rad/Trackpad noch nachschwingt
    if (jetzt < radGesperrtBis || drehTween) {
      radGesperrtBis = Math.max(radGesperrtBis, jetzt + RAD_RUHE);
      radLetztes = jetzt;
      e.preventDefault();
      e.stopPropagation(); // Lenis (lauscht am Fenster) soll die Seite nicht bewegen
      return;
    }

    // Die Seite scrollt gerade noch (dieselbe Geste): Rad bleibt bei der Seite
    if (jetzt - seiteRadUm < UEBERNAHME_PAUSE) { radSumme = 0; return; }

    const richtung = Math.sign(dy);
    const amRand = (richtung > 0 && stellung() === ANZAHL - 1) || (richtung < 0 && stellung() === 0);
    if (amRand || richtung === 0) { radSumme = 0; return; }  // freigeben: Seite scrollt normal

    e.preventDefault();
    e.stopPropagation();
    if (jetzt - radLetztes > RAD_RUHE || Math.sign(radSumme) !== richtung) radSumme = 0;
    radLetztes = jetzt;
    radSumme += dy;
    if (Math.abs(radSumme) >= RAD_SCHWELLE) {
      radSumme = 0;
      schritt(richtung);
      radGesperrtBis = jetzt + (drehTween ? drehTween.duration() * 1000 : 0) + RAD_RUHE;
    }
  }, { passive: false });

  // ---------- Ziehen / seitlich wischen, Klick / Tippen (nur in der Ring-Zone) ----------
  let zug = null;

  buehne.addEventListener('pointerdown', (e) => {
    if (!aktiv || e === ueberspringEreignis || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (!amRing(e.clientX, e.clientY, e.pointerType === 'mouse' ? ZONE_RAND.maus : ZONE_RAND.touch)) return;
    zug = { id: e.pointerId, x0: e.clientX, y0: e.clientY, start: z.drehung, gezogen: false, lx: e.clientX, lt: e.timeStamp, v: 0 };
  });

  buehne.addEventListener('pointermove', (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    const dx = e.clientX - zug.x0;
    const dy = e.clientY - zug.y0;
    if (!zug.gezogen) {
      if (Math.abs(dx) < ZIEH_SCHWELLE || Math.abs(dx) < Math.abs(dy)) return;
      zug.gezogen = true;
      zug.x0 = e.clientX; // ab hier mitdrehen, ohne Sprung
      drehTween?.kill();
      drehTween = null;
      gsap.killTweensOf(z, 'vorschau');
      z.drehung += z.vorschau * VORSCHAU; // Vorschau in die echte Drehung übernehmen, ohne Sprung
      z.vorschau = 0;
      vorschauSeite = 0;
      zug.start = z.drehung;
      benutzt();
      buehne.setPointerCapture(e.pointerId);
      buehne.classList.add('zieht');
    }
    // Die Vorderkante des Rings folgt dem Finger bzw. der Maus
    z.drehung = zug.start - (e.clientX - zug.x0) / ringRadiusPx / SCHRITT;
    const dt = Math.max(1, e.timeStamp - zug.lt);
    zug.v = 0.8 * ((e.clientX - zug.lx) / dt) + 0.2 * zug.v; // px/ms, geglättet
    zug.lx = e.clientX;
    zug.lt = e.timeStamp;
    zeigeKategorie(stellung());
    anfordern();
  });

  function zugEnde(e, abgebrochen) {
    if (!zug || e.pointerId !== zug.id) return;
    const war = zug;
    zug = null;
    buehne.classList.remove('zieht');
    if (war.gezogen) {
      // Einrasten auf der nächsten Stellung, ein schneller Wisch zählt etwas weiter
      const schwung = (war.v * 120) / ringRadiusPx / SCHRITT;
      let ziel = Math.round(z.drehung - THREE.MathUtils.clamp(schwung, -1, 1));
      // Schon ein Viertel Schritt reicht für die nächste Kategorie (ein Schritt ist auf dem großen Ring ein weiter Weg)
      const weg = z.drehung - war.start;
      if (ziel === Math.round(war.start) && Math.abs(weg) > 0.25) ziel += Math.sign(weg);
      dreheZu(ziel, 0.6);
    } else if (!abgebrochen) {
      schritt(seite(e.clientX, e.clientY)); // Klick/Tippen: rechte Hälfte vor, linke zurück
    }
  }
  buehne.addEventListener('pointerup', (e) => zugEnde(e, false));
  buehne.addEventListener('pointercancel', (e) => zugEnde(e, true)); // z. B. Handy scrollt senkrecht

  // ---------- Tastatur und Knöpfe ----------
  buehne.addEventListener('keydown', (e) => {
    if (!aktiv || e === ueberspringEreignis) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); schritt(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); schritt(-1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); oeffnen(); }
  });
  zurueck.addEventListener('click', () => schritt(-1));
  weiter.addEventListener('click', () => schritt(1));
  // Der Link unter dem Ring ist ein normaler Link auf die Kategorie-Seite. Kleiner Ring: Seitenwechsel
  // mit der üblichen Überblendung (main.js). Startseite: eigener Übergang, siehe unten.

  // ---------- Startseite → Kategorie-Seite: Der Ring wird zum kleinen Ring (Plan, Nachtrag 8 und 11) ----------
  // Ziel = Lage des kleinen Rings auf der Kategorie-Seite, aus denselben Regeln: Bühne oben bei
  // --ring-klein-oben, Höhe --ring-klein-hoehe (CSS), Durchmesser kleinDurchmesser(), Blick wie der große
  // Ring, nur kleiner (blickSetzen()). Ein Standbild des kleinen Rings in seinem Endzustand (diese Kamera, dieses Licht,
  // diese Kategorie vorne) geht per sessionStorage mit und steht dort pixelgenau an seiner Stelle.
  // Mit Cross-Document View Transitions (Chrome/Edge ab 126, Safari ab 18.2) morpht der Browser eine
  // 2D-Kopie des großen Rings in dieses Standbild (morphen()); sonst schrumpft der Ring per GSAP an die
  // Zielstelle und die Seite wechselt ohne Überblendung (schrumpfen()). Reduzierte Bewegung: normaler Wechsel.
  const MIT_VT = 'CSSViewTransitionRule' in window;
  if (!klein && !wenigBewegung && !testModus) {
    link.addEventListener('click', (e) => {
      if (!aktiv || wechselt || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); // main.js legt dann keine Überblendung darüber
      if (MIT_VT) morphen(link.href); else schrumpfen(link.href);
    });
    // Zurück-Taste (Seite aus dem bfcache): wieder der große Ring
    window.addEventListener('pageshow', (e) => {
      if (!e.persisted || !wechselt) return;
      wechselt = false;
      aktiv = true;
      html.classList.remove('ring-wechsel');
      buehne.querySelector('.ring-kopie')?.remove();
      canvas.style.visibility = '';
      gsap.set([steuerung, '.fuss-schmal'], { clearProps: 'opacity,visibility' });
      groesse();
    });
  }

  /** Lage des kleinen Rings in Bühnen-Pixeln der Startseite: { d: Durchmesser, y: Mitte, hRel: Kastenhöhe je d }. */
  function kleinMasse() {
    const r = messe('top:var(--ring-klein-oben);height:var(--ring-klein-hoehe)');
    const d = kleinDurchmesser(r.height);
    return { d, y: r.top + r.height / 2 - buehne.getBoundingClientRect().top, hRel: Math.min(KASTEN.h, r.height / d) };
  }

  /** Eingaben sperren, laufende Bewegungen beenden. */
  function anhalten() {
    wechselt = true;
    aktiv = false;
    vorfuehrungEnde();
    drehTween?.progress(1);
    gsap.killTweensOf(z);
    zoneMelden(false);
  }

  /**
   * Ausschnitt des gerade gezeichneten Bilds um die Ringmitte (breite/2, ruheY − versatzY), (KASTEN.b, hRel) × ringZiel,
   * auf ganze Bildpunkte gelegt. x, y: linke obere Ecke relativ zur Ringmitte (CSS-Pixel).
   * Muss direkt nach renderer.render() laufen (der WebGL-Puffer ist danach nicht mehr garantiert).
   */
  function ausschnitt(hRel) {
    const pr = renderer.getPixelRatio();
    const sx = Math.round((breite / 2 - (KASTEN.b * ringZiel) / 2) * pr);
    const cy = ruheY - versatzY;
    const sy = Math.round((cy - (hRel * ringZiel) / 2) * pr);
    const bild = document.createElement('canvas');
    bild.width = Math.round(KASTEN.b * ringZiel * pr);
    bild.height = Math.round(hRel * ringZiel * pr);
    bild.getContext('2d').drawImage(canvas, sx, sy, bild.width, bild.height, 0, 0, bild.width, bild.height);
    return { bild, x: sx / pr - breite / 2, y: sy / pr - cy, b: bild.width / pr, h: bild.height / pr };
  }

  /** View Transition: 2D-Kopie des großen Rings mit view-transition-name „ring“ an seine Stelle. */
  function morphen(ziel) {
    anhalten();
    Object.assign(z, { vorschau: 0, vorfuehrung: 0, funkeln: 0 });
    anwenden();
    renderer.render(scene, camera);
    const mass = kleinMasse();
    try {
      const { bild, x, y, b, h } = ausschnitt(mass.hRel);
      bild.className = 'ring-kopie';
      bild.setAttribute('aria-hidden', 'true');
      bild.style.cssText = `left:${breite / 2 + x}px;top:${ruheY - versatzY + y}px;width:${b}px;height:${h}px`;
      buehne.append(bild);
      canvas.style.visibility = 'hidden'; // sonst stünde der Ring zusätzlich in der überblendeten Seite
    } catch { /* ohne Kopie: Der Ring blendet mit der Seite über */ }
    blickSetzen(mass.d, mass.y);
    weiterleiten(ziel, mass.hRel);
  }

  /** Ohne View Transitions: Der Ring schrumpft per GSAP an die Stelle des kleinen Rings. */
  function schrumpfen(ziel) {
    anhalten();
    const mass = kleinMasse();
    const p = { d: ringZiel, y: ruheY };
    html.classList.add('ring-wechsel'); // Hintergrund wird zur Seitenfarbe (CSS)
    gsap.timeline({ onComplete: () => weiterleiten(ziel, mass.hRel) })
      .to([steuerung, '.fuss-schmal'], { autoAlpha: 0, duration: 0.3, ease: 'power2.out' }, 0)
      .to(z, { vorschau: 0, vorfuehrung: 0, funkeln: 0, duration: 0.4, ease: 'power2.out' }, 0)
      .to(p, {
        d: mass.d, y: mass.y, duration: 0.85, ease: 'power3.inOut',
        onUpdate: () => { blickSetzen(p.d, p.y); anfordern(); }, // reine Verkleinerung des Bilds
      }, 0);
  }

  /** Standbild des kleinen Rings (Endzustand) speichern, dann zur Kategorie-Seite. */
  function weiterleiten(ziel, hRel) {
    anwenden();
    renderer.render(scene, camera); // frisches Bild: daraus das Standbild (gleiche Aufgabe, Puffer noch voll)
    try {
      const { bild, x, y, b, h } = ausschnitt(hRel);
      sessionStorage.setItem(SPEICHER.bild, JSON.stringify({ src: bild.toDataURL('image/webp', 0.92), x, y, b, h }));
    } catch { /* ohne Standbild: Der kleine Ring erscheint, sobald er gezeichnet ist */ }
    merke(SPEICHER.uebergang, 'ring');
    window.location.href = ziel;
  }

  html.dataset.ring = 'bereit';
}

// ---------- Kleine Geometrie-Helfer (Bildschirm-Pixel) ----------

/** Konvexe Hülle (Andrew's Monotone Chain). */
function huelle(punkte) {
  const p = punkte.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const unten = [];
  for (const q of p) {
    while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop();
    unten.push(q);
  }
  const oben = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop();
    oben.push(q);
  }
  return unten.slice(0, -1).concat(oben.slice(0, -1));
}

/** Abstand zum Rand eines konvexen Polygons: negativ innen, positiv außen. */
function abstandZuPolygon(poly, x, y) {
  let innen = poly.length >= 3;
  let vorzeichen = 0;
  let min = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const k = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1);
    if (k !== 0) {
      if (!vorzeichen) vorzeichen = Math.sign(k);
      else if (Math.sign(k) !== vorzeichen) innen = false;
    }
    const dx = x2 - x1;
    const dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    min = Math.min(min, Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)));
  }
  return innen ? -min : min;
}

