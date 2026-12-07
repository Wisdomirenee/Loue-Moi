# Loue-Moi

**Loue-Moi** est une plateforme web intuitive et moderne (Progressive Web App) qui simplifie la recherche, la demande de disponibilité et la réservation de lieux d'exception pour tous vos événements, qu'ils soient privés ou professionnels (mariages, séminaires, anniversaires, conférences...).

La plateforme permet aux utilisateurs de rechercher des lieux selon la localisation, le type d’événement, la capacité et le budget, de consulter leurs informations et disponibilités, d'échanger via la messagerie intégrée, puis d’effectuer une demande de réservation.

Elle propose également un espace utilisateur pour gérer les réservations, les favoris, l’historique et les notifications, ainsi qu’un espace propriétaire permettant de gérer les lieux, disponibilités et demandes de réservation.

---

## Fonctionnalités principales

### Pour les utilisateurs
* Recherche de lieux par **localisation**, **type d'événement**, **capacité** et **budget** ;
* Fiche détaillée de chaque lieu avec ses informations et **disponibilités** ;
* **Demande de réservation** directe et **messagerie intégrée** avec le propriétaire ;
* **Espace personnel** : gestion des réservations, favoris, historique et notifications.

### Pour les propriétaires
* Gestion des **lieux** et de leurs **disponibilités** ;
* Suivi et traitement des **demandes de réservation**.

---

## Technologies utilisées

* **Front-end** : HTML5, CSS3, JavaScript (Vanilla JS)
* **PWA (Progressive Web App)** : Web App Manifest (`manifest.json`) et Service Worker (`sw.js`)
* **Backend & Base de données** : Supabase (`js/supabase.js`)

---

## Structure du projet

```text
Loue-moi/
├── html/
│   ├── index.html          # Page d'accueil, recherche et filtrage des lieux
│   ├── venue.html          # Fiche détaillée d'un lieu et demande de réservation
│   ├── dashboard.html      # Espace utilisateur (réservations, favoris, historique, notifications)
│   ├── proprietaire.html # Espace propriétaire (lieux, disponibilités, demandes)
│   └── chat.html           # Messagerie intégrée
├── css/
│   ├── style.css           # Styles généraux et page d'accueil
│   ├── venue.css           # Styles de la fiche détaillée
│   ├── proprietaire.css    # Styles de l'espace propriétaire
│   └── chat.css            # Styles de la messagerie
├── js/
│   ├── supabase.js         # Configuration et connexion à Supabase
│   ├── index.js            # Logique de recherche et d'affichage du catalogue
│   ├── venue.js            # Logique de la fiche lieu et des réservations
│   ├── dashboard.js        # Logique de l'espace utilisateur
│   ├── proprietaire.js     # Logique de gestion propriétaire
│   └── chat.js             # Logique de la messagerie
├── manifest.json           # Configuration PWA (installation)
├── sw.js                   # Service Worker (cache et performances)
└── README.md               # Documentation du projet

Membres de l'équipe
Niamba Niamba Irénée Cyrusse

Traoré Kadiatou

Allebi Anne-Samuelle
