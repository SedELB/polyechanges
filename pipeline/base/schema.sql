-- Base des liens entre les cours de Poly et ceux des universités partenaires (`npm run base`).
-- Entièrement refaite à chaque fois à partir des fichiers versionnés : ne rien y écrire à la main.

CREATE TABLE universites (
  id    TEXT PRIMARY KEY,
  nom   TEXT NOT NULL,
  pays  TEXT NOT NULL,              -- code ISO, ex. « SE »
  lat   REAL,
  lng   REAL,
  places TEXT,                      -- textes MoveOn, tels quels
  gpa    TEXT,
  tests  TEXT
) STRICT;

CREATE TABLE cours_poly (
  sigle       TEXT PRIMARY KEY,
  titre       TEXT NOT NULL,
  credits     REAL,
  heures      TEXT,
  origine     TEXT NOT NULL CHECK (origine IN ('grille', 'choix')),
  non_compare TEXT                  -- raison de ne pas comparer ; NULL si le cours est comparé
) STRICT;

CREATE TABLE notions (
  sigle   TEXT NOT NULL REFERENCES cours_poly(sigle),
  id      TEXT NOT NULL,
  libelle TEXT NOT NULL,
  rang    INTEGER NOT NULL,         -- place dans la description de Poly, à partir de 0
  PRIMARY KEY (sigle, id)
) STRICT;

CREATE TABLE cours (
  id             INTEGER PRIMARY KEY,
  universite     TEXT NOT NULL REFERENCES universites(id),
  code           TEXT NOT NULL,
  titre          TEXT NOT NULL,     -- titre affiché
  titre_fr       TEXT,              -- notre traduction, quand le catalogue est traduit
  titre_publie   TEXT NOT NULL,
  description_fr TEXT,
  description_en TEXT,
  niveau         TEXT CHECK (niveau IN ('premier-cycle', 'cycles-superieurs')),
  langues        TEXT,              -- « en », « fr » ou « en,fr » ; NULL si non dit
  credits        REAL,
  heures         TEXT,
  lien           TEXT,              -- page officielle de la description
  source         TEXT NOT NULL,
  consulte_le    TEXT NOT NULL,
  non_compare    TEXT,
  UNIQUE (universite, code)
) STRICT;

-- Ce que dit en plus la liste officielle d'une université qui publie toute son offre (KAIST) : tous ses cours, de tous
-- les départements et de tous les cycles. Un cours absent des sessions lues n'y est pas. Sans session, c'est le catalogue
-- d'une université qui ne dit pas quels cours elle ouvre aux échanges : le site le montre avec un avis.
CREATE TABLE offre (
  cours          INTEGER PRIMARY KEY REFERENCES cours(id),
  code_officiel  TEXT NOT NULL,        -- avec le numéro de variante de la liste officielle
  titre_original TEXT NOT NULL,        -- dans la langue du pays
  departement    TEXT NOT NULL,
  type           TEXT,                 -- « Major Elective », « Thesis Research(MA/phD) »…
  deux_cycles    INTEGER NOT NULL,     -- 1 : ouvert au bac et aux cycles supérieurs (« Y »)
  en_anglais     INTEGER NOT NULL,     -- 1 : annoncé en anglais dans au moins une session
  sessions       TEXT NOT NULL,        -- « 2026-1,2026-3 » (1 : printemps, 3 : automne) ; vide pour un catalogue
  ouvert_echange INTEGER NOT NULL      -- 1 : proposé sur le site pour un cours libre
) STRICT;

CREATE TABLE categories (cle TEXT PRIMARY KEY, nom TEXT NOT NULL) STRICT;
CREATE TABLE cours_categories (
  cours     INTEGER NOT NULL REFERENCES cours(id),
  categorie TEXT NOT NULL REFERENCES categories(cle),
  rang      INTEGER NOT NULL,       -- 1 : la principale
  PRIMARY KEY (cours, categorie)
) STRICT;

-- Un lien = un cours de Poly et un cours d'une université.
CREATE TABLE liens (
  sigle       TEXT NOT NULL REFERENCES cours_poly(sigle),
  cours       INTEGER NOT NULL REFERENCES cours(id),
  pourcentage REAL NOT NULL,        -- notions couvertes ÷ notions du cours de Poly
  avis        TEXT CHECK (avis IN ('elevee', 'moyenne', 'faible', 'pas-equivalent')),  -- NULL : pas relu
  raison      TEXT,
  relu_le     TEXT,
  hors_liste  INTEGER NOT NULL DEFAULT 0,
  plus_proche INTEGER NOT NULL DEFAULT 0,  -- 1 : pas un équivalent, mais ce que l'université a de plus proche
  titre_seul  INTEGER NOT NULL DEFAULT 0,  -- 1 : une description manque, seuls les titres ont été comparés
  compatibilite REAL CHECK (compatibilite BETWEEN 0 AND 1),  -- chance que des juges y voient une équivalence, selon le moteur ; jamais un avis de Poly ; NULL : pas calculée
  ordre REAL,  -- remplace compatibilite pour ranger, quand deux cours ont été comparés directement ; NULL sinon
  moins_sur INTEGER NOT NULL DEFAULT 0,  -- 1 : jugé équivalent, mais le calcul y voit peu de ressemblance ou le texte est trop court
  PRIMARY KEY (sigle, cours)
) STRICT;
CREATE INDEX liens_par_cours ON liens(cours);

CREATE TABLE liens_notions (
  sigle    TEXT NOT NULL,
  cours    INTEGER NOT NULL,
  notion   TEXT NOT NULL,
  couverte INTEGER NOT NULL,         -- compte dans le pourcentage
  trouvee  INTEGER NOT NULL,         -- montrée comme trouvée, selon le moteur et la phrase des juges ; 0 : à vérifier
  PRIMARY KEY (sigle, cours, notion),
  FOREIGN KEY (sigle, cours) REFERENCES liens(sigle, cours),
  FOREIGN KEY (sigle, notion) REFERENCES notions(sigle, id)
) STRICT;

-- Les équivalents d'un cours de Poly, du meilleur au moins bon : SELECT * FROM equivalents WHERE sigle = 'INF2010';
CREATE VIEW equivalents AS
SELECT l.sigle, p.titre AS titre_poly, u.pays, u.nom AS universite, u.id AS id_universite, c.code, c.titre,
       c.credits, c.heures, c.niveau, c.langues, c.lien, l.avis, l.raison, l.pourcentage, l.hors_liste, l.compatibilite, l.ordre
FROM liens l
JOIN cours_poly p ON p.sigle = l.sigle
JOIN cours c ON c.id = l.cours
JOIN universites u ON u.id = c.universite
WHERE l.avis IN ('elevee', 'moyenne')
ORDER BY l.sigle, l.avis = 'moyenne', l.hors_liste, l.pourcentage DESC, u.nom, c.code;

-- Combien d'équivalents a chaque cours de Poly, y compris ceux qui n'en ont aucun.
CREATE VIEW couverture AS
SELECT p.sigle, p.titre, p.credits, p.origine, p.non_compare,
       count(e.code) AS equivalents,
       count(CASE WHEN e.avis = 'elevee' THEN 1 END) AS elevees,
       count(DISTINCT e.id_universite) AS universites,
       count(DISTINCT e.pays) AS pays
FROM cours_poly p
LEFT JOIN equivalents e ON e.sigle = p.sigle
GROUP BY p.sigle
ORDER BY equivalents DESC, p.sigle;
