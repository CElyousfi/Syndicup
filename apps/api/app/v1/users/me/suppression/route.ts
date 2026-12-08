/**
 * POST /v1/users/me/suppression — suppression de son propre compte depuis l'application
 * (App Store 5.1.1(v), Loi 09-08). Désactivation immédiate + rôles retirés + audit ; l'effacement
 * des données personnelles suit le circuit CNDP existant (aucun délai fixé ici — valeur légale).
 * Identité tirée du seul JWT vérifié : aucun identifiant de compte n'est accepté du client.
 */
import { readIdempotencyKey } from "../../../../../lib/http/idempotency";
import { withApiHandler } from "../../../../../lib/http/handler";
import { identiteFromRequest, mapAuthError } from "../../../../../lib/http/request-context";
import { ok, fail, failZod } from "../../../../../lib/http/respond";
import { suppressionCompteSchema } from "../../../../../lib/users/schemas";
import {
  demanderSuppressionCompte,
  SuppressionImpossibleError,
  SyndicEnPlaceError,
} from "../../../../../lib/users/suppression";
import { UtilisateurIntrouvableError } from "../../../../../lib/users/users";

async function handlePOST(req: Request) {
  try {
    // Pas de tenant à résoudre : la demande vaut pour toutes les copropriétés de l'appelant, et
    // doit rester possible pour un compte sans rôle.
    const identite = await identiteFromRequest(req);
    // La demande est rejouable sans effet (compte déjà DESACTIVE → même réponse) : la clé est
    // exigée par le contrat (action probante) et validée, sans table de rejeu dédiée.
    readIdempotencyKey(req);
    const body = await req.json().catch(() => null);
    const parsed = suppressionCompteSchema.safeParse(body);
    if (!parsed.success) return failZod(parsed.error);
    return ok(await demanderSuppressionCompte(identite.utilisateurId));
  } catch (e) {
    const mapped = mapAuthError(e);
    if (mapped) return mapped;
    if (e instanceof SyndicEnPlaceError) return fail("SUPPRESSION_SYNDIC_EN_PLACE", e.message);
    if (e instanceof SuppressionImpossibleError) return fail("UNPROCESSABLE_ENTITY", e.message);
    if (e instanceof UtilisateurIntrouvableError) return fail("NOT_FOUND", e.message);
    throw e;
  }
}

export const POST = withApiHandler(handlePOST);
