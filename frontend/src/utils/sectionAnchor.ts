/**
 * Ancla (#) de una sección del CMS, derivada de su título:
 * "Organigrama" → "organigrama", "Misión y Visión" → "mision-y-vision".
 * Es la que se usa en los enlaces del menú, p. ej.
 * /institucional/nuestra-entidad#organigrama. Sin título se usa seccion-<id>.
 */
export const sectionAnchor = (title: string | null | undefined, id: number): string => {
    const slug = (title ?? '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return slug || `seccion-${id}`;
};
