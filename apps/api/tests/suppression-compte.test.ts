/**
 * Tests — suppression de son propre compte (POST /users/me/suppression, App Store 5.1.1(v),
 * Loi 09-08) : désactivation immédiate + rôles retirés dans TOUTES les copropriétés + audit,
 * données de propriété conservées, refus au syndic en place, rejeu sans effet, compte sans
 * rôle, états non désactivables, puis anonymisation par le circuit CNDP existant.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { disconnectTenantDb } from "../lib/tenant/db";
import {
  demanderSuppressionCompte,
  SuppressionImpossibleError,
  SyndicEnPlaceError,
} from "../lib/users/suppression";
import { suppressionCompteSchema } from "../lib/users/schemas";
import { anonymiserUtilisateur } from "../lib/users/anonymisation";

const admin = new PrismaClient({ datasources: { db: { url: process.env.DIRECT_URL } } });

let coproAId: string;
let coproBId: string;
let syndicId: string;
let residentId: string; // PROPRIETAIRE + CONSEIL_SYNDICAL dans A, LOCATAIRE dans B
let sansRoleId: string;
let inviteId: string;
let lotId: string;

beforeAll(async () => {
  const [a, b] = await Promise.all(
    ["Résidence Suppression A", "Résidence Suppression B"].map((nom) =>
      admin.copropriete.create({
        data: { nom, adresse: "1 rue du Départ", ville: "Rabat", typeResidence: "IMMEUBLE_COLLECTIF", nbLots: 2 },
      })
    )
  );
  coproAId = a!.id;
  coproBId = b!.id;

  const [s, r, sr, inv] = await Promise.all([
    admin.utilisateur.create({ data: { email: "syndic-suppr@test.local", statutCompte: "ACTIF" } }),
    admin.utilisateur.create({
      data: { email: "resident-suppr@test.local", nom: "Alaoui", prenom: "Rachid", statutCompte: "ACTIF" },
    }),
    admin.utilisateur.create({ data: { email: "sansrole-suppr@test.local", statutCompte: "ACTIF" } }),
    admin.utilisateur.create({ data: { email: "invite-suppr@test.local", statutCompte: "INVITE" } }),
  ]);
  syndicId = s.id;
  residentId = r.id;
  sansRoleId = sr.id;
  inviteId = inv.id;

  await admin.roleUtilisateur.createMany({
    data: [
      { utilisateurId: syndicId, coproprieteId: coproAId, role: "SYNDIC" },
      { utilisateurId: residentId, coproprieteId: coproAId, role: "PROPRIETAIRE" },
      { utilisateurId: residentId, coproprieteId: coproAId, role: "CONSEIL_SYNDICAL" },
      { utilisateurId: residentId, coproprieteId: coproBId, role: "LOCATAIRE" },
    ],
  });
  const lot = await admin.lot.create({
    data: { coproprieteId: coproAId, typeLot: "APPARTEMENT", numero: "S1", tantiemes: "100.00" },
  });
  lotId = lot.id;
  await admin.lotProprietaire.create({
    data: { lotId, utilisateurId: residentId, quotePart: "100.00", typePropriete: "PLEIN", dateDebut: new Date("2024-01-01") },
  });
  await admin.appareilPush.create({
    data: { utilisateurId: residentId, token: "jeton-push-test-suppression-compte-0001", plateforme: "IOS" },
  });
});

afterAll(async () => {
  const copros = [coproAId, coproBId];
  const users = [syndicId, residentId, sansRoleId, inviteId];
  await admin.appareilPush.deleteMany({ where: { utilisateurId: { in: users } } });
  await admin.auditLog.deleteMany({ where: { coproprieteId: { in: copros } } });
  await admin.lotProprietaire.deleteMany({ where: { lotId } });
  await admin.lot.deleteMany({ where: { id: lotId } });
  await admin.roleUtilisateur.deleteMany({ where: { coproprieteId: { in: copros } } });
  await admin.utilisateur.deleteMany({ where: { id: { in: users } } });
  await admin.copropriete.deleteMany({ where: { id: { in: copros } } });
  await admin.$disconnect();
  await disconnectTenantDb();
});

describe("Schéma de confirmation", () => {
  it("exige confirmation = true, sans champ en plus", () => {
    expect(suppressionCompteSchema.safeParse({ confirmation: true }).success).toBe(true);
    expect(suppressionCompteSchema.safeParse({}).success).toBe(false);
    expect(suppressionCompteSchema.safeParse({ confirmation: false }).success).toBe(false);
    expect(suppressionCompteSchema.safeParse({ confirmation: true, utilisateur_id: residentId }).success).toBe(false);
    expect(suppressionCompteSchema.safeParse(null).success).toBe(false);
  });
});

describe("Suppression de son propre compte", () => {
  it("refuse le syndic en place — rien n'est modifié", async () => {
    await expect(demanderSuppressionCompte(syndicId)).rejects.toBeInstanceOf(SyndicEnPlaceError);
    const u = await admin.utilisateur.findUnique({ where: { id: syndicId } });
    expect(u!.statutCompte).toBe("ACTIF");
    expect(u!.desactiveLe).toBeNull();
    const role = await admin.roleUtilisateur.findFirst({ where: { utilisateurId: syndicId } });
    expect(role!.actif).toBe(true);
  });

  let premiereDate: string;

  it("désactive le compte, retire les rôles dans chaque copropriété, journalise, garde la propriété", async () => {
    const r = await demanderSuppressionCompte(residentId);
    expect(r.utilisateur_id).toBe(residentId);
    expect(r.statut_compte).toBe("DESACTIVE");
    premiereDate = r.desactive_le;

    const u = await admin.utilisateur.findUnique({ where: { id: residentId } });
    expect(u!.statutCompte).toBe("DESACTIVE");
    expect(u!.desactiveLe!.toISOString()).toBe(premiereDate);
    // Aucune donnée personnelle effacée à ce stade : l'anonymisation reste sur le circuit CNDP.
    expect(u!.nom).toBe("Alaoui");
    expect(u!.anonymiseLe).toBeNull();

    const roles = await admin.roleUtilisateur.findMany({ where: { utilisateurId: residentId } });
    expect(roles).toHaveLength(3);
    expect(roles.every((x) => x.actif === false)).toBe(true);

    expect(await admin.appareilPush.count({ where: { utilisateurId: residentId } })).toBe(0);
    expect(await admin.lotProprietaire.count({ where: { utilisateurId: residentId } })).toBe(1);

    const audits = await admin.auditLog.findMany({
      where: { action: "DEMANDE_SUPPRESSION_COMPTE", entiteId: residentId },
    });
    expect(audits.map((a) => a.coproprieteId).sort()).toEqual([coproAId, coproBId].sort());
    expect(audits.every((a) => a.acteurId === residentId)).toBe(true);
    const auditA = audits.find((a) => a.coproprieteId === coproAId)!;
    expect((auditA.avantJson as { roles_actifs: string[] }).roles_actifs.sort()).toEqual(["CONSEIL_SYNDICAL", "PROPRIETAIRE"]);
  });

  it("rejeu : même réponse, même horodatage, aucun audit en double", async () => {
    const r = await demanderSuppressionCompte(residentId);
    expect(r.statut_compte).toBe("DESACTIVE");
    expect(r.desactive_le).toBe(premiereDate);
    expect(
      await admin.auditLog.count({ where: { action: "DEMANDE_SUPPRESSION_COMPTE", entiteId: residentId } })
    ).toBe(2);
  });

  it("le syndic peut ensuite anonymiser le compte (circuit CNDP existant)", async () => {
    const r = await anonymiserUtilisateur(
      { utilisateurId: syndicId, coproprieteId: coproAId, role: "SYNDIC" },
      residentId
    );
    expect(r.statut_compte).toBe("ANONYMISE");
    const u = await admin.utilisateur.findUnique({ where: { id: residentId } });
    expect(u!.nom).toBeNull();
    expect(u!.email).toBeNull();
    // Un compte anonymisé ne peut plus être « supprimé » : état terminal.
    await expect(demanderSuppressionCompte(residentId)).rejects.toBeInstanceOf(SuppressionImpossibleError);
  });

  it("compte sans aucun rôle : désactivé quand même", async () => {
    const r = await demanderSuppressionCompte(sansRoleId);
    expect(r.statut_compte).toBe("DESACTIVE");
    const u = await admin.utilisateur.findUnique({ where: { id: sansRoleId } });
    expect(u!.statutCompte).toBe("DESACTIVE");
    expect(u!.desactiveLe).not.toBeNull();
  });

  it("compte INVITE : transition interdite par la machine à états → refus explicite", async () => {
    await expect(demanderSuppressionCompte(inviteId)).rejects.toBeInstanceOf(SuppressionImpossibleError);
    const u = await admin.utilisateur.findUnique({ where: { id: inviteId } });
    expect(u!.statutCompte).toBe("INVITE");
  });
});
