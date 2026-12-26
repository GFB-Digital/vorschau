// stueck.js – Produktseite: Punkte zum Wischen (Handy) und Großansicht per Klick
import { scrollenAnhalten } from './reveal.js';

const spur = document.querySelector('.stueck-bilder');
const punkte = [...document.querySelectorAll('.stueck-punkte button')];
const lupe = document.querySelector('.lupe');

// Handy: Die Bilder liegen nebeneinander, die Punkte zeigen, wo man ist
const merken = () => {
  const nr = Math.round(spur.scrollLeft / spur.clientWidth);
  punkte.forEach((p, i) => p.setAttribute('aria-current', String(i === nr)));
};
spur.addEventListener('scroll', merken, { passive: true });
punkte.forEach((p, i) => p.addEventListener('click', () => spur.scrollTo({ left: i * spur.clientWidth, behavior: 'smooth' })));

spur.addEventListener('click', (e) => {
  const bild = e.target.closest('button')?.querySelector('img');
  if (!bild) return;
  const gross = lupe.querySelector('img');
  gross.src = bild.currentSrc || bild.src;
  gross.alt = bild.alt;
  scrollenAnhalten(true);
  lupe.showModal();
});
lupe.addEventListener('click', () => lupe.close());
lupe.addEventListener('close', () => scrollenAnhalten(false));
