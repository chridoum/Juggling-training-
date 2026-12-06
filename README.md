# Juglog

Application web installable (PWA) pour s'entraîner à la jonglerie et aux flow arts avec la vidéo. Trois menus :

- **Entraînement** : ouvre directement l'enregistreur (clips enchaînés, métronome intégré à la vidéo). On peut choisir une musique du téléphone : un passage de la durée du clip tourne en boucle, le tempo est détecté et le clic se cale sur ses temps. À l'arrêt, la liste des clips à trier s'affiche.
- **Journal** : les agrès et leurs dossiers (arborescence libre). On analyse un clip (ralenti, image par image, boucle A-B, extraits, comparaison) puis on le range ; plusieurs clips peuvent aller dans le même dossier.
- **Ressources** : tes références d'apprentissage, à part de tes clips — vidéos importées (analysables et comparables à tes essais) et fiches-liens. Sur Android, partager une vidéo ou un lien vers Juglog l'ajoute directement ici.

Tout reste sur le téléphone : aucune donnée n'est envoyée sur internet.

## Version « Pratiques » (essai)

Une copie séparée, à l'adresse `/pratiques/`, ouvre l'appli à d'autres pratiques (danse, cirque aérien, musique, arts martiaux, magie, glisse…). Au premier lancement on choisit ses pratiques ; les « agrès » deviennent des « disciplines », groupées et filtrables par pratique. Elle a ses propres données et s'installe à part : elle ne touche pas à la version jonglerie.

## Prépa Jongle (échauffements et étirements)

Une appli à part, à l'adresse `/prepa/`, pour s'échauffer avant de jongler et s'étirer après. Sept séances (échauffement général, balles & anneaux, poi · staff · buugeng, express ; étirements poignets & avant-bras, épaules-nuque-dos, général) et 34 exercices montrés par un personnage animé : vue de face, de profil, ou gros plan sur la main. Chrono, annonces vocales, bips, historique et jours d'affilée. Les exercices et leurs poses sont dans `prepa/js/data.js`. Elle a ses propres données et s'installe à part.

## Installation sur Android

1. Ouvrir l'adresse de l'appli dans Chrome.
2. Menu ⋮ → « Ajouter à l'écran d'accueil » (ou « Installer l'application »).

## Technique

HTML, CSS et JavaScript sans dépendance ni étape de compilation. Données dans IndexedDB, fonctionnement hors ligne par service worker.
