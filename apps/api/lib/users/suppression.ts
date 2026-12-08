/**
 * Suppression de son propre compte depuis l'application (App Store 5.1.1(v), Loi 09-08).
 *
 * Ce que fait la demande, tout de suite :
 *   - `statut_compte` → DESACTIVE (`desactive_le` posé) — transition vérifiée par la machine à états ;
 *   - tous les rôles de la personne passent à `actif = false` : plus aucun accès à une résidence ;
 *   - ses appareils push sont retirés ;
 *   - un `audit_log` DEMANDE_SUPPRESSION_COMPTE est écrit dans chaque copropriété concernée.
 *
 * Ce qu'elle ne fait PAS : effacer les données personnelles. L'anonymisation reste sur le circuit
 * CNDP existant (./anonymisation.ts : syndic à la demande, ou job mensuel selon
 * `retention_desactivation_mois`). Aucun délai n'est fixé ici — c'est une valeur légale
 * (docs/LEGAL_QUESTIONS_BRIEF.md §5), jamais devinée dans le code.
 *
 * ⚠️ Ajouts signalés (absents du Master Spec) : l'action d'audit DEMANDE_SUPPRESSION_COMPTE et le
 * code d'erreur SUPPRESSION_SYNDIC_EN_PLACE.
 */
import { assertTransition, canTransition, type StatutCompte } from "../auth/account-state";
import { ecrireAuditLog } from "../audit/audit";
import { logger } from "../logging/logger";
import type { TenantContext } from "../tenant/context";
import { withActeur, withTenant, type TenantDb } from "../tenant/db";
import { UtilisateurIntrouvableError } from "./users";

/** L'appelant est le syndic en place d'au moins une copropriété : le mandat doit être transmis d'abord. */
export class SyndicEnPlaceError extends Error {}
/** Le compte est dans un état qui n'autorise pas la désactivation (INVITE, EN_VALIDATION, ANONYMISE). */
export class SuppressionImpossibleError extends Error {}

export interface SuppressionCompteResultat {
  utilisateur_id: string;
  statut_compte: "DESACTIVE";
  desactive_le: string;
}

export async function demanderSuppressionCompte(utilisateurId: string): Promise<SuppressionCompteResultat> {
  // Rôles lus en base (et non dans le JWT, qui peut avoir jusqu'à une heure de retard) : contexte
  // « acteur », la policy de role_utilisateur n'expose que les rattachements de l'appelant.
  const { compte, roles } = await withActeur(utilisateurId, "CABINET", async (db) => ({
    compte: await db.utilisateur.findUnique({
      where: { id: utilisateurId },
      select: { statutCompte: true, desactiveLe: true },
    }),
    roles: await db.roleUtilisateur.findMany({
      where: { utilisateurId, actif: true },
      select: { coproprieteId: true, role: true },
    }),
  }));
  if (!compte) throw new UtilisateurIntrouvableError("Utilisateur introuvable.");

  if (roles.some((r) => r.role === "SYNDIC")) {
    throw new SyndicEnPlaceError(
      "Vous êtes le syndic en place d'une résidence : transmettez d'abord votre mandat avant de supprimer votre compte."
    );
  }

  const statutAvant = compte.statutCompte as StatutCompte;
  const dejaDesactive = statutAvant === "DESACTIVE";
  if (!dejaDesactive && !canTransition(statutAvant, "DESACTIVE")) {
    throw new SuppressionImpossibleError(
      `Ce compte ne peut pas être supprimé dans son état actuel (${statutAvant}).`
    );
  }
  // Rejeu : on garde l'horodatage de la première demande (point de départ de la rétention).
  const desactiveLe = dejaDesactive && compte.desactiveLe ? compte.desactiveLe : new Date();

  const desactiverCompte = async (db: TenantDb) => {
    if (dejaDesactive) return;
    assertTransition(statutAvant, "DESACTIVE");
    await db.utilisateur.update({
      where: { id: utilisateurId },
      data: { statutCompte: "DESACTIVE", desactiveLe },
    });
    await db.appareilPush.deleteMany({ where: { utilisateurId } });
  };

  const parCopropriete = new Map<string, string[]>();
  for (const r of roles) {
    parCopropriete.set(r.coproprieteId, [...(parCopropriete.get(r.coproprieteId) ?? []), r.role]);
  }

  if (parCopropriete.size === 0) {
    // Compte sans aucun rôle actif (invitation jamais rattachée, membre de cabinet seul, rejeu) :
    // `audit_log` exige une copropriété — la trace est un log structuré, sans donnée personnelle.
    await withActeur(utilisateurId, "CABINET", desactiverCompte);
    if (!dejaDesactive) {
      logger.info("compte.suppression_demandee", { utilisateur_id: utilisateurId, roles_desactives: 0 });
    }
  }

  // Une transaction par copropriété (la RLS ne couvre qu'un tenant à la fois, comme l'export
  // CNDP). Le compte est désactivé dans la première ; chaque étape est rejouable sans effet.
  let premiere = true;
  for (const [coproprieteId, rolesCopro] of parCopropriete) {
    const ctx: TenantContext = {
      utilisateurId,
      coproprieteId,
      role: rolesCopro[0] as TenantContext["role"],
    };
    const avecCompte = premiere;
    premiere = false;
    await withTenant(ctx, async (db) => {
      if (avecCompte) await desactiverCompte(db);
      await db.roleUtilisateur.updateMany({
        where: { utilisateurId, coproprieteId, actif: true },
        data: { actif: false },
      });
      await ecrireAuditLog(db, {
        coproprieteId,
        acteurId: utilisateurId,
        action: "DEMANDE_SUPPRESSION_COMPTE",
        entite: "utilisateur",
        entiteId: utilisateurId,
        avant: { statut_compte: statutAvant, roles_actifs: rolesCopro },
        apres: { statut_compte: "DESACTIVE", roles_actifs: [], desactive_le: desactiveLe.toISOString() },
      });
    });
  }

  return {
    utilisateur_id: utilisateurId,
    statut_compte: "DESACTIVE",
    desactive_le: desactiveLe.toISOString(),
  };
}
