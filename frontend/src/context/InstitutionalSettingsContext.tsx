
/**
 * Contexto global de configuración institucional.
 *
 * Centraliza la configuración pública de la Personería Municipal de Pacho,
 * Cundinamarca, permitiendo que los componentes del portal institucional
 * y del panel administrativo accedan a los datos de identidad institucional,
 * contacto, redes sociales, logotipos y cumplimiento normativo.
 *
 * Recupera la configuración desde el endpoint público del backend y conserva
 * los valores predeterminados mientras se carga la información o cuando
 * la solicitud a la API no puede completarse.
 *
 * También administra la aplicación del favicon del portal y expone una
 * función para actualizar la configuración después de cambios administrativos.
 *
 * @author Johan Alexander Farfán Sierra
 * @email johanfarfan25@gmail.com
 * @since 2026
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import escudoPacho from '../assets/brand/escudo-pacho.png';

/**
 * Configuración institucional editable desde Admin > Configuración
 * (tabla institutional_settings, GET /public/settings). Los valores de
 * DEFAULT_SETTINGS son los mismos que crea la migración y se usan mientras
 * carga la API o si no responde, para que el portal nunca quede sin datos.
 *
 * Define la estructura de los datos institucionales compartidos por el
 * frontend, incluyendo identificación, información de contacto, recursos
 * gráficos, redes sociales y referencias de cumplimiento normativo.
 *
 * @interface InstitutionalSettings
 */
export interface InstitutionalSettings {
    /** Nombre oficial de la entidad. */
    entity_name: string;

    /** Nombre institucional utilizado para su presentación en la interfaz. */
    entity_display_name: string;

    /** Número de identificación tributaria de la entidad. */
    entity_nit: string;

    /** Descripción institucional de la entidad y sus funciones. */
    entity_description: string;

    /** Frase institucional o lema de la entidad. */
    entity_tagline: string;

    /** URL del logotipo institucional configurado; null si no existe. */
    logo_url: string | null;

    /** Texto alternativo del logotipo para accesibilidad. */
    logo_alt_text: string;

    /** URL del favicon institucional configurado; null si no existe. */
    favicon_url: string | null;

    /** Dirección física de la entidad. */
    address: string;

    /** Correo electrónico de contacto institucional. */
    email_contact: string;

    /** Correo electrónico para notificaciones judiciales. */
    email_notifications: string;

    /** Teléfono conmutador de la entidad. */
    phone_switchboard: string;

    /** Teléfono móvil de atención. */
    phone_mobile: string;

    /** Línea de atención gratuita. */
    phone_toll_free: string;

    /** Línea anticorrupción. */
    phone_anticorruption: string;

    /** Horarios de atención al público. */
    office_hours: string;

    /** URL de la página institucional en Facebook; null si no está configurada. */
    facebook_url: string | null;

    /** URL de la cuenta institucional en Instagram; null si no está configurada. */
    instagram_url: string | null;

    /** URL del perfil institucional en X; null si no está configurado. */
    x_url: string | null;

    /** URL del canal institucional en YouTube; null si no está configurado. */
    youtube_url: string | null;

    /** URL de la cuenta institucional en TikTok; null si no está configurada. */
    tiktok_url: string | null;

    /** Referencia de la resolución institucional que se presenta en el portal. */
    resolution_badge: string;

    /** Texto informativo sobre cumplimiento normativo y accesibilidad. */
    compliance_text: string;
}

/**
 * Valores predeterminados de la configuración institucional.
 *
 * Proporciona la información inicial que utiliza el frontend antes de
 * recuperar la configuración desde el backend. También permite conservar
 * valores de referencia cuando la API no está disponible o no devuelve
 * determinadas propiedades.
 *
 * Los valores definidos aquí corresponden a la identidad institucional,
 * los datos de contacto, los horarios, las redes sociales y los textos
 * informativos del portal.
 *
 * @constant
 * @type {InstitutionalSettings}
 */
const DEFAULT_SETTINGS: InstitutionalSettings = {
    entity_name: 'Personería Municipal de Pacho, Cundinamarca',
    entity_display_name: 'Personería Municipal de Pacho',
    entity_nit: '899.999.314-1',
    entity_description:
        'Órgano de control del Ministerio Público en el Municipio de Pacho, Cundinamarca. Garante de los Derechos Humanos, la moralidad administrativa y el interés colectivo.',
    entity_tagline: 'Vigilancia Administrativa, Derechos Humanos e Inclusión Social',
    logo_url: null,
    logo_alt_text: 'Escudo de la Personería Municipal de Pacho',
    favicon_url: null,
    address: 'Carrera 16 # 7-29, Palacio Municipal, Pacho, Cundinamarca',
    email_contact: 'quejas.denuncias@personeria-pacho.gov.co',
    email_notifications: 'notificacionesjudiciales@personeria-pacho.gov.co',
    phone_switchboard: '601 3132307015',
    phone_mobile: '3132307015',
    phone_toll_free: '3132307015',
    phone_anticorruption: '3132307015',
    office_hours:
        'Lunes: 8:00 a.m. a 1:00 p.m.\nMartes a Viernes: 8:00 a.m. a 12:30 m. y 2:00 p.m. a 5:00 p.m.\nSábados: 8:00 a.m. a 1:00 p.m.',
    facebook_url: null,
    instagram_url: null,
    x_url: null,
    youtube_url: null,
    tiktok_url: null,
    resolution_badge: 'Resolución 017 de 2024',
    compliance_text: 'Cumplimiento normativo Resolución 1519 de 2020 MinTIC · Accesibilidad WCAG 2.1 AA',
};

/**
 * Ruta predeterminada del favicon público del portal.
 *
 * Se utiliza cuando no existe una URL de favicon configurada en los
 * ajustes institucionales.
 *
 * @constant
 */
const DEFAULT_FAVICON = '/favicon.png';

/**
 * Contrato de los datos y operaciones expuestos por el contexto institucional.
 *
 * Define la configuración disponible para los componentes consumidores,
 * la fuente efectiva del logotipo y la operación para volver a consultar
 * los ajustes publicados por el backend.
 *
 * @interface InstitutionalSettingsContextValue
 */
interface InstitutionalSettingsContextValue {
    /** Configuración institucional actualmente disponible. */
    settings: InstitutionalSettings;

    /** Logo configurado o, si no hay, el escudo incluido en el frontend. */
    logoSrc: string;

    /** Vuelve a leer la configuración (ej. después de guardarla en el admin). */
    refresh: () => Promise<void>;
}

/**
 * Contexto de React para compartir la configuración institucional.
 *
 * Se inicializa como null para permitir detectar el uso del hook consumidor
 * fuera de InstitutionalSettingsProvider.
 *
 * @constant
 */
const InstitutionalSettingsContext = createContext<InstitutionalSettingsContextValue | null>(null);

/**
 * Proveedor de configuración institucional.
 *
 * Mantiene la configuración disponible para los componentes descendientes,
 * recupera los valores publicados por el backend y actualiza el favicon
 * del documento cuando cambia la configuración correspondiente.
 *
 * La configuración inicial se establece mediante DEFAULT_SETTINGS para
 * que los componentes dispongan de valores mientras se completa la carga
 * de los datos remotos.
 *
 * @component
 * @param props Propiedades del componente proveedor.
 * @param props.children Componentes descendientes que accederán al contexto.
 * @returns Proveedor del contexto de configuración institucional.
 */
export const InstitutionalSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    /** Estado de la configuración institucional utilizada por la aplicación. */
    const [settings, setSettings] = useState<InstitutionalSettings>(DEFAULT_SETTINGS);

    /**
     * Recupera la configuración institucional desde el backend.
     *
     * Consulta el endpoint público `/public/settings` y combina los datos
     * recibidos con DEFAULT_SETTINGS. Los valores recibidos para claves
     * existentes prevalecen sobre los valores predeterminados.
     *
     * Si la solicitud falla, conserva la configuración disponible sin
     * propagar el error al componente consumidor.
     *
     * useCallback mantiene estable la referencia de esta función mientras
     * no cambien sus dependencias.
     *
     * @async
     * @returns Promesa que finaliza cuando concluye la consulta.
     */
    const refresh = useCallback(async () => {
        try {
            const res = await apiClient.get('/public/settings');
            const data: Partial<InstitutionalSettings> = res.data?.data ?? {};
            // Las claves que existen en la BD mandan, aunque vengan vacías (una red
            // social sin URL no se muestra); las ausentes conservan el valor base.
            setSettings({ ...DEFAULT_SETTINGS, ...data });
        } catch {
            // Sin API se mantienen los valores base.
        }
    }, []);

    /**
     * Carga la configuración institucional al inicializar el proveedor.
     *
     * Ejecuta refresh para recuperar los ajustes publicados por el backend.
     * La referencia estable de refresh evita ejecuciones innecesarias del
     * efecto por cambios de identidad de la función.
     */
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
        refresh();
    }, [refresh]);

    /**
     * Sincroniza el favicon del documento con la configuración institucional.
     *
     * Busca un elemento link de tipo icon en el documento. Si no existe,
     * crea uno y lo agrega al encabezado HTML. Después aplica el favicon
     * configurado o utiliza DEFAULT_FAVICON como alternativa.
     *
     * El atributo type se elimina para permitir que el navegador determine
     * el tipo del recurso a partir de su URL.
     *
     * Se ejecuta al montar el proveedor y cuando cambia favicon_url.
     */
    useEffect(() => {
        // Favicon del portal y del admin: el configurado o el de /public.
        let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
        if (!link) {
            link = document.createElement('link');
            link.rel = 'icon';
            document.head.appendChild(link);
        }
        const href = settings.favicon_url || DEFAULT_FAVICON;
        link.href = href;
        link.removeAttribute('type');
    }, [settings.favicon_url]);

    /**
     * Construye el valor compartido por el contexto institucional.
     *
     * Expone la configuración actual, determina la fuente del logotipo
     * priorizando la URL configurada y proporciona la función de actualización.
     */
    const value: InstitutionalSettingsContextValue = {
        settings,
        logoSrc: settings.logo_url || escudoPacho,
        refresh,
    };

    /**
     * Proporciona la configuración institucional a los componentes descendientes.
     */
    return <InstitutionalSettingsContext.Provider value={value}>{children}</InstitutionalSettingsContext.Provider>;
};

/**
 * Hook para consumir la configuración institucional.
 *
 * Permite acceder a los ajustes actuales, obtener la fuente del logotipo
 * institucional y volver a consultar la configuración mediante refresh.
 *
 * Debe utilizarse dentro de un componente descendiente de
 * InstitutionalSettingsProvider.
 *
 * @returns Configuración institucional y operaciones disponibles.
 * @throws {Error} Cuando se utiliza fuera de InstitutionalSettingsProvider.
 */
export const useInstitutionalSettings = (): InstitutionalSettingsContextValue => {
    const ctx = useContext(InstitutionalSettingsContext);
    if (!ctx) {
        throw new Error('useInstitutionalSettings debe usarse dentro de InstitutionalSettingsProvider');
    }
    return ctx;
};
