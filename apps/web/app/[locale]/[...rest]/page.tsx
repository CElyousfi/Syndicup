import { notFound } from "next/navigation";

/**
 * Adresse inconnue sous /<langue>/… : rend la 404 de l'application (../not-found.tsx — localisée,
 * avec sa scène et le retour à l'accueil) au lieu de la page 404 nue du framework. Sans ce
 * segment, Next ne passe par `not-found.tsx` que pour un `notFound()` levé par une page existante.
 * Aucune route n'est touchée : un segment attrape-tout ne répond que si rien d'autre ne correspond,
 * et la réponse reste un 404.
 */
export default function AdresseInconnue() {
  notFound();
}
