# Planning PFE ENSAH

Application web pour importer des donnees Excel et generer automatiquement un planning de soutenances PFE.

## Fonctionnalites

- Import d'un fichier Excel multi-feuilles : etudiants, professeurs, salles et infos PFE.
- Detection dynamique des filieres depuis les donnees importees.
- Gestion des groupes, encadrements, jurys, salles et creneaux.
- Planification selon une date de debut, un nombre de jours, des horaires stricts et une duree de soutenance.
- Verification des contraintes : salle occupee, professeur occupe, repos minimum, jury invalide.
- Exports PDF et Excel : planning, affectations et PVs.

## Prerequis

- Node.js 18 ou plus.
- npm.

## Installation

```bash
npm install
npm run install:backend
```

Copier le fichier d'exemple d'environnement :

```bash
copy backend\.env.example backend\.env
```

## Lancement

```bash
npm start
```

Puis ouvrir :

```text
http://localhost:5000
```

## Utilisation

1. Aller dans la page Import.
2. Importer le fichier Excel contenant les feuilles de donnees.
3. Verifier les etudiants, professeurs, salles, groupes, infos PFE et encadrements.
4. Dans Planning, choisir la date de debut, le nombre de jours, la duree, les horaires et le repos professeur.
5. Generer les creneaux, puis generer les soutenances.
6. Exporter les PDF/Excel depuis la page Exports.

## Donnees locales

Les donnees importees sont stockees localement dans `backend/data/planning-data.json`.
Ce fichier est ignore par Git pour eviter de publier des donnees personnelles d'etudiants ou de professeurs.

## Notes

Le projet est configure pour fonctionner avec Excel comme source de donnees principale.
