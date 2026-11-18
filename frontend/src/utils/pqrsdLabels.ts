/**
 * Etiquetas legibles de los códigos internos de PQRSD y formato de fechas
 * para mostrarlas al ciudadano y a los funcionarios.
 */

export const PQRSD_TYPE_LABELS: Record<string, string> = {
    peticion: 'Petición',
    queja: 'Queja',
    reclamo: 'Reclamo',
    sugerencia: 'Sugerencia',
    denuncia: 'Denuncia',
};

export const APPLICANT_TYPE_LABELS: Record<string, string> = {
    natural: 'Persona natural',
    juridica: 'Persona jurídica',
    anonimo: 'Anónimo',
};

export const PQRSD_STATUS_LABELS: Record<string, string> = {
    radicado: 'Radicado',
    en_tramite: 'En Trámite',
    respondido: 'Respondido',
    archivado: 'Archivado',
};

/** Devuelve la etiqueta del código, o el propio código si no está en el catálogo. */
export function labelOf(labels: Record<string, string>, code: string | null | undefined): string {
    if (!code) return '';
    return labels[code] ?? code;
}

/**
 * Formatea una fecha "AAAA-MM-DD HH:MM:SS" que el backend ya entrega en hora
 * de Colombia, como "18/11/2026, 9:52:04 a. m.". Se interpreta el texto tal
 * cual (sin conversión de zona horaria del navegador) para que la hora legal
 * de radicación sea la misma en cualquier equipo.
 */
export function formatLocalDateTime(value: string | null | undefined): string {
    if (!value) return '';
    const m = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return value;
    const [, y, mo, d, h, mi, s] = m;
    const hour = Number(h);
    const suffix = hour < 12 ? 'a. m.' : 'p. m.';
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${d}/${mo}/${y}, ${hour12}:${mi}${s ? `:${s}` : ''} ${suffix}`;
}
