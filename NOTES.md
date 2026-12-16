# LIVE ID TAKATAK — Journal (notes avant / pendant / après)

Règle nº 12 du fichier maître (Matt, 2026-10-31 02:32) : notes AVANT, PENDANT, APRÈS, signées. Une ligne par étape, la plus récente en bas de chaque section. Aucun secret ici.

Signature : **Claude (cloud session LIVE ID 01CXwoss)** — dépôt `takatakca/LIVEID-TAKATAK`, branche `claude/liveid-system`.

---

## AVANT — 2026-11-01 05:48 EST (10:48 UTC)

**Demande de Matt (mot pour mot, résumé)** : notre propre système de vérification d'identité en direct, pour prouver que ce n'est pas un robot. Comme Facebook : se connecter, autoriser, accepter. Ordre des étapes :
1. vérifier le numéro de téléphone ;
2. vérifier le courriel ;
3. vérification en direct : dire des chiffres à voix haute (« un, deux, trois »), puis tourner la tête gauche, droite, haut, bas (ordre au hasard) ;
4. pièce d'identité : **le recto seulement** ; on compare le visage de la pièce avec le visage en direct.
Sécurité premium contre la fraude. Site principal takatak.ca, aussi les restaurants (fenêtres pop-up). Le plus sécuritaire possible, testé, fonctionnel, poussé.

**État lu (vérifié en direct)** :
- `takatakca/LIVEID-TAKATAK` : vide (1 commit « Initial commit », README d'une ligne). Rien à reprendre, rien à écraser.
- `takatakca/takatak-v1` `main` 49b6797 : Next.js + Supabase ; P0 = TAKATAK AUTH (téléphone d'abord, Twilio) issue nº 141 ; `BRAND.md` (bleu électrique #1F8BFF sur marine #060D1F, vert = statut seulement) ; règle du journal `WORKLOG.md`.
- Drive « 00 — Opérations TAKATAK » : FICHIER MAÎTRE lu (règles d'or 1–13, dont nº 12 notes avant/pendant/après signées et nº 6 aucun secret) ; JOURNAL — État en direct lu (04:33 EST). Aucune mission LIVE ID existante → pas de doublon.
- Session précédente (Interac/BMO, pppmtl) : `docs/integrations/cash-verified-accounts.md` recommandait un fournisseur externe ; Matt choisit maintenant **notre propre système**. Loi 25 / LCCJTI art. 44–45 : consentement exprès obligatoire pour la biométrie ; une banque de caractéristiques biométriques se déclare à la CAI 60 jours avant sa mise en service.
- Outils vérifiés dans ce conteneur : Node 22, PostgreSQL 16, ffmpeg (voix de synthèse flite pour les tests). Modèles visage `@vladmandic/human` 3.3.6 + `tfjs-node` 4.22 installés (détection, angles de la tête, empreinte faciale, anti-usurpation, vivacité). Reconnaissance des chiffres hors ligne `pocketsphinx` (anglais) : « seven three nine one » reconnu exactement, bruit → rien.
- Tableau des agents `takatakca/foodhubca#105` : **inaccessible** depuis cette session (ajout du dépôt refusé) → CLAIM non publié ; trace laissée ici et dans Drive.

**Plan d'action** :
1. Serveur Node/TypeScript (Fastify) + PostgreSQL, flux de type OAuth/OpenID : le site (takatak.ca, un restaurant) envoie le client vers `/authorize`, écran « Autoriser / Accepter », étapes, retour avec un code, échange serveur à serveur (PKCE + secret), jeton signé Ed25519 (JWKS public).
2. Téléphone puis courriel : codes à 6 chiffres hachés (HMAC), 10 min, 5 essais, limites par IP et par numéro/courriel ; Twilio SMS + SMTP ; fournisseurs « console » pour le développement seulement (bloqués en production).
3. Direct : défi aléatoire du serveur (4 chiffres + 4 mouvements de tête, usage unique, 2 min) ; la caméra et le micro enregistrent ; **le serveur** analyse chaque image (pas le navigateur, qu'un robot peut truquer) : un seul visage, même personne du début à la fin, séquence de mouvements dans le bon ordre, chiffres reconnus dans l'audio, bouche qui bouge quand la voix parle, scores anti-usurpation et vivacité.
4. Recto de la pièce : visage détecté sur la carte, comparé à l'empreinte du visage en direct ; refus si c'est une image du direct réutilisée.
5. Vie privée par défaut : images et son traités en mémoire puis jetés, aucune banque biométrique ; téléphone et courriel chiffrés (AES-256-GCM) ; écran de consentement exprès.
6. Interface FR/EN aux couleurs TAKATAK + petit script pop-up pour les restaurants.
7. Tests (unitaires, intégration avec vrai PostgreSQL, vrais modèles visage et voix, navigateur), CI GitHub, Dockerfile pour Coolify, guide d'intégration. Pousser la branche. Aucun déploiement, aucune clé.

## PENDANT

- 2026-11-01 05:48 EST — branche `claude/liveid-system` créée depuis `main` 67fd8f4. Note AVANT écrite (ce fichier) avant tout code.
- 05:49 EST — note AVANT poussée sur GitHub (commit sur la branche) et déposée dans Drive « 00 — Opérations TAKATAK » (doc 1ggvBcaT…, relue après dépôt : contenu complet). Tableau `foodhubca#105` : ajout du dépôt refusé par la session → CLAIM non publié.
- 05:55 EST — calibration sur de vraies photos (images d'exemple livrées avec la librairie) : même personne 0,40–0,53, personnes différentes 0,09–0,26 → seuil de correspondance du visage **0,40**, zone « réessayer » 0,32–0,40. Rotation de tête ≈ 15° = 0,20 (décalage du nez / écart des yeux). Analyse ≈ 45 ms par image. Le modèle « vivacité » donne 0,94–1,00 même sur des photos → **il ne suffit pas** ; la vraie protection = défi aléatoire (mouvements + chiffres + bouche synchronisée), analysé côté serveur.
- 05:58 EST — reconnaissance vocale hors ligne : « seven three nine one » reconnu exactement ; bruit → rien. Chiffres 1–9 seulement (pas de 0, ambigu « zéro / oh »).
- 06:00 EST — lecture de texte (OCR) hors ligne testée : carte SPÉCIMEN de test lue exactement en 0,9 s ; un selfie → presque aucun texte. Donc l'étape pièce exige du texte de carte (≥ 20 caractères), refuse une carte expirée si la date est lisible, et compare le visage.
- 06:00 EST — carte de test : « SPECIMEN TEST CARD — NOT A REAL ID — LIVE ID TEST FIXTURE », générée pour les tests seulement, aucun emblème officiel.
- 06:20 EST — serveur écrit (avant : dépôt vide → après : code) : configuration avec garde-fous de production (pas de fournisseur « console », clé de signature obligatoire, https), chiffrement AES-256-GCM lié à la ligne, schéma PostgreSQL (aucune image ni son stockés), codes SMS/courriel hachés (6 chiffres, 10 min, 5 essais, 30 s entre deux envois, limites par numéro/courriel et par IP), flux type OAuth (`/authorize` → écran Accepter → étapes → code à usage unique 2 min → `/oauth/token` avec PKCE + secret → jeton signé Ed25519, sujet différent par site), détection robots (webdriver, navigateur sans tête, caméra virtuelle), purge automatique (empreinte du visage effacée dès l'étape pièce finie). Vérification de types : 0 erreur.
- 06:25 EST — écrans écrits (avant : aucun → après : `web/flow.html`, `src/web/app.ts`, `web/styles.css`, `web/liveid.js`) : consentement exprès, téléphone, courriel, direct (chiffres + flèches, caméra + micro), recto de la pièce, fin ; FR par défaut, EN au bouton ; couleurs BRAND.md ; aucun logo redessiné (texte seulement). Script pop-up `liveid.js` pour les restaurants : le code ne part que vers l'origine enregistrée du site.
- 06:30 EST — tests logiques 34/34 ✅ ; tests du flux complet sur vrai PostgreSQL 14/14 ✅ (après 2 corrections : message « numéro invalide » au lieu de « entrée invalide » pour un numéro trop court ; empreinte de test trop identique au direct).
- 06:35 EST — **constat important** sur de vraies photos : le modèle d'empreinte fourni avec la librairie (faceres) donnait 0,56 entre deux femmes différentes, plus que certaines paires de la même personne (0,34). Trop faible pour décider seul. Essais : modèle « deep » (aucun effet), ResNet de face-api sans alignement (chevauchement), fusion (chevauchement). **Retenu : ResNet `@vladmandic/face-api` sur le visage redressé par la ligne des yeux** → même personne pire cas 0,499, personnes différentes meilleur cas 0,421 : séparation nette. Aucun paquet ArcFace inconnu installé (risque de chaîne d'approvisionnement).
- 06:38 EST — nouveaux seuils (avant → après) : correspondance 0,40 → **0,50** ; zone « réessayer » 0,32 → **0,44** ; même personne pendant le direct 0,45 → **0,55** (échelle = 1 − distance ResNet).
- 06:40 EST — tests sur vrais modèles 9/9 ✅ : carte spécimen du même homme acceptée ; carte pour une autre personne refusée ; carte expirée refusée ; visage montré à la place d'une carte refusé ; chiffres dits « seven three nine one » reconnus, mauvais chiffres et bruit refusés ; **attaque photo immobile + bons chiffres joués à côté : refusée** (tête immobile, bouche immobile — la voix, elle, était bien reconnue) ; **attaque photo imprimée inclinée pour imiter les mouvements : refusée** (aucun mouvement détecté). 88 images analysées en ≈ 10 s sur le processeur.
- **Total : 57/57 tests réussis** (58/58 après l'ajout du test photo 3200 px à 07:05).

- 06:45 EST — test navigateur réel (Chromium, caméra simulée) 5/5 ✅ : site partenaire « Resto Démo » → LIVE ID → consentement → codes SMS + courriel → retour sur le site avec résultat signé (signature EdDSA vérifiée par le site) ; caméra qui montre une photo → refusée par le serveur (« Les mouvements de tête ne correspondent pas »), « Essais restants : 2 ». Le résultat signé a aussi signalé le navigateur automatisé (score de risque 100).
- 06:50 EST — mode production vérifié : refuse de démarrer avec les fournisseurs « console » ; démarre avec Twilio/SMTP configurés ; en-têtes HSTS, CSP, X-Frame-Options présents ; boîte de test `/dev/outbox` = 404.
- 06:55 EST — image Docker : construction impossible DANS ce conteneur (serveur Debian bloqué par le réseau du bac à sable) → ajout d'un job CI qui construit l'image, la démarre en production et vérifie la santé.
- 07:00 EST — CI GitHub run 41301840126 : **succès** (job `test` : types, build, 57 tests, navigateur ; job `docker` : image construite, démarrée en production, `/healthz` OK, `/dev/outbox` 404, reconnaissance vocale chargée).
- 07:05 EST — revue de code : 2 risques mémoire corrigés (avant → après) : photo de pièce 12 MP analysée en pleine taille (~140 Mo) → réduite à 1600 px d'abord ; envoi du direct sans plafond total → plafond 24 Mo. Test ajouté : photo de carte 3200 px acceptée. Tests : **58/58**.

## APRÈS — 2026-11-01 07:08 EST

**Résultat vérifié** : LIVE ID fonctionne de bout en bout et est poussé sur `takatakca/LIVEID-TAKATAK`, branche `claude/liveid-system` (pas encore dans `main`). CI GitHub verte (tests + navigateur + image Docker).

Ce qui marche, dans l'ordre demandé par Matt :
1. Écran « TAKATAK LIVE ID — <site> veut vérifier votre identité » : Accepter / Refuser, consentement exprès (Loi 25).
2. Téléphone : code SMS (Twilio), 6 chiffres, 10 min, 5 essais, limites anti-abus.
3. Courriel : code par courriel (SMTP), courriels jetables refusés.
4. Direct : 4 chiffres au hasard à dire à voix haute + 4 mouvements de tête au hasard (gauche/droite/haut/bas) ; le serveur vérifie un seul visage, le même du début à la fin, les mouvements dans l'ordre, les chiffres entendus, la bouche synchronisée avec la voix ; caméras virtuelles et navigateurs automatisés bloqués.
5. Recto de la pièce : visage de la carte comparé au visage en direct (ResNet, seuil 0,50), texte de carte exigé, carte expirée refusée.
6. Le site reçoit un résultat signé (niveau `basic` / `live` / `premium`). Script pop-up prêt pour les restaurants.

**Il reste (gestes humains, aucun secret ici)** :
1. **Matt / coordinateur** : relire et fusionner la branche dans `main` (ou demander la PR).
2. **Matt** : choisir l'adresse (proposé : `liveid.takatak.ca`) et l'ajouter dans Coolify avec le `Dockerfile` ; base PostgreSQL (Supabase ou Coolify) ; secrets dans Coolify : `npm run keys:generate` (3 valeurs), Twilio (déjà prévu pour PPP), SMTP, `TRUST_PROXY=true`.
3. **Développeur** : enregistrer takatak.ca et pppmtl.com (`npm run client:create`) et brancher le bouton (guide `docs/INTEGRATION.md`).
4. **Test terrain obligatoire avant d'ouvrir au public** : 20–30 vraies vérifications sur staging (téléphones, lumières, âges différents) pour ajuster les seuils — aucune caméra dans le conteneur cloud, le succès avec une vraie personne n'a pas pu être testé ici.
5. **Avocat / CAI** : faire relire le texte de consentement et la conservation ; vérifier l'obligation de déclaration à la Commission d'accès à l'information (biométrie).
6. Français parlé hors ligne = expérimental : pour le français fiable, clé OpenAI (`SPEECH_PROVIDER=openai`) ou demander les chiffres en anglais.
7. Faux documents (hologrammes, etc.) non détectés : fournisseur spécialisé si besoin (voir le plan `cash-verified-accounts.md` dans takatak-v1).

Captures d'écran : artefact `e2e-screenshots` de chaque exécution CI GitHub (et `artifacts/e2e/` localement, non versionné car il contient une photo d'exemple d'un tiers).

Signé : **Claude (cloud session LIVE ID 01CXwoss)**

---

# Mission 2 — Parcours premium + capture automatique (2026-11-01)

## AVANT — 2026-11-01 09:20 EST

**Demande de Matt** : capture automatique du visage et de la pièce dès qu'ils sont dans la zone (photo prise et envoyée toute seule) ; plus premium, plus propre ; **courriel d'abord**, puis cellulaire ; bouton « Envoyer le code » sur le même écran, le champ du code apparaît tout de suite, vérification code par code, sans recharger ; ensuite « Accepter toutes les conditions », Suivant, et la vidéo démarre ; vérifier le code pour qu'il n'y ait aucune erreur. Nom : LIVE ID (pas de nouveau dépôt).

**État lu** : branche `claude/liveid-system` a1f08e2 = dernière CI verte ; `main` toujours au commit initial (rien fusionné). Matt dit avoir déployé (depuis la branche).

**Plan** :
1. Ordre des étapes côté serveur : courriel → téléphone → conditions → direct → pièce. Les signaux anti-robot sont vérifiés dès l'envoi du premier code.
2. Écran unique « Coordonnées » : courriel + bouton → 6 cases de code juste en dessous → vérification automatique au 6e chiffre → la section cellulaire s'ouvre en dessous ; aucun rechargement.
3. Conditions : « J'accepte toutes les conditions » + Suivant → caméra + micro s'ouvrent → **détection du visage dans l'ovale dans le navigateur** → départ automatique → enregistrement → envoi automatique.
4. Pièce : caméra arrière → **détection de la carte (visage de la carte + netteté + stabilité)** → photo et envoi automatiques ; bouton manuel de secours après quelques secondes.
5. Finition premium (cases de code, anneau de progression, coches, transitions) ; revue du code ; correction d'un défaut déjà repéré : des styles en ligne bloqués par la politique de sécurité (CSP).
6. Tests (unitaires, flux complet, vrais modèles, navigateur réel avec capture automatique de la carte), CI, push, notes PENDANT/APRÈS.

## PENDANT (mission 2)

- 09:20 EST — note AVANT écrite avant tout changement de code.
- 09:30 EST — serveur (avant → après) : ordre des étapes consentement → téléphone → courriel → … devient **courriel → cellulaire → conditions → vidéo → pièce** ; contrôle anti-robot déplacé au **premier envoi de code** (aucun SMS/courriel envoyé à un robot). Tests du flux mis à jour : 49/49.
- 09:45 EST — écran « Vos coordonnées » : courriel + bouton « Envoyer le code » sur la même ligne → 6 cases de code juste en dessous → vérification automatique au 6e chiffre (coller et remplissage automatique du code SMS gérés) → la section cellulaire s'ouvre en dessous, sans recharger. Écran « Dernière étape avant la vidéo » : une seule case « J'accepte toutes les conditions » + Suivant.
- 10:00 EST — capture automatique : détecteur de visage dans le navigateur (chargé seulement à l'écran des conditions, 1,6 Mo) → la vidéo démarre seule quand le visage est dans l'ovale ; la pièce : photo prise et envoyée seule quand la carte est dans le cadre, nette, éclairée, sans reflet et immobile (bouton de secours après 8 s).
- 10:10 EST — défaut trouvé et corrigé : la taille du visage était mesurée avec la boîte large de la librairie (≈ 1,6 × le visage) → « Reculez un peu » à tort ; remplacée par le contour serré des points du visage. Masque sombre autour de l'ovale vérifié au pixel : (188,212,204) → (77,90,98).
- 10:20 EST — **nouvelle demande de Matt** (flèche verte/rouge) : chaque mouvement de tête devient interactif — grosse flèche qui se remplit en vert pendant que la tête tourne, « Complété ✓ » quand c'est assez loin, rouge « Pas assez — recommencez, allez plus loin » sinon ; on passe au suivant seulement quand c'est vert. Même mesure que le serveur (nez / yeux), avec une marge au-dessus du seuil du serveur. Le serveur revérifie tout.
- 10:35 EST — revue du code, 3 défauts corrigés (avant → après) : enregistrement sans limite de durée avec les reprises → plafond 40 s et 2 essais de 5 s par mouvement ; plus de 8 défis demandés → la session échoue proprement (sinon boucle) ; minuterie « Renvoyer » qui continuait après « Modifier » → arrêtée. Styles en ligne bloqués par la CSP → remplacés par des classes.
- 10:40 EST — tests : **60/60** (logique, flux complet sur PostgreSQL, vrais modèles) ; navigateur réel **13/13** : courriel d'abord puis cellulaire sur le même écran ; vidéo partie seule ; photo immobile → flèche rouge « Pas assez », arrêt sans envoi, aucun essai perdu ; pièce SPÉCIMEN photographiée et envoyée seule → visage correspondant → niveau `premium` reçu par le site ; aucune erreur de page ni de CSP.

## APRÈS (mission 2) — 2026-11-01 10:45 EST

**Résultat vérifié** : le parcours premium est en place et testé dans un vrai navigateur : courriel → cellulaire (codes sur le même écran, vérifiés seuls) → « J'accepte toutes les conditions » → vidéo qui démarre seule → flèches vertes/rouges → photo de la pièce prise et envoyée seule → retour automatique vers le site avec le résultat signé.

**Non testable ici, à faire sur un vrai téléphone** : la flèche qui se remplit en vert pendant qu'une vraie tête tourne (la caméra de test ne peut montrer qu'une photo immobile). Le seuil de la flèche est réglable (`NEED` dans `src/web/app.ts`).

**Reste (inchangé)** : fusion dans `main` et redéploiement de la branche ; 20–30 essais réels sur staging ; relecture juridique (consentement, CAI) ; clé OpenAI si on veut le français parlé fiable.

Signé : **Claude (cloud session LIVE ID 01CXwoss)**

## Mise en ligne — 2026-11-04

- `main` avancé (fast-forward) de 67fd8f4 → 96dd11c = code testé de la branche `claude/liveid-system`. CI GitHub sur `main` : **succès** (tests + navigateur + image Docker construite et démarrée en mode production).
- **Bloqué : déploiement sur le serveur.** Le réseau de la session cloud refuse `takatak.ca` (politique réseau de l'environnement) et la session n'a aucun accès Coolify. Geste humain : dans Coolify, l'app LIVE ID → source `main` (ou la branche) → Redeploy ; ou autoriser `takatak.ca` + l'hôte Coolify dans l'accès réseau de l'environnement cloud pour qu'un agent vérifie `/healthz`.

Signé : **Claude (cloud session LIVE ID 01CXwoss)**


---

# Reprise — 2026-12-05 (ChatGPT / Taktak)

## AVANT — 2026-12-05

Reprise demandée par Matt : reprendre le projet depuis le dernier état vérifié, viser une mise en production LIVE, ne pas refaire le travail validé. Règles maintenues : aucun achat/abonnement, aucun envoi externe sans accord explicite de Matt pour chaque élément, SMTP seulement, PostgreSQL seulement (MongoDB interdit), ne jamais supprimer/expirer/renouveler une clé Stripe existante. Aucun secret copié dans ce journal.

État relu sur GitHub et Drive :
- Dépôt : `takatakca/LIVEID-TAKATAK`, branche par défaut `main`; dépôt public, accès push présent.
- HEAD observé : `edac281d0cae8184416c45a635251f4da518528c`. Le commit documente la mise à jour fast-forward du code testé sur `main` et indique explicitement que le déploiement serveur était bloqué par la politique réseau de la session cloud et l'absence d'accès Coolify.
- Aucune PR ouverte et aucune issue ouverte observée lors de cette reprise.
- CI associée au HEAD : exécution GitHub Actions #7 terminée avec succès. Les jobs `test` et `docker` sont verts : typecheck, build, tests unitaires/intégration/modèles, navigateur Chromium avec caméra simulée, construction de l'image et démarrage du conteneur en mode production avec identifiants jetables et fournisseurs externes non appelés. Cela prouve la CI, pas une vérification LIVE.
- README, Dockerfile, workflow CI, `.env.example`, `docs/INTEGRATION.md` et `docs/SECURITY.md` relus. Architecture déclarée : Node 22, PostgreSQL 16, SMTP, Twilio SMS, clés de signature Ed25519, déploiement Docker/Coolify.
- Note Drive initiale « 2026-11-01 05-48 — LIVE ID — AVANT » relue. Elle confirme le périmètre initial et renvoie au journal détaillé `NOTES.md`.
- La documentation sécurité confirme des limites non levées : calibration de 20–30 vrais parcours sur staging, chiffres français expérimentaux avec PocketSphinx anglais, absence de détection avancée de faux documents, et revue juridique/consentement/avis de confidentialité avant mise en service.

## PENDANT — 2026-12-05

- Contrôle du domaine public `https://liveid.takatak.ca`, de `/healthz` et de `/.well-known/openid-configuration` tenté depuis l'outil web disponible : les trois URL ne sont pas accessibles par cet outil. Ce résultat ne permet pas de distinguer un problème DNS/TLS/réseau d'une limitation de l'outil; aucune réponse HTTP de production n'est donc certifiée.
- Le site principal `https://takatak.ca` répond, mais cela ne prouve pas que le service LIVE ID soit déployé.
- Aucun connecteur Coolify ni accès à l'hôte de déploiement n'est disponible dans cette session. Aucun redéploiement, changement de DNS, migration, modification de secret, SMS ou courriel n'a été tenté.
- Les identifiants de production et les secrets SMTP/Twilio/signature ne sont pas visibles dans le dépôt (et ne doivent pas être communiqués dans le chat).

## APRÈS — 2026-12-05

**État vérifié : CODE + CI VALIDÉS; PRODUCTION NON CERTIFIÉE; DÉPLOIEMENT BLOQUÉ.** Aucun statut « LIVE » n'est revendiqué.

Blocages / portes obligatoires avant certification :
1. Accès autorisé à l'application Coolify existante et à son état de déploiement (sans créer de service ni acheter quoi que ce soit); confirmer la source `main`, le domaine `liveid.takatak.ca`, le routage HTTPS et les volumes PostgreSQL existants.
2. Vérifier dans Coolify, sans afficher ni remplacer les valeurs, que les secrets LIVE requis sont déjà présents et valides : `DATABASE_URL` PostgreSQL, `LIVEID_SECRET`, `LIVEID_ENCRYPTION_KEY`, `LIVEID_SIGNING_KEY`, `SMS_PROVIDER=twilio` et ses paramètres, `EMAIL_PROVIDER=smtp`, `SMTP_URL`, `EMAIL_FROM`, `PUBLIC_URL=https://liveid.takatak.ca`, `TRUST_PROXY=true`. Ne pas générer/rotater une clé existante.
3. Après autorisation d'accès à Coolify, déployer la source déjà approuvée et vérifier en direct `/healthz`, OIDC discovery, JWKS, HTTPS, migrations et persistance PostgreSQL. Ne pas lancer de migrations destructives.
4. Aucun SMS ni courriel de production de vérification ne sera envoyé sans accord explicite de Matt pour chaque test destinataire/canal.
5. Avant l'ouverture publique : essais de terrain avec consentement, 20–30 parcours réels sur staging ou environnement explicitement approuvé, revue juridique du consentement/avis/retention et validation Loi 25 / CAI par la personne compétente. Ne pas stocker les pièces, vidéos ou caractéristiques biométriques au-delà du traitement documenté.

Prochaine étape non destructive : obtenir l'accès à l'application Coolify existante (ou un accès de lecture à son état) et les validations humaines nécessaires. Continuer les contrôles source indépendants sans prétendre que la production est prête.

Signé : **Taktak — reprise ChatGPT, 2026-12-05**.

---

# Mission 3 — Prêt pour Coolify + certification LIVE (2026-12-05)

Signature : **Taktak (Claude, session cloud)** — branche `taktak/coolify-live-readiness`.

## AVANT — 2026-12-05 23:05 EST

État relu (vérifié en direct) :
- `main` = `27a42ef` (note de reprise du 5 décembre). CI GitHub run 47602382074 sur ce commit : **succès**. Aucune issue, aucune PR ouverte ; branches `main` et `claude/liveid-system`.
- Drive : `SKILLS-AGENTS-TAKATAK.md` (règles canoniques, 2026-12-05) relu. Non copié dans ce dépôt : le dépôt est **public** et ce document contient des courriels de comptes et des numéros fiscaux.
- Réseau de cette session : `liveid.takatak.ca` et `takatak.ca` refusés par le proxy (CONNECT 403). Aucun accès Coolify. La production ne peut pas être certifiée d'ici.

Défaut trouvé à la lecture : dans l'image Docker, `npm run migrate` et `npm run client:create` passent par `tsx`, que `npm prune --omit=dev` retire. L'opérateur ne peut donc pas enregistrer takatak.ca ou pppmtl depuis le terminal Coolify.

Plan :
1. Scripts de production `migrate:prod` et `client:create:prod` (JavaScript compilé), testés dans l'image en CI.
2. `npm run verify:live -- https://liveid.takatak.ca` : certification en **lecture seule** (santé + base, OIDC, JWKS Ed25519, HTTPS, en-têtes de sécurité, `/dev/outbox` fermé). Aucun SMS, aucun courriel. Exécuté en CI contre le conteneur de production.
3. `docker-compose.coolify.yml` : app + PostgreSQL 16 privé (aucun port public), volume persistant. Guide `docs/DEPLOY-COOLIFY.md`.
4. Aucun achat, aucun envoi externe, aucun secret, aucun MongoDB, aucun WordPress.

## PENDANT (mission 3)

- 23:10 EST — `npm ci` : le script d'installation de `@tensorflow/tfjs-node` ne peut pas télécharger libtensorflow dans ce bac à sable (réseau). Installation sans script pour le typage et les tests logiques ; les tests sur vrais modèles et l'image restent couverts par la CI.
- 23:12 EST — `npm audit --omit=dev` : 7 avis (tar, adm-zip, rimraf, glob, minimatch), tous dans l'outillage d'installation de tfjs-node 4.22.0, pas dans le code exécuté. Seul « correctif » proposé : rétrograder à tfjs-node 0.1.11 (supprimerait l'analyse du visage) → **non appliqué**, documenté dans `docs/DEPLOY-COOLIFY.md`.
- 23:20 EST — `scripts/verify-live.mjs` écrit (avant : aucune preuve LIVE reproductible → après : 8 contrôles en GET seulement). Essai local contre le vrai serveur Fastify + PostgreSQL 16 en configuration production : **8/8 PASS**. Contre-essais : mauvais émetteur → FAIL ; boîte `/dev/outbox` ouverte (mode dev) → FAIL ; hôte injoignable → 7 FAIL propres, code de sortie 1.
- 23:25 EST — scripts `migrate:prod`, `client:create:prod`, `keys:generate:prod` (JavaScript compilé, sans `tsx`). Essai local depuis `dist/` : migration OK, site « local-check » enregistré et relu dans `liveid_clients`, clés générées. `verify-live.mjs` copié dans l'image.
- 23:30 EST — `docker-compose.coolify.yml` : app + PostgreSQL 16 privé (aucun port publié), volume `liveid-postgres`, toutes les valeurs sensibles obligatoires en secrets Coolify. Nouveau job CI `coolify-stack` : démarre cette pile en production (valeurs jetables, aucun fournisseur appelé), lance `verify:live`, enregistre un site avec la CLI de production, redémarre l'app et vérifie que le site est toujours en base.
- 23:32 EST — typage 0 erreur ; tests logiques + flux complet sur PostgreSQL **50/50** en local.
- 23:45 EST — PR nº 1 ouverte (https://github.com/takatakca/LIVEID-TAKATAK/pull/1). CI run 47605899273 (push) et 47605912174 (PR) : **succès** sur les 3 jobs `test`, `docker`, `coolify-stack`. Dans `coolify-stack`, sur la vraie image en production : `verify:live` **ALL 8 CHECKS PASSED**, site `ci-site` créé par `client:create:prod`, toujours présent après redémarrage de l'app.

## APRÈS (mission 3) — 2026-12-05 23:50 EST

**Résultat vérifié (CI + local)** : LIVE ID se déploie sur Coolify en une pile (app + PostgreSQL 16 privé), l'opérateur peut enregistrer les sites depuis le terminal de production, et la mise en service se certifie en une commande, sans rien envoyer : `npm run verify:live -- https://liveid.takatak.ca` → `ALL 8 CHECKS PASSED` = LIVE.

**Statut production : NON CERTIFIÉ.** Rien de ce travail n'a touché le serveur.

**Blocages (une ligne chacun)** :
0. **Fusion de la PR nº 1 dans `main` refusée** par le contrôle de sécurité de cette session (mode automatique) → Matt : fusionner https://github.com/takatakca/LIVEID-TAKATAK/pull/1 (CI verte sur 31afde5, runs 47606302526 et 47606307486, fusionnable).
1. Réseau de la session Claude : `liveid.takatak.ca` et `takatak.ca` refusés (CONNECT 403) → autoriser ces hôtes dans l'accès réseau de l'environnement cloud, ou lancer `verify:live` depuis le terminal Coolify.
2. Aucun accès Coolify dans cette session → Matt/Taktak : ouvrir l'app LIVE ID dans Coolify (existante : Redeploy sur `main` ; sinon pile `docker-compose.coolify.yml`, voir `docs/DEPLOY-COOLIFY.md`).
3. Premier vrai parcours (1 SMS + 1 courriel vers Matt lui-même) : **oui de Matt requis** avant l'envoi.
4. Inchangés : 20–30 essais réels avec consentement ; relecture juridique / CAI.

Note : `SKILLS-AGENTS-TAKATAK.md` n'est pas copié ici — ce dépôt est public et le document contient des courriels de comptes et des numéros fiscaux.

Signé : **Taktak (Claude, session cloud)**


---

# Mission 4 — Finalisation du 6 décembre 2026

Signature : **Taktak — 2026-12-06**.

## AVANT — état courant relu
- Dépôt `takatakca/LIVEID-TAKATAK`, branche `main`; aucun PR ouvert et aucune issue ouverte au moment de la lecture.
- La PR nº 1 « pile Coolify + PostgreSQL privé, CLI de production, certification LIVE en lecture seule » est maintenant **fusionnée** (GitHub indique `merged_at=2026-12-06T13:13:05Z`). Le handoff précédent qui demandait à Matt de la fusionner est donc obsolète.
- Exécution CI nº 16 (run `47653686353`) terminée avec succès. Les trois jobs `test`, `docker` et `coolify-stack` sont `success`. Le job `coolify-stack` a validé la configuration Compose, l'absence de port public PostgreSQL, le démarrage de la pile, les huit contrôles de certification sur la pile CI, les CLI compilées et la persistance après redémarrage. Les secrets et fournisseurs de ce job sont jetables; aucun vrai SMS ou courriel n'est envoyé.
- Le guide `docs/DEPLOY-COOLIFY.md` confirme la règle : conserver une application/base LIVE ID déjà existante et ne jamais recréer la pile ni régénérer les clés si elles existent.

## PENDANT — actions et contrôles
- Relecture du dossier Drive « 2026-12-05 — LIVEID-TAKATAK — Pile Coolify, CLI de production, certification LIVE » : le document décrivait encore la PR nº 1 comme à fusionner. GitHub confirme qu'elle est fusionnée; ce point Drive est désormais dépassé.
- Relecture du fichier maître d'hébergement TAKATAK : il documente les serveurs Coolify vps1/vps2 et les règles OWNER/CLAUDE, mais ne donne pas de fiche d'application LIVE ID ni d'identifiant de ressource pour ce projet. Aucun hôte ne peut être attribué sans preuve.
- Tentatives de lecture publique de `https://liveid.takatak.ca/healthz` et `/.well-known/openid-configuration` : l'outil web ne peut pas ouvrir ces URL; le fetch live Firecrawl a échoué sur la résolution DNS du nom d'hôte. Ces outils ne permettent pas de certifier le domaine ni de distinguer une panne DNS globale d'une restriction de leur environnement. Aucun code HTTP de production, certificat TLS ou SHA servi n'a été observé.
- Aucun connecteur Coolify, shell/SSH ou session navigateur connectée à l'interface Coolify n'est disponible dans cette session. Aucun redéploiement, changement DNS, migration, écriture de secret, SMS ou courriel de production n'a été effectué.
- Analyse d'un concurrent direct : Persona, documentation officielle consultée en direct. Le rapport détaillé est dans `docs/COMPETITOR-GAP-REVIEW.md` (commit `2225e541de3ce2cfad6ade63308dda33d05c6464`). La première amélioration recommandée est un outbox webhook signé et fiable; la revue manuelle exige d'abord une identité/autorisation d'opérateur. Les listes de surveillance/enrichissements payants et le rapprochement d'identités inter-sites ne sont pas copiés.
- Aucun code d'intégration concurrente n'a été ajouté : un webhook de production exige des garanties SSRF, signature, rejeu, idempotence, retries, absence de PII et tests CI; le développer sans environnement d'exécution ni revue serait contraire à la demande de fonctionnement réel. Le rapport constitue une proposition, pas une fonction livrée.

## APRÈS — état de finalisation
**Code et préparation Coolify : fusionnés et CI verte. Production : toujours NON CERTIFIÉE. Projet non complété à 100 %.**

Restes classés :
1. **OWNER — accès/identification de l'application Coolify existante.** Confirmer l'app LIVE ID existante, son projet/serveur, sa source `main`, le domaine, le service PostgreSQL et le volume. Ne pas créer une deuxième pile si l'app/base existe.
2. **OWNER — secrets LIVE.** Dans Coolify, vérifier seulement la présence des valeurs nécessaires, sans les copier ici et sans les remplacer : PostgreSQL, pepper, clé de chiffrement, clé Ed25519, Twilio, SMTP, `PUBLIC_URL`, `TRUST_PROXY`. Ne jamais exécuter `keys:generate:prod` si les clés existent.
3. **OWNER/CLAUDE — déploiement.** Après confirmation de la ressource et des secrets, redéployer `main`; lancer `node scripts/verify-live.mjs https://liveid.takatak.ca` depuis un environnement pouvant atteindre le domaine; exiger `ALL 8 CHECKS PASSED`. Vérifier aussi le SHA de production et la persistance PostgreSQL.
4. **OWNER — intégration clients.** Enregistrer `takatak-web` et `pppmtl` avec `client:create:prod` dans le conteneur LIVE; placer chaque secret généré directement dans le secret store du site partenaire. Ne jamais le publier dans GitHub, Drive ou chat.
5. **OWNER — consentement d'envoi.** Le premier parcours réel déclenche un SMS et un courriel. Aucun envoi ne sera fait sans approbation explicite de Matt pour les destinataires et canaux concernés.
6. **Porte de lancement.** Le document de sécurité demande encore une calibration sur de vrais parcours et une revue juridique/consentement/CAI. L'ordre « pas de pilote » ne transforme pas des contrôles non exécutés en validations : ne pas déclarer le service prêt au public tant que les risques et obligations ne sont pas traités par les responsables compétents.
7. **Amélioration concurrentielle.** `docs/COMPETITOR-GAP-REVIEW.md` documente le webhook signé en P1 et le workflow/revue manuelle en P2. Aucun plugin externe ou abonnement n'est requis pour l'architecture recommandée; aucun fournisseur de données biométriques/watchlist n'est connecté.

Signé : **Taktak — finalisation 2026-12-06**.

---

# Mission 5 — Webhooks signés pour les sites partenaires (2026-12-08)

Signature : **Taktak (Claude, session cloud)** — branche `taktak/signed-webhooks`.

## AVANT — 2026-12-08 01:05 EST
- `main` = `40b4ca6`, CI verte (run 47670936799). PR nº 1 fusionnée le 6 décembre. Aucune PR ni issue ouverte.
- Réseau de la session : `liveid.takatak.ca` et `takatak.ca` toujours injoignables (code 000). Aucun accès Coolify.
- Seul travail de code restant identifié par la mission 4 : P1 de `docs/COMPETITOR-GAP-REVIEW.md` (outbox + webhook signé), laissé de côté faute de tests. Cette session dispose de PostgreSQL 16 et de la suite de tests → réalisable et vérifiable ici.

## PENDANT
- Migration `002_webhooks.sql` : colonnes webhook par site (URL, secret scellé AES-256-GCM, activé) ; tables `liveid_webhook_events` et `liveid_webhook_attempts` ; **déclencheur PostgreSQL** qui écrit l'événement dans la même transaction que le statut final de la session (terminée, échouée, refusée, expirée — y compris l'expiration en lot de `purge`). Aucun chemin de code ne peut l'oublier ni le doubler.
- Charge utile sans donnée personnelle : `state` du site, statut, étapes réussies (vrai/faux), score de risque. Jamais courriel, téléphone, code, image, gabarit de visage, texte de pièce, secret.
- Livraison (`src/webhooks/`) : HMAC-SHA256 `t=…,v1=…` + fenêtre de 5 min ; identifiant d'événement stable (clé d'idempotence) ; mêmes octets à chaque relance ; relances exponentielles 30 s → 6 h, 12 essais, puis état « mort » + `redeliver` ; aucune redirection suivie ; corps de réponse jamais lu ni conservé ; verrouillage `SKIP LOCKED` (plusieurs instances possibles).
- SSRF : https seulement, pas d'identifiants dans l'URL ; adresses internes, privées, métadonnées cloud, réservées, IPv6 et formes mappées refusées à l'enregistrement **et à chaque connexion** (DNS revérifié). `WEBHOOK_ALLOW_PRIVATE` refusé en production.
- CLI : `webhook` / `webhook:prod` (`set`, `pause`, `resume`, `log`, `redeliver`, `--rotate-secret`). Le secret s'affiche une seule fois ; un `set` ultérieur le conserve.
- Livreur lancé par le serveur toutes les 5 s ; événements purgés avec la rétention des sessions.
- Docs : `docs/WEBHOOKS.md` (contrat, en-têtes, vérification côté partenaire, exploitation), liens dans README, INTEGRATION, DEPLOY-COOLIFY ; mise à jour de la revue concurrentielle.
- Vérifié en local (PostgreSQL 16) : typage 0 erreur ; **95/95** tests (37 unitaires webhooks, 8 intégration webhooks, 50 existants). CLI compilée : http refusé, secret affiché une fois puis conservé, pause/reprise, journal, migration 002 appliquée sur 001. Extrait de vérification des docs testé contre les vraies signatures (valide → vrai ; corps modifié, mauvais secret, horodatage de 10 min → faux).
- CI : le job `coolify-stack` enregistre maintenant un webhook avec la CLI de production, vérifie le refus de 169.254.169.254 et l'application de la migration 002.
- 01:40 EST — PR nº 2 ouverte (https://github.com/takatakca/LIVEID-TAKATAK/pull/2). CI run 47999495975 (push) et 47999527566 (PR) : **succès** sur `test`, `docker`, `coolify-stack`.

## APRÈS (mission 5) — 2026-12-08 01:45 EST

**Fait et vérifié (local + CI)** : webhooks signés vers les sites partenaires, prêts à être activés site par site. Rien n'est activé tant qu'un opérateur n'a pas lancé `npm run webhook:prod -- set …`.

**Statut production : toujours NON CERTIFIÉ** (aucun accès Coolify ni réseau vers le domaine depuis cette session).

**Gestes restants (une ligne chacun)** :
1. Matt : fusionner la PR nº 2 (CI verte). La fusion par l'agent avait été refusée par le contrôle de sécurité de la session à la mission 3 ; non retentée.
2. Matt/Taktak (Coolify) : identifier l'app LIVE ID existante, vérifier la présence des secrets sans les remplacer, Redeploy `main`, puis `node scripts/verify-live.mjs https://liveid.takatak.ca` → exiger `ALL 8 CHECKS PASSED`.
3. Coolify : `client:create:prod` pour `takatak-web` et `pppmtl` ; secret directement dans le coffre de chaque site. Facultatif : `webhook:prod set` pour chacun.
4. Oui de Matt avant le premier vrai parcours (1 SMS + 1 courriel vers lui-même).
5. Inchangés : 20–30 essais réels avec consentement ; relecture juridique / CAI ; politique de décision configurable (P1b) et console de revue (P2, exige d'abord une identité d'opérateur).

Signé : **Taktak (Claude, session cloud)**

---

# Mission 6 — Revérification (2026-12-09)

Signature : **Taktak (Claude, session cloud)**. Lecture seule : aucun code modifié, aucun site enregistré, aucun SMS, aucun courriel de vérification.

## AVANT / PENDANT — 2026-12-09 19:00 EST
Relu : NOTES.md (missions 1 à 5), notes Drive LIVE ID (dernière : 2026-12-08, Taktak). Aucune note LIVE ID plus récente dans Drive.

Constaté en direct :
- **PR nº 2 : NON fusionnée** — ouverte, fusionnable, tête `cbd57b1`, 2 commits d'avance et 0 de retard sur `main`, aucune revue. CI de la tête : succès (runs 48000393006 et 48000400464 ; jobs test, docker, coolify-stack).
- **`main` = `40b4ca6`**, inchangé depuis le 2026-12-06 ; CI 47670936799 : succès. Aucune issue ouverte (hors PR nº 2).
- **`liveid.takatak.ca` : injoignable depuis cette session.** Le proxy de la session refuse l'hôte (CONNECT 403, « this session's network settings don't allow this host »), sans résolution DNS. `verify-live` : 1 PASS (configuration https), 7 FAIL `ENOTFOUND`. **Ce résultat ne dit rien de l'état du service** : c'est la politique réseau de la session qui bloque. Production toujours NON CERTIFIÉE.

## APRÈS — liste restante mise à jour
1. **PR nº 2** — Matt : fusionner (CI verte, fusionnable, aucun conflit).
2. **Coolify** — Matt/Taktak : retrouver l'app LIVE ID existante, vérifier la présence des secrets sans les remplacer, Redeploy `main` (après la fusion de la PR nº 2), puis `node scripts/verify-live.mjs https://liveid.takatak.ca` dans le terminal de l'app → exiger `ALL 8 CHECKS PASSED`. Autre voie : autoriser `liveid.takatak.ca` dans les réglages réseau de l'environnement Claude (claude.ai → Paramètres → Capacités) pour qu'un agent certifie à distance.
3. **Enregistrement des sites** (`client:create:prod` pour `takatak-web` et `pppmtl`, facultatif `webhook:prod set`) — **attend le oui de Matt**, seulement après la certification de l'étape 2. Non fait.
4. **Premier vrai parcours** (1 SMS + 1 courriel vers Matt lui-même) — **attend le oui de Matt**. Non fait.
5. **Essais réels** : 20 à 30 vérifications avec consentement (téléphones, éclairages, âges) pour calibrer les seuils.
6. **Relecture juridique** : texte de consentement, rétention, Loi 25 / CAI (biométrie).
7. Non commencés (décision maintenue) : politique de décision configurable (P1b), console de revue (P2).

---

# Mission 7 — Fusion PR nº 2 et tentative de mise en ligne (2026-12-10)

Signature : **Taktak (Claude, session cloud)**. Demande : fusionner la PR nº 2, relancer le déploiement Coolify, `verify-live` jusqu'à 8/8, puis enregistrer `takatak-web` et `pppmtl`.

## AVANT — 2026-12-10 02:30 EST
- PR nº 2 ouverte, « clean », CI verte sur `b3544cd`. `main` = `40b4ca6`.

## PENDANT
- 02:32 — **PR nº 2 fusionnée** (demande explicite) → `main` = `5ee0cf4`. CI de `main` run 48495578827 : **succès** (test, docker, coolify-stack).
- 02:40 — Depuis le navigateur Chrome de Matt (lecture seule) : `https://liveid.takatak.ca/healthz` → page d'erreur. DNS public (dns.google) : **`liveid.takatak.ca` = NXDOMAIN** (aucun enregistrement ; zone `takatak.ca` chez MochaHost, `ns1.mysecurecloudhost.com`). `takatak.ca` → 31.220.96.134.
- 02:45 — Tableau de bord Coolify `https://coolify.takatak.ca` (session de Matt, lecture seule) : 34 projets relus, puis les 18 ressources « production » et les 6 « staging » de GROUPE TAKATAK. **Aucune application ni base LIVE ID n'existe dans Coolify.**

## APRÈS — constat
- **Il n'y a rien à « redéployer »** : LIVE ID n'a jamais été créé dans Coolify, et son nom de domaine n'existe pas. Toutes les notes antérieures qui parlaient de « l'app LIVE ID existante » sont donc à corriger : elle n'existe pas.
- `verify-live` ne peut pas réussir avant les étapes ci-dessous. **Sites non enregistrés** (il n'y a pas de service, et l'enregistrement exige le terminal de l'app de production).
- Arrêt volontaire avant la création, car elle demande : (a) de **créer une nouvelle infrastructure de production** (projet, app, PostgreSQL privé) — plus large que le « redéploiement » demandé ; (b) de **saisir des secrets** (Twilio, SMTP, clés LIVE ID) dans Coolify — les agents ne saisissent pas de clés ni de mots de passe ; (c) de **créer un enregistrement DNS** chez MochaHost — changement de configuration à approuver.

## Reste à faire (dans l'ordre)
1. **Oui de Matt : créer LIVE ID dans Coolify** — nouveau projet « LIVE ID », ressource Docker Compose depuis `takatakca/LIVEID-TAKATAK`, branche `main`, fichier `docker-compose.coolify.yml` (app + PostgreSQL 16 privé), domaine `https://liveid.takatak.ca` sur le service `liveid`, port 8080 ; serveur à choisir (vps1 ou vps2).
2. **Matt saisit les secrets** dans Coolify (Environment variables, en secret) : `POSTGRES_PASSWORD` (généré par Coolify), `LIVEID_SECRET`, `LIVEID_ENCRYPTION_KEY`, `LIVEID_SIGNING_KEY` (`npm run keys:generate`, une seule fois), `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` ou `TWILIO_MESSAGING_SERVICE_SID`, `SMTP_URL`. Sans eux, l'app refuse de démarrer en production (voulu).
3. **DNS (oui de Matt)** : enregistrement `A liveid.takatak.ca → IP du serveur Coolify choisi` dans la zone `takatak.ca` chez MochaHost.
4. Déployer, puis `node scripts/verify-live.mjs https://liveid.takatak.ca` dans le terminal de l'app → `ALL 8 CHECKS PASSED`.
5. Enregistrer `takatak-web` et `pppmtl` (`npm run client:create:prod`) ; secrets directement dans les coffres des sites. Webhooks facultatifs.
6. Oui de Matt avant le premier vrai parcours (1 SMS + 1 courriel vers lui-même).
7. 20 à 30 essais réels avec consentement ; relecture juridique (Loi 25 / CAI).

---

# Mission 8 — Revérification des préalables (2026-12-10, 10 h 30)

Signature : **Taktak (Claude, session cloud)**. Lecture seule. Rien créé dans Coolify, aucun DNS, aucun secret, aucun déploiement, aucun site enregistré, aucune fusion.

## AVANT — relu
- NOTES.md (missions 1 à 7) ; notes Drive LIVE ID jusqu'au 2026-12-10 02 h 33 ; journal Taktak du jour `2026-12-10.md` jusqu'à la boucle de 10 h 23 ; boîte courriel (fils « LIVE ID » des 2 derniers jours).

## État vérifié (10 h 25 – 10 h 35 HNE)
- **Oui de Matt : AUCUN trouvé.** Le journal du jour range toujours « création Coolify LIVE ID + secrets + DNS » parmi les gestes de Matt en attente. Aucun courriel ni note Drive plus récents sur LIVE ID.
- **GitHub** : `main` = `141517c`, inchangé ; CI 48496636829 : succès. Aucune PR ni issue ouverte.
- **DNS** (dns.google, depuis le Chrome de Matt) : `liveid.takatak.ca` A et CNAME = **NXDOMAIN** ; série SOA de `takatak.ca` inchangée (`2026121001`).
- **Coolify** (`coolify.takatak.ca`, lecture seule) : 34 projets, aucun LIVE ID ; GROUPE TAKATAK production : 18 ressources, aucune LIVE ID. Serveurs : `vps1` (« serveur où Coolify tourne ») et `vps2` (« Contabo VPS2 vmi3681142, US-central »), **tous deux « Attention required » et « Reboot required »** (42 et 29 mises à jour).
- **Contradiction à trancher avant le DNS** : `coolify.takatak.ca` → `209.145.49.63`. La fiche maître d'hébergement nomme `209.145.49.63` « vps2 », alors que Coolify dit que le tableau de bord tourne sur `vps1`. Ne pas créer l'enregistrement DNS avant d'avoir lu l'IP exacte du serveur choisi dans Coolify (Servers → serveur → General).

## Blocages
1. Création LIVE ID dans Coolify — attend le oui de Matt.
2. Secrets (Twilio, SMTP, clés LIVE ID, mot de passe PostgreSQL) — saisis par Matt.
3. DNS `A liveid.takatak.ca` chez MochaHost — attend le oui de Matt, et l'IP confirmée (contradiction ci-dessus).
4. Les deux serveurs demandent un redémarrage (« Reboot required ») — décision de Matt, hors du périmètre LIVE ID.

## Reste (inchangé, dans l'ordre)
Oui de Matt → création Coolify (pile `docker-compose.coolify.yml`) → secrets par Matt → DNS → déploiement → `verify-live` 8/8 → enregistrement `takatak-web` et `pppmtl` → oui de Matt pour le premier vrai parcours → 20 à 30 essais réels → relecture juridique (Loi 25 / CAI).

---

# Mission 9 — Revérification et adresses IP de vps1 et vps2 (2026-12-12, 14 h 10)

Signature : **Taktak (Claude, session cloud)**. Lecture seule. Rien créé dans Coolify, aucun changement DNS, aucun secret saisi, aucun SMS, aucun courriel, aucun envoi externe.

## AVANT — relu
NOTES.md (missions 1 à 8) ; Drive : note LIVE ID du 2026-12-10 10 h 30, journal « 00 — JOURNAL — État en direct », journaux Taktak `2026-12-10.md` (après 10 h 23), `2026-12-11.md`, `2026-12-12.md` (jusqu'à 13 h 39).

## État vérifié (14 h 10 – 14 h 40 HNE)
- **Oui de Matt pour LIVE ID : aucun.** Le 10 décembre après 10 h 23, les gestes en attente nomment toujours « LIVEID création Coolify/secrets/DNS ». Le 11, LIVEID-TAKATAK figure parmi les conversations « bloquées Matt ». Rien de nouveau le 12.
- **GitHub** : `main` = `ae7720d` (note mission 8), inchangé ; CI 48581183462 : succès. PR nº 1 et nº 2 fusionnées. Aucune issue ni commentaire depuis le 10 décembre.
- **DNS public** (dns.google) : `liveid.takatak.ca` = **NXDOMAIN** ; série SOA de `takatak.ca` toujours `2026121001`.
- **Coolify** (lecture seule) : 34 projets, **aucun LIVE ID**.

## Contradiction vps1 / vps2 — tranchée par les sources
Coolify masque le champ IP des serveurs, et l'extension Chrome le caviarde : je ne l'ai pas contourné. J'ai croisé le serveur de chaque app (Coolify), le domaine qu'elle sert (champ Domains) et le DNS public :

| Serveur Coolify | Application | Domaine servi | DNS public |
| --- | --- | --- | --- |
| **vps1** | `takatak-v1` (GROUPE TAKATAK) | `takatak.ca`, `api.takatak.ca` | **31.220.96.134** |
| **vps2** | `ocarinaspa` (OCARINASPA) | `ocarinaspa.ca` | **209.145.49.63** |

**vps1 = 31.220.96.134 ; vps2 = 209.145.49.63.** C'est cohérent avec la fiche maître d'hébergement et la note R2NETTE du 10 décembre.
Seul point encore inexpliqué : `coolify.takatak.ca` pointe vers 209.145.49.63 (vps2), alors que la description de vps1 dans Coolify dit « serveur où Coolify tourne ». Ce texte libre est peut-être périmé. **Ça ne change rien pour LIVE ID** : l'enregistrement DNS doit viser l'IP du serveur où l'app LIVE ID sera créée.

## Note sur le dépôt
La poussée directe de cette note sur `main` a été refusée par le contrôle de sécurité de la session. Elle passe donc par une branche et une PR, à fusionner par Matt s'il le souhaite.

## Blocages (inchangés)
1. Création de LIVE ID dans Coolify — oui de Matt, avec le choix vps1 ou vps2.
2. Secrets — saisis par Matt.
3. DNS `A liveid.takatak.ca` chez MochaHost — oui de Matt ; l'IP suit le choix du serveur.

## Reste (dans l'ordre)
Oui de Matt et choix du serveur → création dans Coolify (`docker-compose.coolify.yml`) → secrets saisis par Matt → DNS vers l'IP du serveur choisi → déploiement → `verify-live` 8/8 → enregistrement de `takatak-web` et `pppmtl` → oui de Matt pour le premier vrai parcours → 20 à 30 essais réels → relecture juridique (Loi 25 / CAI).

### Revérification de 19 h 20 (même jour, après la limite d'usage)
- GitHub : `main` = `ae7720d`, inchangé ; PR nº 3 (cette note) ouverte, fusionnable, CI verte (runs 49014407383 et 49014429184). Aucune issue ni commentaire nouveau.
- Journal Taktak `2026-12-12.md` relu jusqu'à 19 h 07 : **aucun oui de Matt** pour LIVE ID (création Coolify, DNS, secrets ou premier vrai parcours). La seule mention concerne l'arrêt de cette session par la limite d'usage.
- DNS : `liveid.takatak.ca` = NXDOMAIN (série `2026121001`) ; `takatak.ca` → 31.220.96.134 (vps1) ; `ocarinaspa.ca` → 209.145.49.63 (vps2). **IP confirmées.**
- Coolify : 34 projets, aucun LIVE ID.

### Passe du 13 décembre, 01 h 05 – 01 h 30 (lecture seule)
- GitHub : `main` = `ae7720d`, inchangé ; PR nº 3 ouverte, tête `ed351f5`, CI verte ; aucune issue ni commentaire nouveau.
- Journaux Taktak relus (`2026-12-12.md` jusqu'à 23 h 56, `2026-12-13.md` jusqu'à 01 h 07) : **aucun oui de Matt** pour LIVE ID. Seule mention : la relance de cette session à 19 h 20.
- DNS : `liveid.takatak.ca` = NXDOMAIN en A et en CNAME ; série SOA toujours `2026121001`.
- Coolify : **non revérifié cette passe** — la page ne s'est pas chargée dans le navigateur (3 essais, l'onglet reste sur la page précédente). Dernier état vérifié : 12 décembre 19 h 20, 34 projets, aucun LIVE ID.
- Rien d'autre n'a changé. Décisions de Matt toujours en attente : serveur (vps1 = 31.220.96.134 ou vps2 = 209.145.49.63), secrets, DNS, puis premier vrai parcours.

### Point d'étape — 13 décembre, 01 h 45 – 02 h 15 (lecture seule)
- GitHub : `main` = `ae7720d`, inchangé ; seule PR ouverte : nº 3 (tête `bef03e1`, CI 49076372151 verte, non fusionnée) ; aucun commentaire nouveau.
- Drive : `2026-12-13.md` relu jusqu'à la passe de 01 h 37 et journal « 00 — JOURNAL — État en direct » : **aucune nouvelle mention de LIVE ID, aucune décision de Matt.**
- Rien n'a été avancé : sans décision de Matt, rien n'est autorisé (serveur, secrets, DNS, premier vrai parcours).
- Statut : production LIVE ID **non certifiée** ; le code et la CI sont prêts (`main`).
