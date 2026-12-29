# Tableau de bord d'affiliation SEO

Une page statique pour GitHub Pages. Muse relève les chiffres et les dépose dans `data/`, la page les affiche.

**À savoir : tout est public.** Avec un compte GitHub gratuit, le dépôt doit être public pour utiliser Pages. N'importe qui avec l'adresse peut lire tes commissions. La page demande aux moteurs de recherche de ne pas l'indexer, mais ce n'est pas une protection.

## 1. Mettre en ligne

1. Sur GitHub, crée un dépôt **public**, par exemple `tableau-affiliation`, sans README.
2. **uploading an existing file**, puis glisse **le contenu** de ce dossier, y compris le dossier `.github`. Clique sur **Commit changes**.
3. **Settings → Pages → Source** : choisis **GitHub Actions**.
4. **Actions → Vérifier et publier → Run workflow**. Le premier essai, lancé à l'envoi des fichiers, peut être rouge : Pages n'était pas encore activé.
5. La page est sur `https://TON-PSEUDO.github.io/tableau-affiliation/`.

## 2. Régler

Dans `config.json` :

- `objectif_mensuel` : ton objectif de commissions, par exemple `300`.
- `tag_amazon` : l'identifiant de suivi Amazon du site. Crées-en un par site, sinon impossible de savoir lequel a vendu.
- Un site de plus : ajoute une ligne dans `sites`.
  ```json
  { "id": "quel-pc", "nom": "Quel PC", "url": "https://pc.exemple.fr", "tag_amazon": "" }
  ```
  Ne change plus un `id` une fois des chiffres relevés : il relie toutes les données.

## 3. Connecter Muse

1. Donne à Muse un accès à ce dépôt seulement. GitHub → **Settings → Developer settings → Fine-grained tokens** : ce dépôt, permission **Contents : Read and write**, avec une date d'expiration. Ne mets jamais ce jeton dans le dépôt.
2. Dans Google Search Console, connecte-toi toi-même dans le navigateur de Muse. Plus prudent : ajoute un second compte Google comme utilisateur **Restreint** de ta propriété, et connecte celui-là.
3. Connecte-toi de la même façon à tes programmes d'affiliation.
4. Dans le tableau de bord, onglet **Muse**, clique sur **Copier la consigne** et colle-la dans Muse.

Muse suit ensuite `AGENTS.md`, qui fixe les règles et les formats.

## Si quelque chose cloche

- **Muse a déposé une donnée fausse** : le contrôle échoue dans l'onglet Actions, avec la ligne en cause. La version en ligne ne change pas.
- **Les chiffres datent** : une alerte s'affiche après 48 h sans relevé.
- **L'historique a été abîmé** : chaque relevé est un commit, reviens au précédent. Un commit qui retire des lignes est refusé, sauf si son message contient `[purge]`.

## Voir la page sur ton ordinateur

Dans ce dossier : `python -m http.server`, puis http://localhost:8000. Ajoute `?exemple` à l'adresse pour des données inventées.

## Fichiers

| Chemin | Rôle |
|---|---|
| `config.json` | Tes sites et ton objectif |
| `data/` | Les chiffres, remplis par Muse |
| `AGENTS.md` | La consigne détaillée de Muse |
| `outils/` | Ajout et contrôle des données |
| `assets/` | L'interface. Police Geist, licence OFL |
| `.github/workflows/publier.yml` | Contrôle puis publication |
