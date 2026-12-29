/* Interface : en-tête, onglets, réglages. */
(function () {
  'use strict';
  const { charger, calculer } = window.Donnees;
  const G = window.Graphiques;
  const main = document.getElementById('contenu'), tete = document.getElementById('tete'), reglages = document.getElementById('reglages');

  /* ---- Construction du DOM ---- */
  function h(nom, attrs, ...enfants) {
    const e = document.createElement(nom);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of enfants.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c);
    return e;
  }
  const TRACES = {
    fleche: 'M3 8h10M9 4l4 4-4 4', actualiser: 'M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2v3h-3',
    reglage: 'M2 5h6M12 5h2M2 11h2M8 11h6M10 3v4M6 9v4', copier: 'M6 6h7v7H6zM3 10V3h7', ok: 'M3 8.5l3.2 3L13 4.5',
    alerte: 'M8 2l6.5 11.5h-13zM8 6.5v3M8 11.6v.1', loupe: 'M7 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM10.5 10.5L14 14',
    boutique: 'M2.5 6.5v7h11v-7M1.5 6l1.5-3.5h10L14.5 6zM6.5 13.5v-4h3v4', monter: 'M2 12l4-4 3 2.5L14 5M10.5 4.5H14V8',
    sante: 'M1.5 8.5h3L6.5 4l3 8.5 2-4h3', horloge: 'M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2zM8 5v3.2l2.2 1.3', agent: 'M3.5 6h9v7h-9zM8 6V3M6.2 9v1M9.8 9v1M1.5 9v1.5M14.5 9v1.5',
    haut: 'M8 13V3.5M4 7l4-4 4 4', bas: 'M8 3v9.5M4 9l4 4 4-4', fermer: 'M4 4l8 8M12 4l-8 8', page: 'M4 2h5l3 3v9H4zM9 2v3h3',
  };
  const icone = n => G.s('svg', { viewBox: '0 0 16 16', class: 'ico', 'aria-hidden': 'true' }, G.s('path', { d: TRACES[n] }));

  /* ---- Formats ---- */
  // L'espace fine disparaît dans les grands chiffres serrés : on met une espace normale insécable.
  const nf = o => { const f = new Intl.NumberFormat('fr-FR', o); return { format: v => f.format(v).replace(/\u202f/g, '\u00a0') }; };
  const NB = nf({ maximumFractionDigits: 0 }), DEC = nf({ minimumFractionDigits: 1, maximumFractionDigits: 1 }), PCT = nf({ style: 'percent', maximumFractionDigits: 1 }),
    PCT0 = nf({ style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }), COURT = nf({ notation: 'compact', maximumFractionDigits: 1 });
  let devise = 'EUR';
  const VIDE = '–';
  const ou = (v, f) => (v === null || v === undefined || Number.isNaN(v) ? VIDE : f(v));
  const nb = v => ou(v, x => NB.format(x)), dec = v => ou(v, x => DEC.format(x)), pct = v => ou(v, x => PCT.format(x));
  const euros = v => ou(v, x => nf({ style: 'currency', currency: devise, minimumFractionDigits: Math.abs(x) < 1000 ? 2 : 0, maximumFractionDigits: Math.abs(x) < 1000 ? 2 : 0 }).format(x));
  const eurosRond = v => nf({ style: 'currency', currency: devise, maximumFractionDigits: 0 }).format(v);
  const axeEuros = v => nf({ style: 'currency', currency: devise, maximumFractionDigits: v % 1 ? 1 : 0 }).format(v);
  const axeNb = v => (v >= 10000 ? COURT.format(v) : NB.format(v));
  const df = o => new Intl.DateTimeFormat('fr-FR', o);
  const JOUR = df({ weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }), COURTE = df({ day: 'numeric', month: 'short', timeZone: 'UTC' });
  const HEURE = df({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const enDate = iso => new Date(iso + 'T00:00:00Z');
  const dateGroupe = p => (p.debut === p.fin ? JOUR.format(enDate(p.fin)) : `${COURTE.format(enDate(p.debut))} au ${COURTE.format(enDate(p.fin))}`);
  const dateCourte = iso => COURTE.format(enDate(iso));
  function depuis(iso) {
    const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
    if (Number.isNaN(s)) return VIDE;
    if (s < 60) return `il y a ${Math.floor(s)} s`;
    if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
    if (s < 86400 * 7) return `il y a ${Math.floor(s / 86400)} j`;
    return HEURE.format(new Date(iso));
  }
  const pluriel = (n, un, plusieurs) => `${NB.format(n)} ${n > 1 ? plusieurs : un}`;
  /** Un lien ne vient des données que s'il est en http(s). */
  const fraicheur = maj => (!maj ? ['', 'Aucun relevé'] : Date.now() - Date.parse(maj) > 48 * 3600000 ? ['vieux', `Relevé ${depuis(maj)}`] : ['vif', `À jour ${depuis(maj)}`]);
  const lienSur = u => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);

  /* ---- État ---- */
  const memoire = {
    lire(k) { try { return localStorage.getItem(`affiliation.${k}`); } catch { return null; } },
    ecrire(k, v) { try { v === null ? localStorage.removeItem(`affiliation.${k}`) : localStorage.setItem(`affiliation.${k}`, v); } catch { /* navigation privée */ } },
  };
  const ONGLETS = [['ensemble', "Vue d'ensemble"], ['commissions', 'Commissions'], ['referencement', 'Référencement'], ['sites', 'Sites'], ['muse', 'Muse']];
  const etat = { reel: null, panne: false, exemple: new URLSearchParams(location.search).has('exemple'), site: 'tous', periode: 28, onglet: 'ensemble', filtre: 'toutes' };
  let exemple = null;
  const donnees = () => (etat.exemple ? (exemple ||= window.Exemple.creer()) : etat.reel);
  function objectif() {
    const local = Number(memoire.lire('objectif'));
    return !etat.exemple && local > 0 ? local : donnees().config.objectif_mensuel || null;
  }
  function depot() {
    const c = etat.reel && etat.reel.config.depot;
    if (c) return c;
    const m = location.hostname.match(/^([\w-]+)\.github\.io$/);
    return m ? `https://github.com/${m[1]}/${location.pathname.split('/')[1] || location.hostname}` : '[adresse de ton dépôt GitHub]';
  }
  const consigne = () => `Tu alimentes mon tableau de bord d'affiliation SEO.

Dépôt GitHub : ${depot()}

1. Ouvre le dépôt et lis AGENTS.md en entier. Suis ses règles et ses formats à la lettre.
2. Lis config.json pour connaître mes sites.
3. Relève Google Search Console, mes programmes d'affiliation et l'état des sites. Si une connexion manque, demande-moi de me connecter moi-même, puis continue.
4. Dépose les données dans data/, lance python3 outils/verifier.py, puis commite sur main.
5. Dis-moi en trois lignes ce qui a changé et ce qui n'a pas pu être relevé.

N'invente jamais un chiffre. Recommence chaque matin à 7 h. Si tu ne peux pas programmer cette tâche, dis-le-moi.`;

  function annoncer(texte) {
    const a = document.getElementById('annonce');
    a.textContent = texte; a.classList.add('visible');
    clearTimeout(annoncer.t); annoncer.t = setTimeout(() => a.classList.remove('visible'), 3200);
  }
  async function copier() {
    try { await navigator.clipboard.writeText(consigne()); annoncer('Consigne copiée. Colle-la dans Muse.'); }
    catch { location.hash = 'muse'; annoncer('Copie bloquée par le navigateur : sélectionne le texte ici.'); }
  }

  /* ---- Briques ---- */
  const badge = (texte, ton) => h('span', { class: `badge ${ton || ''}` }, texte);
  const chiffre = (nom, valeur, sous) => h('div', { class: 'chiffre' }, h('span', { class: 'nom' }, nom), h('span', { class: 'val' }, valeur), sous || null);
  function evolution(v, { format = PCT0, aide = 'Par rapport à la période précédente' } = {}) {
    if (v === null || v === undefined) return null;
    const nul = Math.abs(v) < 0.005, bon = v > 0;
    return h('span', { class: `evo ${nul ? '' : bon ? 'bon' : 'mauvais'}`, title: aide }, nul ? null : icone(v > 0 ? 'haut' : 'bas'), format.format(v));
  }
  const DEC_SIGNE = nf({ minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  function carte(titre, ico, { lien, etiquette, classe = '' } = {}, ...contenu) {
    return h('section', { class: `carte ${classe}` },
      h('div', { class: 'carte-tete' }, icone(ico), h('h2', {}, titre), etiquette || null,
        lien ? h('a', { class: 'aller', href: `#${lien}`, 'aria-label': `${titre} : voir le détail` }, icone('fleche')) : null), ...contenu);
  }
  const attente = texte => h('p', { class: 'attente' }, texte);
  const nomSite = id => (donnees().config.sites.find(s => s.id === id) || {}).nom || id;

  function tableau(colonnes, lignes, { tri = 0, legende, max = 50 } = {}) {
    let col = tri, sens = -1, limite = max;
    const boite = h('div', { class: 'defile', tabindex: '0', role: 'region', 'aria-label': legende });
    const dessiner = () => {
      const c = colonnes[col];
      const triees = [...lignes].sort((a, b) => {
        const x = c.tri(a), y = c.tri(b);
        if (x === null || x === undefined) return 1;
        if (y === null || y === undefined) return -1;
        return (typeof x === 'string' ? x.localeCompare(y, 'fr') : x - y) * sens;
      });
      boite.replaceChildren(h('table', {},
        h('caption', { class: 'cache' }, legende),
        h('thead', {}, h('tr', {}, colonnes.map((k, i) => h('th', { scope: 'col', class: k.num ? 'num' : '', 'aria-sort': i === col ? (sens > 0 ? 'ascending' : 'descending') : null },
          h('button', { type: 'button', onclick: () => { sens = i === col ? -sens : k.num ? -1 : 1; col = i; dessiner(); boite.querySelectorAll('th button')[i].focus(); } }, k.nom, i === col ? icone(sens > 0 ? 'haut' : 'bas') : null))))),
        h('tbody', {}, triees.slice(0, limite).map(l => h('tr', {}, colonnes.map(k => h('td', { class: k.num ? 'num' : '' }, k.voir(l))))))),
      triees.length > limite ? h('button', { class: 'bouton discret plus', type: 'button', onclick: () => { limite += 100; dessiner(); } }, `Afficher plus (${NB.format(triees.length - limite)} restantes)`) : '');
    };
    dessiner();
    return boite;
  }
  const colNum = (nom, champ, f = nb) => ({ nom, num: true, tri: l => l[champ], voir: l => f(l[champ]) });

  /* ---- Vue d'ensemble ---- */
  function heros(v) {
    const g = v.gains, t = v.trafic, q = v.requetes, m = v.mois;
    const gauche = h('div', { class: 'cote' },
      h('div', { class: 'cote-tete' }, h('h2', { class: 'mono' }, 'Commissions'), g && g.evo !== null ? evolution(g.evo) : badge(g ? `${etat.periode} jours` : 'En attente')),
      h('p', { class: 'grand' }, g ? euros(g.commission) : VIDE, h('small', {}, `sur ${etat.periode} jours`)),
      g ? G.matrice(G.regrouper(g.jours, 'commission', 30), { couleur: 'rose', nom: 'commissions', format: euros, date: dateGroupe }) : matriceVide('rose'),
      h('p', { class: 'mono pied' }, h('span', {}, g ? pluriel(g.ventes, 'vente', 'ventes') : 'Aucun relevé'), h('span', {}, g ? `Max. ${euros(Math.max(...G.regrouper(g.jours, 'commission', 30).map(p => p.valeur || 0)))}` : '')),
      h('div', { class: 'trio' }, chiffre('Clics affiliés', g ? nb(g.clics) : VIDE), chiffre('Conversion', g ? pct(g.conversion) : VIDE), chiffre('Gain par clic', g ? euros(g.parClic) : VIDE)));

    const texte = h('div', {},
      h('strong', {}, q.total ? pluriel(q.top10, 'requête', 'requêtes') : 'En attente'),
      h('span', {}, h('i', { class: 'pastille bleu' }), q.total ? `en top 10, ${pct(q.top10 / q.total)}` : 'de Google'),
      q.total ? h('span', {}, h('i', { class: 'pastille rose' }), `dont ${NB.format(q.top3)} en top 3`) : null);
    const centre = h('div', { class: 'centre' }, G.dome(q, texte),
      h('div', { class: 'trio milieu' }, chiffre('Impressions', t ? nb(t.impressions) : VIDE), chiffre('Requêtes suivies', q.total ? nb(q.total) : VIDE), chiffre('Position moyenne', t ? dec(t.position) : VIDE)));

    const nomMois = df({ month: 'long' }).format(new Date());
    const droite = h('div', { class: 'cote' },
      h('div', { class: 'cote-tete' }, h('h2', { class: 'mono' }, `Objectif ${/^[aeo]/.test(nomMois) ? "d'" : 'de '}${nomMois}`), m.objectif ? badge(m.part >= 1 ? 'Atteint' : m.reste ? `Reste ${m.reste} j` : 'Dernier jour', 'bleu') : badge('À fixer')),
      h('p', { class: 'grand' }, m.objectif && m.releve ? DEC.format(m.part * 100) : VIDE, h('small', {}, '% atteints')),
      G.lames(m.objectif && m.releve ? m.part : null, m.objectif ? `${euros(m.total)} sur ${euros(m.objectif)}` : 'Objectif non fixé'),
      h('p', { class: 'mono pied' }, h('span', {}, m.releve ? euros(m.total) : 'Aucun relevé'), h('span', {}, m.objectif ? eurosRond(m.objectif) : '')),
      h('div', { class: 'bas-objectif' },
        h('span', { class: 'nom' }, m.projection !== null && m.objectif ? ['À ce rythme', h('br'), h('b', {}, `${eurosRond(m.projection)} fin ${nomMois}`)] : m.objectif ? 'Projection après 7 jours' : 'Choisis un montant'),
        m.objectif ? h('button', { class: 'bouton plein', type: 'button', onclick: copier }, icone('copier'), 'Consigne Muse')
          : h('button', { class: 'bouton plein', type: 'button', onclick: ouvrirReglages }, 'Fixer un objectif')));
    return h('div', { class: 'cadre heros' }, gauche, centre, droite);
  }
  const matriceVide = couleur => G.matrice(Array.from({ length: 28 }, () => ({ debut: '', fin: '', valeur: null })), { couleur, nom: 'valeur', format: nb, date: () => 'En attente de Muse' });

  function bandeauAlertes(v) {
    if (!v.alertes.length) return null;
    const a = v.alertes[0], reste = v.alertes.length - 1;
    return h('a', { class: `bandeau ${a.niveau === 'critique' ? 'critique' : 'attention'}`, href: '#muse' },
      h('span', { class: 'badge plein-alerte' }, pluriel(v.alertes.length, 'alerte', 'alertes')), icone('alerte'),
      h('span', { class: 'bandeau-texte' }, a.siteNom ? `${a.siteNom} : ` : '', a.titre), reste ? h('span', { class: 'badge contour-alerte' }, `+ ${pluriel(reste, 'autre', 'autres')}`) : null,
      h('span', { class: 'bandeau-lien' }, 'Voir les alertes', icone('fleche')));
  }

  function listeProgrammes(g, n) {
    const max = Math.max(1, ...g.programmes.map(p => p.commission));
    return h('ul', { class: 'barres' }, g.programmes.slice(0, n).map(p => h('li', {},
      h('span', {}, p.nom), h('b', {}, euros(p.commission)), h('div', { class: 'piste' }, h('div', { class: 'part rose', style: `width:${Math.max(0, p.commission / max * 100)}%` })))));
  }
  function totalSante(v) {
    const e = v.sites.map(s => s.etat).filter(Boolean), t = c => (e.some(x => Number.isFinite(x[c])) ? e.reduce((s, x) => s + (Number(x[c]) || 0), 0) : null);
    return { releve: e.length, enLigne: e.filter(x => x.en_ligne === true).length, total: t('pages_total'), indexees: t('pages_indexees'), morts: t('liens_morts'), sansLien: t('pages_sans_lien') };
  }
  const ligneInfo = (nom, val, ton) => h('div', { class: 'info' }, h('dt', {}, nom), h('dd', { class: ton || '' }, val));

  function ensemble(v) {
    const t = v.trafic, g = v.gains, s = totalSante(v), q = v.requetes.aPousser;
    return [heros(v), bandeauAlertes(v),
      h('div', { class: 'quatre' },
        carte('Google', 'loupe', { lien: 'referencement', etiquette: t ? evolution(t.evoClics) : badge('En attente') },
          h('div', { class: 'trio' }, chiffre('Clics', t ? nb(t.clics) : VIDE), chiffre('Taux de clic', t ? pct(t.ctr) : VIDE), chiffre('Position', t ? dec(t.position) : VIDE, t ? evolution(t.evoPosition, { format: DEC_SIGNE, aide: 'Places gagnées ou perdues' }) : null)),
          t ? G.matrice(G.regrouper(t.jours, 'clics', 30), { couleur: 'bleu', nom: 'clics', format: nb, date: dateGroupe, rangs: 7, hauteur: 48 }) : matriceVide('bleu'),
          h('p', { class: 'mono pied' }, h('span', {}, `Clics sur ${etat.periode} jours`), h('span', {}, t ? `au ${dateCourte(t.fin)}` : ''))),
        carte('Programmes', 'boutique', { lien: 'commissions' }, g ? listeProgrammes(g, 4) : attente('Les commissions par programme apparaîtront ici.')),
        carte('À pousser', 'monter', { lien: 'referencement' },
          q.length ? h('ul', { class: 'pousser' }, q.slice(0, 5).map(r => h('li', {}, h('span', { title: r.requete }, r.requete), h('b', {}, `${dec(r.position)}`), h('em', {}, `${COURT.format(r.impressions)} vues`))))
            : attente('Les requêtes entre la 4e et la 20e place, les plus faciles à faire monter.')),
        carte('Santé', 'sante', { lien: 'sites' }, h('dl', { class: 'infos' },
          ligneInfo('Sites en ligne', s.releve ? `${s.enLigne} sur ${s.releve}` : VIDE, s.releve && s.enLigne < s.releve ? 'mal' : ''),
          ligneInfo('Pages indexées', s.indexees === null ? VIDE : `${nb(s.indexees)} sur ${nb(s.total)}`),
          ligneInfo('Liens morts', nb(s.morts), s.morts > 0 ? 'mal' : ''),
          ligneInfo('Pages sans lien affilié', nb(s.sansLien)),
          ligneInfo('Commissions validées', g ? euros(g.validee) : VIDE)))),
      h('div', { class: 'deux' },
        carte('Derniers événements', 'horloge', { lien: 'muse' }, v.journal.length ? journal(v.journal.slice(0, 4)) : attente('Chaque relevé de Muse laissera une ligne ici.')),
        carteMuse(v))];
  }
  const journal = l => h('ul', { class: 'journal' }, l.map(j => h('li', {}, h('time', { class: 'mono', datetime: j.date }, depuis(j.date)), h('span', { class: 'mono' }, j.source || ''), h('span', { class: 'quoi' }, j.texte), h('span', { class: 'mono fin' }, j.valeur || ''))));
  function carteMuse(v) {
    const ok = v.sources.filter(s => s.etat === 'ok').length;
    return carte('Muse', 'agent', { lien: 'muse', classe: 'carte-muse' },
      h('p', { class: 'fort' }, v.maj ? `Dernier relevé ${depuis(v.maj)}` : 'Pas encore connecté'),
      h('p', { class: 'nom' }, `${ok} sur ${pluriel(v.sources.length, 'source lue', 'sources lues')}`),
      h('button', { class: 'lien', type: 'button', onclick: copier }, 'Copier la consigne', icone('copier')), G.orbites(!!v.maj));
  }

  /* ---- Autres onglets ---- */
  const titre = (t, sous) => h('div', { class: 'titre' }, h('h1', {}, t), sous ? h('p', { class: 'nom' }, sous) : null);
  const optGraph = (nom, couleur, format, formatAxe) => ({ nom, couleur, format, formatAxe, date: dateGroupe, dateCourte });

  function commissions(v) {
    const g = v.gains;
    if (!g) return [titre('Commissions'), h('div', { class: 'carte' }, attente("Aucune commission relevée. Muse remplit data/commissions.csv à partir de tes programmes d'affiliation."))];
    const pages = v.pages.map(p => ({ ...p, cle: p.page }));
    return [titre('Commissions', `${etat.periode} jours, jusqu'au ${dateCourte(g.fin)}`),
      h('div', { class: 'carte' },
        h('div', { class: 'cinq' }, chiffre('Total', euros(g.commission), evolution(g.evo)), chiffre('Validé', euros(g.validee)), chiffre('Ventes', nb(g.ventes)), chiffre('Conversion', pct(g.conversion)), chiffre('Gain par clic', euros(g.parClic))),
        G.colonnes(G.regrouper(g.jours, 'commission', 45), optGraph('commissions', 'rose', euros, axeEuros)),
        parJour(g.jours, [colNum('Commission', 'commission', euros), colNum('Validé', 'validee', euros), colNum('Ventes', 'ventes'), colNum('Clics', 'clics')], 'Commissions par jour')),
      carte('Par programme', 'boutique', {}, tableau([
        colNum('Commission', 'commission', euros), colNum('Validé', 'validee', euros), colNum('Ventes', 'ventes'), colNum('Clics', 'clics'), colNum('Conversion', 'conversion', pct), colNum('Gain par clic', 'parClic', euros),
      ].reduce((a, c) => (a.push(c), a), [{ nom: 'Programme', tri: l => l.nom, voir: l => l.nom }]), g.programmes, { tri: 1, legende: 'Commissions par programme' })),
      carte('Par page', 'page', { etiquette: badge('28 derniers jours') }, pages.length ? tableau([
        { nom: 'Page', tri: l => l.page, voir: l => h('span', { class: 'chemin' }, l.page) }, { nom: 'Site', tri: l => nomSite(l.site), voir: l => nomSite(l.site) },
        colNum('Clics Google', 'clics_google'), colNum('Clics affiliés', 'clics_affilies'), colNum('Ventes', 'ventes'),
        { nom: 'Commission', num: true, tri: l => l.commission, voir: l => (l.commission === 0 && l.clics_google >= 30 ? h('span', { class: 'mal' }, euros(0)) : euros(l.commission)) },
      ], pages, { tri: 5, legende: 'Pages, trafic et commissions' }) : attente('Aucune page relevée.'))];
  }
  const parJour = (jours, colonnes, legende) => h('details', {}, h('summary', {}, 'Voir le détail par jour'),
    tableau([{ nom: 'Jour', tri: l => l.date, voir: l => JOUR.format(enDate(l.date)) }, ...colonnes], jours.filter(j => j.present), { legende, max: 100 }));

  function referencement(v) {
    const t = v.trafic, q = v.requetes;
    const blocs = [titre('Référencement', t ? `${etat.periode} jours, jusqu'au ${dateCourte(t.fin)} (Google publie avec deux à trois jours de retard)` : null)];
    if (t) {
      blocs.push(h('div', { class: 'moitie' },
        h('div', { class: 'carte' }, chiffre('Clics', nb(t.clics), evolution(t.evoClics)), G.courbe(G.regrouper(t.jours, 'clics', 90), optGraph('clics', 'bleu', nb, axeNb))),
        h('div', { class: 'carte' }, chiffre('Impressions', nb(t.impressions), evolution(t.evoImpressions)), G.courbe(G.regrouper(t.jours, 'impressions', 90), optGraph('impressions', 'bleu', nb, axeNb)))),
      h('div', { class: 'carte serre' }, parJour(t.jours, [colNum('Clics', 'clics'), colNum('Impressions', 'impressions'), colNum('Position', 'position', dec)], 'Trafic Google par jour')));
    } else blocs.push(h('div', { class: 'carte' }, attente('Aucun trafic relevé. Muse remplit data/seo.csv à partir de Google Search Console.')));

    const bouge = r => (r.position_avant === null ? null : r.position_avant - r.position);
    const FILTRES = { toutes: ['Toutes', () => true], top10: ['Top 10', r => r.position <= 10], pousser: ['À pousser', r => r.position > 4 && r.position <= 20], baisse: ['En baisse', r => bouge(r) !== null && bouge(r) <= -1] };
    const zone = h('div', {}), boutons = h('div', { class: 'segments', role: 'group', 'aria-label': 'Filtrer les requêtes' });
    const montrer = () => {
      boutons.replaceChildren(...Object.entries(FILTRES).map(([k, [nom, f]]) => h('button', { type: 'button', 'aria-pressed': String(k === etat.filtre), onclick: () => { etat.filtre = k; montrer(); boutons.querySelector('[aria-pressed=true]').focus(); } }, nom, h('span', { class: 'compte' }, NB.format(q.liste.filter(f).length)))));
      const l = q.liste.filter(FILTRES[etat.filtre][1]);
      zone.replaceChildren(l.length ? tableau([
        { nom: 'Requête', tri: r => r.requete, voir: r => r.requete }, { nom: 'Page', tri: r => r.page, voir: r => h('span', { class: 'chemin' }, r.page) },
        ...(etat.site === 'tous' && donnees().config.sites.length > 1 ? [{ nom: 'Site', tri: r => nomSite(r.site), voir: r => nomSite(r.site) }] : []),
        colNum('Clics', 'clics'), colNum('Impressions', 'impressions'),
        { nom: 'Position', num: true, tri: r => r.position, voir: r => dec(r.position) },
        { nom: 'Évolution', num: true, tri: bouge, voir: r => (bouge(r) === null ? h('span', { class: 'nom' }, 'Nouvelle') : evolution(bouge(r), { format: DEC_SIGNE, aide: 'Places gagnées ou perdues' })) },
      ], l, { tri: etat.site === 'tous' && donnees().config.sites.length > 1 ? 4 : 3, legende: 'Requêtes Google' }) : attente('Aucune requête dans ce filtre.'));
    };
    if (q.total) montrer();
    blocs.push(carte('Requêtes', 'loupe', { etiquette: badge('28 derniers jours') }, q.total ? [boutons, zone] : attente('Aucune requête relevée.')));
    return blocs;
  }

  function pageSites(v) {
    return [titre('Sites', `${etat.periode} derniers jours`), h('div', { class: 'moitie trois' }, v.sites.map(s => {
      const e = s.etat, url = lienSur(s.url);
      return h('section', { class: 'carte' },
        h('div', { class: 'carte-tete' }, h('h2', {}, s.nom), e && typeof e.en_ligne === 'boolean' ? badge(e.en_ligne ? 'En ligne' : 'Hors ligne', e.en_ligne ? 'bleu' : 'rouge') : badge('Non contrôlé'),
          url ? h('a', { class: 'aller', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Ouvrir ${s.nom}` }, icone('fleche')) : null),
        h('div', { class: 'trio' }, chiffre('Commissions', s.gains ? euros(s.gains.commission) : VIDE, s.gains ? evolution(s.gains.evo) : null), chiffre('Clics Google', s.trafic ? nb(s.trafic.clics) : VIDE, s.trafic ? evolution(s.trafic.evoClics) : null), chiffre('Position', s.trafic ? dec(s.trafic.position) : VIDE)),
        s.trafic ? G.matrice(G.regrouper(s.trafic.jours, 'clics', 30), { couleur: 'bleu', nom: 'clics', format: nb, date: dateGroupe, rangs: 7, hauteur: 48 }) : matriceVide('bleu'),
        h('dl', { class: 'infos' }, ligneInfo('Pages indexées', e && Number.isFinite(e.pages_indexees) ? `${nb(e.pages_indexees)} sur ${nb(e.pages_total)}` : VIDE),
          ligneInfo('Liens morts', nb(e ? e.liens_morts : null), e && e.liens_morts > 0 ? 'mal' : ''), ligneInfo('Pages sans lien affilié', nb(e ? e.pages_sans_lien : null))));
    }))];
  }

  function muse(v) {
    const ETATS = { ok: ['Lue', 'bleu'], erreur: ['Erreur', 'rouge'], a_connecter: ['À connecter', ''] };
    return [titre('Muse', v.maj ? `Dernier relevé ${depuis(v.maj)}` : "Muse n'a encore rien déposé"),
      h('div', { class: 'moitie' },
        carte('Sources', 'agent', {}, h('ul', { class: 'sources' }, v.sources.map(s => { const [n, ton] = ETATS[s.etat] || [s.etat, '']; return h('li', {}, h('div', {}, h('b', {}, s.nom), h('span', { class: 'nom' }, s.detail || '')), h('div', { class: 'droite' }, badge(n, ton), s.date ? h('span', { class: 'mono' }, depuis(s.date)) : null)); }))),
        carte('Consigne à coller dans Muse', 'copier', {}, h('pre', { class: 'consigne', tabindex: '0' }, consigne()), h('button', { class: 'bouton plein', type: 'button', onclick: copier }, icone('copier'), 'Copier la consigne'))),
      carte('Alertes', 'alerte', { etiquette: v.alertes.length ? badge(NB.format(v.alertes.length), 'rouge') : null }, v.alertes.length ? h('ul', { class: 'sources' }, v.alertes.map(a => {
        const u = lienSur(a.url);
        return h('li', {}, h('div', {}, h('b', {}, a.siteNom ? `${a.siteNom} : ` : '', a.titre), h('span', { class: 'nom' }, a.detail || '')), h('div', { class: 'droite' }, badge({ critique: 'Critique', attention: 'À voir', info: 'Info' }[a.niveau] || a.niveau, a.niveau === 'critique' ? 'rouge' : ''), u ? h('a', { class: 'lien', href: u, target: '_blank', rel: 'noopener noreferrer' }, 'Ouvrir', icone('fleche')) : null));
      })) : attente('Rien à signaler.')),
      carte('Journal', 'horloge', {}, v.journal.length ? journal(v.journal) : attente('Chaque relevé de Muse laissera une ligne ici.'))];
  }

  /* ---- En-tête, filtres, réglages ---- */
  function dessinerTete(v) {
    const c = donnees().config;
    document.title = `${c.nom} ${c.sous_titre || ''}`.trim();
    const logo = G.s('svg', { viewBox: '3 3 18 17', class: 'logo', 'aria-hidden': 'true' }, G.s('path', { class: 'rose', d: 'M4 15h4v4H4zM10 15h4v4h-4zM10 9.5h4v4h-4z' }), G.s('path', { class: 'bleu', d: 'M16 15h4v4h-4zM16 9.5h4v4h-4zM16 4h4v4h-4z' }));
    tete.replaceChildren(
      h('a', { class: 'marque', href: '#ensemble' }, logo, h('span', {}, c.nom), c.sous_titre ? h('small', {}, c.sous_titre) : null),
      h('nav', { 'aria-label': 'Sections' }, ONGLETS.map(([id, nom]) => h('a', { href: `#${id}`, 'aria-current': id === etat.onglet ? 'page' : null }, nom))),
      h('div', { class: 'outils' }, h('span', { class: `fraicheur ${fraicheur(v.maj)[0]}` }, fraicheur(v.maj)[1]),
        h('button', { class: 'rond-bouton', type: 'button', id: 'actualiser', 'aria-label': 'Actualiser les données', title: 'Actualiser', onclick: actualiser }, icone('actualiser')),
        h('button', { class: 'rond-bouton', type: 'button', 'aria-label': 'Réglages', title: 'Réglages', onclick: ouvrirReglages }, icone('reglage'))));
  }
  function filtres() {
    const sites = donnees().config.sites;
    return h('div', { class: 'filtres' },
      h('div', { class: 'segments', role: 'group', 'aria-label': 'Période' }, [7, 28, 90].map(n => h('button', { type: 'button', 'data-periode': n, 'aria-pressed': String(n === etat.periode), onclick: () => { etat.periode = n; afficher(); main.querySelector(`[data-periode="${n}"]`).focus(); } }, `${n} jours`))),
      sites.length > 1 ? h('label', { class: 'choix' }, h('span', { class: 'cache' }, 'Site'), h('select', { onchange: e => { etat.site = e.target.value; afficher(); main.querySelector('select').focus(); } },
        h('option', { value: 'tous' }, 'Tous les sites'), sites.map(s => h('option', { value: s.id, selected: s.id === etat.site }, s.nom)))) : h('span', { class: 'nom' }, sites[0].nom));
  }
  function avis(v) {
    if (etat.exemple) return h('div', { class: 'avis' }, h('b', {}, "Données d'exemple."), ' Ces sites et ces chiffres sont inventés.', h('button', { class: 'lien', type: 'button', onclick: () => basculerExemple(false) }, 'Voir mes données'));
    if (v.vide) return h('div', { class: 'avis' }, h('b', {}, 'Aucun relevé pour le moment.'), " Colle la consigne dans Muse pour remplir le tableau.", h('button', { class: 'lien', type: 'button', onclick: copier }, 'Copier la consigne'), h('button', { class: 'lien', type: 'button', onclick: () => basculerExemple(true) }, 'Voir un exemple'));
    return null;
  }
  function basculerExemple(oui) { etat.exemple = oui; etat.site = 'tous'; if (!oui && !etat.reel) demarrer(); else afficher(); scrollTo(0, 0); }

  function ouvrirReglages() {
    const champ = h('input', { id: 'objectif', type: 'number', min: '1', step: '1', inputmode: 'numeric', value: objectif() || '', placeholder: '300' });
    const coche = h('input', { type: 'checkbox', checked: etat.exemple });
    reglages.replaceChildren(h('form', { method: 'dialog', onsubmit: e => {
      e.preventDefault();
      if (!coche.checked) memoire.ecrire('objectif', Number(champ.value) > 0 && Number(champ.value) !== donnees().config.objectif_mensuel ? champ.value : null);
      reglages.close();
      if (coche.checked !== etat.exemple) basculerExemple(coche.checked); else afficher();
    } },
    h('div', { class: 'carte-tete' }, h('h2', { id: 'reglages-titre' }, 'Réglages'), h('button', { class: 'rond-bouton aller', type: 'button', 'aria-label': 'Fermer', onclick: () => reglages.close() }, icone('fermer'))),
    h('label', { for: 'objectif' }, `Objectif de commissions par mois (${devise})`), champ,
    h('p', { class: 'nom' }, 'Gardé dans ce navigateur. Pour tous tes appareils, écris-le dans config.json, ligne objectif_mensuel.'),
    h('label', { class: 'coche' }, coche, "Afficher les données d'exemple"),
    h('button', { class: 'bouton plein', type: 'submit' }, 'Enregistrer')));
    reglages.showModal();
  }
  reglages.addEventListener('click', e => { if (e.target === reglages) reglages.close(); });

  /* ---- Cycle ---- */
  const VUES = { ensemble, commissions, referencement, sites: pageSites, muse };
  function afficher() {
    const d = donnees();
    if (!d) return;
    devise = d.config.devise || 'EUR';
    if (!d.config.sites.some(s => s.id === etat.site)) etat.site = 'tous';
    const v = calculer(d, { site: etat.site, periode: etat.periode, objectif: objectif() });
    dessinerTete(v);
    main.replaceChildren(...[avis(v), etat.onglet === 'muse' ? null : filtres(), ...VUES[etat.onglet](v)].filter(Boolean));
  }
  async function actualiser() {
    if (etat.exemple) { annoncer("Données d'exemple : rien à actualiser."); return; }
    main.classList.add('charge');
    try { etat.reel = await charger(); afficher(); annoncer('Données actualisées.'); }
    catch { annoncer('Lecture impossible. Les derniers chiffres restent affichés.'); }
    main.classList.remove('charge');
  }
  async function demarrer() {
    try { etat.reel = await charger(); }
    catch (e) {
      etat.exemple = false;
      main.replaceChildren(h('div', { class: 'panne' }, h('h1', {}, 'Les données ne se chargent pas'),
        h('p', {}, location.protocol === 'file:' ? "Un fichier ouvert directement ne peut pas lire les données. Mets le dossier sur GitHub Pages, ou lance « python -m http.server » dans ce dossier puis ouvre http://localhost:8000." : `Vérifie que config.json et le dossier data sont bien en ligne. Détail : ${e.message}`),
        h('button', { class: 'bouton plein', type: 'button', onclick: () => basculerExemple(true) }, 'Voir un exemple')));
      return;
    }
    afficher();
  }
  function route() {
    const id = location.hash.slice(1);
    if (id === 'contenu') return;
    const change = etat.onglet !== id;
    etat.onglet = VUES[id] ? id : 'ensemble';
    afficher();
    if (change) scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  etat.onglet = VUES[location.hash.slice(1)] ? location.hash.slice(1) : 'ensemble';
  setInterval(() => { const d = donnees(), e = tete.querySelector('.fraicheur'); if (d && d.etat.maj && e) e.textContent = fraicheur(d.etat.maj)[1]; }, 15000);
  if (etat.exemple) { afficher(); charger().then(d => { etat.reel = d; }, () => {}); } else demarrer();
})();
