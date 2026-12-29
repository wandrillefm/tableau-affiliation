"""Vérifie les données avant publication. Code de sortie 1 si une erreur est trouvée.

    python3 outils/verifier.py

Sur GitHub, la variable AVANT contient le commit précédent : le contrôle refuse
alors un historique qui a perdu des lignes, sauf si le message contient [purge].
"""
import json
import math
import os
import re
import subprocess
import sys
from datetime import date, datetime, timedelta

from schema import DATA, FICHIERS, NEGATIF_PERMIS, RACINE, lire

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[a-z]{2,}", re.I)
SECRET = re.compile(r"github_pat_|ghp_[A-Za-z0-9]{20}|AKIA[0-9A-Z]{16}|AIza[\w-]{30}|ya29\.")
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
ETATS = {"ok", "erreur", "a_connecter"}
NIVEAUX = {"critique", "attention", "info"}

erreurs = []


def erreur(ou, quoi):
    erreurs.append(f"{ou} : {quoi}")


def instant(ou, valeur):
    if valeur is None:
        return
    try:
        d = datetime.fromisoformat(str(valeur).replace("Z", "+00:00"))
        if d.tzinfo is None:
            erreur(ou, f"« {valeur} » n'a pas de fuseau horaire (ex. 2026-12-29T07:10:00+01:00)")
    except ValueError:
        erreur(ou, f"« {valeur} » n'est pas une date ISO")


def lire_json(chemin):
    try:
        return json.loads(chemin.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        erreur(chemin.name, f"illisible ({e})")
        return {}


def verifier_csv(nom, schema, sites):
    fichier = f"{nom}.csv"
    try:
        texte = (DATA / fichier).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as e:
        return erreur(fichier, f"illisible ({e})")
    entetes, lignes = lire(texte)
    if entetes != schema["colonnes"]:
        return erreur(fichier, f"colonnes attendues {','.join(schema['colonnes'])}")

    vues = set()
    demain = date.today() + timedelta(days=1)
    for n, l in enumerate(lignes, start=2):
        ou = f"{fichier} ligne {n}"
        if None in l or None in l.values():
            erreur(ou, "nombre de colonnes incorrect")
            continue
        if l["site"] not in sites:
            erreur(ou, f"site « {l['site']} » absent de config.json")
        if "date" in l:
            try:
                if not DATE.fullmatch(l["date"]):
                    raise ValueError
                if date.fromisoformat(l["date"]) > demain:
                    erreur(ou, f"date dans le futur ({l['date']})")
            except ValueError:
                erreur(ou, f"date « {l['date']} » (attendu AAAA-MM-JJ)")
        for c, requis in schema["nombres"].items():
            v = l[c]
            if v == "":
                if requis:
                    erreur(ou, f"{c} est vide")
                continue
            try:
                x = float(v)
                if not math.isfinite(x):
                    raise ValueError
            except ValueError:
                erreur(ou, f"{c} = « {v} » n'est pas un nombre (point décimal, sans espace ni €)")
                continue
            if x < 0 and c not in NEGATIF_PERMIS:
                erreur(ou, f"{c} est négatif")
            if c.startswith("position") and x < 1:
                erreur(ou, f"{c} = {v} : une position commence à 1 ; laisse vide si elle est inconnue")
        cle = tuple(l[c] for c in schema["cle"])
        if "" in cle:
            erreur(ou, f"{' et '.join(schema['cle'])} sont obligatoires")
        if cle in vues:
            erreur(ou, f"doublon pour {' / '.join(cle)}")
        vues.add(cle)

    avant = os.environ.get("AVANT", "")
    if schema["mode"] == "historique" and re.fullmatch(r"[0-9a-f]{40}", avant) and set(avant) != {"0"}:
        r = subprocess.run(["git", "show", f"{avant}:data/{fichier}"], cwd=RACINE,
                           capture_output=True, text=True, encoding="utf-8")
        if r.returncode == 0:
            anciennes = len(lire(r.stdout)[1])
            message = subprocess.run(["git", "log", "-1", "--format=%B"], cwd=RACINE,
                                     capture_output=True, text=True, encoding="utf-8").stdout
            if len(lignes) < anciennes and "[purge]" not in message:
                erreur(fichier, f"l'historique passe de {anciennes} à {len(lignes)} lignes")


def verifier_etat(sites):
    e = lire_json(DATA / "etat.json")
    if not isinstance(e, dict):
        return erreur("etat.json", "doit être un objet")
    instant("etat.json maj", e.get("maj"))
    for cle, type_ in (("sources", list), ("sites", dict), ("alertes", list), ("journal", list)):
        if not isinstance(e.get(cle), type_):
            return erreur("etat.json", f"« {cle} » est absent ou mal formé")
    for cle in ("sources", "alertes", "journal"):
        if not all(isinstance(x, dict) for x in e[cle]):
            return erreur("etat.json", f"« {cle} » doit contenir des objets")
    for i, s in enumerate(e["sources"]):
        if s.get("etat") not in ETATS:
            erreur(f"etat.json sources[{i}]", f"etat doit valoir {', '.join(sorted(ETATS))}")
        if not s.get("nom"):
            erreur(f"etat.json sources[{i}]", "nom est obligatoire")
        instant(f"etat.json sources[{i}]", s.get("date"))
    for i, a in enumerate(e["alertes"]):
        if a.get("niveau") not in NIVEAUX:
            erreur(f"etat.json alertes[{i}]", f"niveau doit valoir {', '.join(sorted(NIVEAUX))}")
        if not a.get("titre"):
            erreur(f"etat.json alertes[{i}]", "titre est obligatoire")
        instant(f"etat.json alertes[{i}]", a.get("date"))
    for i, j in enumerate(e["journal"]):
        if not j.get("texte") or not j.get("date"):
            erreur(f"etat.json journal[{i}]", "date et texte sont obligatoires")
        instant(f"etat.json journal[{i}]", j.get("date"))
    for s, sante in e["sites"].items():
        if s not in sites:
            erreur("etat.json sites", f"« {s} » absent de config.json")
        if not isinstance(sante, dict):
            erreur("etat.json sites", f"« {s} » doit être un objet")


def main():
    config = lire_json(RACINE / "config.json")
    liste = config.get("sites") if isinstance(config, dict) else None
    ids = [s.get("id") for s in liste or [] if isinstance(s, dict)]
    if not ids or None in ids:
        erreur("config.json", "il faut au moins un site, chacun avec un id")
    if len(ids) != len(set(ids)):
        erreur("config.json", "deux sites ont le même id")

    for nom, schema in FICHIERS.items():
        verifier_csv(nom, schema, set(ids))
    verifier_etat(set(ids))

    # Le dépôt est public : ni adresse e-mail ni clé dans les données.
    for f in [RACINE / "config.json", *sorted(DATA.iterdir())]:
        texte = f.read_text(encoding="utf-8", errors="replace")
        if EMAIL.search(texte):
            erreur(f.name, "contient une adresse e-mail")
        if SECRET.search(texte):
            erreur(f.name, "contient une clé d'accès : révoque-la tout de suite")

    if erreurs:
        print(f"{len(erreurs)} erreur(s) :")
        for e in erreurs[:40]:
            print("  -", e)
        sys.exit(1)
    print("OK, les données sont valides.")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
