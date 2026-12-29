"""Ajoute un relevé aux données sans réécrire l'historique.

    python3 outils/ajouter.py seo /tmp/nouveau.csv

seo, commissions : une ligne déjà connue (même clé) est mise à jour, les autres sont ajoutées.
requetes, pages  : les lignes des sites présents dans le nouveau fichier sont remplacées.
"""
import sys
from pathlib import Path

from schema import DATA, FICHIERS, ecrire, lire


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in FICHIERS:
        sys.exit(f"Usage : python3 outils/ajouter.py <{'|'.join(FICHIERS)}> <fichier.csv>")
    nom, source = sys.argv[1], Path(sys.argv[2])
    schema = FICHIERS[nom]
    colonnes, cle = schema["colonnes"], schema["cle"]

    entetes, nouvelles = lire(source.read_text(encoding="utf-8"))
    if entetes != colonnes:
        sys.exit(f"Colonnes attendues : {','.join(colonnes)}\nColonnes reçues   : {','.join(entetes)}")
    if not nouvelles:
        sys.exit("Le nouveau fichier est vide : rien n'a été changé.")

    cible = DATA / f"{nom}.csv"
    _, lignes = lire(cible.read_text(encoding="utf-8"))
    avant = len(lignes)

    if schema["mode"] == "photo":
        sites = {l["site"] for l in nouvelles}
        lignes = [l for l in lignes if l["site"] not in sites]

    index = {tuple(l[c] for c in cle): l for l in lignes}
    for l in nouvelles:
        index[tuple(l[c] for c in cle)] = l
    resultat = list(index.values())
    if schema["mode"] == "historique":
        resultat.sort(key=lambda l: tuple(l[c] for c in cle))

    ecrire(cible, colonnes, resultat)
    print(f"{nom}.csv : {avant} lignes avant, {len(resultat)} après, {len(nouvelles)} reçues.")


if __name__ == "__main__":
    main()
