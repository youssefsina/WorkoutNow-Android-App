import type { Shape } from "../../core";
import type en from "../en/mobile";

const mobile: Shape<typeof en> = {
  mobile: {
    offline: "Fonctionne hors ligne",
    comingNext: "Bientôt",
    exercisesOffline: "{count} exercices disponibles hors ligne",
    train: { body: "Le parcours en trois étapes — équipement, muscles, séance — arrive dans la prochaine phase. Toute la bibliothèque d'exercices est déjà sur votre téléphone." },
    cardio: { body: "Les zones cardiaques et les séances structurées avec réglages des machines arrivent ensuite. Vos cinq zones :" },
    splits: { body: "{count} programmes hebdomadaires éprouvés transformeront n'importe quel jour en séance du jour." },
    log: { body: "Vos séances sont d'abord enregistrées sur ce téléphone, sans compte nécessaire.", sessions: "Séances enregistrées", pending: "En attente de synchronisation" },
    me: { body: "Objectif, profil et poids arrivent ensuite. Tout reste sur cet appareil, sauf si vous choisissez de synchroniser.", language: "Langue", version: "Version {v}" },
    header: { lightSoon: "Le thème clair arrivera dans une prochaine mise à jour.", linkFailed: "Impossible d'ouvrir le lien." },
    flow: {
      stepOf: "Étape {n} sur 3",
      matching: { one: "{count} exercice correspond", other: "{count} exercices correspondent" },
      pickEquipment: "Choisissez au moins un équipement.",
      pickMuscles: "Choisissez au moins un muscle.",
      replaceTitle: "Remplacer la séance en cours ?",
      replaceBody: "Les séries que vous y avez enregistrées seront perdues.",
      replace: "Remplacer",
      editMuscles: "Changer les muscles",
      startOver: "Recommencer",
      swapped: "Remplacé par {name}",
    },
    exercise: {
      notFound: "Cet exercice n'est pas dans la bibliothèque.",
      useThis: "Choisir celui-ci",
      photosOffline: "Les photos se chargent une fois en ligne, puis restent sur votre téléphone.",
      current: "Dans votre séance",
    },
    session: {
      exerciseOf: "Exercice {n} sur {total}",
      next: "Exercice suivant",
      prev: "Exercice précédent",
      discardTitle: "Abandonner cette séance ?",
      discardBody: "Les séries enregistrées pendant cette séance seront perdues.",
      saved: "Séance enregistrée",
      savedSub: "Enregistrée sur ce téléphone. Fonctionne hors ligne, sans compte.",
      records: "Nouveaux records personnels",
      done: "Terminé",
      allDone: "Toutes les séries sont faites. Terminez quand vous voulez.",
      restEnds: "Fin du repos dans {time}",
    },
    error: { title: "Impossible d'ouvrir vos données", retry: "Réessayer" },
  },
};
export default mobile;
