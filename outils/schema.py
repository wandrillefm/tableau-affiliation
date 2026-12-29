"""Format des fichiers de données, partagé par ajouter.py et verifier.py."""
import csv
import io
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DATA = RACINE / "data"

# cle    : colonnes qui identifient une ligne (jamais deux lignes avec la même clé)
# nombres: colonnes numériques, True si la valeur est obligatoire
# mode   : "historique" = on garde tout ; "photo" = on remplace les lignes du site
FICHIERS = {
    "seo": {
        "colonnes": ["date", "site", "clics", "impressions", "position"],
        "cle": ["date", "site"],
        "nombres": {"clics": True, "impressions": True, "position": False},
        "mode": "historique",
    },
    "commissions": {
        "colonnes": ["date", "site", "programme", "clics", "ventes", "commission", "validee"],
        "cle": ["date", "site", "programme"],
        "nombres": {"clics": False, "ventes": True, "commission": True, "validee": False},
        "mode": "historique",
    },
    "requetes": {
        "colonnes": ["site", "requete", "page", "clics", "impressions", "position", "position_avant"],
        "cle": ["site", "requete"],
        "nombres": {"clics": True, "impressions": True, "position": True, "position_avant": False},
        "mode": "photo",
    },
    "pages": {
        "colonnes": ["site", "page", "clics_google", "clics_affilies", "ventes", "commission"],
        "cle": ["site", "page"],
        "nombres": {"clics_google": True, "clics_affilies": False, "ventes": False, "commission": False},
        "mode": "photo",
    },
}

# Un retour produit peut rendre une commission négative ; le reste ne peut pas l'être.
NEGATIF_PERMIS = {"commission", "validee"}


def lire(texte):
    """Renvoie (entêtes, lignes) d'un CSV à virgules."""
    lecteur = csv.DictReader(io.StringIO(texte.lstrip("\ufeff")))
    return list(lecteur.fieldnames or []), list(lecteur)


def ecrire(chemin, colonnes, lignes):
    with open(chemin, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=colonnes, lineterminator="\n")
        w.writeheader()
        w.writerows(lignes)
