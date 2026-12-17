# Publication iOS sur l'App Store — guide et état

Ce fichier est le point de reprise pour toute session (humaine ou agent) qui poursuit la sortie iOS.
Tenir la section « État » à jour à chaque étape franchie.

> Dépôt public : ne jamais y verser d'identifiant (compte de démo, mot de passe, clé `.p8`, jeton).

## État (17 déc. 2026)

- **L'app compile et démarre.** Build release sans signature réussi sur macOS 26.7.2 / Xcode 26.6 /
  Flutter 3.29.2 (workflow `ios-build`) : `ma.syndicup.app` 1.0.0 (1), SDK `iphoneos26.5`, 67 Mo.
  Lancée sur un iPhone 17 Pro Max simulé : écran d'accueil affiché, toujours en cours d'exécution
  après 60 s, aucune erreur au journal.
- **Build 1.0.0 (1) signé et envoyé à App Store Connect le 8 déc. 2026** (envoi accepté, un
  avertissement : SDK iOS 27 exigé à partir d'avril 2027). `aligner_min_os_flutter.sh` a passé la
  validation réelle. Traitement par Apple terminé : build valide, iOS 15.5 minimum, conformité export
  réglée par `ITSAppUsesNonExemptEncryption`, « prêt pour les tests internes » dans TestFlight. Reste :
  créer un groupe de test interne et essayer sur un iPhone réel.
- **Mac de l'opérateur vérifié (8 déc. 2026)** : MacBook Pro Intel, macOS 26.6.2, Xcode 26.5 (SDK
  `iphoneos26.5`), Flutter 3.29.2, CocoaPods 1.16.2. `check` OK ; `sim` OK sur iPhone 17 Pro Max
  (iOS 26.5), écran d'accueil affiché ; `flutter analyze` : 31 remarques de niveau info, aucune erreur ;
  `flutter test` : 198 tests réussis.
- **Compte Apple (8 déc. 2026)** : Apple Developer Program, inscription individuelle, équipe
  `7WMQ2ZFT77`. App Group `group.ma.syndicup.app` et App ID `ma.syndicup.app` (explicite) enregistrés
  avec Push Notifications, Time Sensitive Notifications et App Groups. `DEVELOPMENT_TEAM` inscrit dans
  les trois configurations de Runner. Conditions d'App Store Connect acceptées ; fiche « SyndicUp »
  créée (iOS, français, UGS `syndicup-ios`), version 1.0 « À finaliser avant soumission ».
- **Signature sur ce Mac** : pas de compte Apple de l'équipe dans Xcode (seulement une « Personal
  Team » d'un autre compte). La signature et l'envoi passent par une clé API App Store Connect (rôle
  Gestionnaire d'apps) rangée hors dépôt dans `~/.appstoreconnect/private_keys/`. La signature
  automatique de Xcode refuse cette clé (« Authentication failed ») : le script signe donc à la main
  avec un certificat « Apple Distribution » (trousseau dédié
  `~/.appstoreconnect/signing/syndicup-signing.keychain-db`, à déverrouiller avant un build) et le
  profil « SyndicUp App Store », tous deux créés par l'API le 8 déc. 2026, valables jusqu'au
  8 déc. 2027. L'App Group est rattaché à l'App ID.
- **Fiche renseignée dans App Store Connect (8 déc. 2026)**, depuis le brouillon ci-dessous : version
  1.0.0, build 1 rattaché, publication manuelle, © 2026 SyndicUp, prix gratuit (territoire de base
  France), catégories Business / Productivité, français et anglais (sous-titre, texte promotionnel,
  mots-clés, description, URL d'assistance, marketing et confidentialité). Non renseignés : arabe
  (description à traduire), captures, App Privacy, classification d'âge, pays, compte de démo et notes
  de revue (elles citent la suppression de compte, livrée dans le code mais pas encore dans un build
  envoyé à Apple — voir ci-dessous).
- **Suppression de compte depuis l'app : codée et testée (8 déc. 2026), pas encore déployée.**
  `POST /users/me/suppression` (contrat OpenAPI, Zod, `Idempotency-Key`) + section « Supprimer mon
  compte » en bas de Profil > Mes données (FR/AR et les autres langues, RTL). Effet immédiat : compte
  `DESACTIVE`, tous les rôles `actif = false`, appareils push retirés, `audit_log`
  `DEMANDE_SUPPRESSION_COMPTE` dans chaque résidence ; refus `SUPPRESSION_SYNDIC_EN_PLACE` (422)
  pour le syndic en place. **Écart avec la proposition d'origine, à trancher :** aucune
  « anonymisation sous 30 jours » n'est codée — l'effacement reste sur le circuit CNDP existant
  (syndic via `POST /users/{id}/anonymize`, ou job mensuel selon `retention_desactivation_mois`),
  parce qu'un délai fixe est une valeur légale à confirmer (`docs/LEGAL_QUESTIONS_BRIEF.md` §5.1).
  Vérifié : `tsc`, `eslint`, 488 tests API (Supabase local), `flutter analyze`, 201 tests Flutter.
  **Build 1.0.0 (2) envoyé, traité par Apple et rattaché à la version 1.0.0** (il contient l'écran).
  Reste : déployer l'API — l'endpoint doit exister en production avant la revue, donc après fusion
  de la PR dans `main`. Limites
  connues : la session Supabase n'est pas révoquée côté serveur (l'app se déconnecte elle-même ; un
  jeton encore valide ne donne plus accès à aucune résidence), le syndic n'est pas notifié de la
  demande, et aucun écran ne permet encore de réactiver un compte.
- **Fiche complétée le 8 déc. 2026 :** arabe (`ar-SA` : nom, sous-titre, description, mots-clés,
  texte promotionnel — traduction à faire relire par un arabophone) ; classification d'âge déclarée
  (tout à « aucun / non », sauf contenu généré par les utilisateurs = oui, à cause des commentaires
  d'annonces). Restent : captures, App Privacy, pays, compte de démo, notes de revue, testeurs
  TestFlight.
- **GitHub :** `gh` installé et connecté sur ce Mac (compte du dépôt) ; les commits de la branche
  sont poussés.
- **PR #28 fusionnée dans `main` le 8 déc. 2026** (accord explicite du propriétaire) ; l'API de
  production sert `POST /users/me/suppression` (vérifié : 401 sans jeton). Avis critiques `npm audit`
  corrigés (next 15.5.29, cross-spawn 7.1.2).
- **App Store Connect, 8 déc. 2026 :** disponibilité mondiale (175 territoires) ; notes de revue
  enregistrées (sans compte de démo ni coordonnées de contact). Restent avant l'envoi en revue :
  compte de démo + coordonnées de contact de revue, déclaration DSA par le titulaire du compte.
- **Résidence de démo créée en production le 8 déc. 2026** (« Démo — Résidence Al Amal », données
  fictives, bouton « Créer une démo » de `/fr/admin`) ; elle est purgée le **8 mars 2027** : la
  recréer avant cette date tant que l'app est en revue ou publiée. Le code d'invitation SYNDIC
  expire le 7 janv. 2027. **Comptes créés le 9 déc. 2026** (mots de passe saisis par le titulaire,
  jamais dans le dépôt) : un syndic de démo et un copropriétaire de démo pour la revue, plus une
  invitation copropriétaire de réserve (valable jusqu'au 7 janv. 2027) pour que la revue teste
  l'inscription. Connexion du compte de revue vérifiée dans le simulateur sur les serveurs de
  production (`flutter build ios --simulator --debug` avec les dart-defines `.ma`) : accueil,
  affichage et relevé s'ouvrent. Constat : accepter une invitation copropriétaire ne rattache pas
  le lot (aucune ligne `lot_proprietaire`) ; le compte de revue affiche donc 0 lot et un relevé
  vide tant que le syndic de démo ne l'a pas rattaché depuis « Lots ». Le SUPER_ADMIN ne peut pas
  agir dans la résidence de démo (tenant absent de son jeton). Codes et identifiants : uniquement
  dans App Store Connect. Flutter n'est pas dans le PATH par défaut : `~/development/flutter/bin`.
- **Version 1.0.0 (build 2) envoyée en revue le 9 déc. 2026** (accord du propriétaire) ; état
  « En attente de vérification ». Publication **manuelle** après approbation : bouton « Publier
  cette version » dans App Store Connect. Réglages faits pour l'envoi : coordonnées de revue = le
  titulaire du compte développeur ; pas de compte de démo déclaré, les notes indiquent à la revue
  de s'inscrire avec le code d'invitation de réserve (usage unique, valable jusqu'au 7 janv. 2027 :
  en émettre un autre depuis le compte syndic de démo si la revue le demande) ; droits relatifs au
  contenu = aucun contenu tiers ; **Chine continentale retirée** des territoires (174 restants)
  parce qu'elle exige deux formulaires de conformité (évaluation de sécurité, contenu généré par
  IA) non remplis. Reste au titulaire : déclaration DSA (UE), non bloquante pour l'envoi.
- **Refus du 16 déc. 2026, renvoi en revue le 17 déc. 2026.** Motif : règle 2.1 « Information
  Needed » — la revue (iPad Air 11 pouces) n'a pas pu entrer avec le code d'invitation (« the
  invitation code does not exist ») et demande un identifiant et un mot de passe. Le code était
  pourtant valide et jamais ouvert côté serveur : faute de frappe ou échec d'appel, indiscernables
  car l'écran d'invitation affiche tout échec de l'appel comme « code invalide ». Correction : un compte copropriétaire de démo
  dédié à la revue, créé avec le code de réserve (désormais consommé), est déclaré dans
  « Informations de connexion » (connexion requise) ; les notes de revue demandent de toucher
  « Log in » et ne citent plus de code. Connexion de ce compte vérifiée le 17 déc. 2026 dans le
  simulateur (build pointant sur la production) : l'accueil s'ouvre. État : « En attente de vérification ».
  Leçon : toujours fournir à la revue un identifiant et un mot de passe, jamais un parcours
  d'inscription.
  Publication passée en **automatique après approbation** le 17 déc. 2026 (demande du
  propriétaire) : plus de bouton à presser, l'app sort dès la validation d'Apple. Correctif de
  l'écran d'invitation ouvert séparément (branche `fix/mobile-invitation-erreur-reseau`), à
  embarquer dans le prochain build — pas dans le build 2 en revue.
- **Captures téléversées le 8 déc. 2026** (6,9 pouces, 1320 × 2868, simulateur iPhone 16 Pro Max,
  résidence de démo du seed local « Résidence Al Amal », compte propriétaire) : 6 en français, 5 en
  arabe, 4 en anglais — accueil, tableau de bord, relevé, annonces (FR), transparence, assemblées.
  Copies locales non versionnées : `apps/mobile/build/app-store-screenshots/`. Pour les refaire :
  Supabase local + `npm run db:seed` + `npm run seed:auth`, API sur le port 3001,
  `flutter build ios --simulator --debug`. Constat : en anglais, le message de Dari sur l'accueil
  reste en français (capture d'accueil anglaise écartée).
- **App Privacy publiée le 8 déc. 2026** (validée par le propriétaire) : 8 types de données — nom,
  adresse e-mail, numéro de téléphone, autres informations financières, photos ou vidéos, autre
  contenu utilisateur, identifiant de l'utilisateur, identifiant de l'appareil — tous « fonctionnalité
  de l'app », liés à l'identité, aucun suivi. À mettre à jour si un SDK d'analyse ou de publicité est
  ajouté.
- À traiter avant soumission : statut de commerçant DSA (Union européenne) demandé par App Store
  Connect ; nouvelles questions de classification d'âge.

## Décisions prises pour la 1.0 (réversibles)

- iPhone uniquement (`TARGETED_DEVICE_FAMILY = 1`). L'iPad peut être ajouté ensuite ; le retirer après
  publication n'est pas permis.
- Cible iOS 15.5 : exigée par `mobile_scanner` 6 (ML Kit 7). Apple exigera 15.0 au printemps 2027.
- Hors 1.0 : cibles widgets (`ios/SyndicUpWidgets`), extension de notification
  (`ios/SyndicUpNotifications`), vues d'activités en direct — sources présentes, cibles Xcode jamais
  créées. Push désactivé (pas de projet Firebase ; `FIREBASE_ENABLED` absent).
- Serveurs : `https://api.syndicup.ma/v1` et `https://app.syndicup.ma` (dart-defines du script).

## Sur le Mac

```bash
bash apps/mobile/tool/ios_release.sh check              # outils : Xcode, Flutter, CocoaPods, signature
bash apps/mobile/tool/ios_release.sh sim                # lance l'app sur un simulateur iPhone
TEAM_ID=XXXXXXXXXX bash apps/mobile/tool/ios_release.sh build 1    # archive + .ipa signé, rien n'est envoyé
TEAM_ID=XXXXXXXXXX bash apps/mobile/tool/ios_release.sh upload 1   # archive + envoi vers App Store Connect
```

- Journal : `apps/mobile/build/ios-release.log`. Capture du simulateur : `apps/mobile/build/ios-simulateur.png`.
- Si le Flutter du Mac n'est pas 3.29.2, le script installe une copie privée dans
  `~/Library/Caches/syndicup/` (le Flutter du Mac n'est pas touché).
- `TEAM_ID` devient inutile une fois `DEVELOPMENT_TEAM` inscrit dans les trois configurations de la
  cible Runner.
- Envoi : avec le compte Apple connecté dans Xcode (Settings > Accounts). Avec une clé API App Store
  Connect : `.p8` dans `~/.appstoreconnect/private_keys/`, puis `ASC_KEY_ID=… ASC_ISSUER_ID=…` devant la
  commande ; le script signe alors à la main (certificat Apple Distribution au trousseau, profil
  `PROFIL_APP_STORE`, par défaut « SyndicUp App Store ») et envoie par `altool`. Augmenter le numéro de
  build à chaque envoi.
- Le simulateur est toujours construit en x86_64 (ML Kit n'a pas de tranche arm64 pour simulateur) :
  exécuté par Rosetta sur un Mac Apple Silicon ; sur un Mac Intel, sans cette exclusion, le build
  échoue sur « Module 'mobile_scanner' not found ».

## Reste à faire, dans l'ordre

1. Mac : `check` puis `sim`. Si Xcode < 26 et que le Mac ne peut pas le recevoir : signer et envoyer
   depuis GitHub Actions avec une clé API App Store Connect en secret du dépôt (à construire).
2. Inscrire `DEVELOPMENT_TEAM`. App ID `ma.syndicup.app` avec les capacités de `Runner.entitlements` :
   Push Notifications, Time Sensitive Notifications, App Groups (`group.ma.syndicup.app`). Si la
   signature bute sur une capacité, la corriger sur developer.apple.com ou alléger les entitlements de
   la 1.0.
3. Fiche App Store Connect : nom SyndicUp, langue principale français, bundle `ma.syndicup.app`.
4. `upload`, traitement par Apple, conformité export (`ITSAppUsesNonExemptEncryption = false` déjà
   déclaré), test interne TestFlight sur iPhone réel.
5. **Suppression de compte depuis l'app (règle 5.1.1(v)).** Codée et testée, voir « État ». Reste à
   déployer l'API, à envoyer un build qui contient l'écran, et à faire confirmer le délai
   d'effacement après une demande (`docs/LEGAL_QUESTIONS_BRIEF.md` §5.1). La page
   `/fr/suppression-compte` du site ne propose encore qu'un e-mail : y renvoyer vers l'app.
6. Compte de démo pour la revue : aucun en production. Connexion SUPER_ADMIN sur `app.syndicup.ma`,
   page `/fr/admin`, bouton « Créer une démo » → résidence « Démo — Résidence Al Amal » (90 jours au plus, à recréer avant
   expiration) + code d'invitation SYNDIC ; créer aussi un compte résident. Jamais un compte client réel.
7. Captures 6,9 pouces (1320 × 2868) depuis le simulateur, connecté à la résidence de démo, en
   français et en arabe.
8. Fiche (brouillon ci-dessous), App Privacy (à établir depuis le code, cohérent avec la déclaration
   Google Play), classification d'âge, prix gratuit, pays (Union européenne ⇒ déclaration « trader »
   DSA par le titulaire du compte), notes de revue, publication manuelle.
9. Envoi en revue. Après validation : publication, `APP_STORE_URL_IOS` et versions iOS sur l'API
   (Render), Team ID dans le fichier AASA (`apps/mobile/LIENS-ET-RACCOURCIS.md`), fusion de la PR.

## Risques connus

- `ios/aligner_min_os_flutter.sh` : le moteur Flutter 3.29 déclare iOS 12.0 dans `Flutter.framework`,
  refusé par App Store Connect ; la phase de build l'aligne sur la cible de l'app. Jamais confronté à
  la validation réelle : le premier envoi sert de test. À retirer à la mise à niveau de Flutter.
- Textes d'autorisation (caméra, photos, Face ID) en français seulement.
- Flutter 3.29.2 date de mars 2025 : mise à niveau à prévoir (`intl`, `mobile_scanner` 7 qui retire
  ML Kit).

## Fiche App Store — brouillon à valider

- Nom : SyndicUp · Catégories : Business (principale), Productivité · Prix : gratuit · © 2026 SyndicUp
- Assistance : `https://syndicup.ma/fr/contact` · Marketing : `https://syndicup.ma` ·
  Confidentialité : `https://syndicup.ma/fr/confidentialite-application`

### Français

- Sous-titre (29) : Votre résidence dans la poche
- Texte promotionnel (169) : Charges, assemblées, incidents, annonces et documents de votre immeuble,
  au même endroit. Sur invitation de votre syndic, en français, en arabe et dans 9 autres langues.
- Mots-clés (97) : `syndic,copropriété,charges,résidence,immeuble,assemblée,incident,quittance,gardien,copropriétaire`
- Description :

SyndicUp est l'application des résidences en copropriété gérées avec SyndicUp. Copropriétaires,
occupants, gardiens et syndics y retrouvent la vie de l'immeuble, chacun avec ses droits.

Pour utiliser l'application, il faut une invitation de votre syndic (QR code ou code). Sans invitation,
il n'est pas possible de créer un compte.

CE QUE VOUS POUVEZ FAIRE
• Charges : votre solde, l'historique de vos paiements et vos quittances. Vous déclarez un virement
avec son justificatif ; le syndic le valide et la quittance arrive.
• Comptes de la résidence : budget voté, dépenses et justificatifs, en lecture.
• Incidents : signalez une fuite ou une panne en photo et suivez sa prise en charge.
• Assemblées générales : convocation, ordre du jour, vote depuis votre téléphone, procès-verbal.
• Annonces : le tableau d'affichage de la résidence.
• Documents : règlement, procès-verbaux, contrats.
• Visiteurs et parkings : annoncez un visiteur, le gardien est prévenu.
• Dari, l'assistant de l'application, répond à vos questions sur votre résidence.

POUR LE GARDIEN ET LE SYNDIC
• Gardien : visiteurs et signalements, même sans réseau.
• Syndic : tableau de bord, recouvrement, incidents et assemblées ; le reste de la gestion se fait
sur le web.

À SAVOIR
• Interface en français et en arabe, et dans 9 autres langues.
• Déverrouillage par Face ID.
• Aucun achat dans l'application : l'abonnement est souscrit par le syndic auprès de SyndicUp, et les
charges se règlent par virement auprès de votre syndicat.

SyndicUp est conçu au Maroc, pour le droit marocain de la copropriété.

### English

- Subtitle (29): Your residence in your pocket
- Promotional text (165): Service charges, assemblies, incidents, notices and documents for your
  building in one place. By invitation from your syndic, in French, Arabic and 9 more languages.
- Keywords (90): `condo,HOA,syndic,co-ownership,building,residence,service charges,assembly,incident,Morocco`
- Description:

SyndicUp is the app for co-owned residential buildings managed with SyndicUp. Co-owners, occupants,
caretakers and syndics (building managers) each see the life of the building with their own access
rights.

You need an invitation from your syndic (QR code or code) to use the app. Without an invitation, an
account cannot be created.

WHAT YOU CAN DO
• Service charges: your balance, payment history and receipts. Declare a bank transfer with its proof;
your syndic validates it and the receipt arrives.
• Building accounts: approved budget, expenses and supporting documents, read-only.
• Incidents: report a leak or a breakdown with a photo and follow it until it is fixed.
• General assemblies: notice, agenda, voting from your phone, minutes.
• Notices: the residence's notice board.
• Documents: by-laws, minutes, contracts.
• Visitors and parking: announce a visitor and the caretaker is informed.
• Dari, the in-app assistant, answers questions about your residence.

FOR CARETAKERS AND SYNDICS
• Caretaker: visitors and reports, even offline.
• Syndic: dashboard, collections, incidents and assemblies; the rest of the management is done on
the web.

GOOD TO KNOW
• Available in French and Arabic, and 9 more languages.
• Face ID unlock.
• No purchases in the app: the subscription is taken out by the syndic with SyndicUp, and charges are
paid by bank transfer to your co-ownership.

SyndicUp is built in Morocco, for Moroccan co-ownership law.

### العربية

- العنوان الفرعي : إقامتكم في جيبكم
- النص الترويجي : الواجبات، الجموع العامة، الأعطاب، الإعلانات ووثائق عمارتكم في مكان واحد. بدعوة من
  السنديك، بالعربية والفرنسية وبتسع لغات أخرى.
- الكلمات المفتاحية (72) : `سنديك,الملكية المشتركة,إقامة,عمارة,واجبات,جمع عام,توصيل,حارس,المغرب,سكان`
- الوصف : à traduire depuis le texte français une fois celui-ci validé (relecture par un lecteur
  arabophone conseillée).

## Notes de revue (anglais) — brouillon

SyndicUp is the companion app for co-owned residential buildings in Morocco whose syndic (the
building's manager: a volunteer co-owner or a professional firm) uses the SyndicUp platform.

- Accounts are by invitation only. A syndic issues a QR code or a code to each resident; there is no
  public sign-up. HOW TO SIGN IN: on the welcome screen tap "Log in" and use the demo
  account given in the sign-in information. No invitation code is needed. The account is
  a co-owner of a demo residence; all its data is fictitious.
- Nothing is sold in the app. The syndic's organisation contracts with SyndicUp directly and is
  invoiced outside the app. Residents pay their building charges to their co-ownership by bank transfer
  outside the app; the app records the declaration and issues the receipt.
- Account deletion: Profile > My data > Delete my account.
- Face ID is optional and offered after the first sign-in. Push notifications are not enabled in this
  version.

## Règles Apple vérifiées (déc. 2026)

- Envois : Xcode 26 ou plus récent avec le SDK iOS 26 depuis le 28 avril 2026 ; `MinimumOSVersion` 13
  au moins (15 au printemps 2027), frameworks embarqués compris.
- Revue : compte de démo actif pour une app à comptes ; suppression de compte dans l'app dès que l'app
  permet d'en créer ; nouveau questionnaire de classification d'âge.
- Pas de règle « 12 testeurs pendant 14 jours » côté Apple : TestFlight interne, puis revue.
