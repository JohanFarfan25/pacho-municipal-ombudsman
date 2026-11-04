import type { InstitutionalSettings } from "../context/InstitutionalSettingsContext";

/**
 * Marcadores que se pueden escribir en los textos del CMS y que el portal
 * reemplaza por los valores de Admin > Configuración institucional. Así un
 * cambio de correo, dirección u horario no obliga a editar cada página.
 */
const TOKENS: Record<string, keyof InstitutionalSettings> = {
  correo_contacto: "email_contact",
  correo_notificaciones: "email_notifications",
  direccion: "address",
  horario: "office_hours",
  nombre_entidad: "entity_name",
  nit: "entity_nit",
  phone_switchboard: "phone_switchboard",
  phone_mobile: "phone_mobile",
  phone_toll_free: "phone_toll_free",
  phone_anticorruption: "phone_anticorruption",
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Reemplaza {{marcador}} por su valor. Con html=true el valor se escapa y los
 * saltos de línea (ej. del horario) se vuelven <br>.
 */
export const applySettingsTokens = (
  text: string,
  settings: InstitutionalSettings,
  html = false,
): string =>
  text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (match, token: string) => {
    const key = TOKENS[token];
    if (!key) return match;
    const value = (settings[key] as string | null) ?? "";
    return html ? escapeHtml(value).replace(/\n/g, "<br>") : value;
  });
