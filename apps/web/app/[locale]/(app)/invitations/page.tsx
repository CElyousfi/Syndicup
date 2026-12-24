import type { Metadata } from "next";
import { getAppContext, exigerRole } from "../../../../lib/app-context";
import { apiFetch } from "../../../../lib/api/client";
import type { Invitation, Lot } from "../../../../lib/api/types";
import { getDict, isLocale, fill } from "../../../../lib/i18n";
import { formatDateCourte } from "../../../../lib/format";
import { PageHeader } from "../../../../components/page-header";
import { Badge } from "../../../../components/ui/badge";
import { Banner } from "../../../../components/ui/banner";
import { EmptyState } from "../../../../components/ui/empty-state";
import { Pagination } from "../../../../components/ui/pagination";
import { Table, TableCard, TD, TH, THead, TR } from "../../../../components/ui/table";
import { CopyButton } from "../../../../components/ui/copy";
import { IconCircle, CKey } from "../../../../components/ui/color-icons";
import { invitationVariant } from "../../../../lib/status";
import { CreerInvitationModal, RegenererModal } from "./invitation-modals";
import { ConfirmDelete } from "../../../../components/ui/confirm-delete";
import { annulerInvitation } from "./actions";
import { InvitationsMasseModal } from "../import/import-client";
import { LiveList } from "../../../../components/ui/live-list";
import { LoadError } from "../../../../components/ui/load-error";
import { failureOf } from "../../../../lib/api/unwrap";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDict(isLocale(locale) ? locale : "fr").nav.invitations };
}

export default async function InvitationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; nouvelle?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const ctx = await getAppContext(locale);
  exigerRole(ctx, ["SYNDIC", "SUPER_ADMIN"]);
  const { dict } = ctx;
  const inv = dict.invitations;

  const page = Math.max(1, Number(sp.page) || 1);
  const [invitationsRes, lotsRes] = await Promise.all([
    apiFetch<Invitation[]>("/invitations", { searchParams: { page, limit: 20 } }),
    apiFetch<Lot[]>("/lots", { searchParams: { limit: 100 } }),
  ]);
  const invitations = invitationsRes.ok ? invitationsRes.data : [];
  const lots = lotsRes.ok ? lotsRes.data : [];
  const lotParId = new Map(lots.map((l) => [l.id, l.numero]));
  // M24 — invitations pré-remplies par un import, jamais envoyées seules.
  const nonEnvoyees = invitations.filter((i) => i.statut === "EN_ATTENTE" && i.preRempliJson && !i.envoyeeLe).length;

  return (
    <div className="page-root">
      <PageHeader
        title={inv.titre}
        subtitle={inv.subtitle}
        actions={
          <>
          {nonEnvoyees > 0 ? <InvitationsMasseModal dict={dict} locale={ctx.locale} nb={nonEnvoyees} /> : null}
          <CreerInvitationModal
            dict={dict}
            locale={ctx.locale}
            lots={lots.map((l) => ({ id: l.id, numero: l.numero }))}
            ouvertInitialement={sp.nouvelle === "1"}
          />
          </>
        }
      />

      <Banner variant="info" className="mb-4">
        {inv.envoiManuel} {inv.usageUniqueAide}
      </Banner>

      {!invitationsRes.ok ? <LoadError error={failureOf(invitationsRes)} locale={ctx.locale} /> : invitations.length === 0 ? (
        <EmptyState
          title={inv.aucune}
          hint={inv.aucuneAide}
          illustration="empty-invitations"
          action={<CreerInvitationModal dict={dict} locale={ctx.locale} lots={lots.map((l) => ({ id: l.id, numero: l.numero }))} />}
          icon={
            <IconCircle tone="sand" size={64}>
              <CKey width={30} height={30} />
            </IconCircle>
          }
        />
      ) : (
        <>
          <TableCard>
            <Table>
              <THead>
                <TH>{inv.code}</TH>
                <TH>{inv.role}</TH>
                <TH>{inv.lot}</TH>
                <TH>{inv.canal}</TH>
                <TH>{dict.lots.statut}</TH>
                <TH>{inv.expiration}</TH>
                <TH align="end" />
              </THead>
              <LiveList as="tbody">
                {invitations.map((i) => (
                  <TR key={i.id}>
                    <TD>
                      <span className="inline-flex items-center gap-2.5">
                        <IconCircle tone="sand" size={40}>
                          <CKey width={20} height={20} />
                        </IconCircle>
                        <code className="rounded-lg bg-tile px-2.5 py-1 font-mono text-[14px] font-bold tracking-wider text-ink" dir="ltr">
                          {i.code}
                        </code>
                        {i.statut === "EN_ATTENTE" ? (
                          <CopyButton
                            value={i.code}
                            label={dict.common.copy}
                            copiedLabel={dict.common.copied}
                            className="h-7 px-2 text-[12px]"
                          />
                        ) : null}
                      </span>
                    </TD>
                    <TD>
                      <Badge variant="neutral">{dict.roles[i.roleCible]}</Badge>
                    </TD>
                    <TD className="text-body">
                      {i.lotId ? (lotParId.get(i.lotId) ?? "—") : dict.common.none}
                    </TD>
                    <TD className="text-[13px] text-body">{dict.enums.canal[i.canal]}</TD>
                    <TD>
                      <Badge variant={invitationVariant[i.statut]}>
                        {dict.enums.statutInvitation[i.statut]}
                      </Badge>
                    </TD>
                    <TD className="text-[13px] text-soft">
                      <span className="block whitespace-nowrap">{fill(inv.expire, { date: formatDateCourte(i.expireLe, ctx.locale) })}</span>
                      {i.statut === "EN_ATTENTE" ? (
                        <span className={`mt-0.5 block whitespace-nowrap text-[12px] ${i.ouverteLe ? "font-medium text-warn" : "text-faint"}`}>
                          {i.ouverteLe ? fill(inv.ouverteLe, { date: formatDateCourte(i.ouverteLe, ctx.locale) }) : inv.nonOuverte}
                        </span>
                      ) : null}
                    </TD>
                    <TD align="end">
                      <span className="inline-flex items-center gap-1">
                        {i.statut === "EXPIREE" || i.statut === "EN_ATTENTE" ? (
                          <RegenererModal dict={dict} locale={ctx.locale} invitationId={i.id} />
                        ) : null}
                        {i.statut === "EN_ATTENTE" ? (
                          <ConfirmDelete
                            dict={dict}
                            locale={ctx.locale}
                            action={annulerInvitation}
                            champs={{ invitation_id: i.id }}
                            nom={`${dict.roles[i.roleCible]} · ${i.code}`}
                            titre={dict.gestion.invitationAnnuler}
                            label={dict.gestion.invitationAnnuler}
                            aide={dict.gestion.invitationAnnulerAide}
                          />
                        ) : null}
                      </span>
                    </TD>
                  </TR>
                ))}
              </LiveList>
            </Table>
          </TableCard>
          {invitationsRes.ok ? (
            <Pagination
              meta={invitationsRes.meta}
              basePath={`/${ctx.locale}/invitations`}
              dict={dict}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
