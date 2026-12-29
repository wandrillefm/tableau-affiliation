/* Données d'exemple : des sites et des chiffres inventés, pour voir l'interface remplie. */
(function () {
  'use strict';
  const { enIso } = window.Donnees;

  function alea(graine) {
    return () => {
      graine = (graine + 0x6D2B79F5) | 0;
      let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SITES = [
    { id: 'ex-cuisine', nom: 'Exemple Cuisine', url: 'https://cuisine.example', force: 1, panier: 9,
      sujets: ['four à pizza', 'machine expresso', 'robot pâtissier', 'air fryer', 'robot cuiseur'], chemins: ['/fours-pizza/', '/espresso/', '/robots-patissiers/', '/air-fryers/', '/robots-cuiseurs/'] },
    { id: 'ex-audio', nom: 'Exemple Audio', url: 'https://audio.example', force: 0.62, panier: 6,
      sujets: ['casque bluetooth', 'écouteurs sport', 'casque gaming', 'casque ouvert'], chemins: ['/bluetooth/', '/sport/', '/gaming/', '/hifi/'] },
    { id: 'ex-pc', nom: 'Exemple PC', url: 'https://pc.example', force: 0.4, panier: 17,
      sujets: ['pc portable étudiant', 'pc portable gamer', 'ultrabook', 'pc 2 en 1'], chemins: ['/etudiant/', '/gamer/', '/ultrabook/', '/2-en-1/'] },
  ];
  const TOURS = ['meilleur {}', '{} comparatif', '{} pas cher', 'quel {} choisir', '{} avis', '{} silencieux', '{} compact', '{} haut de gamme', '{} 2026', '{} pour débutant',
    '{} garantie', '{} dimensions', 'petit {}', '{} ou neuf ou reconditionné', '{} consommation', '{} entretien'];

  function creer() {
    const r = alea(20), aujourdhui = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
    const seo = [], commissions = [], requetes = [], pages = [];
    const arrondi = (x, n = 2) => Number(x.toFixed(n));

    for (const s of SITES) {
      for (let k = 190; k >= 1; k--) {
        const j = aujourdhui - k, semaine = new Date(j * 86400000).getUTCDay();
        const pente = (0.35 + 0.65 * (190 - k) / 190) * (semaine === 0 || semaine === 6 ? 1.22 : 1);
        const creux = k > 15 && k < 23 ? 0.55 : 1;
        const impressions = Math.round(4200 * s.force * pente * creux * (0.86 + r() * 0.28));
        const pos = 17 - 6 * (190 - k) / 190 + r() * 1.4;
        const clics = Math.round(impressions * (0.019 + 0.009 * r()));
        if (k >= 3) seo.push({ date: enIso(j), site: s.id, clics, impressions, position: arrondi(pos, 1) });
        for (const [programme, part, taux] of [['Amazon Partenaires', 0.27, 0.075], ['Awin', 0.09, 0.05], ['Effiliation', 0.05, 0.045]]) {
          const c = Math.round(clics * part * (0.7 + r() * 0.6));
          let ventes = 0;
          for (let i = 0; i < c; i++) if (r() < taux) ventes++;
          const commission = arrondi(ventes * s.panier * (0.5 + r()));
          commissions.push({ date: enIso(j), site: s.id, programme, clics: c, ventes, commission, validee: k > 45 ? commission : arrondi(commission * (k > 20 ? 0.6 : 0)) });
        }
      }
      s.sujets.forEach((sujet, i) => {
        TOURS.forEach(t => {
          const p = arrondi(1.2 + Math.pow(r(), 1.7) * 48, 1), impressions = Math.round((90 + r() * 2400) * s.force * (p < 25 ? 1 : 0.4));
          requetes.push({ site: s.id, requete: t.replace('{}', sujet), page: s.chemins[i], impressions, position: p,
            clics: Math.round(impressions * Math.min(0.3, 0.32 / Math.pow(p, 1.15))), position_avant: r() < 0.08 ? null : arrondi(Math.max(1, p + (r() - 0.42) * 7), 1) });
        });
        const g = Math.round((700 - i * 130) * s.force * (0.8 + r() * 0.4)), a = Math.round(g * 0.4), v = i === 3 ? 0 : Math.round(a * 0.06);
        pages.push({ site: s.id, page: s.chemins[i], clics_google: g, clics_affilies: a, ventes: v, commission: arrondi(v * s.panier * 1.02) });
      });
    }

    const il = min => new Date(Date.now() - min * 60000).toISOString();
    return {
      config: { nom: 'Affiliation', sous_titre: 'SEO', devise: 'EUR', objectif_mensuel: 1500, depot: '', sites: SITES.map(({ id, nom, url }) => ({ id, nom, url })) },
      seo, commissions, requetes, pages,
      etat: {
        maj: il(38),
        sources: [
          { nom: 'Google Search Console', etat: 'ok', date: il(44), detail: 'Trois propriétés lues' },
          { nom: 'Amazon Partenaires', etat: 'ok', date: il(42), detail: 'Trois identifiants de suivi' },
          { nom: 'Awin', etat: 'ok', date: il(41), detail: 'Rapport par site' },
          { nom: 'Effiliation', etat: 'erreur', date: il(40), detail: 'Session expirée, connexion à refaire' },
          { nom: 'Contrôle des sites', etat: 'ok', date: il(39), detail: 'Pages et liens ouverts' },
        ],
        sites: {
          'ex-cuisine': { en_ligne: true, pages_total: 46, pages_indexees: 41, liens_morts: 2, pages_sans_lien: 3 },
          'ex-audio': { en_ligne: true, pages_total: 28, pages_indexees: 27, liens_morts: 0, pages_sans_lien: 1 },
          'ex-pc': { en_ligne: true, pages_total: 19, pages_indexees: 12, liens_morts: 0, pages_sans_lien: 0 },
        },
        alertes: [{ niveau: 'critique', site: 'ex-cuisine', titre: 'Fiche marchande supprimée', detail: '/fours-pizza/ envoie vers un produit retiré', date: il(39) }],
        journal: [
          { date: il(38), source: 'Muse', texte: 'Relevé terminé', valeur: '412 lignes' },
          { date: il(39), source: 'Sites', texte: 'Deux liens morts trouvés sur Exemple Cuisine', valeur: '93 pages' },
          { date: il(40), source: 'Effiliation', texte: 'Session expirée, relevé sauté', valeur: 'Erreur' },
          { date: il(1478), source: 'Muse', texte: 'Relevé terminé', valeur: '405 lignes' },
          { date: il(1490), source: 'Google', texte: 'Quatre nouvelles pages indexées sur Exemple PC', valeur: '12 sur 19' },
          { date: il(2918), source: 'Muse', texte: 'Relevé terminé', valeur: '398 lignes' },
        ],
      },
    };
  }

  window.Exemple = { creer };
})();
