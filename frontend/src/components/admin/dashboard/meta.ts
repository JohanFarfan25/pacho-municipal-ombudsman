import { PALETTE } from "../../../utils/chartTheme";
import type { CategoryMeta, CountItem } from "./types";

// Mapea las claves crudas que entrega el backend (enums de la base de
// datos) a la etiqueta en español y al color con el que se grafican —
// separado de DashboardController para que el backend no tenga que saber
// nada de presentación.

export const PQRSD_STATUS_META: Record<string, CategoryMeta> = {
  radicado: { label: "Radicado", color: PALETTE.blue },
  en_tramite: { label: "En trámite", color: PALETTE.orange },
  respondido: { label: "Respondido", color: PALETTE.green },
  archivado: { label: "Archivado", color: PALETTE.slate },
};

export const PQRSD_TYPE_META: Record<string, CategoryMeta> = {
  peticion: { label: "Petición", color: PALETTE.blue },
  queja: { label: "Queja", color: PALETTE.orange },
  reclamo: { label: "Reclamo", color: PALETTE.red },
  sugerencia: { label: "Sugerencia", color: PALETTE.green },
  denuncia: { label: "Denuncia", color: PALETTE.navy },
};

export const PAGE_STATUS_META: Record<string, CategoryMeta> = {
  draft: { label: "Borrador", color: PALETTE.slate },
  published: { label: "Publicada", color: PALETTE.green },
  archived: { label: "Archivada", color: PALETTE.navy },
};

export const DOCUMENT_VALIDITY_META: Record<string, CategoryMeta> = {
  vigente: { label: "Vigente", color: PALETTE.green },
  derogada: { label: "Derogada", color: PALETTE.red },
  modificada: { label: "Modificada", color: PALETTE.orange },
};

export const SECTION_TYPE_META: Record<string, CategoryMeta> = {
  banner: { label: "Banner principal", color: PALETTE.blue },
  text_image: { label: "Texto e imagen", color: PALETTE.green },
  news: { label: "Noticias", color: PALETTE.orange },
  links_cards: { label: "Tarjetas de enlaces", color: PALETTE.navy },
  contact_pqrsd: { label: "CTA PQRSD", color: PALETTE.red },
  documents: { label: "Documentos", color: PALETTE.slate },
  logos_carousel: { label: "Carrusel de logos", color: PALETTE.blueDark },
  documents_catalog: { label: "Repositorio de documentos", color: PALETTE.navy },
};

export const ROLE_BAR_COLORS = [
  PALETTE.navy,
  PALETTE.blue,
  PALETTE.green,
  PALETTE.orange,
  PALETTE.slate,
  PALETTE.red,
];

/**
 * Para catálogos dinámicos que no vienen de un enum fijo (roles, que se
 * crean y renombran libremente desde Admin > Roles): asigna colores por
 * rotación en vez de tener que mantener un mapa manual por nombre de rol.
 */
export const buildDynamicMeta = (
  items: CountItem[],
  colors: string[] = ROLE_BAR_COLORS,
): Record<string, CategoryMeta> =>
  Object.fromEntries(
    items.map((item, i) => [
      item.key,
      { label: item.key, color: colors[i % colors.length] },
    ]),
  );
