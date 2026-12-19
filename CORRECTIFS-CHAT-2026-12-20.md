# Correctifs messagerie et paramètres — 20 décembre 2026

Ce fichier explique, en français, tout ce qui a été corrigé dans cette série de commits.
Chaque partie correspond à une branche, et toutes les branches ont été fusionnées dans `main`.

---

## 1. Réception des messages (branche `fix/reception-messages-socket`)

**Fichier :** `src/app/core/services/socket.service.ts`

**Le problème**
L'écoute des nouveaux messages était posée avec `this.socket?.on(...)`. Si le chat
s'ouvrait avant que la connexion socket existe, ou après une coupure réseau, l'écoute
était ignorée sans aucune erreur. Résultat : le message partait bien, mais n'arrivait
jamais sur l'autre téléphone.

**Ce qui a changé**
- La connexion est tentée une seule fois, sans couper une connexion déjà active
- L'écoute est posée **dès que le socket est connecté**, donc plus jamais « trop tôt »
- Les écoutes sont **nettoyées** au désabonnement, pour éviter les doublons d'écouteurs
- Les conversations sont **rejointes automatiquement après une reconnexion** (veille du téléphone, changement de réseau)
- La reconnexion ne s'arrête plus définitivement après 5 tentatives

**Comment tester**
Ouvre le chat sur deux téléphones, envoie un message dans chaque sens.
Puis mets un téléphone en veille 2 minutes, réveille-le et renvoie : le message doit arriver.

---

## 2. Dates et heures façon WhatsApp (branche `feat/chat-dates-heures`)

**Fichiers :**
- `src/app/shared/utils/chat-date.util.ts` (nouveau)
- `pages/chat.component/chat.component.ts` et `.html`
- `pages/messaging.component/messaging.component.ts` et `.html`
- `components/message-bubble/message-bubble.component.ts`

**Le problème**
Les dates étaient stockées en base sans indication de fuseau horaire. Le navigateur les
lisait donc comme de l'heure locale, d'où des heures qui ne correspondaient ni à ta
position, ni au calendrier de ton téléphone.

**Ce qui a changé**
- Un utilitaire unique lit la date en UTC quand la valeur n'a pas de fuseau, et respecte
  le fuseau quand il est présent
- L'heure de chaque bulle s'affiche selon le fuseau du téléphone
- Des séparateurs de jour apparaissent dans le fil : **Aujourd'hui**, **Hier**, puis le
  nom du jour, puis la date pour les jours plus anciens

**Comment tester**
Envoie un message, puis vérifie que l'heure affichée est bien celle de ton téléphone.
Les séparateurs doivent apparaître une seule fois par jour, comme sur WhatsApp.

---

## 3. Défilement du chat (branche `fix/chat-scroll-mobile`)

**Fichiers :**
- `pages/chat.component/chat.component.scss`
- `pages/messaging.component/messaging.component.scss`

**Le problème**
Le chat était en `height: 100vh` alors qu'il est déjà dans une page qui défile. Cela
créait deux zones de défilement imbriquées, d'où la difficulté à faire défiler.
De plus, `.bel-messages-container` n'avait aucun style, donc la zone ne défilait pas.

**Ce qui a changé**
- Le chat prend désormais la hauteur réelle laissée par le layout, pas la hauteur de l'écran
- Une seule zone défile : la liste des messages
- Le champ de saisie reste toujours visible en bas
- Ajout du défilement fluide sur mobile et de la marge de sécurité pour les écrans avec bord arrondi

**Comment tester**
Ouvre une conversation avec beaucoup de messages et fais défiler : un seul défilement,
et la barre de saisie reste visible.

---

## 4. Paramètres et bouton retour (branche `fix/parametres-entete-retour`)

**Fichiers :** les 5 sous-pages de paramètres, en `.html` et `.scss`
- Apparence
- Langue et région
- Messagerie
- Notifications
- Confidentialité et sécurité

**Le problème**
Ces pages gardaient l'ancien en-tête jaune avec une icône `arrow_back`, alors que la page
Profil utilise un en-tête blanc avec un bouton « ← Retour » et un sous-titre.

**Ce qui a changé**
Les cinq pages reprennent exactement la structure du Profil :
- même en-tête blanc, même bordure
- même bouton « ← Retour » avec la classe `bel-back-btn`
- même titre, même sous-titre
- mêmes variables de couleur, aucun emoji ajouté

**Comment tester**
Ouvre chaque page depuis Paramètres : l'en-tête doit être identique à celui de Mon Profil,
et le bouton retour doit ramener à la liste des paramètres.

---

## Ordre de lecture conseillé

1. `fix/reception-messages-socket` — c'est le correctif le plus important
2. `fix/chat-scroll-mobile` — le plus visible à l'usage
3. `feat/chat-dates-heures` — les heures et les dates
4. `fix/parametres-entete-retour` — l'habillage des paramètres

## À savoir

Les messages déjà envoyés avant ces correctifs peuvent rester décalés en heure, puisque
leur date a été enregistrée sans fuseau. Les nouveaux messages sont corrects.
