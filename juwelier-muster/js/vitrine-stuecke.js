// vitrine-stuecke.js – die vier Beispielstücke der Produkt-Bühne, komplett im Code erzeugt (keine Modelle)
//
// Leistungs-Budget: je Stück höchstens ca. 60k Dreiecke und 1–3 Draw-Calls.
//   - Alles Gold eines Stücks ist zu EINER Geometrie verschmolzen (1 Draw-Call),
//   - alle Steine eines Stücks zu einer zweiten (1 Draw-Call),
//   - die Kettenglieder der Halskette sind ein InstancedMesh (1 Draw-Call für alle Glieder).
// Maßstab: Jedes Stück wird so verschoben und skaliert, dass es in eine Kugel mit Radius 1 um den
// Ursprung passt. Die Kamera muss also nur eine Größe kennen.
//
// Steine: Brillantschliff mit echten Facetten (Tafel, Sterne, Haupt- und Rondistfacetten oben,
// Pavillon unten), flach schattiert. Kein Glas/transmission: Jede Facette spiegelt die Umgebung
// mit vielen kleinen Lichtpunkten (siehe studioUmgebung({ funken })) und blitzt so beim Drehen auf.

import { erzeugeRingGeometrie } from './ring-form.js';

/**
 * Baut EIN Stück (id = ringe | halsketten | armbaender | ohrringe); jede Kategorie-Seite braucht nur ihres.
 * Rückgabe: { id, name, gruppe, ruhe: { dreh, kipp }, fokus: Vector3 (lokal, Hauptstein), dreiecke, drawCalls }
 */
export function erzeugeStueck(THREE, id, gold, stein) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const AUF = V(0, 1, 0);

  // ---------- Helfer ----------

  /** Matrix aus Position, Drehung (Quaternion oder Euler-Array) und Skalierung. */
  function matrix(pos = [0, 0, 0], dreh = [0, 0, 0], skala = [1, 1, 1]) {
    const q = dreh.isQuaternion ? dreh : new THREE.Quaternion().setFromEuler(new THREE.Euler(...dreh));
    return new THREE.Matrix4().compose(V(...pos), q, V(...skala));
  }

  /** Mehrere Geometrien (nur Position + Normale) zu einer indizierten Geometrie verschmelzen. */
  function verschmelze(geos) {
    let nPos = 0;
    let nIdx = 0;
    for (const g of geos) {
      nPos += g.attributes.position.count;
      nIdx += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(nPos * 3);
    const nor = new Float32Array(nPos * 3);
    const idx = new Uint32Array(nIdx);
    let o = 0;
    let k = 0;
    for (const g of geos) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.array[i] + o;
      else for (let i = 0; i < n; i++) idx[k++] = i + o;
      o += n;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    return geo;
  }

  /** Runder Brillant, Rondiste (Gürtel) bei y = 0, Tafel oben (+y). r = Radius der Rondiste. */
  function brillant(r) {
    const tafel = 0.56 * r;                         // Tafel: 56 % des Durchmessers
    const krone = Math.tan(THREE.MathUtils.degToRad(34.5));
    const pav = Math.tan(THREE.MathUtils.degToRad(40.8));
    const g = 0.02 * r;                             // halbe Rondistenhöhe
    const hKrone = (rad) => g + (r - rad) * krone;  // Höhe auf dem Kronen-Kegel
    const P = (rad, grad, h) => {
      const w = THREE.MathUtils.degToRad(grad);
      return V(rad * Math.sin(w), h, rad * Math.cos(w));
    };
    const T = (k) => P(tafel, k * 45, hKrone(tafel));                  // Tafel-Ecken
    const rs = tafel + (r - tafel) * 0.45;
    const S = (k) => P(rs, (k + 0.5) * 45, hKrone(rs) + 0.012 * r);    // Sternspitzen
    const Go = (j) => P(r, j * 22.5, g);                                 // Rondiste oben
    const Gu = (j) => P(r, j * 22.5, -g);                                // Rondiste unten
    const C = V(0, -g - r * pav, 0);                                     // Kalette (Spitze unten)
    const f = 0.78;
    const L = (k) => P(r * f, (k + 0.5) * 45, -g - r * pav * (1 - f));  // Enden der Pavillon-Hauptfacetten
    const mitteTafel = V(0, hKrone(tafel), 0);

    const dreiecke = [];
    const d = (a, b, c) => dreiecke.push(a, b, c);
    for (let k = 0; k < 8; k++) {
      d(mitteTafel, T(k), T(k + 1));                 // Tafel
      d(T(k), S(k), T(k + 1));                       // Sternfacette
      d(T(k), S(k - 1), Go(2 * k));                  // Hauptfacette der Krone (Drachen, 2 Dreiecke)
      d(T(k), Go(2 * k), S(k));
      d(S(k), Go(2 * k), Go(2 * k + 1));             // obere Rondistfacetten
      d(S(k), Go(2 * k + 1), Go(2 * k + 2));
      d(C, L(k - 1), Gu(2 * k));                     // Pavillon-Hauptfacette (2 Dreiecke)
      d(C, Gu(2 * k), L(k));
      d(L(k), Gu(2 * k), Gu(2 * k + 1));             // untere Rondistfacetten
      d(L(k), Gu(2 * k + 1), Gu(2 * k + 2));
    }
    for (let j = 0; j < 16; j++) { d(Go(j), Gu(j), Gu(j + 1)); d(Go(j), Gu(j + 1), Go(j + 1)); } // Rondiste

    // Alle Dreiecke nach außen ausrichten (der Stein ist konvex) und flach schattieren
    const innen = V(0, -0.2 * r, 0);
    const pos = new Float32Array(dreiecke.length * 3);
    const e1 = V(0, 0, 0);
    const e2 = V(0, 0, 0);
    for (let i = 0; i < dreiecke.length; i += 3) {
      let [a, b, c] = dreiecke.slice(i, i + 3);
      e1.subVectors(b, a);
      e2.subVectors(c, a);
      const n = e1.clone().cross(e2);
      const mitte = a.clone().add(b).add(c).divideScalar(3).sub(innen);
      if (n.dot(mitte) < 0) [b, c] = [c, b];
      [a, b, c].forEach((p, j) => p.toArray(pos, (i + j) * 3));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.computeVertexNormals(); // nicht indiziert = eine Normale je Facette
    return geo;
  }
  const pavillonTiefe = (r) => 0.02 * r + r * Math.tan(THREE.MathUtils.degToRad(40.8));

  /** Torus mit Achse y (liegt waagerecht in der xz-Ebene). */
  function torusY(radius, rohr, segRohr = 10, segUm = 40) {
    return new THREE.TorusGeometry(radius, rohr, segRohr, segUm).rotateX(Math.PI / 2);
  }

  /**
   * Stein in einer Zarge (Goldrand + Fassungsschale darunter). Lokal: Rondiste bei y = 0, Tafel +y.
   * `m` setzt das Ganze an seinen Platz. Liefert { stein: [geo], gold: [geos] }.
   */
  function zarge(r, m) {
    const tiefe = pavillonTiefe(r);
    const rand = torusY(r * 1.06, r * 0.11, 10, 40).translate(0, r * 0.02, 0);
    const schale = new THREE.CylinderGeometry(r * 1.08, r * 0.42, tiefe * 0.95, 40, 1, false).translate(0, -tiefe * 0.475 - r * 0.02, 0);
    return {
      stein: [brillant(r).applyMatrix4(m)],
      gold: [rand.applyMatrix4(m), schale.applyMatrix4(m)],
    };
  }

  /** Zylinder als Draht zwischen zwei Punkten, mit runden Enden. */
  function draht(a, b, r, seg = 10) {
    const richtung = b.clone().sub(a);
    const laenge = richtung.length();
    const q = new THREE.Quaternion().setFromUnitVectors(AUF, richtung.clone().normalize());
    const mitte = a.clone().add(b).multiplyScalar(0.5);
    return [
      new THREE.CylinderGeometry(r, r, laenge, seg, 1, true).applyMatrix4(matrix(mitte.toArray(), q)),
      new THREE.SphereGeometry(r, seg, 6).translate(a.x, a.y, a.z),
      new THREE.SphereGeometry(r, seg, 6).translate(b.x, b.y, b.z),
    ];
  }

  /** Inhalt so verschieben/skalieren, dass er in eine Kugel mit Radius 1 um den Ursprung passt. */
  function einpassen(gruppe, fokus) {
    const box = new THREE.Box3().setFromObject(gruppe);
    const kugel = box.getBoundingSphere(new THREE.Sphere());
    const s = 1 / kugel.radius;
    const huelle = new THREE.Group();
    gruppe.position.copy(kugel.center).multiplyScalar(-s);
    gruppe.scale.setScalar(s);
    huelle.add(gruppe);
    fokus.sub(kugel.center).multiplyScalar(s);
    return huelle;
  }

  function zaehle(gruppe) {
    let dreiecke = 0;
    let drawCalls = 0;
    gruppe.traverse((o) => {
      if (!o.isMesh) return;
      const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      dreiecke += n * (o.isInstancedMesh ? o.count : 1);
      drawCalls++;
    });
    return { dreiecke: Math.round(dreiecke), drawCalls };
  }

  function stueck(id, name, inhalt, fokus, ruhe) {
    const gruppe = einpassen(inhalt, fokus);
    return { id, name, gruppe, fokus, ruhe, ...zaehle(gruppe) };
  }

  // ---------- 1. Ring mit Brillant (Solitär, sechs Krappen) ----------
  function ring() {
    const innen = 0.8;
    const dicke = 0.1;
    const aussen = innen + dicke;
    const band = erzeugeRingGeometrie(THREE, { innenRadius: innen, dicke, breite: 0.17, rundung: 2.6, profilPunkte: 32, segmente: 180 });
    band.deleteAttribute('uv');
    const r = 0.25;                                  // Stein-Radius (Ringachse = z, Stein oben auf +y)
    const tiefe = pavillonTiefe(r);
    const yRond = aussen + 0.05 + tiefe;             // Kalette knapp über dem Band
    const goldTeile = [band];
    // Fassungskorb: zwei Ringe unter dem Stein
    goldTeile.push(torusY(r * 0.72, 0.016, 8, 36).translate(0, yRond - tiefe * 0.45, 0));
    goldTeile.push(torusY(r * 0.36, 0.014, 8, 28).translate(0, yRond - tiefe * 0.85, 0));
    // Sechs Krappen: vom Band schräg nach oben, greifen über die Rondiste
    for (let k = 0; k < 6; k++) {
      const w = (k / 6) * Math.PI * 2 + Math.PI / 6;
      const unten = V(Math.sin(w) * 0.07, aussen - 0.02, Math.cos(w) * 0.05);
      const mitte = V(Math.sin(w) * r * 1.02, yRond, Math.cos(w) * r * 1.02);
      const oben = V(Math.sin(w) * r * 0.9, yRond + r * 0.16, Math.cos(w) * r * 0.9);
      goldTeile.push(...draht(unten, mitte, 0.02), ...draht(mitte, oben, 0.02));
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(verschmelze(goldTeile), gold));
    g.add(new THREE.Mesh(brillant(r).translate(0, yRond, 0), stein));
    return stueck('ringe', 'Ring mit Brillant', g, V(0, yRond + r * 0.2, 0), { dreh: 0.55, kipp: 0.42 });
  }

  // ---------- 2. Halskette mit Tropfen-Anhänger ----------
  function halskette() {
    const kurve = new THREE.CatmullRomCurve3([
      V(-0.62, 1.0, -0.55), V(-0.8, 0.62, -0.25), V(-0.7, 0.12, 0.02), V(-0.42, -0.3, 0.1),
      V(0, -0.5, 0.13),
      V(0.42, -0.3, 0.1), V(0.7, 0.12, 0.02), V(0.8, 0.62, -0.25), V(0.62, 1.0, -0.55),
    ], false, 'centripetal');
    // Ankerkette: ovale Glieder, abwechselnd um 90° gedreht, jedes greift ins nächste
    const rGlied = 0.032;
    const rohr = 0.0085;
    const streckung = 1.45;
    const schritt = 2 * (rGlied * streckung - rohr) * 0.98;
    const anzahl = Math.floor(kurve.getLength() / schritt);
    const gliedGeo = new THREE.TorusGeometry(rGlied, rohr, 6, 18).scale(streckung, 1, 1);
    gliedGeo.deleteAttribute('uv');
    const glieder = new THREE.InstancedMesh(gliedGeo, gold, anzahl);
    const m = new THREE.Matrix4();
    const vorne = V(0, 0, 1);
    for (let i = 0; i < anzahl; i++) {
      const u = (i + 0.5) / anzahl;
      const p = kurve.getPointAt(u);
      const t = kurve.getTangentAt(u);
      const seite = V(0, 0, 0).crossVectors(t, vorne).normalize();
      const normale = V(0, 0, 0).crossVectors(seite, t).normalize();
      // gerade Glieder liegen flach zum Betrachter, ungerade stehen quer dazu
      const y = i % 2 ? normale : seite;
      const z = V(0, 0, 0).crossVectors(t, y);
      m.makeBasis(t, y, z).setPosition(p);
      glieder.setMatrixAt(i, m);
    }
    glieder.instanceMatrix.needsUpdate = true;
    glieder.computeBoundingBox();
    glieder.computeBoundingSphere();

    // Anhänger: polierter Goldtropfen (Drehkörper, vorne/hinten abgeflacht) mit gefasstem Brillant
    const a = 0.27;
    const b = 0.29;
    const profil = [];
    for (let j = 0; j <= 48; j++) {
      const s = (j / 48) * Math.PI;
      profil.push(new THREE.Vector2(Math.max(1e-4, a * Math.sin(s) * Math.sin(s / 2) ** 1.2), b * Math.cos(s)));
    }
    const flach = 0.55;
    const unten = kurve.getPointAt(0.5);
    const oese = 0.045;
    const ySpitze = unten.y - oese * 1.6;
    const yMitte = ySpitze - b;
    const tropfen = new THREE.LatheGeometry(profil, 56).scale(1, 1, flach).translate(0, yMitte, unten.z);
    tropfen.deleteAttribute('uv');
    // Breiteste Stelle (s ≈ 2): dort sitzt der Stein
    const sB = 2.0;
    const yStein = yMitte + b * Math.cos(sB);
    const rMax = a * Math.sin(sB) * Math.sin(sB / 2) ** 1.2;
    const rStein = 0.115;
    const gefasst = zarge(rStein, matrix([0, yStein, unten.z + rMax * flach * 0.92], [Math.PI / 2, 0, 0]));
    // Öse: steht quer zur Kette, die Kette läuft hindurch
    const oeseGeo = new THREE.TorusGeometry(oese, 0.012, 8, 28).rotateY(Math.PI / 2).translate(0, unten.y - oese * 0.55, unten.z);
    const g = new THREE.Group();
    g.add(glieder);
    g.add(new THREE.Mesh(verschmelze([tropfen, oeseGeo, ...gefasst.gold]), gold));
    g.add(new THREE.Mesh(verschmelze(gefasst.stein), stein));
    return stueck('halsketten', 'Halskette mit Tropfen-Anhänger', g, V(0, yStein, unten.z + rMax * flach), { dreh: 0, kipp: 0.12 });
  }

  // ---------- 3. Armreif mit Brillantreihe ----------
  function armreif() {
    const innen = 0.95;
    const dicke = 0.11;
    const aussen = innen + dicke;
    const reif = erzeugeRingGeometrie(THREE, { innenRadius: innen, dicke, breite: 0.26, rundung: 2.8, profilPunkte: 32, segmente: 220 });
    reif.deleteAttribute('uv');
    const goldTeile = [reif];
    const steine = [];
    const rStein = 0.078;
    const anzahl = 9;
    const abstand = 0.178; // Bogenmaß zwischen zwei Steinen
    for (let k = 0; k < anzahl; k++) {
      const w = -Math.PI / 2 + (k - (anzahl - 1) / 2) * abstand; // unten im Reif = nach dem Kippen vorne
      const n = V(Math.cos(w), Math.sin(w), 0);
      const q = new THREE.Quaternion().setFromUnitVectors(AUF, n);
      const p = n.clone().multiplyScalar(aussen + rStein * 0.25);
      const z = zarge(rStein, matrix(p.toArray(), q));
      goldTeile.push(...z.gold);
      steine.push(...z.stein);
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(verschmelze(goldTeile), gold));
    g.add(new THREE.Mesh(verschmelze(steine), stein));
    g.rotation.x = -1.05; // liegt schräg, die Steinreihe zeigt zum Betrachter
    g.updateMatrixWorld();
    const fokus = V(0, -(aussen + rStein), 0).applyMatrix4(g.matrixWorld);
    const huelle = new THREE.Group();
    huelle.add(g);
    return stueck('armbaender', 'Armreif mit Brillanten', huelle, fokus, { dreh: 0.35, kipp: 0.15 });
  }

  // ---------- 4. Ohrhänger (Paar) ----------
  function ohrringe() {
    const goldTeile = [];
    const steine = [];
    for (const s of [-1, 1]) {
      const teile = [];
      const stTeile = [];
      const vorneM = (y) => matrix([0, y, 0], [Math.PI / 2, 0, 0]); // Tafel zeigt nach vorne (+z)
      // Stecker mit kleinem Brillant
      const rOben = 0.07;
      const yOben = 0.46;
      const oben = zarge(rOben, vorneM(yOben));
      teile.push(...oben.gold);
      stTeile.push(...oben.stein);
      teile.push(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 8).rotateX(Math.PI / 2).translate(0, yOben, -0.13)); // Stift
      // Öse, Steg, Öse
      const oese1 = yOben - rOben * 1.2 - 0.022;
      teile.push(new THREE.TorusGeometry(0.024, 0.007, 8, 20).rotateY(Math.PI / 2).translate(0, oese1, 0));
      const stegOben = V(0, oese1 - 0.024, 0);
      const stegUnten = V(0, oese1 - 0.024 - 0.36, 0);
      teile.push(...draht(stegOben, stegUnten, 0.011));
      const oese2 = stegUnten.y - 0.022;
      teile.push(new THREE.TorusGeometry(0.024, 0.007, 8, 20).rotateY(Math.PI / 2).translate(0, oese2, 0));
      // Hängender großer Brillant
      const rUnten = 0.13;
      const yUnten = oese2 - 0.024 - rUnten * 1.15;
      const unten = zarge(rUnten, vorneM(yUnten));
      teile.push(...unten.gold);
      stTeile.push(...unten.stein);
      // Paar: leicht nach außen gedreht, damit beide Steine das Licht unterschiedlich fangen
      const m = matrix([s * 0.3, 0, 0], [0, -s * 0.28, 0]);
      teile.forEach((t) => { t.deleteAttribute('uv'); goldTeile.push(t.applyMatrix4(m)); });
      stTeile.forEach((t) => steine.push(t.applyMatrix4(m)));
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(verschmelze(goldTeile), gold));
    g.add(new THREE.Mesh(verschmelze(steine), stein));
    return stueck('ohrringe', 'Ohrhänger mit Brillanten, Paar', g, V(0.3, -0.2, 0.08), { dreh: 0, kipp: 0.06 });
  }

  const bauen = { ringe: ring, halsketten: halskette, armbaender: armreif, ohrringe }[id];
  if (!bauen) throw new Error(`Unbekanntes Stück: ${id}`);
  return bauen();
}
