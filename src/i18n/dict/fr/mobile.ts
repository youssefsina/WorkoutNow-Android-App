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
    error: { title: "Impossible d'ouvrir vos données", retry: "Réessayer" },
  },
};
export default mobile;
