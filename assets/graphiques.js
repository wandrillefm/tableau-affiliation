/* Graphiques. Tout texte passe par textContent : les données viennent d'un agent, on ne leur fait pas confiance. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const calme = matchMedia('(prefers-reduced-motion: reduce)');

  function s(nom, attrs = {}, ...enfants) {
    const e = document.createElementNS(NS, nom);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    for (const c of enfants) if (c !== null && c !== undefined) e.append(c);
    return e;
  }

  /* ---- Infobulle ---- */
  let bulle;
  function montrer(x, y, titre, lignes) {
    if (!bulle) { bulle = document.createElement('div'); bulle.className = 'bulle'; bulle.setAttribute('role', 'status'); document.body.append(bulle); }
    bulle.replaceChildren();
    const t = document.createElement('div'); t.className = 'bulle-titre'; t.textContent = titre; bulle.append(t);
    for (const l of lignes) {
      const d = document.createElement('div'), v = document.createElement('strong'), n = document.createElement('span');
      if (l.couleur) { const c = document.createElement('i'); c.className = `trait ${l.couleur}`; d.append(c); }
      v.textContent = l.valeur; n.textContent = l.nom; d.append(v, n); bulle.append(d);
    }
    bulle.hidden = false;
    const r = bulle.getBoundingClientRect();
    bulle.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2))}px`;
    bulle.style.top = `${y - r.height - 12 < 8 ? y + 18 : y - r.height - 12}px`;
  }
  const cacher = () => { if (bulle) bulle.hidden = true; };
  addEventListener('scroll', cacher, { passive: true });

  /** Souris, doigt et flèches du clavier choisissent un index sur un graphique en colonnes. */
  function survol(svg, n, xDe, choisir) {
    let i = -1;
    const aller = k => {
      i = Math.max(0, Math.min(n - 1, k));
      const r = svg.getBoundingClientRect(), b = choisir(i);
      montrer(r.left + xDe(i), r.top + (b.y || 0), b.titre, b.lignes);
    };
    const quitter = () => { i = -1; choisir(-1); cacher(); };
    svg.setAttribute('tabindex', '0');
    svg.addEventListener('pointermove', e => {
      const x = e.clientX - svg.getBoundingClientRect().left;
      let m = 0;
      for (let k = 1; k < n; k++) if (Math.abs(xDe(k) - x) < Math.abs(xDe(m) - x)) m = k;
      aller(m);
    });
    svg.addEventListener('pointerleave', quitter);
    svg.addEventListener('blur', quitter);
    svg.addEventListener('focus', () => { if (svg.matches(':focus-visible')) aller(n - 1); });
    svg.addEventListener('keydown', e => {
      const pas = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (pas) { e.preventDefault(); aller(i < 0 ? n - 1 : i + pas); }
      if (e.key === 'Escape') quitter();
    });
  }

  /** Redessine quand la largeur change. */
  function monter(el, dessiner) {
    let largeur = 0;
    new ResizeObserver(([e]) => {
      const w = Math.floor(e.contentRect.width);
      if (w > 0 && w !== largeur) { largeur = w; el.replaceChildren(dessiner(w)); }
    }).observe(el);
    return el;
  }
  const boite = classe => { const d = document.createElement('div'); d.className = classe; return d; };

  /** Regroupe les jours pour ne jamais dépasser `max` colonnes. */
  function regrouper(jours, champ, max, moyenne) {
    const pas = Math.ceil(jours.length / max), r = [];
    for (let fin = jours.length; fin > 0; fin -= pas) {
      const g = jours.slice(Math.max(0, fin - pas), fin), v = g.map(j => j[champ]).filter(x => x !== null);
      r.unshift({ debut: g[0].date, fin: g[g.length - 1].date, valeur: v.length ? v.reduce((a, b) => a + b, 0) / (moyenne ? v.length : 1) : null });
    }
    return r;
  }

  function graduations(max) {
    if (max <= 0) return [0, 1];
    const brut = max / 3, p = 10 ** Math.floor(Math.log10(brut));
    const pas = [1, 2, 2.5, 5, 10].map(m => m * p).find(m => m >= brut);
    const r = [0];
    while (r[r.length - 1] < max) r.push(Number((r[r.length - 1] + pas).toFixed(6)));
    return r;
  }

  /* ---- Matrice de pixels ---- */
  function matrice(points, { couleur, nom, format, date, rangs = 9, hauteur = 62 }) {
    const max = Math.max(0, ...points.map(p => p.valeur || 0));
    return monter(boite('graph'), w => {
      const n = points.length, pas = w / n, lc = Math.max(1.5, pas - 1.5), ph = hauteur / rangs;
      const svg = s('svg', { width: w, height: hauteur, role: 'img', 'aria-label': `${nom}, ${n} colonnes, maximum ${format(max)}` });
      const groupes = points.map((p, i) => {
        const g = s('g');
        const allumes = p.valeur > 0 ? Math.max(1, Math.round(p.valeur / max * rangs)) : 0;
        for (let r = 0; r < rangs; r++) {
          const actif = r < allumes;
          g.append(s('rect', { x: i * pas, y: hauteur - (r + 1) * ph + 1, width: lc, height: ph - 1.5, class: actif ? (r === allumes - 1 ? `px haut ${couleur}` : `px ${couleur}`) : p.valeur === null ? 'px absent' : 'px' }));
        }
        svg.append(g);
        return g;
      });
      survol(svg, n, i => i * pas + lc / 2, i => {
        groupes.forEach((g, k) => g.classList.toggle('vise', k === i));
        return i < 0 ? {} : { titre: date(points[i]), lignes: [{ valeur: points[i].valeur === null ? 'Pas de relevé' : format(points[i].valeur), nom, couleur }] };
      });
      return svg;
    });
  }

  /* ---- Axes communs ---- */
  function cadre(w, h, max, formatAxe) {
    const g = { haut: 10, bas: 24, gauche: 46, droite: 8 }, t = graduations(max), sommet = t[t.length - 1];
    const y = v => h - g.bas - v / sommet * (h - g.haut - g.bas);
    const svg = s('svg', { width: w, height: h, role: 'img' });
    for (const v of t) {
      svg.append(s('line', { x1: g.gauche, x2: w - g.droite, y1: y(v), y2: y(v), class: v ? 'grille' : 'grille base' }));
      const e = s('text', { x: g.gauche - 8, y: y(v) + 3.5, 'text-anchor': 'end', class: 'axe' }); e.textContent = formatAxe(v); svg.append(e);
    }
    return { svg, g, y };
  }
  function dates(svg, points, xDe, h, dateCourte, w) {
    const nb = Math.min(points.length, Math.max(2, Math.floor(w / 110)));
    for (let k = 0; k < nb; k++) {
      const i = Math.round(k * (points.length - 1) / (nb - 1 || 1));
      const e = s('text', { x: xDe(i), y: h - 6, 'text-anchor': k === 0 ? 'start' : k === nb - 1 ? 'end' : 'middle', class: 'axe' });
      e.textContent = dateCourte(points[i].fin); svg.append(e);
    }
  }

  /* ---- Colonnes ---- */
  function colonnes(points, { couleur, nom, format, formatAxe, date, dateCourte, hauteur = 220 }) {
    const max = Math.max(0, ...points.map(p => p.valeur || 0));
    return monter(boite('graph'), w => {
      const { svg, g, y } = cadre(w, hauteur, max, formatAxe);
      svg.setAttribute('aria-label', `${nom}, ${points.length} colonnes, maximum ${format(max)}`);
      const pas = (w - g.gauche - g.droite) / points.length, l = Math.min(24, Math.max(2, pas - 2)), base = y(0);
      const x = i => g.gauche + pas * (i + 0.5);
      const barres = points.map((p, i) => {
        const haut = y(Math.max(0, p.valeur || 0)), r = Math.min(4, l / 2, base - haut), a = x(i) - l / 2, b = a + l;
        const e = s('path', { class: `col ${couleur}`, d: base - haut < 0.5 ? '' : `M${a} ${base}V${haut + r}Q${a} ${haut} ${a + r} ${haut}H${b - r}Q${b} ${haut} ${b} ${haut + r}V${base}Z` });
        svg.append(e); return e;
      });
      dates(svg, points, x, hauteur, dateCourte, w);
      survol(svg, points.length, x, i => {
        barres.forEach((e, k) => e.classList.toggle('vise', k === i));
        return i < 0 ? {} : { y: y(Math.max(0, points[i].valeur || 0)), titre: date(points[i]), lignes: [{ valeur: points[i].valeur === null ? 'Pas de relevé' : format(points[i].valeur), nom, couleur }] };
      });
      return svg;
    });
  }

  /* ---- Courbe ---- */
  function courbe(points, { couleur, nom, format, formatAxe, date, dateCourte, hauteur = 200 }) {
    const max = Math.max(0, ...points.map(p => p.valeur || 0));
    return monter(boite('graph'), w => {
      const { svg, g, y } = cadre(w, hauteur, max, formatAxe);
      svg.setAttribute('aria-label', `${nom}, ${points.length} points, maximum ${format(max)}`);
      const x = i => g.gauche + (w - g.gauche - g.droite - 6) * (points.length > 1 ? i / (points.length - 1) : 0.5);
      let d = '', aire = '', debut = -1;
      points.forEach((p, i) => { // un trou dans les relevés coupe la courbe
        if (p.valeur === null) { debut = -1; return; }
        d += `${debut < 0 ? 'M' : 'L'}${x(i)} ${y(p.valeur)}`;
        aire += `${debut < 0 ? `M${x(i)} ${y(0)}L` : 'L'}${x(i)} ${y(p.valeur)}`;
        if (debut < 0) debut = i;
        if (i === points.length - 1 || points[i + 1].valeur === null) aire += `L${x(i)} ${y(0)}Z`;
      });
      const fil = s('line', { y1: g.haut, y2: y(0), class: 'fil', visibility: 'hidden' });
      const point = s('circle', { r: 4.5, class: `rond ${couleur}`, visibility: 'hidden' });
      svg.append(s('path', { d: aire, class: `aire ${couleur}` }), fil, s('path', { d, class: `ligne ${couleur}` }), point);
      dates(svg, points, x, hauteur, dateCourte, w);
      survol(svg, points.length, x, i => {
        const vu = i >= 0 ? 'visible' : 'hidden';
        fil.setAttribute('visibility', vu); point.setAttribute('visibility', i >= 0 && points[i].valeur !== null ? 'visible' : 'hidden');
        if (i < 0) return {};
        const v = points[i].valeur;
        fil.setAttribute('x1', x(i)); fil.setAttribute('x2', x(i));
        if (v !== null) { point.setAttribute('cx', x(i)); point.setAttribute('cy', y(v)); }
        return { y: y(v || 0), titre: date(points[i]), lignes: [{ valeur: v === null ? 'Pas de relevé' : format(v), nom, couleur }] };
      });
      return svg;
    });
  }

  /* ---- Jauge en lames ---- */
  function lames(part, etiquette) {
    return monter(boite('graph lames'), w => {
      const h = 74, n = 34, dx = 16, dy = 13, pas = (w - dx - 2) / (n - 1);
      const pleines = part === null ? 0 : Math.max(part > 0 ? 1 : 0, Math.round(Math.min(1, part) * n));
      const svg = s('svg', { width: w, height: h, role: 'img', 'aria-label': etiquette });
      for (let i = n - 1; i >= 0; i--) {
        const x = 1 + i * pas, tete = i === pleines - 1;
        svg.append(s('polygon', { points: `${x},${dy} ${x + dx},1 ${x + dx},${h - dy} ${x},${h - 1}`, class: tete ? 'lame tete' : i < pleines ? 'lame pleine' : 'lame', style: i < pleines ? `--f:${(0.16 + 0.5 * i / pleines).toFixed(2)}` : '' }));
      }
      return svg;
    });
  }

  /* ---- Dôme : un point = une part égale des requêtes suivies ---- */
  let dernierePart = 0;
  function dome({ total, top3, top10 }, contenu) {
    const zone = boite('dome'), toile = document.createElement('canvas'), appel = s('svg', { class: 'appel', 'aria-hidden': 'true' });
    toile.setAttribute('role', 'img');
    toile.setAttribute('aria-label', total ? `${top10} requêtes sur ${total} sont dans les 10 premiers résultats, dont ${top3} dans les 3 premiers` : 'Aucune requête relevée');
    const etiquette = boite('dome-texte'); etiquette.append(contenu);
    zone.append(toile, appel, etiquette);

    const c = toile.getContext('2d');
    const T = 0.42, V = [0.3, 0.5]; // inclinaison, et direction du centre de la zone allumée
    const C = [V[0], V[1], Math.sqrt(1 - V[0] ** 2 - V[1] ** 2)];
    const pts = [];
    for (let a = 0.015; a < Math.PI; a += 0.026) {
      const nb = Math.max(4, Math.round(2 * Math.PI * Math.sin(a) / 0.021));
      for (let k = 0; k < nb; k++) {
        const b = k / nb * 2 * Math.PI, x = Math.sin(a) * Math.cos(b), y0 = Math.cos(a), z0 = Math.sin(a) * Math.sin(b);
        const y = y0 * Math.cos(T) - z0 * Math.sin(T), z = y0 * Math.sin(T) + z0 * Math.cos(T);
        if (z > -0.04 && y > -0.12) pts.push({ x, y, z, a, b, d: Math.acos(Math.min(1, x * C[0] + y * C[1] + z * C[2])) });
      }
    }
    pts.sort((p, q) => p.d - q.d);
    const part10 = total ? top10 / total : 0, part3 = total ? top3 / total : 0;
    const TEINTES = ['214,218,228', '112,166,245', '244,150,190'], NIV = 10;
    let W = 0, H = 0, R = 0, cx = 0, cy = 0, id = 0, avant = 0, debut = 0;
    const depart = dernierePart; dernierePart = part10;

    function taille() {
      const r = zone.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      if (!r.width || !r.height) return false;
      W = r.width; H = r.height; toile.width = W * dpr; toile.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = Math.min(W * 0.4, H * 0.74); cx = W / 2 - (W > 480 ? W * 0.03 : 0); cy = H * 0.84;
      const etroit = W < 480;
      if (etroit) { R = Math.min(W * 0.44, H * 0.6); cx = W / 2; }
      const hx = cx + C[0] * R, hy = cy - C[1] * R, ex = etroit ? W - 128 : Math.min(W - 126, cx + R * 0.84), ey = Math.max(12, etroit ? cy - R - 46 : cy - R * 0.94);
      appel.setAttribute('width', W); appel.setAttribute('height', H);
      appel.replaceChildren(s('path', { d: `M${hx} ${hy}L${ex - 26} ${ey}H${ex - 8}` }), s('circle', { cx: hx, cy: hy, r: 9, class: 'halo' }), s('circle', { cx: hx, cy: hy, r: 3.5 }));
      etiquette.style.left = `${ex}px`; etiquette.style.top = `${ey - 11}px`;
      return true;
    }

    function dessiner(t) {
      const av = calme.matches ? 1 : Math.min(1, (t - debut) / 1300), e = 1 - (1 - av) ** 3;
      const n10 = pts.length * (depart + (part10 - depart) * e), n3 = part10 ? n10 * part3 / part10 : 0, tt = calme.matches ? 4 : t / 1000;
      const seaux = Array.from({ length: 3 * NIV }, () => []);
      c.clearRect(0, 0, W, H);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const o = 0.45 * Math.sin(p.x * 9 + p.y * 5 + tt * 0.5) + 0.35 * Math.sin(p.y * 13 - p.x * 6 - tt * 0.4) + 0.2 * Math.sin(p.z * 17 + p.x * 11 + tt * 0.3);
        const crete = Math.max(0, o) ** 1.5;
        const onde = Math.sin(p.d * 26 - tt * 1.5) * Math.exp(-p.d * 2.4);
        const r = R * (1 + 0.011 * o + 0.02 * onde), X = cx + p.x * r, Y = cy - p.y * r;
        const bord = (1 - Math.max(0, p.z)) ** 2.2, bas = Math.min(1, Math.max(0, (p.y + 0.12) / 0.42));
        const teinte = i < n3 ? 2 : i < n10 ? 1 : 0;
        const f = (teinte ? 0.62 + 0.3 * onde + 0.3 * o : 0.09 + 0.62 * bord + 0.55 * crete + 0.2 * onde) * bas;
        const niv = Math.min(NIV - 1, Math.floor(f * NIV));
        if (niv >= 0 && f > 0.02) seaux[teinte * NIV + niv].push(X, Y);
      }
      seaux.forEach((q, k) => {
        if (!q.length) return;
        const teinte = Math.floor(k / NIV), l = teinte ? 1.7 : 1.25;
        c.fillStyle = `rgba(${TEINTES[teinte]},${((k % NIV) + 0.7) / NIV})`;
        for (let i = 0; i < q.length; i += 2) c.fillRect(q[i] - l / 2, q[i + 1] - l / 2, l, l);
      });
    }
    function boucle(t) {
      if (!zone.isConnected) return;
      id = requestAnimationFrame(boucle);
      if (t - avant < 32) return;
      avant = t; if (!debut) debut = t;
      if (W) dessiner(t);
    }
    new ResizeObserver(() => {
      if (!taille()) return;
      if (calme.matches) dessiner(0); else if (!id) id = requestAnimationFrame(boucle);
    }).observe(zone);
    return zone;
  }

  /* ---- Orbites ---- */
  function orbites(actif) {
    const svg = s('svg', { viewBox: '-60 -60 120 120', class: actif ? 'orbites actif' : 'orbites', 'aria-hidden': 'true' });
    for (let i = 0; i < 6; i++) svg.append(s('g', { transform: `rotate(${i * 30})` }, s('ellipse', { rx: 54, ry: 19, class: i % 2 ? 'bleu' : 'rose', pathLength: 120, style: `animation-duration:${14 + i * 2}s` })));
    svg.append(s('circle', { r: 7, class: 'halo' }), s('circle', { r: 3, class: 'noyau' }));
    return svg;
  }

  window.Graphiques = { matrice, colonnes, courbe, lames, dome, orbites, regrouper, s };
})();
