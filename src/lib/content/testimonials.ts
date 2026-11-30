/**
 * Témoignages clients réels uniquement, avec accord écrit de la personne citée.
 * La liste est vide tant qu'aucun témoignage n'a été recueilli : la section reste alors masquée.
 * Ne jamais ajouter de témoignage inventé, d'exemple ou de « client type ».
 */
export type Testimonial = {
  quote: string;
  name: string;
  role: string;
  company: string;
  city?: string;
  /** Date de l'accord écrit (AAAA-MM-JJ), conservée pour la traçabilité. */
  consentDate: string;
};

export const TESTIMONIALS: readonly Testimonial[] = [];
