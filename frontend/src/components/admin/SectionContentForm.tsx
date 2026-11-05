import React, { useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { ImagePlus, X, FileText, Upload } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';
import { RichTextEditor } from './RichTextEditor';
import { IconPicker } from './IconPicker';
import {
    IMAGE_POSITION_LABELS,
    IMAGE_SIZE_LABELS,
    type ContentPayload,
    type ContentType,
    type ImagePosition,
    type ImageSize,
} from './sectionContentOptions';

interface CategoryOption {
    id: number;
    name: string;
    slug: string;
}

interface DocumentOption {
    id: number;
    title: string;
    norm_type: string | null;
    validity: 'vigente' | 'derogada' | 'modificada';
    expedition_date: string | null;
    publication_date: string | null;
    file_format: string | null;
    file_size: number | null;
    download_url: string;
}

interface Props {
    contentType: ContentType;
    payload: ContentPayload;
    onChange: (payload: ContentPayload) => void;
    /** Tipo de la sección que contiene este bloque. En 'banner' la imagen siempre
     * cubre todo el ancho, así que tiene más sentido elegir su posición/foco de
     * recorte que un tamaño; en el resto de secciones aplica al revés. */
    sectionType?: string;
}

const inputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green';
const labelClass = 'block text-xs font-medium text-pacho-navy/70 mb-1';

/**
 * Formulario de payload por content_type. Los campos no dependen del tipo de sección
 * porque el backend no acopla content_type a section.type — solo la sección decide
 * qué componente público renderiza los contenidos.
 */
export const SectionContentForm: React.FC<Props> = ({ contentType, payload, onChange, sectionType }) => {
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const [categories, setCategories] = useState<CategoryOption[]>([]);
    // GET /admin/categories exige categories.manage: se distingue "sin permiso" de "vacío".
    const [categoriesForbidden, setCategoriesForbidden] = useState(false);
    const [existingDocuments, setExistingDocuments] = useState<DocumentOption[]>([]);
    const [isUploadingDoc, setIsUploadingDoc] = useState(false);
    const [docUploadError, setDocUploadError] = useState('');

    useEffect(() => {
        if (contentType !== 'news_item') return;
        apiClient.get('/admin/categories')
            .then(res => { setCategories(res.data.data ?? []); setCategoriesForbidden(false); })
            .catch(err => { if (err.response?.status === 403) setCategoriesForbidden(true); });
    }, [contentType]);

    useEffect(() => {
        if (contentType !== 'normative_document') return;
        apiClient.get('/admin/documents', { params: { per_page: 100 } })
            .then(res => setExistingDocuments(res.data.data ?? []))
            .catch(() => { });
    }, [contentType]);

    const set = (key: string, value: string) => onChange({ ...payload, [key]: value });

    const attachDocument = (doc: DocumentOption) => {
        onChange({
            ...payload,
            document_id: doc.id,
            title: payload.title || doc.title,
            download_url: doc.download_url,
            file_format: doc.file_format,
            file_size: doc.file_size,
            norm_type: payload.norm_type || doc.norm_type || '',
            validity: payload.validity || doc.validity || 'vigente',
            expedition_date: payload.expedition_date || doc.expedition_date || '',
            publication_date: payload.publication_date || doc.publication_date || '',
        });
    };

    const handleDocumentUpload = async (file: File) => {
        if (!payload.title) {
            setDocUploadError('Escribe primero el título del documento.');
            return;
        }
        setIsUploadingDoc(true);
        setDocUploadError('');
        try {
            const form = new FormData();
            form.append('file', file);
            form.append('title', payload.title);
            if (payload.description) form.append('description', payload.description);
            if (payload.norm_type) form.append('norm_type', payload.norm_type);
            if (payload.validity) form.append('validity', payload.validity);
            if (payload.expedition_date) form.append('expedition_date', payload.expedition_date);
            if (payload.publication_date) form.append('publication_date', payload.publication_date);
            const res = await apiClient.post('/admin/documents', form, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            attachDocument(res.data.data);
        } catch (caught) {
            const err = caught as ApiError;
            setDocUploadError(err.response?.data?.message ?? 'No se pudo subir el documento.');
        } finally {
            setIsUploadingDoc(false);
        }
    };

    const handleFileUpload = async (file: File, altTextKey: 'alt_text' | 'image_alt_text' | 'title' = 'alt_text') => {
        const altText = payload[altTextKey];
        if (!altText) {
            setUploadError('Escribe primero el texto alternativo.');
            return;
        }
        setIsUploading(true);
        setUploadError('');
        try {
            const form = new FormData();
            form.append('file', file);
            form.append('alt_text', altText);
            const res = await apiClient.post('/admin/media', form, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const media = res.data.data;
            onChange({ ...payload, media_id: media.id, image_url: media.url });
        } catch (caught) {
            const err = caught as ApiError;
            setUploadError(err.response?.data?.message ?? 'No se pudo subir la imagen.');
        } finally {
            setIsUploading(false);
        }
    };

    // Widget de imagen opcional reutilizado por tarjetas de noticia y de enlace:
    // se muestra arriba de la tarjeta en el portal público si se sube una imagen.
    const renderOptionalImage = () => (
        <div className="pt-1 border-t border-pacho-navy/10">
            <label className={labelClass}>Imagen de la tarjeta (opcional, se muestra arriba)</label>
            {payload.image_url ? (
                <div className="flex items-center gap-3">
                    <img src={payload.image_url} alt="" className="w-20 h-20 object-cover rounded-md border border-pacho-navy/10" />
                    <button
                        type="button"
                        onClick={() => onChange({ ...payload, media_id: undefined, image_url: '' })}
                        className="text-xs text-red-500 hover:underline flex items-center gap-1"
                    >
                        <X size={13} /> Quitar imagen
                    </button>
                </div>
            ) : (
                <>
                    <input
                        className={`${inputClass} mb-2`}
                        value={payload.image_alt_text ?? ''}
                        onChange={e => set('image_alt_text', e.target.value)}
                        placeholder="Texto alternativo de la imagen (obligatorio para subirla)"
                    />
                    <label className={`flex items-center gap-2 px-3 py-2 border border-dashed rounded-md text-xs cursor-pointer transition-colors ${!payload.image_alt_text || isUploading
                            ? 'border-pacho-navy/15 text-pacho-navy/30 cursor-not-allowed'
                            : 'border-pacho-navy/30 text-pacho-navy/60 hover:border-pacho-green hover:text-pacho-green'
                        }`}>
                        <ImagePlus size={15} />
                        {isUploading ? 'Subiendo imagen…' : 'Subir imagen (JPG, PNG, WEBP o SVG · máx. 5 MB)'}
                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/svg+xml"
                            disabled={!payload.image_alt_text || isUploading}
                            onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f, 'image_alt_text'); }}
                            className="hidden"
                        />
                    </label>
                </>
            )}
            {uploadError && <p className="text-xs text-red-600 mt-1">{uploadError}</p>}
        </div>
    );

    switch (contentType) {
        case 'text':
            return (
                <div className="space-y-3">
                    <div>
                        <label className={labelClass}>Encabezado (headline)</label>
                        <input className={inputClass} value={payload.headline ?? ''} onChange={e => set('headline', e.target.value)} />
                    </div>
                    <div>
                        <label className={labelClass}>Subtítulo</label>
                        <input className={inputClass} value={payload.subtitle ?? ''} onChange={e => set('subtitle', e.target.value)} />
                    </div>
                    <div>
                        <label className={labelClass} htmlFor="content-body">Cuerpo (usado en secciones de texto e imagen)</label>
                        <RichTextEditor id="content-body" value={payload.body ?? ''} onChange={html => set('body', html)} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}>Texto del botón (CTA)</label>
                            <input className={inputClass} value={payload.cta_text ?? ''} onChange={e => set('cta_text', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelClass}>URL del botón (CTA)</label>
                            <input className={inputClass} value={payload.cta_url ?? ''} onChange={e => set('cta_url', e.target.value)} />
                        </div>
                    </div>
                    <div>
                        <label className={labelClass}>Insignia (badge, usado en banners)</label>
                        <input className={inputClass} value={payload.badge ?? ''} onChange={e => set('badge', e.target.value)} />
                    </div>
                    {sectionType === 'banner' && (
                        <div>
                            <label className={labelClass}>Color del texto sobre la imagen</label>
                            <select className={inputClass} value={payload.text_color ?? 'light'} onChange={e => set('text_color', e.target.value)}>
                                <option value="light">Blanco</option>
                                <option value="dark">Negro</option>
                            </select>
                            <p className="text-xs text-pacho-navy/40 mt-1">Elige el que mejor contraste tenga sobre la imagen de fondo del banner.</p>
                        </div>
                    )}
                </div>
            );

        case 'image':
            return (
                <div className="space-y-3">
                    <div>
                        <label className={labelClass}>Texto alternativo * (obligatorio WCAG 2.1 AA)</label>
                        <input
                            required
                            className={inputClass}
                            value={payload.alt_text ?? ''}
                            onChange={e => set('alt_text', e.target.value)}
                            placeholder="Describe la imagen para lectores de pantalla"
                        />
                    </div>

                    <div>
                        <label className={labelClass}>Imagen *</label>
                        {payload.image_url ? (
                            <div className="flex items-center gap-3">
                                <img src={payload.image_url} alt="" className="w-20 h-20 object-cover rounded-md border border-pacho-navy/10" />
                                <button
                                    type="button"
                                    onClick={() => onChange({ ...payload, media_id: undefined, image_url: '' })}
                                    className="text-xs text-red-500 hover:underline flex items-center gap-1"
                                >
                                    <X size={13} /> Quitar imagen
                                </button>
                            </div>
                        ) : (
                            <label className={`flex items-center gap-2 px-3 py-2 border border-dashed rounded-md text-xs cursor-pointer transition-colors ${!payload.alt_text || isUploading
                                    ? 'border-pacho-navy/15 text-pacho-navy/30 cursor-not-allowed'
                                    : 'border-pacho-navy/30 text-pacho-navy/60 hover:border-pacho-green hover:text-pacho-green'
                                }`}>
                                <ImagePlus size={15} />
                                {isUploading ? 'Subiendo imagen…' : 'Subir imagen (JPG, PNG, WEBP o SVG · máx. 5 MB)'}
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/svg+xml"
                                    disabled={!payload.alt_text || isUploading}
                                    onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); }}
                                    className="hidden"
                                />
                            </label>
                        )}
                        {!payload.alt_text && !payload.image_url && (
                            <p className="text-xs text-amber-600 mt-1">Escribe el texto alternativo para habilitar la subida.</p>
                        )}
                        {uploadError && <p className="text-xs text-red-600 mt-1">{uploadError}</p>}
                    </div>

                    {sectionType === 'banner' ? (
                        <div>
                            <label className={labelClass}>Posición / foco de la imagen</label>
                            <select className={inputClass} value={payload.position ?? 'center'} onChange={e => set('position', e.target.value)}>
                                {(Object.entries(IMAGE_POSITION_LABELS) as [ImagePosition, string][]).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                            <p className="text-xs text-pacho-navy/40 mt-1">La imagen siempre cubre todo el ancho del banner; esto solo ajusta qué parte queda visible.</p>
                        </div>
                    ) : (
                        <div>
                            <label className={labelClass}>Tamaño de la imagen</label>
                            <select className={inputClass} value={payload.size ?? 'medium'} onChange={e => set('size', e.target.value)}>
                                {(Object.entries(IMAGE_SIZE_LABELS) as [ImageSize, string][]).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label className={labelClass}>Pie de foto (opcional)</label>
                        <input className={inputClass} value={payload.caption ?? ''} onChange={e => set('caption', e.target.value)} />
                    </div>
                </div>
            );

        case 'news_item':
            return (
                <div className="space-y-3">
                    <div>
                        <label className={labelClass}>Título *</label>
                        <input required className={inputClass} value={payload.title ?? ''} onChange={e => set('title', e.target.value)} />
                    </div>
                    <div>
                        <label className={labelClass} htmlFor="news-summary">Resumen</label>
                        <RichTextEditor id="news-summary" value={payload.summary ?? ''} onChange={html => set('summary', html)} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}>Fecha</label>
                            <input type="date" className={inputClass} value={payload.date ?? ''} onChange={e => set('date', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelClass}>Categoría</label>
                            {categories.length > 0 ? (
                                <select className={inputClass} value={payload.category ?? ''} onChange={e => set('category', e.target.value)}>
                                    <option value="">Sin categoría</option>
                                    {categories.map(c => (
                                        <option key={c.id} value={c.name}>{c.name}</option>
                                    ))}
                                </select>
                            ) : categoriesForbidden ? (
                                <p className="text-xs text-amber-600 mt-1">
                                    Requiere permiso de categorías para asignar una categoría.
                                </p>
                            ) : (
                                <p className="text-xs text-amber-600 mt-1">
                                    Aún no hay categorías creadas. Créalas en Admin &gt; Categorías.
                                </p>
                            )}
                        </div>
                    </div>
                    {renderOptionalImage()}
                </div>
            );

        case 'card_link':
            return (
                <div className="space-y-3">
                    <div>
                        <label className={labelClass}>Título *</label>
                        <input required className={inputClass} value={payload.title ?? ''} onChange={e => set('title', e.target.value)} />
                    </div>
                    <div>
                        <label className={labelClass}>Descripción</label>
                        <textarea rows={2} className={inputClass} value={payload.description ?? ''} onChange={e => set('description', e.target.value)} />
                    </div>
                    <div>
                        <label className={labelClass}>URL de destino *</label>
                        <input required className={inputClass} value={payload.link_url ?? ''} onChange={e => set('link_url', e.target.value)} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass} htmlFor="card-icon">Ícono</label>
                            <IconPicker id="card-icon" value={payload.icon} onChange={name => set('icon', name)} />
                        </div>
                        <div>
                            <label className={labelClass}>Etiqueta / categoría</label>
                            <input className={inputClass} value={payload.tag ?? ''} onChange={e => set('tag', e.target.value)} />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}>Formato del archivo (opcional, ej. datos abiertos)</label>
                            <input className={inputClass} value={payload.format ?? ''} onChange={e => set('format', e.target.value)} placeholder="CSV / JSON" />
                        </div>
                        <div>
                            <label className={labelClass}>Frecuencia de actualización (opcional)</label>
                            <input className={inputClass} value={payload.frequency ?? ''} onChange={e => set('frequency', e.target.value)} placeholder="Anual" />
                        </div>
                    </div>
                    {renderOptionalImage()}
                </div>
            );

        case 'normative_document':
            return (
                <div className="space-y-3">
                    <div>
                        <label className={labelClass}>Título *</label>
                        <input required className={inputClass} value={payload.title ?? ''} onChange={e => set('title', e.target.value)} />
                    </div>
                    <div>
                        <label className={labelClass}>Descripción</label>
                        <textarea rows={2} className={inputClass} value={payload.description ?? ''} onChange={e => set('description', e.target.value)} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}>Tipo de norma (Resolución, Circular, Auto...)</label>
                            <input className={inputClass} value={payload.norm_type ?? ''} onChange={e => set('norm_type', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelClass}>Vigencia</label>
                            <select className={inputClass} value={payload.validity ?? 'vigente'} onChange={e => set('validity', e.target.value)}>
                                <option value="vigente">Vigente</option>
                                <option value="derogada">Derogada</option>
                                <option value="modificada">Modificada</option>
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className={labelClass}>Fecha de expedición</label>
                            <input type="date" className={inputClass} value={payload.expedition_date ?? ''} onChange={e => set('expedition_date', e.target.value)} />
                        </div>
                        <div>
                            <label className={labelClass}>Fecha de publicación</label>
                            <input type="date" className={inputClass} value={payload.publication_date ?? ''} onChange={e => set('publication_date', e.target.value)} />
                        </div>
                    </div>

                    <div className="pt-1 border-t border-pacho-navy/10">
                        <label className={labelClass}>Archivo del documento *</label>
                        {payload.document_id ? (
                            <div className="flex items-center gap-3 bg-paper-alt rounded-md p-2 border border-pacho-navy/10">
                                <FileText size={20} className="text-pacho-green shrink-0" aria-hidden="true" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm text-pacho-navy truncate">{payload.title || 'Documento adjunto'}</p>
                                    <p className="text-xs text-pacho-navy/50 uppercase">{payload.file_format}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onChange({ ...payload, document_id: undefined, download_url: '', file_format: '', file_size: undefined })}
                                    className="text-xs text-red-500 hover:underline flex items-center gap-1 shrink-0"
                                >
                                    <X size={13} /> Quitar
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <label className={`flex items-center gap-2 px-3 py-2 border border-dashed rounded-md text-xs cursor-pointer transition-colors ${!payload.title || isUploadingDoc
                                        ? 'border-pacho-navy/15 text-pacho-navy/30 cursor-not-allowed'
                                        : 'border-pacho-navy/30 text-pacho-navy/60 hover:border-pacho-green hover:text-pacho-green'
                                    }`}>
                                    <Upload size={15} />
                                    {isUploadingDoc ? 'Subiendo documento…' : 'Subir un archivo nuevo (PDF, DOC, DOCX, XLS o XLSX · máx. 100 MB)'}
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx,.xls,.xlsx"
                                        disabled={!payload.title || isUploadingDoc}
                                        onChange={e => { const f = e.target.files?.[0]; if (f) handleDocumentUpload(f); }}
                                        className="hidden"
                                    />
                                </label>
                                {!payload.title && <p className="text-xs text-amber-600">Escribe el título para habilitar la subida.</p>}
                                {docUploadError && <p className="text-xs text-red-600">{docUploadError}</p>}

                                {existingDocuments.length > 0 && (
                                    <div>
                                        <label className={labelClass}>…o elige uno ya subido</label>
                                        <select
                                            className={inputClass}
                                            value=""
                                            onChange={e => {
                                                const doc = existingDocuments.find(d => d.id === Number(e.target.value));
                                                if (doc) attachDocument(doc);
                                            }}
                                        >
                                            <option value="">Selecciona un documento existente</option>
                                            {existingDocuments.map(doc => (
                                                <option key={doc.id} value={doc.id}>{doc.title}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            );

        case 'logo_link':
            return (
                <div className="space-y-3">
                    <div>
                        <label className={labelClass}>Nombre de la entidad / enlace *</label>
                        <input
                            required
                            className={inputClass}
                            value={payload.title ?? ''}
                            onChange={e => set('title', e.target.value)}
                            placeholder="Ej. Presidencia de la República"
                        />
                    </div>
                    <div>
                        <label className={labelClass}>URL de destino *</label>
                        <input
                            required
                            className={inputClass}
                            value={payload.link_url ?? ''}
                            onChange={e => set('link_url', e.target.value)}
                            placeholder="https://..."
                        />
                    </div>

                    <div>
                        <label className={labelClass}>Logo / ícono *</label>
                        {payload.image_url ? (
                            <div className="flex items-center gap-3">
                                <img src={payload.image_url} alt="" className="w-16 h-16 object-contain rounded-md border border-pacho-navy/10 bg-paper-alt p-1" />
                                <button
                                    type="button"
                                    onClick={() => onChange({ ...payload, media_id: undefined, image_url: '' })}
                                    className="text-xs text-red-500 hover:underline flex items-center gap-1"
                                >
                                    <X size={13} /> Quitar logo
                                </button>
                            </div>
                        ) : (
                            <label className={`flex items-center gap-2 px-3 py-2 border border-dashed rounded-md text-xs cursor-pointer transition-colors ${!payload.title || isUploading
                                    ? 'border-pacho-navy/15 text-pacho-navy/30 cursor-not-allowed'
                                    : 'border-pacho-navy/30 text-pacho-navy/60 hover:border-pacho-green hover:text-pacho-green'
                                }`}>
                                <ImagePlus size={15} />
                                {isUploading ? 'Subiendo logo…' : 'Subir logo (JPG, PNG, WEBP o SVG · máx. 5 MB)'}
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/svg+xml"
                                    disabled={!payload.title || isUploading}
                                    onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f, 'title'); }}
                                    className="hidden"
                                />
                            </label>
                        )}
                        {!payload.title && !payload.image_url && (
                            <p className="text-xs text-amber-600 mt-1">Escribe el nombre para habilitar la subida.</p>
                        )}
                        {uploadError && <p className="text-xs text-red-600 mt-1">{uploadError}</p>}
                    </div>
                </div>
            );

        default:
            return null;
    }
};