"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { usePathname } from "next/navigation";
import { Check, ChevronRight, Film, Image as ImageIcon, Loader2, MessageSquare, Paperclip, RotateCcw, Send, X } from "lucide-react";

import { useToast } from "@/components/toast";
import { api, urlArchivo, urlDelBackend } from "@/lib/api";
import { intervaloDeConsulta } from "@/lib/consulta-ticket";
import { useLanguage } from "@/lib/language-context";
import { useSesion } from "@/lib/sesion-contexto";

type OracleAttachment = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: "image" | "video";
  url: string;
};

type OracleUiOption = {
  label: string;
  description?: string;
  value: string;
};

type OracleUiBlock = {
  type: "cards" | "dropdown" | "slots" | "confirm";
  title?: string;
  placeholder?: string;
  options?: OracleUiOption[];
  summary?: Array<{ label: string; value: string }>;
};

type OracleMessage = {
  id: string;
  ticketId: string;
  role: "user" | "oracle" | "admin" | "system";
  name: string | null;
  message: string;
  attachments?: OracleAttachment[];
  ui?: OracleUiBlock;
  createdAt: string;
};

type OracleResponse = {
  ticket: {
    id: string;
    status: string;
    contact_name: string;
    contact_email: string;
    subject: string;
    escalated_to_admin?: boolean;
  };
  messages: OracleMessage[];
  oracleReply?: string;
  needsEscalation?: boolean;
  accessKey?: string;
  error?: string;
};

// Igual que el backend (MAX_ADJUNTO_BYTES); nginx en producción acepta hasta 26 MB en esta ruta
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const MAX_ATTACHMENTS_PER_MESSAGE = 3;
const ACCEPTED_TYPES = "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime";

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

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

type ClerkGlobal = { session?: { getToken: () => Promise<string | null> } | null };

/**
 * Sube un adjunto. Con sesión basta el token; sin cuenta, el backend exige el ticket propio (`ticketId` y su código
 * en X-Ticket-Key), así que un visitante solo adjunta después de su primer mensaje.
 */
async function uploadSupportAttachment(
  file: File,
  onProgress: (percent: number) => void,
  ticketId: string | null,
): Promise<OracleAttachment> {
  const base = urlDelBackend();
  const ruta = base ? `${base}/support/oracle/attachments` : "/api/support/oracle/attachments";
  const endpoint = ticketId ? `${ruta}?ticketId=${encodeURIComponent(ticketId)}` : ruta;
  const clerk = (globalThis as { Clerk?: ClerkGlobal }).Clerk;
  const token = (await clerk?.session?.getToken()) ?? null;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }
    for (const [nombre, valor] of Object.entries(ticketHeaders())) {
      xhr.setRequestHeader(nombre, valor);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText || "{}") as {
          attachment?: OracleAttachment;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && body.attachment) {
          onProgress(100);
          resolve(body.attachment);
          return;
        }
        reject(new Error(body.error || "No se pudo subir el archivo."));
      } catch {
        reject(new Error("No se pudo subir el archivo."));
      }
    };
    xhr.onerror = () => reject(new Error("Error de conexión al subir el archivo."));
    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900";

function AuraInteractiveUi({
  ui,
  disabled,
  en,
  onSelect,
}: {
  ui: OracleUiBlock;
  disabled: boolean;
  en: boolean;
  onSelect: (value: string) => void;
}) {
  const [selectedDropdown, setSelectedDropdown] = useState("");
  const options = ui.options ?? [];

  return (
    <div className="mt-2.5 space-y-2 border-t border-zinc-200/80 pt-2.5">
      {ui.title ? <p className="text-[11px] font-semibold text-zinc-900">{ui.title}</p> : null}

      {ui.summary && ui.summary.length > 0 ? (
        <div className="divide-y divide-zinc-200/70 rounded-lg border border-zinc-200 bg-white">
          {ui.summary.map((row, idx) => (
            <div key={`${row.label}-${idx}`} className="flex items-start justify-between gap-3 px-2.5 py-1.5 text-[11px]">
              <span className="text-zinc-500">{row.label}</span>
              <span className="text-right font-medium text-zinc-900">{row.value}</span>
            </div>
          ))}
        </div>
      ) : null}

      {ui.type === "dropdown" && options.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <select
            value={selectedDropdown}
            onChange={(event) => setSelectedDropdown(event.target.value)}
            disabled={disabled}
            className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 outline-none focus:border-zinc-900 disabled:opacity-50"
          >
            <option value="">{ui.placeholder || (en ? "Select an option..." : "Selecciona una opción...")}</option>
            {options.map((opt, idx) => (
              <option key={`${opt.value}-${idx}`} value={opt.value}>
                {opt.description ? `${opt.label} — ${opt.description}` : opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={disabled || !selectedDropdown}
            onClick={() => {
              if (!selectedDropdown) return;
              onSelect(selectedDropdown);
              setSelectedDropdown("");
            }}
            className="inline-flex h-8 items-center justify-center rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {en ? "Select" : "Seleccionar"}
          </button>
        </div>
      ) : null}

      {ui.type === "slots" && options.length > 0 ? (
        <div className="grid grid-cols-3 gap-1.5">
          {options.map((opt, idx) => (
            <button
              key={`${opt.value}-${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(opt.value)}
              className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-center font-mono text-[11px] font-medium text-zinc-900 transition-colors duration-150 hover:border-zinc-900 hover:bg-zinc-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {opt.label}
            </button>
          ))}
        </div>
      ) : null}

      {ui.type === "confirm" && options.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {options.map((opt, idx) => (
            <button
              key={`${opt.value}-${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(opt.value)}
              className={`inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                idx === 0
                  ? "bg-zinc-900 text-white hover:bg-zinc-800"
                  : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {idx === 0 ? <Check className="size-3.5" aria-hidden="true" /> : null}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      ) : null}

      {ui.type === "cards" && options.length > 0 ? (
        <div className="space-y-1.5">
          {options.map((opt, idx) => (
            <button
              key={`${opt.value}-${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(opt.value)}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left transition-colors duration-150 hover:border-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-zinc-900">{opt.label}</p>
                {opt.description ? (
                  <p className="mt-0.5 truncate text-[11px] text-zinc-500">{opt.description}</p>
                ) : null}
              </div>
              <ChevronRight className="size-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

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
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<OracleAttachment[]>([]);
  const [uploadingFileName, setUploadingFileName] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [ticketStatus, setTicketStatus] = useState<string | null>(null);
  const [escalated, setEscalated] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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
  // Sin cuenta solo se adjunta dentro del ticket propio (decisión de Eric, 2026-12-08): después del primer mensaje
  const puedeAdjuntar = isAuthenticated || Boolean(ticketId && llaveGuardada);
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
    setEscalated(false);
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
      setEscalated(Boolean(payload.ticket?.escalated_to_admin || payload.ticket?.status === "escalated"));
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
    const hasContent = Boolean(input.trim() || pendingAttachments.length > 0);
    if (!hasContent || sending || uploadingFileName !== null) return false;
    if (isAuthenticated || ticketId) return true;
    return Boolean(contactName.trim() && contactEmail.trim());
  }, [contactEmail, contactName, input, isAuthenticated, pendingAttachments.length, sending, ticketId, uploadingFileName]);

  useEffect(() => {
    if (!panelOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    lastRenderedMessageIdRef.current = messages.at(-1)?.id ?? null;
  }, [messages, panelOpen, sending]);

  const syncLabel = lastSyncedAt
    ? en
      ? "Online"
      : "En línea"
    : ticketId
      ? en
        ? "Syncing"
        : "Sincronizando"
      : en
        ? "Ready"
        : "Disponible";

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = MAX_ATTACHMENTS_PER_MESSAGE - pendingAttachments.length;
    if (remainingSlots <= 0) {
      showToast({
        type: "error",
        title: en ? "Attachment limit" : "Límite de adjuntos",
        message: en
          ? `You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} files per message.`
          : `Puedes adjuntar hasta ${MAX_ATTACHMENTS_PER_MESSAGE} archivos por mensaje.`,
      });
      return;
    }

    const selected = files.slice(0, remainingSlots);
    for (const file of selected) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        showToast({
          type: "error",
          title: en ? "File too large" : "Archivo demasiado grande",
          message: en
            ? `"${file.name}" exceeds the 25 MB limit.`
            : `"${file.name}" supera el límite de 25 MB.`,
        });
        continue;
      }

      if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
        showToast({
          type: "error",
          title: en ? "Unsupported format" : "Formato no permitido",
          message: en
            ? "Attach a screenshot (PNG, JPG, WebP, GIF) or screen recording (MP4, WebM, MOV)."
            : "Adjunta una captura (PNG, JPG, WebP, GIF) o grabación (MP4, WebM, MOV).",
        });
        continue;
      }

      setUploadingFileName(file.name);
      setUploadProgress(0);
      try {
        const uploaded = await uploadSupportAttachment(file, setUploadProgress, isAuthenticated ? null : ticketId);
        setPendingAttachments((current) => [...current, uploaded]);
      } catch (error) {
        showToast({
          type: "error",
          title: en ? "Upload failed" : "No se pudo subir",
          message: error instanceof Error ? error.message : en ? "Try again." : "Intenta nuevamente.",
        });
      } finally {
        setUploadingFileName(null);
        setUploadProgress(0);
      }
    }
  };

  const removePendingAttachment = (id: string) => {
    setPendingAttachments((current) => current.filter((item) => item.id !== id));
  };

  const sendMessage = async (overrideMessage?: string) => {
    const isOverride = typeof overrideMessage === "string";
    const messageToSend = (isOverride ? overrideMessage : input).trim();
    const attachmentsToSend = isOverride ? [] : [...pendingAttachments];
    const hasContact = isAuthenticated || Boolean(ticketId) || Boolean(contactName.trim() && contactEmail.trim());
    const allowedToSend =
      Boolean(messageToSend || attachmentsToSend.length > 0) &&
      !sending &&
      uploadingFileName === null &&
      hasContact;

    if (!allowedToSend) {
      showToast({
        type: "error",
        title: en ? "Missing information" : "Faltan datos",
        message:
          isAuthenticated || ticketId
            ? en
              ? "Write your message or attach a screenshot/recording to continue."
              : "Escribe tu mensaje o adjunta una captura o grabación para continuar."
            : en
              ? "Enter your name and email before sending."
              : "Completa tu nombre y correo antes de enviar.",
      });
      return;
    }

    setSending(true);
    setConfirmingReset(false);
    try {
      const response = await api("/api/support/oracle", {
        method: "POST",
        headers: ticketHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          ticketId,
          message: messageToSend,
          attachmentIds: attachmentsToSend.map((a) => a.id),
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
      setEscalated(Boolean(payload.ticket.escalated_to_admin || payload.ticket.status === "escalated" || payload.needsEscalation));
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
      if (!isOverride) {
        setInput("");
        setPendingAttachments([]);
      }

      if (payload.needsEscalation) {
        showToast({
          type: "info",
          title: en ? "Ticket escalated" : "Ticket escalado",
          message: en
            ? "A support agent will review your conversation."
            : "Un agente del equipo revisará tu conversación.",
        });
      }

      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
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

  const resetConversation = () => {
    if (typeof window !== "undefined" && ticketId) {
      window.localStorage.removeItem(supportTicketStorageKey);
      window.localStorage.removeItem(supportTicketKeyStorageKey);
      window.localStorage.removeItem(getLastSeenKey(ticketId));
    }
    setTicketId(null);
    setMessages([]);
    setInput("");
    setPendingAttachments([]);
    setConfirmingReset(false);
    setTicketStatus(null);
    setEscalated(false);
    setUnreadCount(0);
    setLastSyncedAt(null);
    previousUnreadCountRef.current = 0;
    initialSyncDoneRef.current = false;
    lastRenderedMessageIdRef.current = null;
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const statusBadge = useMemo(() => {
    if (ticketStatus === "escalated") {
      return { label: en ? "Escalated" : "Escalado", tone: "border-amber-200 bg-amber-50 text-amber-800" };
    }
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

  const hasConversation = Boolean(ticketId || messages.length > 0 || pendingAttachments.length > 0);

  if (!isAllowed) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {panelOpen ? (
        <div className="enter-soft mb-3 flex h-[76vh] max-h-152 w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_12px_32px_rgba(24,24,27,0.14)] sm:h-140 sm:w-96">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="size-4 text-amber-400" strokeWidth={1.5} aria-hidden="true" />
              <div>
                <p className="text-sm font-medium leading-tight">AURA</p>
                <p className="text-[11px] text-zinc-400">{en ? "Support assistant" : "Asistente de soporte"}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {hasConversation ? (
                <button
                  type="button"
                  onClick={() => setConfirmingReset((v) => !v)}
                  title={en ? "Reset conversation" : "Reiniciar conversación"}
                  aria-label={en ? "Reset conversation" : "Reiniciar conversación"}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-zinc-300 transition-colors duration-150 hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span className="hidden sm:inline">{en ? "Reset" : "Reiniciar"}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={en ? "Close support" : "Cerrar soporte"}
                className="inline-flex size-8 items-center justify-center rounded-lg text-zinc-300 transition-colors duration-150 hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>

          {confirmingReset ? (
            <div className="flex items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
              <span>{en ? "Start a new conversation?" : "¿Reiniciar la conversación?"}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="rounded-md border border-amber-300 bg-white px-2 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100/60"
                >
                  {en ? "Cancel" : "Cancelar"}
                </button>
                <button
                  type="button"
                  onClick={resetConversation}
                  className="rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white hover:bg-zinc-800"
                >
                  {en ? "Reset" : "Sí, reiniciar"}
                </button>
              </div>
            </div>
          ) : null}

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
            {!isAuthenticated && messages.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-sm">
                <div>
                  <p className="text-xs font-medium text-zinc-900">{en ? "Before we start" : "Antes de empezar"}</p>
                  <p className="mt-0.5 text-xs leading-5 text-zinc-500">
                    {en
                      ? "Share your name and email so we can follow up if needed."
                      : "Comparte tu nombre y correo para dar seguimiento si hace falta."}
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
            ) : isAuthenticated ? (
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2.5 text-xs">
                <p className="font-medium text-zinc-900">{displayName}</p>
                <p className="text-zinc-500">{displayEmail}</p>
              </div>
            ) : null}

            {messages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-3.5 text-xs leading-5 text-zinc-600">
                {en
                  ? puedeAdjuntar
                    ? "Hi! Tell me what happened and we will troubleshoot it together. You can also attach screenshots or screen recordings (up to 25 MB)."
                    : "Hi! Tell me what happened and we will troubleshoot it together. After your first message you can attach screenshots or screen recordings (up to 25 MB)."
                  : puedeAdjuntar
                    ? "¡Hola! Cuéntame qué pasó y lo revisamos paso a paso. También puedes adjuntar capturas o grabaciones de pantalla (hasta 25 MB)."
                    : "¡Hola! Cuéntame qué pasó y lo revisamos paso a paso. Después de tu primer mensaje podrás adjuntar capturas o grabaciones de pantalla (hasta 25 MB)."}
              </div>
            ) : (
              messages.map((message, index) => {
                const hasUserReplyAfter = messages.slice(index + 1).some((m) => m.role === "user");
                const showInteractiveUi =
                  message.role === "oracle" && Boolean(message.ui) && !hasUserReplyAfter && ticketStatus !== "closed";
                return (
                <div
                  key={message.id}
                  className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-5 ${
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
                  {showInteractiveUi && message.ui ? (
                    <AuraInteractiveUi
                      ui={message.ui}
                      disabled={sending || uploadingFileName !== null}
                      en={en}
                      onSelect={(value) => void sendMessage(value)}
                    />
                  ) : null}
                  {message.attachments && message.attachments.length > 0 ? (
                    <div className="mt-2 space-y-2">
                      {message.attachments.map((att) => {
                        const mediaUrl = urlArchivo(att.url);
                        return (
                          <div
                            key={att.id}
                            className={`overflow-hidden rounded-lg border ${
                              message.role === "user" ? "border-white/15 bg-black/25" : "border-zinc-200 bg-white"
                            }`}
                          >
                            {att.kind === "image" ? (
                              <a href={mediaUrl} target="_blank" rel="noreferrer" className="block">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={mediaUrl}
                                  alt={att.name}
                                  className="max-h-48 w-full object-contain"
                                />
                              </a>
                            ) : (
                              <video
                                src={mediaUrl}
                                controls
                                preload="metadata"
                                className="max-h-52 w-full bg-black"
                              />
                            )}
                            <p className="truncate px-2 py-1 text-[10px] opacity-75">
                              {att.name} · {formatFileSize(att.sizeBytes)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
                );
              })
            )}

            {sending ? (
              <div className="max-w-[75%] rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600">
                <p className="mb-1 font-mono text-[10px] opacity-70">AURA</p>
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="size-3.5 animate-spin text-zinc-500" aria-hidden="true" />
                  {en ? "Typing..." : "Escribiendo..."}
                </span>
              </div>
            ) : null}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-zinc-200/80 bg-zinc-50/80 p-3.5">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                <span className="size-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                {syncLabel}
              </span>
              {statusBadge ? (
                <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${statusBadge.tone}`}>
                  {statusBadge.label}
                </span>
              ) : null}
              {ticketId && escalated ? (
                <span className="ml-auto font-mono text-[11px] text-zinc-500">Ticket #{ticketId.slice(0, 8)}</span>
              ) : null}
            </div>

            {ticketStatus === "closed" ? (
              <div className="space-y-2.5">
                <p className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600">
                  {en ? "This conversation is closed. Start a new one if you need more help." : "Esta conversación está cerrada. Inicia una nueva si necesitas más ayuda."}
                </p>
                <button
                  type="button"
                  onClick={resetConversation}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
                >
                  {en ? "Start new conversation" : "Iniciar nueva conversación"}
                </button>
              </div>
            ) : (
              <>
                {uploadingFileName ? (
                  <div className="mb-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-[11px] text-zinc-700">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        {en ? "Uploading" : "Subiendo"} {uploadingFileName}
                      </span>
                      <span className="font-mono">{uploadProgress}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                      <div
                        className="h-full bg-zinc-900 transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                {pendingAttachments.length > 0 ? (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {pendingAttachments.map((att) => (
                      <span
                        key={att.id}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-700"
                      >
                        {att.kind === "video" ? (
                          <Film className="size-3 shrink-0 text-zinc-500" aria-hidden="true" />
                        ) : (
                          <ImageIcon className="size-3 shrink-0 text-zinc-500" aria-hidden="true" />
                        )}
                        <span className="max-w-36 truncate">{att.name}</span>
                        <span className="text-[10px] text-zinc-400">{formatFileSize(att.sizeBytes)}</span>
                        <button
                          type="button"
                          onClick={() => removePendingAttachment(att.id)}
                          aria-label={en ? "Remove attachment" : "Quitar adjunto"}
                          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                        >
                          <X className="size-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_TYPES}
                  multiple
                  onChange={(event) => void handleFileSelect(event)}
                  className="hidden"
                />

                <textarea
                  ref={textareaRef}
                  maxLength={2000}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder={en ? "Write your message..." : "Escribe tu mensaje..."}
                  rows={2}
                  disabled={sending}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-colors duration-150 focus:border-zinc-900 disabled:bg-zinc-100"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  {puedeAdjuntar ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={sending || uploadingFileName !== null || pendingAttachments.length >= MAX_ATTACHMENTS_PER_MESSAGE}
                        title={en ? "Attach screenshot or recording (max 25 MB)" : "Adjuntar captura o grabación (máx. 25 MB)"}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Paperclip className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{en ? "Attach" : "Adjuntar"}</span>
                      </button>
                      <span className="hidden text-[10px] text-zinc-400 sm:inline">
                        {en ? "Max 25 MB" : "Máx. 25 MB"}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-zinc-400">
                      {en ? "Sign in or send your first message to attach files." : "Inicia sesión o envía tu primer mensaje para adjuntar archivos."}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => void sendMessage()}
                    disabled={!canSend}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                    {sending ? (en ? "Sending..." : "Enviando...") : en ? "Send" : "Enviar"}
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
