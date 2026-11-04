import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { useConfirm } from '../../context/ConfirmContext';
import {
    Plus,
    Trash2,
    ChevronUp,
    ChevronDown,
    Eye,
    EyeOff,
    Pencil,
    X,
    ImagePlus,
} from 'lucide-react';
import { SectionContentForm } from './SectionContentForm';
import {
    CONTENT_TYPE_LABELS,
    IMAGE_SIZE_LABELS,
    IMAGE_POSITION_LABELS,
    type ContentType,
    type ImageSize,
    type ImagePosition,
    type ContentPayload,
} from './sectionContentOptions';
import type { ApiError } from '../../utils/apiError';

/**
 * Lleva la vista hasta un formulario recién abierto y enfoca su primer campo,
 * para que el usuario no tenga que buscarlo manualmente cuando hay muchas secciones.
 */
const scrollToForm = (el: HTMLElement | null) => {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const field = el.querySelector<HTMLElement>('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
    field?.focus({ preventScroll: true });
};

type SectionType = 'banner' | 'text_image' | 'news' | 'links_cards' | 'contact_pqrsd' | 'documents' | 'logos_carousel' | 'documents_catalog';
type Layout = '100' | '50_50' | '33_33_33';

interface SectionContentData {
    id: number;
    content_type: ContentType;
    payload: ContentPayload;
    order: number;
}

interface SectionData {
    id: number;
    type: SectionType;
    layout: Layout;
    title: string | null;
    order: number;
    is_visible: boolean;
    section_contents: SectionContentData[];
}

const SECTION_TYPE_LABELS: Record<SectionType, string> = {
    banner: 'Banner principal',
    text_image: 'Texto e imagen',
    news: 'Noticias',
    links_cards: 'Tarjetas de enlaces',
    contact_pqrsd: 'Llamado a la acción PQRSD',
    documents: 'Documentos',
    logos_carousel: 'Carrusel de logos / iconos enlazados',
    documents_catalog: 'Repositorio de documentos (todos, con buscador y filtros)',
};

const LAYOUT_LABELS: Record<Layout, string> = {
    '100': 'Ancho completo',
    '50_50': 'Dos columnas (50/50)',
    '33_33_33': 'Tres columnas (33/33/33)',
};

const DEFAULT_CONTENT_TYPE: Record<SectionType, ContentType> = {
    banner: 'text',
    text_image: 'text',
    news: 'news_item',
    links_cards: 'card_link',
    contact_pqrsd: 'text',
    documents: 'normative_document',
    logos_carousel: 'logo_link',
    // No usa bloques de contenido: lista los documentos de Admin > Documentos.
    documents_catalog: 'normative_document',
};

const inputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green';

interface Props {
    pageId: number;
}

export const PageSectionsEditor: React.FC<Props> = ({ pageId }) => {
    const confirm = useConfirm();
    const [sections, setSections] = useState<SectionData[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    const [showNewSectionForm, setShowNewSectionForm] = useState(false);
    const [newSection, setNewSection] = useState<{ type: SectionType; layout: Layout; title: string; is_visible: boolean }>({
        type: 'text_image',
        layout: '100',
        title: '',
        is_visible: true,
    });
    const [savingSection, setSavingSection] = useState(false);
    const newSectionFormRef = useRef<HTMLFormElement>(null);

    useEffect(() => {
        if (showNewSectionForm) scrollToForm(newSectionFormRef.current);
    }, [showNewSectionForm]);

    const reload = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiClient.get(`/admin/pages/${pageId}`);
            setSections(res.data.data.sections ?? []);
            setError('');
        } catch {
            setError('No se pudieron cargar las secciones de la página.');
        } finally {
            setIsLoading(false);
        }
    }, [pageId]);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { reload(); }, [reload]);

    const handleCreateSection = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingSection(true);
        try {
            await apiClient.post(`/admin/pages/${pageId}/sections`, newSection);
            setShowNewSectionForm(false);
            setNewSection({ type: 'text_image', layout: '100', title: '', is_visible: true });
            await reload();
        } catch (caught) {
            const err = caught as ApiError;
            alert(err.response?.data?.message ?? 'No se pudo crear la sección.');
        } finally {
            setSavingSection(false);
        }
    };

    const handleToggleVisibility = async (section: SectionData) => {
        try {
            await apiClient.put(`/admin/sections/${section.id}`, { is_visible: !section.is_visible });
            await reload();
        } catch {
            alert('No se pudo cambiar la visibilidad de la sección.');
        }
    };

    const handleDeleteSection = async (section: SectionData) => {
        const ok = await confirm({
            title: 'Eliminar sección',
            message: `¿Eliminar la sección "${SECTION_TYPE_LABELS[section.type]}"?`,
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/sections/${section.id}`);
            await reload();
        } catch {
            alert('No se pudo eliminar la sección.');
        }
    };

    const handleMoveSection = async (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= sections.length) return;
        const a = sections[index];
        const b = sections[target];
        try {
            await apiClient.post(`/admin/pages/${pageId}/sections/reorder`, {
                sections: [{ id: a.id, order: b.order }, { id: b.id, order: a.order }],
            });
            await reload();
        } catch {
            alert('No se pudo reordenar la sección.');
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center py-10">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
            </div>
        );
    }

    return (
        <div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                <div>
                    <h2 className="font-display text-lg font-semibold text-pacho-navy">Secciones y Contenido</h2>
                    <p className="text-xs text-pacho-navy/50 mt-0.5">Así se construye el cuerpo de la página institucional, bloque por bloque.</p>
                </div>
                <button
                    type="button"
                    onClick={() => setShowNewSectionForm(true)}
                    className="bg-pacho-navy hover:bg-pacho-navy/90 text-white text-sm font-medium px-3 py-2 rounded-md transition-colors flex items-center gap-2"
                >
                    <Plus size={15} /> Agregar sección
                </button>
            </div>

            {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-4 py-3 mb-4">{error}</div>}

            {showNewSectionForm && (
                <form ref={newSectionFormRef} onSubmit={handleCreateSection} className="scroll-mt-24 bg-paper-alt border border-pacho-navy/10 rounded-lg p-4 mb-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-pacho-navy/70 mb-1">Tipo de sección</label>
                            <select
                                className={inputClass}
                                value={newSection.type}
                                onChange={e => setNewSection(s => ({ ...s, type: e.target.value as SectionType }))}
                            >
                                {Object.entries(SECTION_TYPE_LABELS).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-pacho-navy/70 mb-1">Distribución</label>
                            <select
                                className={inputClass}
                                value={newSection.layout}
                                onChange={e => setNewSection(s => ({ ...s, layout: e.target.value as Layout }))}
                            >
                                {Object.entries(LAYOUT_LABELS).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-pacho-navy/70 mb-1">Título visible de la sección (opcional)</label>
                        <input
                            className={inputClass}
                            value={newSection.title}
                            onChange={e => setNewSection(s => ({ ...s, title: e.target.value }))}
                        />
                    </div>
                    <label className="flex items-center gap-2 text-sm text-pacho-navy/70">
                        <input
                            type="checkbox"
                            checked={newSection.is_visible}
                            onChange={e => setNewSection(s => ({ ...s, is_visible: e.target.checked }))}
                        />
                        Visible en el portal público
                    </label>
                    <div className="flex gap-3 justify-end pt-1">
                        <button type="button" onClick={() => setShowNewSectionForm(false)} className="px-3 py-1.5 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-white">Cancelar</button>
                        <button type="submit" disabled={savingSection} className="px-3 py-1.5 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium">
                            {savingSection ? 'Creando…' : 'Crear sección'}
                        </button>
                    </div>
                </form>
            )}

            {sections.length === 0 ? (
                <div className="text-center py-10 text-pacho-navy/40 border border-dashed border-pacho-navy/20 rounded-lg">
                    <p>Esta página aún no tiene secciones de contenido.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {sections.map((section, index) => (
                        <SectionCard
                            key={section.id}
                            section={section}
                            index={index}
                            total={sections.length}
                            onToggleVisibility={() => handleToggleVisibility(section)}
                            onDelete={() => handleDeleteSection(section)}
                            onMove={dir => handleMoveSection(index, dir)}
                            onReload={reload}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

interface SectionCardProps {
    section: SectionData;
    index: number;
    total: number;
    onToggleVisibility: () => void;
    onDelete: () => void;
    onMove: (direction: -1 | 1) => void;
    onReload: () => Promise<void>;
}

const SectionCard: React.FC<SectionCardProps> = ({ section, index, total, onToggleVisibility, onDelete, onMove, onReload }) => {
    const confirm = useConfirm();
    const [showContentForm, setShowContentForm] = useState(false);
    const [contentType, setContentType] = useState<ContentType>(DEFAULT_CONTENT_TYPE[section.type]);
    const [payload, setPayload] = useState<ContentPayload>({});
    const [editingContentId, setEditingContentId] = useState<number | null>(null);
    const [lockContentType, setLockContentType] = useState(false);
    const [savingContent, setSavingContent] = useState(false);

    const [showEditSectionForm, setShowEditSectionForm] = useState(false);
    const [editSection, setEditSection] = useState<{ type: SectionType; layout: Layout; title: string }>({
        type: section.type,
        layout: section.layout,
        title: section.title ?? '',
    });
    const [savingSection, setSavingSectionMeta] = useState(false);
    const [sectionError, setSectionError] = useState('');

    // Cada apertura incrementa el contador para volver a desplazar la vista aunque el
    // formulario ya estuviera abierto (p. ej. al pasar a editar otro bloque de contenido).
    const editSectionFormRef = useRef<HTMLFormElement>(null);
    const contentFormRef = useRef<HTMLFormElement>(null);
    const [editSectionFocusTick, setEditSectionFocusTick] = useState(0);
    const [contentFocusTick, setContentFocusTick] = useState(0);

    useEffect(() => {
        if (editSectionFocusTick) scrollToForm(editSectionFormRef.current);
    }, [editSectionFocusTick]);

    useEffect(() => {
        if (contentFocusTick) scrollToForm(contentFormRef.current);
    }, [contentFocusTick]);

    const openEditSectionForm = () => {
        setEditSection({ type: section.type, layout: section.layout, title: section.title ?? '' });
        setSectionError('');
        setShowEditSectionForm(true);
        setEditSectionFocusTick(t => t + 1);
    };

    const handleUpdateSection = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingSectionMeta(true);
        setSectionError('');
        try {
            await apiClient.put(`/admin/sections/${section.id}`, editSection);
            setShowEditSectionForm(false);
            await onReload();
        } catch (caught) {
            const err = caught as ApiError;
            setSectionError(err.response?.data?.message ?? 'No se pudo actualizar la sección.');
        } finally {
            setSavingSectionMeta(false);
        }
    };

    const contents = section.section_contents ?? [];
    // El banner y las secciones de texto+imagen usan las imágenes como pieza central,
    // así que tienen una galería propia arriba en vez de esconderlas en la lista genérica.
    const showsImageGallery = section.type === 'banner' || section.type === 'text_image';
    const imageContents = showsImageGallery ? contents.filter(c => c.content_type === 'image') : [];
    const otherContents = showsImageGallery ? contents.filter(c => c.content_type !== 'image') : contents;

    const openNewContentForm = () => {
        setEditingContentId(null);
        setLockContentType(false);
        setContentType(DEFAULT_CONTENT_TYPE[section.type]);
        setPayload({});
        setShowContentForm(true);
        setContentFocusTick(t => t + 1);
    };

    const openNewImageForm = () => {
        setEditingContentId(null);
        setLockContentType(true);
        setContentType('image');
        setPayload({});
        setShowContentForm(true);
        setContentFocusTick(t => t + 1);
    };

    const openEditContentForm = (content: SectionContentData) => {
        setEditingContentId(content.id);
        setLockContentType(false);
        setContentType(content.content_type);
        setPayload(content.payload ?? {});
        setShowContentForm(true);
        setContentFocusTick(t => t + 1);
    };

    const handleSubmitContent = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingContent(true);
        try {
            if (editingContentId) {
                await apiClient.put(`/admin/section-contents/${editingContentId}`, { payload });
            } else {
                await apiClient.post(`/admin/sections/${section.id}/contents`, { content_type: contentType, payload });
            }
            setShowContentForm(false);
            await onReload();
        } catch (caught) {
            const err = caught as ApiError;
            alert(err.response?.data?.message ?? 'No se pudo guardar el contenido.');
        } finally {
            setSavingContent(false);
        }
    };

    const handleDeleteContent = async (content: SectionContentData) => {
        const ok = await confirm({
            title: 'Eliminar contenido',
            message: '¿Eliminar este bloque de contenido?',
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/section-contents/${content.id}`);
            await onReload();
        } catch {
            alert('No se pudo eliminar el contenido.');
        }
    };

    const handleMoveContent = async (list: SectionContentData[], idx: number, direction: -1 | 1) => {
        const target = idx + direction;
        if (target < 0 || target >= list.length) return;
        const a = list[idx];
        const b = list[target];
        try {
            await Promise.all([
                apiClient.put(`/admin/section-contents/${a.id}`, { order: b.order }),
                apiClient.put(`/admin/section-contents/${b.id}`, { order: a.order }),
            ]);
            await onReload();
        } catch {
            alert('No se pudo reordenar el contenido.');
        }
    };

    const handleQuickUpdateImage = async (content: SectionContentData, partialPayload: ContentPayload) => {
        try {
            await apiClient.put(`/admin/section-contents/${content.id}`, { payload: { ...content.payload, ...partialPayload } });
            await onReload();
        } catch {
            alert('No se pudo actualizar la imagen.');
        }
    };

    return (
        <div className="bg-white border border-pacho-navy/10 rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-paper-alt border-b border-pacho-navy/10">
                <div>
                    <p className="text-sm font-semibold text-pacho-navy">
                        {SECTION_TYPE_LABELS[section.type]}
                        {section.title && <span className="text-pacho-navy/50 font-normal"> · {section.title}</span>}
                    </p>
                    <p className="text-xs text-pacho-navy/50">{LAYOUT_LABELS[section.layout]} · Orden {section.order}</p>
                </div>
                <div className="flex items-center gap-1">
                    <button type="button" title="Subir" disabled={index === 0} onClick={() => onMove(-1)} className="p-1.5 text-pacho-navy/60 hover:text-pacho-navy disabled:opacity-30">
                        <ChevronUp size={16} />
                    </button>
                    <button type="button" title="Bajar" disabled={index === total - 1} onClick={() => onMove(1)} className="p-1.5 text-pacho-navy/60 hover:text-pacho-navy disabled:opacity-30">
                        <ChevronDown size={16} />
                    </button>
                    <button type="button" title={section.is_visible ? 'Ocultar' : 'Mostrar'} onClick={onToggleVisibility} className="p-1.5 text-pacho-navy/60 hover:text-pacho-navy">
                        {section.is_visible ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                    <button type="button" title="Editar sección" onClick={openEditSectionForm} className="p-1.5 text-pacho-navy/60 hover:text-pacho-navy">
                        <Pencil size={16} />
                    </button>
                    <button type="button" title="Eliminar sección" onClick={onDelete} className="p-1.5 text-red-500 hover:text-red-700">
                        <Trash2 size={16} />
                    </button>
                </div>
            </div>

            {showEditSectionForm && (
                <form ref={editSectionFormRef} onSubmit={handleUpdateSection} className="scroll-mt-24 bg-paper-alt border-b border-pacho-navy/10 p-4 space-y-3">
                    {sectionError && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-md px-3 py-2">{sectionError}</div>}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-pacho-navy/70 mb-1">Tipo de sección</label>
                            <select
                                className={inputClass}
                                value={editSection.type}
                                onChange={e => setEditSection(s => ({ ...s, type: e.target.value as SectionType }))}
                            >
                                {Object.entries(SECTION_TYPE_LABELS).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-pacho-navy/70 mb-1">Distribución</label>
                            <select
                                className={inputClass}
                                value={editSection.layout}
                                onChange={e => setEditSection(s => ({ ...s, layout: e.target.value as Layout }))}
                            >
                                {Object.entries(LAYOUT_LABELS).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-pacho-navy/70 mb-1">Título visible de la sección (opcional)</label>
                        <input
                            className={inputClass}
                            value={editSection.title}
                            onChange={e => setEditSection(s => ({ ...s, title: e.target.value }))}
                        />
                    </div>
                    <div className="flex gap-3 justify-end pt-1">
                        <button type="button" onClick={() => setShowEditSectionForm(false)} className="px-3 py-1.5 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-white">Cancelar</button>
                        <button type="submit" disabled={savingSection} className="px-3 py-1.5 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium">
                            {savingSection ? 'Guardando…' : 'Guardar cambios'}
                        </button>
                    </div>
                </form>
            )}

            {section.type === 'documents_catalog' ? (
                <div className="p-4">
                    <p className="text-xs text-pacho-navy/60 leading-relaxed">
                        Esta sección no lleva bloques de contenido: muestra automáticamente todos los documentos
                        cargados en{' '}
                        <Link to="/admin/documentos" className="font-medium text-pacho-blue hover:underline">Admin &gt; Documentos</Link>,
                        con buscador, filtros por año y vigencia y paginación. El diseño elegido define las columnas de la lista.
                    </p>
                </div>
            ) : (
            <div className="p-4 space-y-4">
                {showsImageGallery && (
                    <div>
                        <p className="text-xs font-medium text-pacho-navy/70 mb-2">
                            Imágenes {section.type === 'banner' ? 'del banner' : 'de la sección'}
                            {imageContents.length > 1 && <span className="text-pacho-navy/40 font-normal"> · se muestran como carrusel automático</span>}
                        </p>
                        <div className="flex flex-wrap gap-3">
                            {imageContents.map((content, idx) => (
                                <div key={content.id} className="w-28">
                                    <div className="relative w-28 h-28 rounded-md overflow-hidden border border-pacho-navy/10 bg-paper-alt">
                                        {content.payload?.image_url ? (
                                            <img
                                                src={content.payload.image_url}
                                                alt=""
                                                className="w-full h-full object-cover"
                                                style={{ objectPosition: content.payload.position ?? 'center' }}
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-pacho-navy/20">
                                                <ImagePlus size={20} />
                                            </div>
                                        )}
                                        <div className="absolute top-1 right-1 flex gap-1">
                                            <button type="button" title="Eliminar imagen" onClick={() => handleDeleteContent(content)} className="p-1 rounded-full bg-black/45 hover:bg-black/65 text-white">
                                                <X size={11} />
                                            </button>
                                        </div>
                                        <div className="absolute bottom-1 left-1 flex gap-1">
                                            <button type="button" title="Mover antes" disabled={idx === 0} onClick={() => handleMoveContent(imageContents, idx, -1)} className="p-1 rounded-full bg-black/45 hover:bg-black/65 text-white disabled:opacity-30">
                                                <ChevronUp size={11} />
                                            </button>
                                            <button type="button" title="Mover después" disabled={idx === imageContents.length - 1} onClick={() => handleMoveContent(imageContents, idx, 1)} className="p-1 rounded-full bg-black/45 hover:bg-black/65 text-white disabled:opacity-30">
                                                <ChevronDown size={11} />
                                            </button>
                                        </div>
                                    </div>
                                    {section.type === 'banner' ? (
                                        <select
                                            value={content.payload?.position ?? 'center'}
                                            onChange={e => handleQuickUpdateImage(content, { position: e.target.value as ImagePosition })}
                                            className="w-full mt-1 text-[11px] border border-pacho-navy/15 rounded px-1 py-0.5"
                                        >
                                            {(Object.entries(IMAGE_POSITION_LABELS) as [ImagePosition, string][]).map(([value, label]) => (
                                                <option key={value} value={value}>{label}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <select
                                            value={content.payload?.size ?? 'medium'}
                                            onChange={e => handleQuickUpdateImage(content, { size: e.target.value as ImageSize })}
                                            className="w-full mt-1 text-[11px] border border-pacho-navy/15 rounded px-1 py-0.5"
                                        >
                                            {(Object.entries(IMAGE_SIZE_LABELS) as [ImageSize, string][]).map(([value, label]) => (
                                                <option key={value} value={value}>{label}</option>
                                            ))}
                                        </select>
                                    )}
                                </div>
                            ))}

                            <button
                                type="button"
                                onClick={openNewImageForm}
                                className="w-28 h-28 rounded-md border-2 border-dashed border-pacho-navy/25 hover:border-pacho-green hover:text-pacho-green text-pacho-navy/40 flex flex-col items-center justify-center gap-1 text-xs transition-colors"
                            >
                                <ImagePlus size={20} />
                                Agregar imagen
                            </button>
                        </div>
                    </div>
                )}

                {otherContents.length === 0 && !showsImageGallery && !showContentForm && (
                    <p className="text-xs text-pacho-navy/40 italic">Sin bloques de contenido aún.</p>
                )}

                {otherContents.map((content, idx) => (
                    <div key={content.id} className="flex items-start justify-between gap-3 border border-pacho-navy/10 rounded-md px-3 py-2">
                        <div className="flex items-start gap-3 text-xs">
                            {content.content_type === 'image' && content.payload?.image_url && (
                                <img src={content.payload.image_url} alt="" className="w-10 h-10 object-cover rounded-md border border-pacho-navy/10 shrink-0" />
                            )}
                            <div>
                                <span className="inline-block px-1.5 py-0.5 rounded bg-pacho-blue/10 text-pacho-blue font-semibold mb-1">
                                    {CONTENT_TYPE_LABELS[content.content_type]}
                                </span>
                                <p className="text-pacho-navy/70">
                                    {content.payload?.title || content.payload?.headline || content.payload?.alt_text || '(sin título)'}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                            <button type="button" title="Subir" disabled={idx === 0} onClick={() => handleMoveContent(otherContents, idx, -1)} className="p-1 text-pacho-navy/50 hover:text-pacho-navy disabled:opacity-30">
                                <ChevronUp size={14} />
                            </button>
                            <button type="button" title="Bajar" disabled={idx === otherContents.length - 1} onClick={() => handleMoveContent(otherContents, idx, 1)} className="p-1 text-pacho-navy/50 hover:text-pacho-navy disabled:opacity-30">
                                <ChevronDown size={14} />
                            </button>
                            <button type="button" title="Editar" onClick={() => openEditContentForm(content)} className="p-1 text-pacho-navy/50 hover:text-pacho-navy">
                                <Pencil size={14} />
                            </button>
                            <button type="button" title="Eliminar" onClick={() => handleDeleteContent(content)} className="p-1 text-red-500 hover:text-red-700">
                                <Trash2 size={14} />
                            </button>
                        </div>
                    </div>
                ))}

                {showContentForm ? (
                    <form ref={contentFormRef} onSubmit={handleSubmitContent} className="scroll-mt-24 bg-paper-alt border border-pacho-navy/10 rounded-md p-3 space-y-3">
                        <div className="flex items-center justify-between">
                            {editingContentId || lockContentType ? (
                                <p className="text-xs font-medium text-pacho-navy/70">{CONTENT_TYPE_LABELS[contentType]}</p>
                            ) : (
                                <select
                                    className={`${inputClass} max-w-xs`}
                                    value={contentType}
                                    onChange={e => { setContentType(e.target.value as ContentType); setPayload({}); }}
                                >
                                    {Object.entries(CONTENT_TYPE_LABELS).map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            )}
                            <button type="button" onClick={() => setShowContentForm(false)} className="text-pacho-navy/40 hover:text-pacho-navy">
                                <X size={16} />
                            </button>
                        </div>

                        <SectionContentForm contentType={contentType} payload={payload} onChange={setPayload} sectionType={section.type} />

                        <div className="flex gap-3 justify-end pt-1">
                            <button type="submit" disabled={savingContent} className="px-3 py-1.5 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium">
                                {savingContent ? 'Guardando…' : editingContentId ? 'Guardar cambios' : 'Agregar contenido'}
                            </button>
                        </div>
                    </form>
                ) : (
                    <button
                        type="button"
                        onClick={openNewContentForm}
                        className="text-xs font-medium text-pacho-blue hover:underline flex items-center gap-1"
                    >
                        <Plus size={13} /> Agregar bloque de {showsImageGallery ? 'texto' : 'contenido'}
                    </button>
                )}
            </div>
            )}
        </div>
    );
};