import React, { useEffect, useState, useCallback, useRef } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { Pagination } from '../../components/common/Pagination';
import { useAuth } from '../../context/AuthContext';
import { Inbox, Paperclip, Clock, X } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';
import { PQRSD_TYPE_LABELS, labelOf } from '../../utils/pqrsdLabels';

interface Pqrsd {
    id: number;
    filing_number: string;
    pqrsd_type: string;
    applicant_type: string;
    status: string;
    applicant_full_name: string;
    subject: string;
    created_at: string;
    response_deadline?: string;
}

interface PqrsdLog {
    id: number;
    action: string;
    previous_status: string | null;
    new_status: string | null;
    notes: string | null;
    created_at: string;
    user: { id: number; name: string } | null;
}

interface PqrsdDetail extends Pqrsd {
    description: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    id_type: string | null;
    id_number: string | null;
    attached_file_path: string | null;
    response_notes: string | null;
    responded_at: string | null;
    /** Autorización de tratamiento de datos (Ley 1581 de 2012); null en radicados anteriores. */
    data_consent_at?: string | null;
    logs: PqrsdLog[];
}

const statusColors: Record<string, string> = {
    radicado: 'bg-blue-100 text-blue-700',
    en_tramite: 'bg-yellow-100 text-yellow-700',
    respondido: 'bg-green-100 text-green-700',
    archivado: 'bg-gray-100 text-gray-600',
};

const statusLabels: Record<string, string> = {
    radicado: 'Radicado',
    en_tramite: 'En Trámite',
    respondido: 'Respondido',
    archivado: 'Archivado',
};

const applicantTypeLabels: Record<string, string> = {
    natural: 'Persona natural',
    juridica: 'Persona jurídica',
    anonimo: 'Anónimo',
};

const logActionLabels: Record<string, string> = {
    radicado_creado: 'Radicación',
    cambio_estado: 'Cambio de estado',
};

const formatDateTime = (value: string) =>
    new Date(value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

// El backend entrega 'Y-m-d H:i:s' (sin zona): se normaliza a ISO local para
// que todos los navegadores lo interpreten; si no se puede, se muestra tal cual.
const formatConsentDate = (value: string) => {
    const date = new Date(value.includes('T') ? value : value.replace(' ', 'T'));
    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
};

const AdminPqrsdPage: React.FC = () => {
    const { hasPermission } = useAuth();
    const canUpdateStatus = hasPermission('pqrsd.update_status');
    const [pqrsds, setPqrsds] = useState<Pqrsd[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<Pqrsd | null>(null);
    const [detail, setDetail] = useState<PqrsdDetail | null>(null);
    const [isDetailLoading, setIsDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [newStatus, setNewStatus] = useState('');
    const [notes, setNotes] = useState('');
    const [responseNotes, setResponseNotes] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1 });
    // Evita que una respuesta lenta de una búsqueda anterior pise a la más reciente.
    const requestIdRef = useRef(0);
    const detailRequestIdRef = useRef(0);

    // Debounce de la búsqueda: espera 300 ms sin escribir y vuelve a la página 1.
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchPqrsds = useCallback(async () => {
        const requestId = ++requestIdRef.current;
        setIsLoading(true);
        try {
            const params: Record<string, string | number> = { page, per_page: 15 };
            if (debouncedSearch) params.search = debouncedSearch;
            if (statusFilter) params.status = statusFilter;
            const res = await apiClient.get('/admin/pqrsd', { params });
            if (requestId !== requestIdRef.current) return;
            setPqrsds(res.data.data);
            setMeta({
                total: res.data.total ?? 0,
                current_page: res.data.current_page ?? 1,
                last_page: res.data.last_page ?? 1,
            });
        } catch (e) {
            if (requestId === requestIdRef.current) console.error(e);
        } finally {
            if (requestId === requestIdRef.current) setIsLoading(false);
        }
    }, [page, debouncedSearch, statusFilter]);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { fetchPqrsds(); }, [fetchPqrsds]);

    const loadDetail = async (id: number) => {
        const requestId = ++detailRequestIdRef.current;
        setIsDetailLoading(true);
        setDetailError(null);
        try {
            const res = await apiClient.get(`/admin/pqrsd/${id}`);
            if (requestId !== detailRequestIdRef.current) return;
            const data: PqrsdDetail = res.data.data;
            setDetail(data);
            setNewStatus(data.status);
            setResponseNotes(data.response_notes ?? '');
        } catch (caught) {
            const e = caught as ApiError;
            if (requestId !== detailRequestIdRef.current) return;
            setDetailError(e.response?.data?.message ?? 'No se pudo cargar el detalle del radicado.');
        } finally {
            if (requestId === detailRequestIdRef.current) setIsDetailLoading(false);
        }
    };

    const openRecord = (p: Pqrsd) => {
        setSelected(p);
        setDetail(null);
        setNewStatus(p.status);
        setNotes('');
        setResponseNotes('');
        setFormError(null);
        setFieldErrors({});
        loadDetail(p.id);
    };

    const closeModal = () => {
        detailRequestIdRef.current++;
        setSelected(null);
        setDetail(null);
    };

    const handleDownloadAttachment = async () => {
        if (!selected) return;
        setIsDownloading(true);
        try {
            const res = await apiClient.get(`/admin/pqrsd/${selected.id}/attachment`, { responseType: 'blob' });
            const blob: Blob = res.data;
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = detail?.attached_file_path?.split('/').pop() || `adjunto-${selected.filing_number}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (caught) {
            const e = caught as ApiError;
            let message = 'No se pudo descargar el archivo adjunto.';
            // Con responseType 'blob' el cuerpo del error también llega como Blob.
            const data = e.response?.data;
            if (data instanceof Blob) {
                try {
                    const parsed = JSON.parse(await data.text());
                    if (parsed?.message) message = parsed.message;
                } catch {
                    // Cuerpo no JSON: se deja el mensaje genérico.
                }
            }
            alert(message);
        } finally {
            setIsDownloading(false);
        }
    };

    const handleStatusUpdate = async () => {
        if (!selected || !newStatus) return;
        setFormError(null);
        setFieldErrors({});
        if (newStatus === 'respondido' && !responseNotes.trim()) {
            setFieldErrors({ response_notes: 'La respuesta oficial es obligatoria para marcar el radicado como respondido.' });
            return;
        }
        setIsSaving(true);
        try {
            const body: Record<string, string> = { status: newStatus };
            if (notes.trim()) body.notes = notes.trim();
            if (responseNotes.trim()) body.response_notes = responseNotes.trim();
            await apiClient.patch(`/admin/pqrsd/${selected.id}/status`, body);
            closeModal();
            fetchPqrsds();
        } catch (caught) {
            const e = caught as ApiError;
            const data = e.response?.data;
            if (e.response?.status === 422 && data?.errors) {
                const mapped: Record<string, string> = {};
                Object.entries(data.errors as Record<string, string[]>).forEach(([field, messages]) => {
                    mapped[field] = Array.isArray(messages) ? messages[0] : String(messages);
                });
                setFieldErrors(mapped);
                if (!mapped.response_notes && !mapped.notes && !mapped.status) {
                    setFormError(data.message ?? 'Revisa los datos ingresados.');
                }
            } else {
                setFormError(data?.message ?? 'Error al actualizar estado');
            }
        } finally {
            setIsSaving(false);
        }
    };

    const responseRequired = newStatus === 'respondido';

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            {/* Sidebar */}
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                {/* Main */}
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="mb-6">
                        <h1 className="font-display text-2xl font-semibold text-pacho-navy">Gestión de PQRSD</h1>
                        <p className="text-sm text-pacho-navy/60 mt-1">Bandeja de radicados ciudadanos · Total: <strong>{meta.total}</strong></p>
                    </div>

                    {/* Filters */}
                    <div className="flex flex-wrap gap-3 mb-6">
                        <input
                            type="search"
                            placeholder="Buscar por radicado, nombre o cédula…"
                            aria-label="Buscar PQRSD"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="flex-1 min-w-60 px-4 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                        />
                        <select
                            value={statusFilter}
                            aria-label="Filtrar por estado"
                            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                            className="px-4 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                        >
                            <option value="">Todos los estados</option>
                            <option value="radicado">Radicado</option>
                            <option value="en_tramite">En Trámite</option>
                            <option value="respondido">Respondido</option>
                            <option value="archivado">Archivado</option>
                        </select>
                    </div>

                    {/* Table */}
                    <div className="bg-white rounded-lg border border-pacho-navy/10 overflow-hidden">
                        {isLoading ? (
                            <div className="flex justify-center py-16">
                                <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                            </div>
                        ) : pqrsds.length === 0 ? (
                            <div className="text-center py-16 text-pacho-navy/40">
                                <Inbox size={40} className="mx-auto mb-3" />
                                <p>No se encontraron PQRSD con los filtros aplicados.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[640px] text-sm">
                                    <thead className="bg-paper-alt border-b border-pacho-navy/10">
                                        <tr>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Radicado</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Tipo</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Solicitante</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Asunto</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Estado</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Fecha</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-pacho-navy/10">
                                        {pqrsds.map(p => (
                                            <tr key={p.id} className="hover:bg-paper-alt transition-colors">
                                                <td className="py-3 px-4 font-mono text-xs text-pacho-green font-bold">{p.filing_number}</td>
                                                <td className="py-3 px-4">{labelOf(PQRSD_TYPE_LABELS, p.pqrsd_type)}</td>
                                                <td className="py-3 px-4">{p.applicant_full_name || 'Anónimo'}</td>
                                                <td className="py-3 px-4 max-w-xs truncate text-pacho-navy/70">{p.subject}</td>
                                                <td className="py-3 px-4">
                                                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${statusColors[p.status] || 'bg-gray-100 text-gray-600'}`}>
                                                        {statusLabels[p.status] || p.status}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-pacho-navy/50 text-xs">{new Date(p.created_at).toLocaleDateString('es-CO')}</td>
                                                <td className="py-3 px-4">
                                                    <button
                                                        onClick={() => openRecord(p)}
                                                        className="text-pacho-blue hover:underline text-xs font-medium"
                                                    >
                                                        {canUpdateStatus ? 'Gestionar' : 'Ver detalle'}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <Pagination
                        className="mt-4"
                        currentPage={meta.current_page}
                        lastPage={meta.last_page}
                        total={meta.total}
                        onPageChange={setPage}
                        label="Paginación de PQRSD"
                    />

                    {/* Modal de detalle y gestión de estado */}
                    {selected && (
                        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="pqrsd-modal-title">
                            <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl max-h-[90vh] flex flex-col">
                                <div className="p-6 border-b border-pacho-navy/10 flex items-start justify-between gap-4">
                                    <div>
                                        <h2 id="pqrsd-modal-title" className="font-display text-lg font-semibold text-pacho-navy">
                                            {canUpdateStatus ? 'Gestionar PQRSD' : 'Detalle de PQRSD'}
                                        </h2>
                                        <p className="text-sm text-pacho-navy/50 mt-0.5 font-mono">{selected.filing_number}</p>
                                    </div>
                                    <button onClick={closeModal} aria-label="Cerrar" className="text-pacho-navy/50 hover:text-pacho-navy">
                                        <X size={20} />
                                    </button>
                                </div>
                                <div className="p-6 space-y-5 overflow-y-auto">
                                    <div className="grid sm:grid-cols-2 gap-4">
                                        <div>
                                            <p className="text-sm font-medium text-pacho-navy/80 mb-1">Solicitante</p>
                                            <p className="text-sm text-pacho-navy/70">
                                                {(detail?.applicant_full_name ?? selected.applicant_full_name) || 'Anónimo'}
                                                {selected.applicant_type && (
                                                    <span className="block text-xs text-pacho-navy/50">{applicantTypeLabels[selected.applicant_type] ?? selected.applicant_type}</span>
                                                )}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-pacho-navy/80 mb-1">Tipo</p>
                                            <p className="text-sm text-pacho-navy/70">{labelOf(PQRSD_TYPE_LABELS, selected.pqrsd_type)}</p>
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-pacho-navy/80 mb-1">Asunto</p>
                                        <p className="text-sm text-pacho-navy/70">{selected.subject}</p>
                                    </div>

                                    {isDetailLoading ? (
                                        <div className="flex justify-center py-6">
                                            <div className="animate-spin rounded-full h-6 w-6 border-4 border-pacho-green border-t-transparent"></div>
                                        </div>
                                    ) : detailError ? (
                                        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">{detailError}</p>
                                    ) : detail && (
                                        <>
                                            <div>
                                                <p className="text-sm font-medium text-pacho-navy/80 mb-1">Descripción</p>
                                                <p className="text-sm text-pacho-navy/70 whitespace-pre-line bg-paper-alt rounded-md p-3">{detail.description}</p>
                                            </div>

                                            <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                                {detail.id_number && (
                                                    <p><span className="font-medium text-pacho-navy/80">Identificación:</span> <span className="text-pacho-navy/70">{detail.id_type} {detail.id_number}</span></p>
                                                )}
                                                {detail.email && (
                                                    <p><span className="font-medium text-pacho-navy/80">Correo:</span> <span className="text-pacho-navy/70 break-all">{detail.email}</span></p>
                                                )}
                                                {detail.phone && (
                                                    <p><span className="font-medium text-pacho-navy/80">Teléfono:</span> <span className="text-pacho-navy/70">{detail.phone}</span></p>
                                                )}
                                                {detail.address && (
                                                    <p><span className="font-medium text-pacho-navy/80">Dirección:</span> <span className="text-pacho-navy/70">{detail.address}</span></p>
                                                )}
                                                {!detail.id_number && !detail.email && !detail.phone && !detail.address && (
                                                    <p className="text-pacho-navy/50 sm:col-span-2">Sin datos de contacto registrados.</p>
                                                )}
                                                <p className="sm:col-span-2">
                                                    <span className="font-medium text-pacho-navy/80">Autorización de datos personales:</span>{' '}
                                                    {detail.data_consent_at ? (
                                                        <span className="text-pacho-navy/70">{formatConsentDate(detail.data_consent_at)}</span>
                                                    ) : (
                                                        <span className="text-pacho-navy/50 italic">No registrada (radicado anterior a la autorización)</span>
                                                    )}
                                                </p>
                                            </div>

                                            {detail.attached_file_path && (
                                                <button
                                                    type="button"
                                                    onClick={handleDownloadAttachment}
                                                    disabled={isDownloading}
                                                    className="inline-flex items-center gap-2 px-3 py-2 text-sm border border-pacho-navy/20 rounded-md hover:bg-paper-alt disabled:opacity-50 transition-colors"
                                                >
                                                    <Paperclip size={14} aria-hidden="true" />
                                                    {isDownloading ? 'Descargando…' : 'Descargar archivo adjunto'}
                                                </button>
                                            )}

                                            {!canUpdateStatus && detail.response_notes && (
                                                <div>
                                                    <p className="text-sm font-medium text-pacho-navy/80 mb-1">Respuesta oficial</p>
                                                    <p className="text-sm text-pacho-navy/70 whitespace-pre-line bg-paper-alt rounded-md p-3">{detail.response_notes}</p>
                                                </div>
                                            )}

                                            {/* Línea de tiempo de trazabilidad */}
                                            <div>
                                                <p className="text-sm font-medium text-pacho-navy/80 mb-2">Historial de trazabilidad</p>
                                                {detail.logs && detail.logs.length > 0 ? (
                                                    <ol className="border-l-2 border-pacho-navy/10 ml-2 space-y-3">
                                                        {detail.logs.map(log => (
                                                            <li key={log.id} className="pl-4 relative">
                                                                <span className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full bg-pacho-green" aria-hidden="true"></span>
                                                                <p className="text-xs text-pacho-navy/50 flex items-center gap-1">
                                                                    <Clock size={12} aria-hidden="true" /> {formatDateTime(log.created_at)} · {log.user?.name ?? 'Sistema / Ciudadano'}
                                                                </p>
                                                                <p className="text-sm text-pacho-navy">
                                                                    {logActionLabels[log.action] ?? log.action}
                                                                    {log.new_status && (
                                                                        <>: {log.previous_status ? `${statusLabels[log.previous_status] ?? log.previous_status} → ` : ''}{statusLabels[log.new_status] ?? log.new_status}</>
                                                                    )}
                                                                </p>
                                                                {log.notes && <p className="text-xs text-pacho-navy/70 whitespace-pre-line mt-0.5">{log.notes}</p>}
                                                            </li>
                                                        ))}
                                                    </ol>
                                                ) : (
                                                    <p className="text-sm text-pacho-navy/50">Sin registros de trazabilidad.</p>
                                                )}
                                            </div>
                                        </>
                                    )}

                                    {canUpdateStatus && (
                                        <div className="space-y-4 border-t border-pacho-navy/10 pt-4">
                                            <div>
                                                <label htmlFor="new-status" className="block text-sm font-medium text-pacho-navy/80 mb-1">Nuevo Estado</label>
                                                <select
                                                    id="new-status"
                                                    value={newStatus}
                                                    onChange={e => setNewStatus(e.target.value)}
                                                    className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                                >
                                                    <option value="radicado">Radicado</option>
                                                    <option value="en_tramite">En Trámite</option>
                                                    <option value="respondido">Respondido</option>
                                                    <option value="archivado">Archivado</option>
                                                </select>
                                                {fieldErrors.status && <p className="text-xs text-red-700 mt-1">{fieldErrors.status}</p>}
                                            </div>
                                            <div>
                                                <label htmlFor="response-notes" className="block text-sm font-medium text-pacho-navy/80 mb-1">
                                                    Respuesta oficial al ciudadano{responseRequired && <span className="text-red-600"> *</span>}
                                                </label>
                                                <textarea
                                                    id="response-notes"
                                                    value={responseNotes}
                                                    onChange={e => setResponseNotes(e.target.value)}
                                                    rows={5}
                                                    maxLength={5000}
                                                    required={responseRequired}
                                                    aria-invalid={!!fieldErrors.response_notes}
                                                    aria-describedby="response-notes-help"
                                                    placeholder="Texto de la respuesta que verá el ciudadano al consultar su radicado…"
                                                    className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green resize-y"
                                                ></textarea>
                                                <p id="response-notes-help" className="text-xs text-pacho-navy/50 mt-1">
                                                    Visible para el ciudadano. {responseRequired ? 'Obligatoria para el estado Respondido. ' : ''}{responseNotes.length}/5000
                                                </p>
                                                {fieldErrors.response_notes && <p className="text-xs text-red-700 mt-1">{fieldErrors.response_notes}</p>}
                                            </div>
                                            <div>
                                                <label htmlFor="status-notes" className="block text-sm font-medium text-pacho-navy/80 mb-1">Nota interna de trazabilidad</label>
                                                <textarea
                                                    id="status-notes"
                                                    value={notes}
                                                    onChange={e => setNotes(e.target.value)}
                                                    rows={3}
                                                    maxLength={1000}
                                                    aria-invalid={!!fieldErrors.notes}
                                                    placeholder="Nota interna que queda en el historial (no visible para el ciudadano)…"
                                                    className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green resize-none"
                                                ></textarea>
                                                <p className="text-xs text-pacho-navy/50 mt-1">{notes.length}/1000</p>
                                                {fieldErrors.notes && <p className="text-xs text-red-700 mt-1">{fieldErrors.notes}</p>}
                                            </div>
                                            {formError && (
                                                <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">{formError}</p>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div className="p-6 border-t border-pacho-navy/10 flex gap-3 justify-end">
                                    <button
                                        onClick={closeModal}
                                        className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt transition-colors"
                                    >
                                        {canUpdateStatus ? 'Cancelar' : 'Cerrar'}
                                    </button>
                                    {canUpdateStatus && (
                                        <button
                                            id="btn-save-pqrsd-status"
                                            onClick={handleStatusUpdate}
                                            disabled={isSaving || isDetailLoading}
                                            className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium transition-colors flex items-center gap-2"
                                        >
                                            {isSaving ? (
                                                <><span className="inline-block animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent"></span>Guardando…</>
                                            ) : 'Guardar Cambios'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminPqrsdPage;