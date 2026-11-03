import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { useInstitutionalSettings } from '../../context/InstitutionalSettingsContext';
import escudoPacho from '../../assets/brand/escudo-pacho.png';
import { ImagePlus, Save, X, CheckCircle2 } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

type FieldKind = 'text' | 'textarea' | 'url' | 'email' | 'image';

interface FieldDef {
    key: string;
    label: string;
    kind: FieldKind;
    help?: string;
}

/**
 * Campos agrupados por dónde se ven en el portal. Las claves de la BD que no
 * estén aquí aparecen en "Otros datos institucionales", así ninguna queda
 * sin poder editarse.
 */
const GROUPS: { title: string; description: string; fields: FieldDef[] }[] = [
    {
        title: 'Identidad institucional',
        description: 'Se muestra en el encabezado, el pie de página, el banner y el panel administrativo.',
        fields: [
            { key: 'logo_url', label: 'Logo de la Personería', kind: 'image', help: 'Si se deja vacío se usa el escudo incluido en el portal. Cambia en la web y en el admin.' },
            { key: 'logo_alt_text', label: 'Texto alternativo del logo', kind: 'text', help: 'Lo leen los lectores de pantalla (WCAG 2.1 AA).' },
            { key: 'favicon_url', label: 'Favicon', kind: 'image', help: 'Ícono de la pestaña del navegador (PNG o SVG cuadrado). Si se deja vacío se usa el actual.' },
            { key: 'entity_display_name', label: 'Nombre visible', kind: 'text', help: 'Título del encabezado y del pie de página.' },
            { key: 'entity_tagline', label: 'Leyenda del encabezado', kind: 'text', help: 'Texto debajo del nombre en el encabezado del portal.' },
            { key: 'entity_name', label: 'Nombre completo (copyright)', kind: 'text' },
            { key: 'entity_nit', label: 'NIT', kind: 'text' },
            { key: 'entity_description', label: 'Descripción (pie de página)', kind: 'textarea' },
            { key: 'resolution_badge', label: 'Insignia de resolución (pie de página)', kind: 'text' },
        ],
    },
    {
        title: 'Sede y contacto',
        description: 'La dirección y el correo de contacto también se muestran en el encabezado.',
        fields: [
            { key: 'address', label: 'Dirección', kind: 'text' },
            { key: 'office_hours', label: 'Horario de atención', kind: 'textarea', help: 'Cada línea se muestra en un renglón aparte.' },
            { key: 'email_contact', label: 'Correo de contacto', kind: 'email' },
            { key: 'email_notifications', label: 'Correo de notificaciones judiciales', kind: 'email' },
            { key: 'phone_switchboard', label: 'Teléfono conmutador', kind: 'text' },
            { key: 'phone_mobile', label: 'Teléfono móvil', kind: 'text' },
            { key: 'phone_toll_free', label: 'Línea de atención gratuita', kind: 'text' },
            { key: 'phone_anticorruption', label: 'Línea anticorrupción', kind: 'text' },
        ],
    },
    {
        title: 'Redes sociales',
        description: 'Solo se muestra en el pie de página el ícono de las redes que tengan URL.',
        fields: [
            { key: 'facebook_url', label: 'Facebook', kind: 'url' },
            { key: 'instagram_url', label: 'Instagram', kind: 'url' },
            { key: 'x_url', label: 'X (Twitter)', kind: 'url' },
            { key: 'youtube_url', label: 'YouTube', kind: 'url' },
            { key: 'tiktok_url', label: 'TikTok', kind: 'url' },
        ],
    },
    {
        title: 'Barra inferior',
        description: 'Franja final del pie de página.',
        fields: [
            { key: 'compliance_text', label: 'Texto de cumplimiento normativo', kind: 'text' },
        ],
    },
];

const KNOWN_KEYS = new Set(GROUPS.flatMap(g => g.fields.map(f => f.key)));

const inputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green';

const AdminSettingsPage: React.FC = () => {
    const { refresh } = useInstitutionalSettings();
    const [original, setOriginal] = useState<Record<string, string>>({});
    const [values, setValues] = useState<Record<string, string>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [uploadingKey, setUploadingKey] = useState<string | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [message, setMessage] = useState('');
    const [generalError, setGeneralError] = useState('');

    const load = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiClient.get('/admin/settings');
            const map: Record<string, string> = {};
            for (const row of res.data.data ?? []) map[row.key] = row.value ?? '';
            setOriginal(map);
            setValues(map);
        } catch {
            setGeneralError('No se pudo cargar la configuración institucional.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { load(); }, [load]);

    const set = (key: string, value: string) => {
        setValues(v => ({ ...v, [key]: value }));
        setMessage('');
    };

    const handleUpload = async (key: string, file: File) => {
        setUploadingKey(key);
        setErrors(e => ({ ...e, [key]: '' }));
        try {
            const form = new FormData();
            form.append('file', file);
            form.append('alt_text', key === 'favicon_url' ? 'Favicon del portal' : (values.logo_alt_text || 'Logo institucional'));
            const res = await apiClient.post('/admin/media', form, { headers: { 'Content-Type': 'multipart/form-data' } });
            const url: string = res.data.data?.url ?? '';
            if (url.length > 255) {
                setErrors(e => ({ ...e, [key]: 'La URL de la imagen supera los 255 caracteres permitidos.' }));
                return;
            }
            set(key, url);
        } catch (caught) {
            const err = caught as ApiError;
            setErrors(e => ({ ...e, [key]: err.response?.data?.message ?? 'No se pudo subir la imagen.' }));
        } finally {
            setUploadingKey(null);
        }
    };

    const changedKeys = Object.keys(values).filter(k => (values[k] ?? '') !== (original[k] ?? ''));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (changedKeys.length === 0) return;
        setIsSaving(true);
        setErrors({});
        setGeneralError('');
        setMessage('');
        try {
            const settings = Object.fromEntries(changedKeys.map(k => [k, values[k]]));
            await apiClient.put('/admin/settings', { settings });
            await load();
            // El logo, la leyenda y el favicon cambian de inmediato en el admin y el portal.
            await refresh();
            setMessage('Configuración guardada. Los cambios ya se ven en el portal.');
        } catch (caught) {
            const err = caught as ApiError;
            const apiErrors: Record<string, string[]> = err.response?.data?.errors ?? {};
            const mapped: Record<string, string> = {};
            for (const [field, msgs] of Object.entries(apiErrors)) {
                mapped[field.replace(/^settings\./, '')] = msgs[0];
            }
            setErrors(mapped);
            setGeneralError(err.response?.data?.message ?? 'No se pudo guardar la configuración.');
        } finally {
            setIsSaving(false);
        }
    };

    const otherKeys = Object.keys(original).filter(k => !KNOWN_KEYS.has(k)).sort();
    const groups = otherKeys.length > 0
        ? [...GROUPS, {
            title: 'Otros datos institucionales',
            description: 'Datos de referencia que hoy no se muestran en el portal.',
            fields: otherKeys.map(k => ({ key: k, label: k, kind: 'text' as FieldKind })),
        }]
        : GROUPS;

    const renderField = (field: FieldDef) => {
        const id = `setting-${field.key}`;
        const value = values[field.key] ?? '';
        const error = errors[field.key];

        let control: React.ReactNode;
        if (field.kind === 'textarea') {
            control = <textarea id={id} rows={3} className={inputClass} value={value} onChange={e => set(field.key, e.target.value)} />;
        } else if (field.kind === 'image') {
            const isFavicon = field.key === 'favicon_url';
            const preview = value || (isFavicon ? '/favicon.png' : escudoPacho);
            control = (
                <div className="space-y-2">
                    <div className="flex items-center gap-3">
                        <div className={`${isFavicon ? 'w-10 h-10' : 'w-16 h-16'} rounded-md border border-pacho-navy/10 bg-paper-alt flex items-center justify-center p-1.5 shrink-0`}>
                            <img src={preview} alt="" className="max-w-full max-h-full object-contain" />
                        </div>
                        <label className={`flex items-center gap-2 px-3 py-2 border border-dashed rounded-md text-xs transition-colors ${uploadingKey === field.key
                                ? 'border-pacho-navy/15 text-pacho-navy/30 cursor-not-allowed'
                                : 'border-pacho-navy/30 text-pacho-navy/60 hover:border-pacho-green hover:text-pacho-green cursor-pointer'
                            }`}>
                            <ImagePlus size={15} />
                            {uploadingKey === field.key ? 'Subiendo…' : 'Subir imagen (JPG, PNG, WEBP o SVG · máx. 5 MB)'}
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/svg+xml"
                                disabled={uploadingKey !== null}
                                onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(field.key, f); e.target.value = ''; }}
                                className="hidden"
                            />
                        </label>
                        {value && (
                            <button type="button" onClick={() => set(field.key, '')} className="text-xs text-red-500 hover:underline flex items-center gap-1">
                                <X size={13} /> Usar el predeterminado
                            </button>
                        )}
                    </div>
                    <input id={id} type="url" maxLength={255} className={inputClass} value={value} onChange={e => set(field.key, e.target.value)} placeholder="O pega la URL de la imagen: https://..." />
                </div>
            );
        } else {
            control = (
                <input
                    id={id}
                    type={field.kind === 'url' ? 'url' : field.kind === 'email' ? 'email' : 'text'}
                    maxLength={field.kind === 'text' ? 2000 : 255}
                    className={inputClass}
                    value={value}
                    onChange={e => set(field.key, e.target.value)}
                    placeholder={field.kind === 'url' ? 'https://...' : undefined}
                />
            );
        }

        return (
            <div key={field.key} className={field.kind === 'textarea' || field.kind === 'image' ? 'md:col-span-2' : ''}>
                <label htmlFor={id} className="block text-sm font-medium text-pacho-navy/80 mb-1">{field.label}</label>
                {control}
                {field.help && <p className="text-xs text-pacho-navy/50 mt-1">{field.help}</p>}
                {error && <p className="text-xs text-red-600 mt-1" role="alert">{error}</p>}
            </div>
        );
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="mb-2">
                        <h1 className="font-display text-2xl font-semibold text-pacho-navy">Configuración institucional</h1>
                        <p className="text-sm text-pacho-navy/60 mt-1">
                            Datos de la entidad, logo, favicon, contacto y redes sociales que se muestran en todo el portal y en el panel administrativo.
                        </p>
                    </div>

                    {isLoading ? (
                        <div className="flex justify-center py-16">
                            <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-6 mt-6">
                            {groups.map(group => (
                                <section key={group.title} className="bg-white rounded-lg border border-pacho-navy/10 p-6">
                                    <h2 className="font-display text-lg font-semibold text-pacho-navy">{group.title}</h2>
                                    <p className="text-xs text-pacho-navy/50 mb-4">{group.description}</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {group.fields.filter(f => f.key in original).map(renderField)}
                                    </div>
                                </section>
                            ))}

                            <div className="sticky bottom-0 bg-paper/95 py-3 flex flex-col sm:flex-row sm:items-center justify-end gap-3">
                                {message && (
                                    <p className="text-sm text-pacho-green flex items-center gap-1.5 sm:mr-auto" role="status">
                                        <CheckCircle2 size={16} /> {message}
                                    </p>
                                )}
                                {generalError && <p className="text-sm text-red-600 sm:mr-auto" role="alert">{generalError}</p>}
                                <button
                                    type="submit"
                                    disabled={isSaving || changedKeys.length === 0 || uploadingKey !== null}
                                    className="bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center justify-center gap-2"
                                >
                                    <Save size={16} /> {isSaving ? 'Guardando…' : `Guardar cambios${changedKeys.length ? ` (${changedKeys.length})` : ''}`}
                                </button>
                            </div>
                        </form>
                    )}
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminSettingsPage;