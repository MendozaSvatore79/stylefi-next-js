"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LifeBuoy, RotateCcw, Send } from "lucide-react";

import Campo from "@/components/campo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, SkeletonBlock, StatCard } from "@/components/ui/estado-interfaz";
import { useToast } from "@/components/toast";
import { api, urlArchivo } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";

type SupportTicket = {
  id: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  source_route: string | null;
  subject: string;
  status: string;
  escalated_to_admin: boolean;
  escalation_reason: string | null;
  oracle_summary: string | null;
  oracle_confidence: string | number | null;
  assigned_admin_email: string | null;
  last_message_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  message_count?: number;
  last_message_created_at?: string | null;
};

type SupportAttachment = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: "image" | "video";
  url: string;
};

type SupportMessage = {
  id: string;
  sender_role: "user" | "oracle" | "admin" | "system";
  sender_name: string | null;
  message: string;
  attachments?: SupportAttachment[];
  created_at: string;
};

const STATUS_LABELS: Record<string, { es: string; en: string }> = {
  open: { es: "Abierto", en: "Open" },
  waiting_admin: { es: "Esperando admin", en: "Waiting admin" },
  in_progress: { es: "En seguimiento", en: "In progress" },
  escalated: { es: "Escalado", en: "Escalated" },
  resolved: { es: "Resuelto", en: "Resolved" },
  closed: { es: "Cerrado", en: "Closed" },
};

async function leerErrorDeSoporte(response: Response, respaldo: string): Promise<string> {
  try {
    const cuerpo = (await response.json()) as { error?: unknown; message?: unknown };
    if (typeof cuerpo.error === "string" && cuerpo.error.trim()) return cuerpo.error.trim();
    if (typeof cuerpo.message === "string" && cuerpo.message.trim()) return cuerpo.message.trim();
  } catch {
    // Usa respaldo
  }
  return `${respaldo} (error ${response.status}).`;
}

export default function AdminSupportPage() {
  const { showToast } = useToast();
  const { language } = useLanguage();
  const en = language === "en";

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const selectedTicketIdRef = useRef<string | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [filter, setFilter] = useState("escalated");
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  const selectTicket = useCallback((id: string | null) => {
    selectedTicketIdRef.current = id;
    setSelectedTicketId(id);
  }, []);

  // No depende de selectedTicketId: hacer clic en un ticket ya no vuelve a descargar toda la lista
  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api(`/api/admin/support-tickets?status=${encodeURIComponent(filter)}`, { cache: "no-store" });
      if (!response.ok) {
        const message = await leerErrorDeSoporte(
          response,
          en ? "Could not load support tickets" : "No se pudieron cargar los tickets de soporte",
        );
        showToast({ type: "error", title: en ? "Error loading tickets" : "Error al cargar tickets", message });
        return;
      }

      const payload = (await response.json()) as { tickets?: SupportTicket[] };
      const list = payload.tickets ?? [];
      setTickets(list);
      if (!selectedTicketIdRef.current && list.length > 0) {
        selectTicket(list[0].id);
      }
    } catch {
      showToast({
        type: "error",
        title: en ? "Connection error" : "Error de conexión",
        message: en ? "Could not reach server to load tickets." : "No se pudo contactar al servidor al cargar los tickets.",
      });
    } finally {
      setLoading(false);
    }
  }, [en, filter, selectTicket, showToast]);

  const pedidoDeTicketRef = useRef(0);
  const loadTicket = useCallback(
    async (ticketId: string) => {
      const pedido = ++pedidoDeTicketRef.current;
      try {
        const response = await api(`/api/admin/support-tickets?ticketId=${encodeURIComponent(ticketId)}`, { cache: "no-store" });
        if (pedido !== pedidoDeTicketRef.current) return;
        if (!response.ok) {
          const message = await leerErrorDeSoporte(
            response,
            en ? "Could not load ticket details" : "No se pudo cargar el detalle del ticket",
          );
          showToast({ type: "error", title: en ? "Error opening ticket" : "Error al abrir ticket", message });
          return;
        }

        const payload = (await response.json()) as { ticket?: SupportTicket; messages?: SupportMessage[] };
        if (pedido !== pedidoDeTicketRef.current) {
          return;
        }
        setSelectedTicket(payload.ticket ?? null);
        setMessages(payload.messages ?? []);
        setReply("");
      } catch {
        showToast({
          type: "error",
          title: en ? "Connection error" : "Error de conexión",
          message: en ? "Could not load ticket details." : "No se pudo cargar el detalle del ticket.",
        });
      }
    },
    [en, showToast],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await api(`/api/admin/support-tickets?status=${encodeURIComponent(filter)}`, { cache: "no-store" });
        if (!active) return;
        if (!response.ok) {
          const message = await leerErrorDeSoporte(
            response,
            en ? "Could not load support tickets" : "No se pudieron cargar los tickets de soporte",
          );
          showToast({ type: "error", title: en ? "Error loading tickets" : "Error al cargar tickets", message });
          return;
        }
        const payload = (await response.json()) as { tickets?: SupportTicket[] };
        const list = payload.tickets ?? [];
        setTickets(list);
        if (!selectedTicketIdRef.current && list.length > 0) {
          selectTicket(list[0].id);
        }
      } catch {
        if (active) {
          showToast({
            type: "error",
            title: en ? "Connection error" : "Error de conexión",
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [en, filter, selectTicket, showToast]);

  useEffect(() => {
    if (!selectedTicketId) return;
    let active = true;
    const pedido = ++pedidoDeTicketRef.current;
    void (async () => {
      try {
        const response = await api(`/api/admin/support-tickets?ticketId=${encodeURIComponent(selectedTicketId)}`, { cache: "no-store" });
        if (!active || pedido !== pedidoDeTicketRef.current) return;
        if (!response.ok) return;
        const payload = (await response.json()) as { ticket?: SupportTicket; messages?: SupportMessage[] };
        if (!active || pedido !== pedidoDeTicketRef.current) return;
        setSelectedTicket(payload.ticket ?? null);
        setMessages(payload.messages ?? []);
        setReply("");
      } catch {
        // Error manejado silenciosamente en carga inicial
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedTicketId]);

  const ticketStats = useMemo(
    () => ({
      escalated: tickets.filter((ticket) => ticket.status === "escalated").length,
      inProgress: tickets.filter((ticket) => ticket.status === "in_progress").length,
      resolved: tickets.filter((ticket) => ticket.status === "resolved").length,
    }),
    [tickets],
  );

  const sendReply = async (action: "reply" | "resolve" | "reopen") => {
    if (!selectedTicket) return;

    if (action === "reply" && !reply.trim()) {
      showToast({
        type: "error",
        title: en ? "Empty reply" : "Respuesta vacía",
        message: en ? "Write a reply before sending." : "Escribe una respuesta antes de enviar.",
      });
      return;
    }

    setSending(true);
    try {
      const response = await api("/api/admin/support-tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: selectedTicket.id,
          action,
          message: action === "reply" ? reply : undefined,
        }),
      });

      if (!response.ok) {
        const message = await leerErrorDeSoporte(
          response,
          en ? "Could not update support ticket" : "No se pudo actualizar el ticket de soporte",
        );
        showToast({ type: "error", title: en ? "Support error" : "Error en soporte", message });
        return;
      }

      showToast({
        type: "success",
        title:
          action === "resolve"
            ? en
              ? "Ticket resolved"
              : "Ticket resuelto"
            : action === "reopen"
              ? en
                ? "Ticket reopened"
                : "Ticket reabierto"
              : en
                ? "Reply sent"
                : "Respuesta enviada",
      });
      await loadTickets();
      await loadTicket(selectedTicket.id);
    } catch {
      showToast({
        type: "error",
        title: en ? "Connection error" : "Error de conexión",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta={en ? "Support" : "Soporte"}
        title={en ? "AURA support inbox" : "Bandeja de soporte AURA"}
        description={
          en
            ? "Escalated conversations from AURA with full history and agent replies."
            : "Conversaciones escaladas desde AURA con historial completo y seguimiento administrativo."
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={en ? "Escalated" : "Escalados"} value={ticketStats.escalated} accent={ticketStats.escalated > 0} loading={loading} />
        <StatCard label={en ? "In progress" : "En seguimiento"} value={ticketStats.inProgress} loading={loading} />
        <StatCard label={en ? "Resolved" : "Resueltos"} value={ticketStats.resolved} loading={loading} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <Card className="min-h-120">
          <CardHeader>
            <CardTitle>{en ? "Tickets" : "Tickets"}</CardTitle>
            <CardDescription>{en ? "Filter and open an escalated thread." : "Filtra y abre la conversación."}</CardDescription>
            <select
              value={filter}
              onChange={(event) => {
                setLoading(true);
                setFilter(event.target.value);
              }}
              aria-label={en ? "Filter tickets by status" : "Filtrar tickets por estado"}
              className="mt-2 h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-zinc-900"
            >
              <option value="escalated">{en ? "Escalated" : "Escalados"}</option>
              <option value="open">{en ? "Open" : "Abiertos"}</option>
              <option value="waiting_admin">{en ? "Waiting admin" : "Esperando admin"}</option>
              <option value="in_progress">{en ? "In progress" : "En seguimiento"}</option>
              <option value="resolved">{en ? "Resolved" : "Resueltos"}</option>
              <option value="closed">{en ? "Closed" : "Cerrados"}</option>
              <option value="all">{en ? "All" : "Todos"}</option>
            </select>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {loading ? (
              <div className="space-y-2.5">
                <SkeletonBlock className="h-20 w-full" />
                <SkeletonBlock className="h-20 w-full" />
              </div>
            ) : tickets.length === 0 ? (
              <EmptyState icon={LifeBuoy} title={en ? "No tickets for this filter" : "Sin tickets para este filtro"} />
            ) : (
              tickets.map((ticket) => {
                const selected = selectedTicketId === ticket.id;
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => selectTicket(ticket.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors duration-150 ${
                      selected
                        ? "border-zinc-900 bg-zinc-900/[0.03] ring-1 ring-zinc-900"
                        : "border-zinc-200/80 bg-white hover:border-zinc-300 hover:bg-zinc-50/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-zinc-900">{ticket.contact_name}</p>
                      <Badge variant={ticket.status === "escalated" ? "accent" : "secondary"}>
                        {STATUS_LABELS[ticket.status]?.[language] ?? ticket.status}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-xs text-zinc-600">{ticket.subject}</p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">{ticket.contact_email}</p>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="min-h-120">
          <CardHeader>
            <CardTitle>{en ? "Ticket details" : "Detalle del ticket"}</CardTitle>
            <CardDescription>
              {selectedTicket
                ? `${selectedTicket.contact_name} · ${selectedTicket.subject}`
                : en
                  ? "Select a ticket to view the conversation."
                  : "Selecciona un ticket para ver la conversación."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedTicket ? (
              <>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-xs">
                    <p className="font-medium text-zinc-500">{en ? "Contact" : "Contacto"}</p>
                    <p className="mt-1 text-sm font-medium text-zinc-900">{selectedTicket.contact_name}</p>
                    <p className="mt-0.5 text-zinc-600">{selectedTicket.contact_email}</p>
                    <p className="mt-0.5 font-mono text-zinc-500">{selectedTicket.contact_phone || (en ? "No phone" : "Sin teléfono")}</p>
                  </div>
                  <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-xs">
                    <p className="font-medium text-zinc-500">{en ? "AURA summary" : "Resumen AURA"}</p>
                    <p className="mt-1 text-sm font-medium text-zinc-900">
                      {selectedTicket.oracle_summary || (en ? "No summary" : "Sin resumen")}
                    </p>
                    <p className="mt-0.5 font-mono text-zinc-500">
                      {en ? "Confidence:" : "Confianza:"} {selectedTicket.oracle_confidence ?? "n/a"}
                    </p>
                    <p className="mt-0.5 font-mono text-zinc-500">
                      {en ? "Route:" : "Ruta:"} {selectedTicket.source_route || "n/a"}
                    </p>
                  </div>
                </div>

                <div className="max-h-80 space-y-2.5 overflow-y-auto rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`rounded-xl px-3.5 py-2.5 text-xs leading-5 ${
                        message.sender_role === "admin"
                          ? "border border-amber-200 bg-amber-50/70 text-amber-950"
                          : message.sender_role === "oracle"
                            ? "border border-zinc-200/80 bg-white text-zinc-800"
                            : "bg-zinc-900 text-white"
                      }`}
                    >
                      <p className="mb-1 font-mono text-[10px] opacity-70">
                        {message.sender_role === "oracle"
                          ? "AURA"
                          : message.sender_role === "admin"
                            ? en
                              ? "Agent"
                              : "Agente"
                            : message.sender_role === "system"
                              ? en
                                ? "System"
                                : "Sistema"
                              : en
                                ? "User"
                                : "Usuario"}
                      </p>
                      <p className="whitespace-pre-wrap">{message.message}</p>
                      {message.attachments && message.attachments.length > 0 ? (
                        <div className="mt-2 space-y-2">
                          {message.attachments.map((att) => {
                            const mediaUrl = urlArchivo(att.url);
                            return (
                              <div
                                key={att.id}
                                className={`overflow-hidden rounded-lg border ${
                                  message.sender_role === "user"
                                    ? "border-white/15 bg-black/25"
                                    : "border-zinc-200 bg-white"
                                }`}
                              >
                                {att.kind === "image" ? (
                                  <a href={mediaUrl} target="_blank" rel="noreferrer" className="block">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={mediaUrl}
                                      alt={att.name}
                                      className="max-h-60 w-full object-contain"
                                    />
                                  </a>
                                ) : (
                                  <video
                                    src={mediaUrl}
                                    controls
                                    preload="metadata"
                                    className="max-h-64 w-full bg-black"
                                  />
                                )}
                                <p className="truncate px-2 py-1 text-[10px] opacity-75">
                                  {att.name} ({(att.sizeBytes / (1024 * 1024)).toFixed(1)} MB)
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  <Campo etiqueta={en ? "Reply to user" : "Responder al usuario"}>
                    <textarea
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      placeholder={en ? "Write your reply..." : "Escribe tu respuesta..."}
                      className="min-h-24 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
                    />
                  </Campo>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button disabled={sending} onClick={() => void sendReply("reply")}>
                      <Send className="size-3.5" strokeWidth={1.5} />
                      {en ? "Send reply" : "Enviar respuesta"}
                    </Button>
                    {selectedTicket.status === "resolved" || selectedTicket.status === "closed" ? (
                      <Button variant="outline" disabled={sending} onClick={() => void sendReply("reopen")}>
                        <RotateCcw className="size-3.5" strokeWidth={1.5} />
                        {en ? "Reopen ticket" : "Reabrir ticket"}
                      </Button>
                    ) : (
                      <Button variant="secondary" disabled={sending} onClick={() => void sendReply("resolve")}>
                        {en ? "Mark resolved" : "Marcar resuelto"}
                      </Button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <EmptyState icon={LifeBuoy} title={en ? "No ticket selected" : "Ningún ticket seleccionado"} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
