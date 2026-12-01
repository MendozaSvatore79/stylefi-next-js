"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { usePathname } from "next/navigation";
import { MessageSquare, Send, X } from "lucide-react";

import { useToast } from "@/components/toast";
import { api } from "@/lib/api";
import { intervaloDeConsulta } from "@/lib/consulta-ticket";
import { useLanguage } from "@/lib/language-context";
import { useSesion } from "@/lib/sesion-contexto";

type OracleMessage = {
  id: string;
  ticketId: string;
  role: "user" | "oracle" | "admin" | "system";
  name: string | null;
  message: string;
  createdAt: string;
};

type OracleResponse = {
  ticket: {
    id: string;
    status: string;
    contact_name: string;
    contact_email: string;
    subject: string;
  };
  messages: OracleMessage[];
  oracleReply?: string;
  needsEscalation?: boolean;
  accessKey?: string;
  error?: string;
};

function routeAllowed(pathname: string) {
  return pathname === "/" || pathname.startsWith("/dashboard/cliente") || pathname.startsWith("/dashboard/negocio");
}

const supportTicketStorageKey = "stylehub-support-ticket-id";
const supportTicketKeyStorageKey = "stylehub-support-ticket-key";

function ticketHeaders(extra: Record<string, string> = {}): Record<string, string> {
  if (typeof window === "undefined") return extra;
  const key = window.localStorage.getItem(supportTicketKeyStorageKey)?.trim();
  return key ? { ...extra, "X-Ticket-Key": key } : extra;
}

function getLastSeenKey(ticketId: string) {
  return `stylehub-support-last-seen-${ticketId}`;
}

function getUnreadSupportMessages(messages: OracleMessage[], lastSeenAt: string | null) {
  if (!lastSeenAt) {
    return messages.filter((message) => message.role === "admin" || message.role === "system");
  }

  const lastSeenTime = new Date(lastSeenAt).getTime();
  if (Number.isNaN(lastSeenTime)) {
    return messages.filter((message) => message.role === "admin" || message.role === "system");
  }

  return messages.filter((message) => {
    if (message.role !== "admin" && message.role !== "system") return false;
    return new Date(message.createdAt).getTime() > lastSeenTime;
  });
}

function leerTicketGuardado() {
  return window.localStorage.getItem(supportTicketStorageKey)?.trim() || null;
}

function leerLlaveGuardada() {
  return window.localStorage.getItem(supportTicketKeyStorageKey)?.trim() || null;
}

function suscribirAlmacen(avisar: () => void) {
  window.addEventListener("storage", avisar);
  return () => window.removeEventListener("storage", avisar);
}

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900";

export default function OracleSupportWidget() {
  const pathname = usePathname();
  const { data: session, status } = useSesion();
  const { language } = useLanguage();
  const en = language === "en";
  const { showToast } = useToast();

  const [open, setOpen] = useState(false);
  const ticketGuardado = useSyncExternalStore(suscribirAlmacen, leerTicketGuardado, () => null);
  const llaveGuardada = useSyncExternalStore(suscribirAlmacen, leerLlaveGuardada, () => null);
  const [ticketElegido, setTicketId] = useState<string | null | undefined>(undefined);
  const [messages, setMessages] = useState<OracleMessage[]>([]);
  const [input, setInput] = useState("");
  const subject = "Soporte AURA";
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [showComposer, setShowComposer] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [ticketStatus, setTicketStatus] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const previousUnreadCountRef = useRef(0);
  const initialSyncDoneRef = useRef(false);
  const lastRenderedMessageIdRef = useRef<string | null>(null);

  const isAllowed = routeAllowed(pathname);
  if (!isAllowed && open) {
    setOpen(false);
  }
  const panelOpen = isAllowed && open;
  const isAuthenticated = status === "authenticated";
  const ticketDeUnaCuenta = status === "unauthenticated" && ticketElegido === undefined && ticketGuardado !== null && !llaveGuardada;
  const ticketId = ticketElegido === undefined ? (ticketDeUnaCuenta ? null : ticketGuardado) : ticketElegido;
  const displayName = session?.user?.name || session?.user?.email || (en ? "User" : "Usuario");
  const displayEmail = session?.user?.email || "";

  useEffect(() => {
    previousUnreadCountRef.current = 0;
    initialSyncDoneRef.current = false;
    lastRenderedMessageIdRef.current = null;
  }, [ticketId]);

  useEffect(() => {
    if (!panelOpen || !ticketId || typeof window === "undefined") return;
    const lastMessageAt = messages[messages.length - 1]?.createdAt ?? null;
    if (!lastMessageAt) return;
    window.localStorage.setItem(getLastSeenKey(ticketId), lastMessageAt);
  }, [messages, panelOpen, ticketId]);

  const forgetStoredTicket = useCallback((staleTicketId: string) => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(supportTicketStorageKey);
      window.localStorage.removeItem(supportTicketKeyStorageKey);
      window.localStorage.removeItem(getLastSeenKey(staleTicketId));
    }
    setTicketId(null);
    setMessages([]);
    setTicketStatus(null);
    setUnreadCount(0);
  }, []);

  const refreshTicket = useCallback(async (nextTicketId: string) => {
    try {
      const response = await api(`/api/support/oracle?ticketId=${encodeURIComponent(nextTicketId)}`, {
        cache: "no-store",
        headers: ticketHeaders(),
      });
      if (response.status === 404) {
        forgetStoredTicket(nextTicketId);
        return;
      }
      if (!response.ok) return;

      const payload = (await response.json()) as OracleResponse;
      const nextMessages = payload.messages ?? [];
      setMessages(nextMessages);
      setTicketStatus(payload.ticket?.status ?? null);
      const newestMessageId = nextMessages.at(-1)?.id ?? null;
      setLastSyncedAt(new Date());

      if (typeof window !== "undefined") {
        const lastSeenAt = window.localStorage.getItem(getLastSeenKey(nextTicketId))?.trim() || null;
        const unreadMessages = getUnreadSupportMessages(nextMessages, lastSeenAt);
        const nextUnreadCount = open ? 0 : unreadMessages.length;

        if (!open && initialSyncDoneRef.current && nextUnreadCount > previousUnreadCountRef.current && nextUnreadCount > 0) {
          const AudioContextClass =
            window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AudioContextClass) {
            try {
              const audioContext = new AudioContextClass();
              const oscillator = audioContext.createOscillator();
              const gainNode = audioContext.createGain();
              oscillator.type = "sine";
              oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
              oscillator.frequency.exponentialRampToValueAtTime(660, audioContext.currentTime + 0.16);
              gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime);
              gainNode.gain.exponentialRampToValueAtTime(0.08, audioContext.currentTime + 0.02);
              gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.22);
              oscillator.connect(gainNode);
              gainNode.connect(audioContext.destination);
              oscillator.start();
              oscillator.stop(audioContext.currentTime + 0.24);
              oscillator.onended = () => {
                void audioContext.close();
              };
            } catch {
              // Ignora fallos de audio
            }
          }
        }

        setUnreadCount(nextUnreadCount);
        previousUnreadCountRef.current = nextUnreadCount;
        initialSyncDoneRef.current = true;
        lastRenderedMessageIdRef.current = newestMessageId;
      }
    } catch {
      // Mantiene el último estado conocido
    }
  }, [forgetStoredTicket, open]);

  useEffect(() => {
    if (!ticketId) return;

    void refreshTicket(ticketId);
    const intervalo = intervaloDeConsulta(ticketStatus, open);
    if (intervalo === null) {
      return;
    }

    const handleFocus = () => {
      void refreshTicket(ticketId);
    };

    window.addEventListener("focus", handleFocus);

    const intervalId = window.setInterval(() => {
      void refreshTicket(ticketId);
    }, intervalo);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [open, refreshTicket, ticketId, ticketStatus]);

  const canSend = useMemo(() => {
    if (!input.trim() || sending) return false;
    if (isAuthenticated) return true;
    return Boolean(contactName.trim() && contactEmail.trim());
  }, [contactEmail, contactName, input, isAuthenticated, sending]);

  useEffect(() => {
    if (!panelOpen) return;
    const latestMessageId = messages.at(-1)?.id ?? null;
    if (!latestMessageId || latestMessageId === lastRenderedMessageIdRef.current) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    lastRenderedMessageIdRef.current = latestMessageId;
  }, [messages, panelOpen]);

  const syncLabel = lastSyncedAt
    ? en
      ? "Synced"
      : "En línea"
    : ticketId
      ? en
        ? "Syncing"
        : "Sincronizando"
      : en
        ? "Ready"
        : "Disponible";

  const sendMessage = async () => {
    if (!canSend) {
      showToast({
        type: "error",
        title: en ? "Missing information" : "Faltan datos",
        message: isAuthenticated
          ? en
            ? "Write your question to continue."
            : "Escribe tu consulta para continuar."
          : en
            ? "Enter your name and email before sending."
            : "Completa tu nombre y correo antes de enviar.",
      });
      return;
    }

    setSending(true);
    try {
      const response = await api("/api/support/oracle", {
        method: "POST",
        headers: ticketHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          ticketId,
          message: input,
          subject,
          contactName: isAuthenticated ? undefined : contactName,
          contactEmail: isAuthenticated ? undefined : contactEmail,
          contactPhone: isAuthenticated ? undefined : contactPhone || null,
          sourceRoute: pathname,
        }),
      });

      const payload = (await response.json()) as OracleResponse;
      if (!response.ok) throw new Error(payload.error ?? (en ? "Could not send message." : "No se pudo enviar tu mensaje."));

      setTicketId(payload.ticket.id);
      setTicketStatus(payload.ticket.status ?? null);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(supportTicketStorageKey, payload.ticket.id);
        if (payload.accessKey) {
          window.localStorage.setItem(supportTicketKeyStorageKey, payload.accessKey);
        }
        window.localStorage.setItem(
          getLastSeenKey(payload.ticket.id),
          payload.messages?.at(-1)?.createdAt ?? new Date().toISOString(),
        );
      }
      setMessages(payload.messages ?? []);
      setUnreadCount(0);
      previousUnreadCountRef.current = 0;
      initialSyncDoneRef.current = true;
      lastRenderedMessageIdRef.current = payload.messages?.at(-1)?.id ?? null;
      setLastSyncedAt(new Date());
      setInput("");
      setShowComposer(false);

      if (payload.needsEscalation) {
        showToast({
          type: "info",
          title: en ? "Ticket escalated" : "Ticket escalado",
          message: en
            ? "A support agent will review your conversation."
            : "Un agente del equipo revisará tu conversación.",
        });
      } else {
        showToast({
          type: "success",
          title: en ? "AURA replied" : "Respuesta de AURA",
          message: en ? "Your message has been logged." : "Tu consulta quedó registrada.",
        });
      }
    } catch (error) {
      showToast({
        type: "error",
        title: en ? "AURA could not reply" : "AURA no pudo responder",
        message: error instanceof Error ? error.message : en ? "Try again." : "Intenta nuevamente.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void sendMessage();
  };

  const openNewTicket = () => {
    if (typeof window !== "undefined" && ticketId) {
      window.localStorage.removeItem(supportTicketStorageKey);
      window.localStorage.removeItem(supportTicketKeyStorageKey);
      window.localStorage.removeItem(getLastSeenKey(ticketId));
    }
    setTicketId(null);
    setMessages([]);
    setInput("");
    setShowComposer(true);
    setTicketStatus(null);
    setUnreadCount(0);
    previousUnreadCountRef.current = 0;
    initialSyncDoneRef.current = false;
    lastRenderedMessageIdRef.current = null;
  };

  const statusBadge = useMemo(() => {
    if (ticketStatus === "resolved") {
      return { label: en ? "Resolved" : "Resuelto", tone: "border-emerald-200 bg-emerald-50 text-emerald-800" };
    }
    if (ticketStatus === "closed") {
      return { label: en ? "Closed" : "Cerrado", tone: "border-zinc-200 bg-zinc-100 text-zinc-700" };
    }
    return null;
  }, [en, ticketStatus]);

  const toggleWidget = () => {
    setOpen((current) => {
      const nextOpen = !current;
      if (nextOpen && ticketId) void refreshTicket(ticketId);
      return nextOpen;
    });
  };

  if (!isAllowed) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {panelOpen ? (
        <div className="enter-soft mb-3 flex h-[72vh] max-h-144 w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_12px_32px_rgba(24,24,27,0.14)] sm:h-132 sm:w-96">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="size-4 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
              <div>
                <p className="text-sm font-medium leading-tight">AURA</p>
                <p className="text-[11px] text-zinc-400">{en ? "Support assistant" : "Asistente de soporte"}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={en ? "Close support" : "Cerrar soporte"}
              className="inline-flex size-8 items-center justify-center rounded-lg text-zinc-300 transition-colors duration-150 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
            {!isAuthenticated ? (
              <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-sm">
                <div>
                  <p className="text-xs font-medium text-zinc-900">{en ? "Before we start" : "Antes de empezar"}</p>
                  <p className="mt-0.5 text-xs leading-5 text-zinc-500">
                    {en
                      ? "Share your name and email so we can follow up on your ticket."
                      : "Comparte tu nombre y correo para dar seguimiento a tu ticket."}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-zinc-600">{en ? "Name" : "Nombre"}</span>
                    <input
                      type="text"
                      value={contactName}
                      onChange={(event) => setContactName(event.target.value)}
                      placeholder={en ? "Your name" : "Tu nombre"}
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-zinc-600">{en ? "Email" : "Correo"}</span>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(event) => setContactEmail(event.target.value)}
                      placeholder="correo@ejemplo.com"
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-zinc-600">
                      {en ? "Phone (optional)" : "Teléfono (opcional)"}
                    </span>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(event) => setContactPhone(event.target.value)}
                      placeholder="55 1234 5678"
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2.5 text-xs">
                <p className="font-medium text-zinc-900">{displayName}</p>
                <p className="text-zinc-500">{displayEmail}</p>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-3.5 text-xs leading-5 text-zinc-600">
                {en
                  ? "Describe your issue. AURA will help first and escalate to our team if needed."
                  : "Describe tu duda o problema. AURA intentará resolverlo primero y lo escalará al equipo si es necesario."}
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-5 ${
                    message.role === "user"
                      ? "ml-auto bg-zinc-900 text-white"
                      : message.role === "admin"
                        ? "border border-amber-200 bg-amber-50/70 text-amber-950"
                        : "border border-zinc-200/80 bg-zinc-50 text-zinc-800"
                  }`}
                >
                  <p className="mb-1 font-mono text-[10px] opacity-70">
                    {message.role === "oracle"
                      ? "AURA"
                      : message.role === "admin"
                        ? en
                          ? "Agent"
                          : "Agente"
                        : message.role === "user"
                          ? en
                            ? "You"
                            : "Tú"
                          : en
                            ? "System"
                            : "Sistema"}
                  </p>
                  <p className="whitespace-pre-wrap">{message.message}</p>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-zinc-200/80 bg-zinc-50/80 p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                <span className="size-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                {syncLabel}
              </span>
              {statusBadge ? (
                <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${statusBadge.tone}`}>
                  {statusBadge.label}
                </span>
              ) : null}
              {ticketId ? <span className="ml-auto font-mono text-[11px] text-zinc-400">#{ticketId.slice(0, 8)}</span> : null}
            </div>

            {ticketStatus === "closed" ? (
              <div className="space-y-2.5">
                <p className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600">
                  {en ? "This ticket is closed. Open a new one if you need more help." : "Este ticket está cerrado. Abre uno nuevo si necesitas ayuda adicional."}
                </p>
                <button
                  type="button"
                  onClick={openNewTicket}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
                >
                  {en ? "Start new ticket" : "Abrir nuevo ticket"}
                </button>
              </div>
            ) : !showComposer ? (
              <div className="space-y-2.5">
                <p className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600">
                  {en ? "Message sent. Open the composer again to add details." : "Mensaje enviado. Abre el editor si deseas agregar más detalles."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowComposer(true);
                    setInput("");
                  }}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
                >
                  {en ? "Write another message" : "Escribir otro mensaje"}
                </button>
              </div>
            ) : (
              <>
                <textarea
                  maxLength={2000}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder={en ? "Describe your question..." : "Describe tu consulta..."}
                  rows={2}
                  disabled={ticketStatus === "closed"}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 disabled:bg-zinc-100"
                />
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-500">
                    {en ? "Enter to send" : "Enter para enviar"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void sendMessage()}
                    disabled={!canSend || ticketStatus === "closed"}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                    {sending ? (en ? "Sending..." : "Enviando...") : ticketId ? (en ? "Send" : "Enviar") : en ? "Ask" : "Consultar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={toggleWidget}
        className="relative inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-4 text-sm font-medium text-white shadow-[0_8px_24px_rgba(24,24,27,0.16)] transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98]"
      >
        {unreadCount > 0 && !panelOpen ? (
          <span className="absolute -right-1.5 -top-1.5 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[#b45309] px-1.5 font-mono text-[10px] font-medium text-white tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
        <MessageSquare className="size-4 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
        <span>AURA</span>
      </button>
    </div>
  );
}
