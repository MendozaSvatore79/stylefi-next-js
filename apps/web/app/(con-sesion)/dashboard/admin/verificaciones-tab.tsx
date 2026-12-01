"use client";

import { ExternalLink, FileCheck2, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/estado-interfaz";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { abrirArchivoPrivado, urlArchivo } from "@/lib/api";

export type ProofReview = {
  result: string;
  reasons?: string[] | null;
  document_type?: string | null;
  issued_on?: string | null;
};

export type BranchVerification = {
  id: string;
  branch_name: string;
  city: string | null;
  state: string | null;
  address: string | null;
  image_url: string | null;
  ownership_proof_url: string | null;
  validation_status: "pending" | "approved" | "rejected";
  validation_notes: string | null;
  created_at: string;
  verified_at: string | null;
  business_name: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string;
  proof_review?: ProofReview | null;
};

type VerificacionesTabProps = {
  branches: BranchVerification[];
  query: string;
  onQueryChange: (value: string) => void;
  loadingId: string | null;
  idioma: "es" | "en";
  onRequestAction: (branch: BranchVerification, status: "approved" | "rejected") => void;
  onProofError: (message: string) => void;
};

function varianteRevision(resultado: string): "success" | "warning" | "secondary" {
  if (resultado === "coincide") return "success";
  if (resultado === "revisar") return "warning";
  return "secondary";
}

function etiquetaRevision(resultado: string, idioma: "es" | "en"): string {
  if (resultado === "coincide") return idioma === "en" ? "AI match" : "IA coincide";
  if (resultado === "revisar") return idioma === "en" ? "Needs review" : "Revisar IA";
  return idioma === "en" ? "Not reviewed" : "Sin revisión IA";
}

export default function VerificacionesTab({
  branches,
  query,
  onQueryChange,
  loadingId,
  idioma,
  onRequestAction,
  onProofError,
}: VerificacionesTabProps) {
  const en = idioma === "en";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{en ? "Branch verification" : "Verificación de sucursales"}</CardTitle>
        <CardDescription>
          {en
            ? "Review ownership evidence before approving public publication."
            : "Revisa evidencia de propiedad antes de aprobar publicación."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" strokeWidth={1.5} />
          <Input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={
              en
                ? "Search by branch, business, email or city"
                : "Buscar por sucursal, negocio, correo o ciudad"
            }
            className="pl-9"
          />
        </div>

        {branches.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title={en ? "No pending branches" : "Sin sucursales pendientes"}
            description={
              en
                ? "There are no pending branch verifications for the current filter."
                : "No hay sucursales pendientes para el filtro actual."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{en ? "Branch" : "Sucursal"}</TableHead>
                  <TableHead>{en ? "Business" : "Negocio"}</TableHead>
                  <TableHead>{en ? "Contact" : "Contacto"}</TableHead>
                  <TableHead>{en ? "Location" : "Ubicación"}</TableHead>
                  <TableHead>{en ? "Evidence" : "Evidencia"}</TableHead>
                  <TableHead className="text-right">{en ? "Actions" : "Acciones"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {branches.map((branch) => (
                  <TableRow key={branch.id}>
                    <TableCell className="font-medium text-zinc-900">{branch.branch_name}</TableCell>
                    <TableCell>
                      {branch.business_name ||
                        `${branch.first_name ?? ""} ${branch.last_name ?? ""}`.trim() ||
                        (en ? "Business" : "Negocio")}
                    </TableCell>
                    <TableCell className="text-zinc-600">{branch.email}</TableCell>
                    <TableCell className="text-zinc-600">
                      {[branch.city, branch.state].filter(Boolean).join(", ") || (en ? "No location" : "Sin ubicación")}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        {branch.image_url ? (
                          <a
                            href={urlArchivo(branch.image_url)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309] hover:underline"
                          >
                            {en ? "Photo" : "Imagen"}
                            <ExternalLink className="size-3" strokeWidth={1.5} />
                          </a>
                        ) : null}
                        {branch.ownership_proof_url ? (
                          <button
                            type="button"
                            onClick={() => {
                              const url = branch.ownership_proof_url;
                              if (url) {
                                void abrirArchivoPrivado(url).catch((err: unknown) =>
                                  onProofError(
                                    err instanceof Error
                                      ? err.message
                                      : en
                                        ? "Could not open ownership proof."
                                        : "No se pudo abrir el comprobante.",
                                  ),
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-800 hover:underline"
                          >
                            {en ? "Proof" : "Comprobante"}
                            <ExternalLink className="size-3" strokeWidth={1.5} />
                          </button>
                        ) : (
                          <Badge variant="danger">{en ? "No proof" : "Sin comprobante"}</Badge>
                        )}
                        {branch.proof_review ? (
                          <Badge variant={varianteRevision(branch.proof_review.result)}>
                            {etiquetaRevision(branch.proof_review.result, idioma)}
                          </Badge>
                        ) : null}
                      </div>
                      {branch.proof_review?.reasons && branch.proof_review.reasons.length > 0 ? (
                        <p className="mt-1 max-w-xs text-xs text-zinc-500">
                          {branch.proof_review.reasons.slice(0, 2).join(" · ")}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          onClick={() => onRequestAction(branch, "approved")}
                          disabled={loadingId === branch.id}
                        >
                          {en ? "Approve" : "Aprobar"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => onRequestAction(branch, "rejected")}
                          disabled={loadingId === branch.id}
                        >
                          {en ? "Reject" : "Rechazar"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
