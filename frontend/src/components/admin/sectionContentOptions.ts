/**
 * Tipos y etiquetas compartidos por el editor de secciones
 * (PageSectionsEditor) y el formulario de contenido (SectionContentForm).
 * Viven aparte para que esos archivos solo exporten componentes.
 */

export type ContentType = 'text' | 'image' | 'news_item' | 'card_link' | 'normative_document' | 'logo_link';
export type ImageSize = 'small' | 'medium' | 'large' | 'full';
export type ImagePosition = 'center' | 'top' | 'bottom' | 'left' | 'right';

export const IMAGE_SIZE_LABELS: Record<ImageSize, string> = {
    small: 'Pequeña',
    medium: 'Mediana',
    large: 'Grande',
    full: 'Ancho completo',
};

export const IMAGE_POSITION_LABELS: Record<ImagePosition, string> = {
    center: 'Centro',
    top: 'Arriba',
    bottom: 'Abajo',
    left: 'Izquierda',
    right: 'Derecha',
};

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
    text: 'Texto (encabezado / cuerpo / botón)',
    image: 'Imagen',
    news_item: 'Noticia',
    card_link: 'Tarjeta de enlace',
    normative_document: 'Documento normativo',
    logo_link: 'Logo / ícono enlazado',
};

/**
 * Payload de un bloque de contenido. Sus claves dependen del content_type
 * (texto, imagen, noticia, …), por eso todas son opcionales.
 */
export interface ContentPayload {
    [key: string]: string | number | null | undefined;
    headline?: string;
    subtitle?: string;
    body?: string;
    cta_text?: string;
    cta_url?: string;
    badge?: string;
    text_color?: 'light' | 'dark';
    title?: string;
    summary?: string;
    description?: string;
    date?: string;
    category?: string;
    caption?: string;
    link_url?: string;
    url?: string;
    tag?: string;
    icon?: string;
    alt_text?: string;
    image_alt_text?: string;
    image_url?: string;
    position?: ImagePosition;
    size?: ImageSize;
    media_id?: number;
    document_id?: number;
    norm_type?: string;
    validity?: 'vigente' | 'derogada' | 'modificada';
    expedition_date?: string;
    publication_date?: string;
    file_format?: string | null;
    file_size?: number | null;
    download_url?: string;
}
