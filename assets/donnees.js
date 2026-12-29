/* Lecture des fichiers et calculs. Aucun affichage ici. */
(function () {
  'use strict';
  const JOUR = 86400000;

  function lireCsv(texte) {
    const lignes = [];
    let ligne = [], champ = '', cite = false;
    texte = texte.replace(/^\ufeff/, '');
    for (let i = 0; i < texte.length; i++) {
      const c = texte[i];
      if (cite) {
        if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
        else if (c === '"') cite = false;
        else champ += c;
      } else if (c === '"') cite = true;
      else if (c === ',') { ligne.push(champ); champ = ''; }
      else if (c === '\n') { ligne.push(champ); lignes.push(ligne); ligne = []; champ = ''; }
      else if (c !== '\r') champ += c;
    }
    if (champ || ligne.length) { ligne.push(champ); lignes.push(ligne); }
    const entetes = lignes.shift() || [];
    return lignes.filter(l => l.length === entetes.length)
      .map(l => Object.fromEntries(entetes.map((e, i) => [e, l[i]])));
  }

  const TEXTE = new Set(['date', 'site', 'programme', 'requete', 'page']);
  function typer(ligne) {
    const r = {};
    for (const [k, v] of Object.entries(ligne)) {
      if (TEXTE.has(k)) r[k] = v;
      else { const n = v === '' ? null : Number(v); r[k] = Number.isFinite(n) ? n : null; }
    }
    return r;
  }

  async function lire(chemin) {
    const r = await fetch(`${chemin}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${chemin} : ${r.status}`);
    return r.text();
  }

  async function charger() {
    const [config, etat, ...csv] = await Promise.all(
      ['config.json', 'data/etat.json', 'data/seo.csv', 'data/commissions.csv', 'data/requetes.csv', 'data/pages.csv'].map(lire));
    const [seo, commissions, requetes, pages] = csv.map(t => lireCsv(t).map(typer));
    return { config: JSON.parse(config), etat: JSON.parse(etat), seo, commissions, requetes, pages };
  }

  const enJour = iso => Math.floor(Date.parse(iso + 'T00:00:00Z') / JOUR);
  const enIso = j => new Date(j * JOUR).toISOString().slice(0, 10);
  const somme = (l, c) => l.reduce((t, x) => t + (x[c] || 0), 0);
  const derniere = l => l.reduce((m, x) => (x.date > m ? x.date : m), '');
  const evolution = (a, b) => (b > 0 ? (a - b) / b : null);

  /** Découpe les lignes en n jours finissant le jour `fin`. `present` dit si le jour a été relevé. */
  function fenetre(lignes, fin, n) {
    const jours = Array.from({ length: n }, (_, i) => ({ date: enIso(fin - n + 1 + i), lignes: [] }));
    const debut = fin - n + 1;
    for (const l of lignes) {
      const i = enJour(l.date) - debut;
      if (i >= 0 && i < n) jours[i].lignes.push(l);
    }
    return jours.map(j => ({ ...j, present: j.lignes.length > 0 }));
  }

  /** Une comparaison n'a de sens que si la période précédente a vraiment été relevée. */
  const comparable = jours => jours.filter(j => j.present).length >= jours.length * 0.8;

  function position(lignes) {
    let p = 0, i = 0;
    for (const l of lignes) if (l.position !== null && l.impressions) { p += l.position * l.impressions; i += l.impressions; }
    return i ? p / i : null;
  }

  function trafic(seo, n) {
    if (!seo.length) return null;
    const fin = enJour(derniere(seo));
    const jours = fenetre(seo, fin, n), avant = fenetre(seo, fin - n, n), ok = comparable(avant);
    const l = jours.flatMap(j => j.lignes), la = avant.flatMap(j => j.lignes);
    const clics = somme(l, 'clics'), impressions = somme(l, 'impressions');
    return {
      fin: enIso(fin), clics, impressions,
      ctr: impressions ? clics / impressions : null,
      position: position(l),
      evoClics: ok ? evolution(clics, somme(la, 'clics')) : null,
      evoImpressions: ok ? evolution(impressions, somme(la, 'impressions')) : null,
      evoPosition: ok && position(l) !== null && position(la) !== null ? position(la) - position(l) : null,
      jours: jours.map(j => ({
        date: j.date, present: j.present,
        clics: j.present ? somme(j.lignes, 'clics') : null,
        impressions: j.present ? somme(j.lignes, 'impressions') : null,
        position: position(j.lignes),
      })),
    };
  }

  function totalVentes(l) {
    const clics = somme(l, 'clics'), ventes = somme(l, 'ventes'), commission = somme(l, 'commission');
    return {
      clics, ventes, commission,
      validee: l.some(x => x.validee !== null) ? somme(l, 'validee') : null,
      conversion: clics ? ventes / clics : null,
      parClic: clics ? commission / clics : null,
    };
  }

  function gains(commissions, n) {
    if (!commissions.length) return null;
    const fin = enJour(derniere(commissions));
    const jours = fenetre(commissions, fin, n), avant = fenetre(commissions, fin - n, n);
    const l = jours.flatMap(j => j.lignes);
    const parProgramme = new Map();
    for (const x of l) {
      if (!parProgramme.has(x.programme)) parProgramme.set(x.programme, []);
      parProgramme.get(x.programme).push(x);
    }
    return {
      fin: enIso(fin), ...totalVentes(l),
      evo: comparable(avant) ? evolution(somme(l, 'commission'), somme(avant.flatMap(j => j.lignes), 'commission')) : null,
      programmes: [...parProgramme].map(([nom, x]) => ({ nom, ...totalVentes(x) })).sort((a, b) => b.commission - a.commission),
      jours: jours.map(j => ({ date: j.date, present: j.present, ...(j.present ? totalVentes(j.lignes) : { clics: null, ventes: null, commission: null, validee: null }) })),
    };
  }

  function mois(commissions, objectif, maintenant) {
    const a = maintenant.getFullYear(), m = maintenant.getMonth();
    const prefixe = `${a}-${String(m + 1).padStart(2, '0')}`;
    const l = commissions.filter(x => x.date.startsWith(prefixe));
    const total = somme(l, 'commission'), jours = new Date(a, m + 1, 0).getDate();
    const passes = l.length ? Number(derniere(l).slice(8)) : 0;
    return {
      total, objectif, releve: l.length > 0,
      part: objectif ? total / objectif : null,
      // Moins d'une semaine de recul ne permet pas de projeter un mois.
      projection: passes >= 7 ? total / passes * jours : null,
      reste: jours - maintenant.getDate(),
    };
  }

  function requetes(liste) {
    const top = n => liste.filter(r => r.position <= n).length;
    return {
      liste, total: liste.length, top3: top(3), top10: top(10),
      // Juste sous le haut de la première page : ce sont celles qui peuvent gagner le plus de clics.
      aPousser: liste.filter(r => r.position > 4 && r.position <= 20).sort((a, b) => b.impressions - a.impressions),
    };
  }

  function alertes(d, sites, maintenant) {
    const r = [], nom = id => (d.config.sites.find(s => s.id === id) || {}).nom || id;
    const ids = new Set(sites.map(s => s.id));
    for (const a of d.etat.alertes || []) if (!a.site || ids.has(a.site)) r.push({ ...a, siteNom: a.site ? nom(a.site) : '' });

    if (d.etat.maj) {
      const heures = (maintenant - Date.parse(d.etat.maj)) / 3600000;
      if (heures > 48) r.push({ niveau: 'attention', titre: 'Relevé en retard', detail: `Muse n'a rien déposé depuis ${Math.floor(heures / 24)} jours` });
    }
    for (const s of d.etat.sources || []) if (s.etat === 'erreur') r.push({ niveau: 'attention', titre: `${s.nom} ne répond plus`, detail: s.detail || '', date: s.date });

    for (const s of sites) {
      const e = (d.etat.sites || {})[s.id];
      if (e && e.en_ligne === false) r.push({ niveau: 'critique', siteNom: s.nom, titre: 'Site hors ligne', detail: s.url, url: s.url });
      if (e && e.liens_morts > 0) r.push({ niveau: 'attention', siteNom: s.nom, titre: e.liens_morts > 1 ? `${e.liens_morts} liens morts` : '1 lien mort', detail: 'Relevé par Muse sur les pages du site' });
      const t = trafic(d.seo.filter(x => x.site === s.id), 7);
      // Sous 20 clics par semaine, une baisse en pourcentage ne veut rien dire.
      if (t && t.evoClics !== null && t.evoClics <= -0.3 && t.clics / (1 + t.evoClics) >= 20) {
        r.push({ niveau: 'attention', siteNom: s.nom, titre: `Clics Google en baisse de ${Math.round(-t.evoClics * 100)} %`, detail: 'Sur 7 jours, par rapport aux 7 jours précédents' });
      }
    }
    const rang = { critique: 0, attention: 1, info: 2 };
    return r.sort((a, b) => (rang[a.niveau] ?? 3) - (rang[b.niveau] ?? 3));
  }

  function calculer(d, { site, periode, objectif }, maintenant = new Date()) {
    const sites = d.config.sites.filter(s => site === 'tous' || s.id === site);
    const ids = new Set(sites.map(s => s.id));
    const garder = l => l.filter(x => ids.has(x.site));
    const seo = garder(d.seo), com = garder(d.commissions);
    const sante = sites.map(s => ({
      ...s, etat: (d.etat.sites || {})[s.id] || null,
      trafic: trafic(seo.filter(x => x.site === s.id), periode),
      gains: gains(com.filter(x => x.site === s.id), periode),
    }));
    return {
      vide: !d.seo.length && !d.commissions.length && !d.requetes.length,
      trafic: trafic(seo, periode),
      gains: gains(com, periode),
      mois: mois(com, objectif, maintenant),
      requetes: requetes(garder(d.requetes)),
      pages: garder(d.pages),
      sites: sante,
      alertes: alertes(d, sites, maintenant),
      sources: d.etat.sources || [],
      journal: d.etat.journal || [],
      maj: d.etat.maj,
    };
  }

  window.Donnees = { charger, calculer, lireCsv, enIso, enJour };
})();
