/**
 * Citas de un estilista que se ausenta (decisión del 2026-12-02): la ausencia se guarda aunque haya citas, el panel
 * las avisa y el negocio decide moverlas a otro estilista libre a la misma hora. Las que no se pueden mover se
 * reagendan o cancelan desde Citas.
 */
type Idioma = "es" | "en";

/** Cita que el estilista todavía tiene dentro de una ausencia (affectedAppointments del backend). */
export type CitaAfectada = {
  id: string;
  scheduled_at: string;
  ends_at: string;
  service_name: string;
  client_name: string;
  status: string;
};

/** Encabezado del aviso de una ausencia con citas; null si no tiene. */
export function avisoDeCitasAfectadas(n: number, idioma: Idioma): string | null {
  if (n <= 0) return null;
  if (idioma === "en")
    return n === 1 ? "This stylist has 1 appointment during this time off:" : `This stylist has ${n} appointments during this time off:`;
  return n === 1 ? "Este estilista tiene 1 cita en esas fechas:" : `Este estilista tiene ${n} citas en esas fechas:`;
}

/** Resumen después de mover: cuántas pasaron a otro estilista y qué hacer con las que no. */
export function resumenDelCambio(movidas: number, restantes: number, idioma: Idioma): string {
  const en = idioma === "en";
  const partes: string[] = [];
  if (movidas > 0)
    partes.push(
      en
        ? `${movidas} ${movidas === 1 ? "appointment was" : "appointments were"} moved to another stylist at the same time. We emailed the clients.`
        : `${movidas === 1 ? "Se movió 1 cita" : `Se movieron ${movidas} citas`} a otro estilista a la misma hora. Avisamos a los clientes por correo.`,
    );
  if (restantes > 0)
    partes.push(
      en
        ? `${restantes} ${restantes === 1 ? "has" : "have"} no stylist available: reschedule or cancel ${restantes === 1 ? "it" : "them"} from Appointments.`
        : `${restantes === 1 ? "1 no tiene" : `${restantes} no tienen`} estilista libre: ${restantes === 1 ? "reagéndala o cancélala" : "reagéndalas o cancélalas"} desde Citas.`,
    );
  if (partes.length === 0) return en ? "There were no appointments to move." : "No había citas por mover.";
  return partes.join(" ");
}
