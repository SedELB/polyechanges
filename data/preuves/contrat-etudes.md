# Contrat d’études : le formulaire et les règles

Le site remplit le formulaire officiel « Contrat d’études hors Québec » (ECP.02F, révision 12-2018) de Polytechnique
Montréal. Il n’écrit que des réponses dans les cases : aucun mot du formulaire n’est changé, et l’étudiant signe lui-même.

## Les documents de Poly

| Document | Page officielle | Consulté le |
| --- | --- | --- |
| Formulaire vierge ECP.02F (Word) | [share.polymtl.ca](https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/registrariat-usagegrandpublic/documentLibrary/formulaires_procedures/multiples/contrat_etudes_hors_qc_formulaire.doc?a=true&guest=true) | 23 déc. 2026 |
| Guide pour les contrats d’études ECP.02P (PDF) | [share.polymtl.ca](https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/registrariat-usagegrandpublic/documentLibrary/formulaires_procedures/multiples/contrat_etudes_hors_qc_guide.pdf?a=true&guest=true) | 23 déc. 2026 |
| Préparer la demande de participation | [etudiant.polymtl.ca](https://etudiant.polymtl.ca/echanges-internationaux/3-preparer-la-demande-de-participation) | 25 nov. 2026 |

## Du fichier Word au PDF du site

1. Le `.doc` de Poly (sha256 `1403461f3bbb3f9e435b02e79f15d8387cabf84e5915088038b267ff88f4bfa2`) est converti en PDF par
   Microsoft Word, sans changement.
2. La page est recopiée dans un PDF neuf : les métadonnées du fichier d’origine contenaient le nom d’une personne.
3. Le résultat est `web/public/documents/contrat-etudes-hors-quebec.pdf` ; l’image `.webp` à côté sert d’aperçu à l’écran.

`web/public/documents/guide-contrats-page-2.webp` est l'image de la deuxième page du guide (révision 09-2026). Elle ne s'affiche
pas : le site la compare à la page signée. Les champs à remplir sont dans `web/src/app/demande/verifier/modeles.ts` ; si Poly
change le guide ou le formulaire, refaire les images et ces positions.

`pipeline/interface/formulaireContrat.test.ts` vérifie que les étiquettes du formulaire sont là où le site écrit. Le logo de
Poly n’apparaît que dans ce document.

## Les règles

Les dates, les pièces et les règles sont dans [`shared/mvp/demarche.ts`](../../shared/mvp/demarche.ts), copiées mot pour mot
de ces pages ; `shared/mvp/demarche.test.ts` retrouve chaque extrait dans la copie locale.

## Ce que le site ne fait pas

- Il ne devine pas si un cours libre compte « hors génie » ou en orientation : l’étudiant le dit.
- Il ne devine pas le sigle du programme demandé pour « ING500x » : l’étudiant l’écrit.
- Des crédits que l’université ne publie pas restent vides.
- Il n’envoie rien : les coordonnées restent dans le navigateur, et le dépôt se fait sur MoveON.

## Ce que Poly ne dit pas

Consulté le 23 décembre 2026 : ni le guide, ni la page « Préparer la demande de participation » ne disent si une signature faite à
l'ordinateur est acceptée. Le guide accepte « des copies électroniques (scans) de ces documents signés ». Deux recherches sur
polymtl.ca n'ont rien donné de plus.
