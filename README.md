# Newsletter

**Un fil d'actualité en temps réel, limité à ce que vous suivez, avec uniquement des sources gratuites et fiables.**

Newsletter est une application de bureau (macOS) pensée d'abord pour l'investisseur : elle rassemble les dernières nouvelles de vos actions et de vos mots-clés, affiche le cours et la variation du jour, et écarte tout ce qui est payant, peu fiable ou daté. Un menu permet de passer à d'autres thèmes (Politique, Culture, Tech…) ou de créer ses propres catégories, qui fonctionnent exactement de la même façon.

![Démonstration de Newsletter](docs/demo.gif)

▶︎ [Vidéo de démonstration en haute qualité (MP4)](docs/demo.mp4)

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Qualité des sources](#qualité-des-sources)
- [Installation](#installation)
- [Utilisation](#utilisation)
- [Catégories](#catégories)
- [Architecture](#architecture)
- [API locale](#api-locale)
- [Données personnelles](#données-personnelles)
- [Personnaliser](#personnaliser)
- [Limites connues](#limites-connues)

---

## Fonctionnalités

| | |
|---|---|
| **Fil en temps réel** | Actualisation automatique chaque minute, indicateur « En direct », point bleu sur les nouveaux articles. |
| **Actualité récente uniquement** | Rien de plus de 48 heures, articles regroupés par jour (« Aujourd'hui », « Hier »). |
| **Sources gratuites et fiables** | Liste blanche de médias reconnus dont les articles se lisent en entier sans abonnement. |
| **Cours en direct** | Prix et variation du jour de chaque action suivie (catégorie Bourse). |
| **Recherche d'actions** | Autocomplétion par nom ou symbole (`LVMH`, `AAPL`, `MC.PA`…), toutes places boursières. |
| **Mots-clés libres** | Suivre un sujet (`BCE taux`, `semi-conducteurs`, `Assemblée nationale`…). Tous les mots doivent figurer dans l'article. |
| **Catégories** | Menu déroulant : Bourse, Politique, International, Culture, Tech, Sciences, Sport, et vos propres catégories. |
| **Filtres** | Par élément suivi, par texte, par tonalité (positif / négatif, estimation indicative). |
| **Actus générales** | Interrupteur pour ajouter toute l'actualité du thème en plus de vos éléments suivis. |
| **Dédoublonnage** | Un même article repris par plusieurs médias n'apparaît qu'une fois (« +2 sources »). |
| **App native** | Fenêtre dédiée, icône sur le Bureau, articles ouverts dans le navigateur par défaut. |
| **Design minimaliste** | Thème clair / sombre automatique, adapté aux petites fenêtres. |

## Qualité des sources

Chaque article passe par quatre filtres (voir [`lib/sources.js`](lib/sources.js)) :

1. **Liste blanche de domaines** : un article dont le domaine n'est pas listé est rejeté.
   - *Bourse / économie* : Reuters, AP, CNBC, Yahoo Finance, BBC, Investing.com, Boursorama, BFM Business / BFM Bourse, ABC Bourse, Boursier.com, Cercle Finance, AOF (Bourse Direct, Fortuneo)…
   - *Actualité générale* : franceinfo, France 24, RFI, Radio France, Arte, 20 Minutes, TF1 Info, Euronews, Public Sénat, LCP, CNN, NPR, Al Jazeera…
   - *Thématiques* : Allociné, Numerama, Frandroid, 01net, Ars Technica, TechCrunch, The Verge, Futura, CNRS, NASA, ESA…
   - *Sources primaires* : communiqués officiels (Business Wire, PR Newswire, GlobeNewswire, site de la société suivie) et institutions (AMF, BCE, Banque de France, Fed, SEC, Élysée, Assemblée nationale, Sénat…).
2. **Exclusion des sites payants ou peu fiables** : Les Echos, Le Figaro, Le Monde, Bloomberg, FT, WSJ, MarketWatch, Seeking Alpha, Investir… et MarketBeat, Motley Fool, Zacks, fermes à contenu, sites anonymes.
3. **Exclusion de ce qui n'est pas un article d'actualité** : vidéos, replays, podcasts, live, contenus sponsorisés, bons plans, listes « 3 actions à acheter », pronostics, pages de cotation, formulaires réglementaires bruts, rapports de marché promotionnels.
4. **Pertinence et fraîcheur** : l'action ou le mot-clé doit être cité dans l'article, et l'article doit dater de moins de 48 heures.

> Reuters peut demander la création d'un compte gratuit après quelques articles. La tonalité positive / négative est une estimation automatique par mots-clés, à prendre comme un indice.

## Installation

### Prérequis

- **Node.js 18 ou plus récent** (aucune dépendance npm pour le serveur et l'interface)
- **macOS** pour l'application de bureau (le mode navigateur fonctionne partout)
- Python 3 avec **Pillow** pour générer l'icône (`pip install pillow`)

### Récupérer le projet

```bash
git clone https://github.com/MatteoLouet/Newsletter.git
cd Newsletter
```

### Construire l'application de bureau

```bash
cd desktop
npm install
npm run build
```

`Newsletter.app` est créée sur le Bureau. Le script télécharge Electron (via npm), le renomme en « Newsletter », ajoute l'icône et signe l'app localement (signature ad hoc). L'app lit le code directement depuis le dossier du projet : modifier le serveur ou l'interface ne demande pas de reconstruire, seul un changement de `desktop/main.mjs` le nécessite.

## Utilisation

### Application de bureau

Double-cliquez sur **Newsletter.app**. L'app démarre son serveur local (port 4780) et l'affiche dans sa propre fenêtre ; la quitter arrête tout.

### Mode navigateur (développement)

```bash
npm start
```

Puis ouvrir <http://localhost:3000>. Le port se change avec `PORT=4000 npm start`.

### Parcours

1. Choisissez une catégorie dans le menu à côté de « Ce que je veux suivre » (Bourse par défaut).
2. Dans **Ce que je veux suivre**, tapez le nom d'une action et choisissez une suggestion, ou validez un mot-clé libre.
3. Sur **Accueil**, retrouvez les articles. Cliquez sur une pastille pour filtrer, utilisez la recherche ou la tonalité, et activez « Actus marché » / « Actus générales » pour élargir le fil.
4. Cliquez sur un article pour l'ouvrir dans votre navigateur.

## Catégories

| Catégorie | Type | Actus générales |
|---|---|---|
| **Bourse** | finance (actions + mots-clés, cours en direct) | CNBC, Investing.com, BBC Business, Euronews, BFM Business, ABC Bourse, franceinfo, France 24, RFI |
| **Politique** | thème (mots-clés) | franceinfo, France 24, RFI, BBC Politics |
| **International** | thème | franceinfo Monde, BBC World, France 24, RFI |
| **Culture** | thème | franceinfo, France 24, RFI, France Culture, Allociné, BBC |
| **Tech** | thème | franceinfo, Numerama, Frandroid, 01net, Ars Technica, TechCrunch, The Verge, BBC |
| **Sciences** | thème | franceinfo, Futura, BBC Science |
| **Sport** | thème | franceinfo, RMC Sport, BBC Sport |
| *Vos catégories* | thème | recherche du nom de la catégorie dans les médias de la liste blanche |

- **Créer** : menu déroulant → « + Nouvelle catégorie » → Entrée. Vous arrivez directement sur sa page de suivi.
- **Supprimer** : survolez la catégorie dans le menu → ×. La Bourse ne peut pas être supprimée.
- Chaque catégorie a sa propre liste de suivi et mémorise l'état de son interrupteur « Actus générales ».

## Architecture

```
newsletter/
├── server.js              # Serveur HTTP (sans dépendance) : API + fichiers statiques
├── lib/
│   ├── feeds.js           # Récupération et parsing RSS/Atom, cache 3 min, requêtes Google News
│   ├── sources.js         # Liste blanche des médias + filtres « pas de l'actualité »
│   ├── categories.js      # Catégories prédéfinies et leurs flux
│   └── sentiment.js       # Estimation de tonalité (lexique FR/EN)
├── public/
│   ├── index.html         # Interface (Accueil, Ce que je veux suivre, menu des catégories)
│   ├── app.js             # Logique client : chargement, filtres, catégories, suggestions
│   └── style.css          # Design minimaliste, clair / sombre
├── desktop/
│   ├── main.mjs           # Point d'entrée Electron : lance le serveur, ouvre la fenêtre
│   ├── build-app.sh       # Construit ~/Desktop/Newsletter.app
│   ├── make-icon.py       # Génère l'icône (.icns)
│   └── record-demo.mjs    # Enregistre la vidéo de démo (hors écran, données temporaires)
├── docs/                  # demo.mp4, demo.gif
└── data/                  # Vos données (non versionnées, voir plus bas)
```

**Fonctionnement d'une requête de fil :**

1. Pour chaque élément suivi de la catégorie : flux Yahoo Finance (actions) + Google News FR/EN (requête générale et requête ciblée sur les médias de référence), limités aux 2 derniers jours.
2. Flux « actus générales » de la catégorie, filtrés sur les éléments suivis (ou tous si l'interrupteur est activé).
3. Chaque article est filtré (domaine, type de contenu, fraîcheur, pertinence), dédoublonné par titre normalisé, puis classé du plus récent au plus ancien.
4. Les flux sont mis en cache 3 minutes, les cours 1 minute.

## API locale

Toutes les routes écoutent sur `127.0.0.1` uniquement. `cat` vaut l'identifiant de la catégorie (`bourse` par défaut).

| Méthode | Route | Description |
|---|---|---|
| `GET` | `/api/categories` | Liste des catégories |
| `POST` | `/api/categories` | Créer une catégorie `{ "name": "Immobilier" }` |
| `DELETE` | `/api/categories/:id` | Supprimer une catégorie et ses éléments suivis |
| `GET` | `/api/watchlist?cat=` | Éléments suivis d'une catégorie |
| `POST` | `/api/watchlist` | Ajouter `{ categoryId, type: "ticker", symbol, name }` ou `{ categoryId, type: "keyword", query }` |
| `DELETE` | `/api/watchlist/:id` | Ne plus suivre un élément |
| `GET` | `/api/news?cat=&market=1` | Fil d'articles (`market=1` : avec les actus générales) |
| `GET` | `/api/quotes?cat=` | Cours des actions suivies |
| `GET` | `/api/search?q=` | Recherche d'actions (Yahoo Finance) |

## Données personnelles

- Vos catégories et listes de suivi sont enregistrées dans `data/` (`categories.json`, `watchlist.json`). Ce dossier est **exclu du dépôt git** (`.gitignore`).
- Les préférences d'affichage (catégorie courante, interrupteurs, articles déjà vus) restent dans le stockage local de l'app.
- Aucune clé d'API n'est nécessaire : toutes les sources sont des flux publics. Aucune donnée n'est envoyée ailleurs que vers ces flux.
- La variable `NEWSLETTER_DATA_DIR` permet d'utiliser un autre dossier de données (c'est ce que fait l'enregistrement de la démo).

## Personnaliser

- **Autoriser un média** : ajoutez son domaine dans `TRUSTED` ([`lib/sources.js`](lib/sources.js)), par exemple `'lequipe.fr': "L'Équipe"`.
- **Exclure un type de contenu** : ajoutez une expression dans `NOT_NEWS` du même fichier.
- **Ajouter une catégorie prédéfinie** : ajoutez-la dans `DEFAULT_CATEGORIES` et ses flux RSS dans `PRESET_FEEDS` ([`lib/categories.js`](lib/categories.js)). Les catégories déjà enregistrées dans `data/categories.json` sont conservées.
- **Changer la fenêtre de fraîcheur** : `MAX_AGE_MS` dans [`server.js`](server.js) et `when:2d` dans [`lib/feeds.js`](lib/feeds.js).
- **Réenregistrer la démo** : `cd desktop && npm run demo` (produit `docs/demo.mp4` et `docs/demo.gif`).

## Limites connues

- Les sources sont des flux RSS publics : un média peut modifier ou fermer son flux sans préavis (les erreurs sont ignorées sans bloquer le fil).
- Les cours proviennent de l'API publique de Yahoo Finance et peuvent être différés selon les places boursières.
- Google News sert de moteur de recherche pour les mots-clés ; ses liens passent par une redirection `news.google.com` avant d'arriver sur l'article.
- La tonalité est une heuristique lexicale, pas une analyse financière. Newsletter n'est pas un conseil en investissement.
