
/**
 * Contexto global para la gestión de diálogos de confirmación.
 *
 * Proporciona un mecanismo reutilizable para solicitar confirmación
 * de acciones desde cualquier componente de la aplicación, mediante
 * un diálogo modal personalizado en lugar de utilizar window.confirm().
 *
 * Permite configurar el título, el mensaje, las etiquetas de los botones
 * y la variante visual del diálogo. La operación devuelve una promesa
 * que se resuelve con un valor booleano según la decisión del usuario.
 *
 * Incluye soporte para cancelar mediante la tecla Escape, cerrar al
 * seleccionar el fondo del diálogo y establecer el foco inicial en el
 * botón de cancelación.
 *
 * @author Johan Alexander Farfán Sierra
 * @email johanfarfan25@gmail.com
 * @since 2026
 */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';

/**
 * Opciones de configuración para solicitar una confirmación.
 *
 * Permite personalizar el contenido del diálogo y definir si la acción
 * requiere una presentación visual de tipo normal o destructiva.
 *
 * @interface ConfirmOptions
 */
interface ConfirmOptions {
    /** Título opcional que aparece en el diálogo. */
    title?: string;

    /** Mensaje que describe la acción que requiere confirmación. */
    message: string;

    /** Texto personalizado para el botón de confirmación. */
    confirmLabel?: string;

    /** Texto personalizado para el botón de cancelación. */
    cancelLabel?: string;

    /** 'danger' se usa para acciones destructivas (eliminar, archivar, dar de baja). */
    variant?: 'default' | 'danger';
}

/**
 * Firma de la función utilizada para solicitar una confirmación.
 *
 * Acepta un mensaje de texto simple o un objeto con opciones de
 * configuración. Devuelve una promesa que indica si el usuario confirmó
 * la acción.
 *
 * @typedef {Function} ConfirmFn
 * @param options Mensaje de confirmación u opciones del diálogo.
 * @returns Promesa que se resuelve en true si se confirma o false si se cancela.
 */
type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>;

/**
 * Contexto de React para compartir la función de confirmación.
 *
 * Se inicializa como undefined para permitir detectar el uso del hook
 * consumidor fuera de ConfirmProvider.
 *
 * @constant
 */
const ConfirmContext = createContext<ConfirmFn | undefined>(undefined);

/**
 * Representa una solicitud de confirmación pendiente de resolución.
 *
 * Incluye las opciones normalizadas del diálogo y la función resolve
 * que permite resolver la promesa asociada con la decisión del usuario.
 *
 * @interface PendingConfirm
 */
interface PendingConfirm extends Required<Omit<ConfirmOptions, 'title'>> {
    /** Título opcional del diálogo. */
    title?: string;

    /** Resuelve la promesa asociada a la solicitud de confirmación. */
    resolve: (value: boolean) => void;
}

/**
 * Reemplazo de window.confirm() para todo el panel administrativo: un único
 * modal montado una vez en la raíz de la app (ver App.tsx) que cualquier
 * pantalla puede invocar con useConfirm(), en vez de que cada botón
 * "Eliminar" dispare el diálogo nativo del navegador.
 *
 * @component
 * @param props Propiedades del componente proveedor.
 * @param props.children Componentes descendientes que podrán solicitar
 * diálogos de confirmación mediante useConfirm().
 * @returns Proveedor del contexto y diálogo modal cuando existe una solicitud.
 */
export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    /** Solicitud de confirmación activa; null cuando no hay un diálogo abierto. */
    const [pending, setPending] = useState<PendingConfirm | null>(null);

    /** Referencia al botón de cancelación para administrar el foco del diálogo. */
    const cancelButtonRef = useRef<HTMLButtonElement>(null);

    /**
     * Solicita la apertura del diálogo de confirmación.
     *
     * Normaliza los argumentos recibidos, aplica las etiquetas y la variante
     * predeterminadas cuando no se especifican y devuelve una promesa que
     * queda pendiente hasta que el usuario confirma o cancela.
     *
     * @param options Mensaje de texto u opciones de configuración del diálogo.
     * @returns Promesa que se resuelve con la decisión del usuario.
     */
    const confirm = useCallback<ConfirmFn>((options) => {
        const normalized = typeof options === 'string' ? { message: options } : options;
        return new Promise<boolean>((resolve) => {
            setPending({
                title: normalized.title,
                message: normalized.message,
                confirmLabel: normalized.confirmLabel ?? 'Confirmar',
                cancelLabel: normalized.cancelLabel ?? 'Cancelar',
                variant: normalized.variant ?? 'default',
                resolve,
            });
        });
    }, []);

    /**
     * Resuelve la solicitud de confirmación actual y cierra el diálogo.
     *
     * @param value true cuando se confirma la acción; false cuando se cancela.
     * @returns void
     */
    const settle = (value: boolean) => {
        pending?.resolve(value);
        setPending(null);
    };

    /**
     * Gestiona el foco inicial y la cancelación mediante la tecla Escape.
     *
     * Cuando existe una solicitud pendiente, enfoca el botón de cancelación
     * y registra un listener de teclado. Al presionar Escape, resuelve la
     * confirmación como cancelada. El listener se elimina al limpiar el efecto.
     *
     * La directiva de ESLint existente se conserva para mantener intacto
     * el código original.
     */
    useEffect(() => {
        if (!pending) return;
        cancelButtonRef.current?.focus();
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') settle(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pending]);

    /** Indica si la solicitud actual corresponde a una acción destructiva. */
    const isDanger = pending?.variant === 'danger';

    /**
     * Renderiza el proveedor del contexto y el diálogo modal condicional.
     *
     * El diálogo se muestra únicamente mientras existe una solicitud pendiente.
     * Presenta contenido accesible mediante roles y atributos ARIA, permite
     * cancelar al seleccionar el fondo y evita que los clics dentro del panel
     * se propaguen al contenedor exterior.
     */
    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            {pending && (
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="confirm-dialog-message"
                    onClick={() => settle(false)}
                >
                    <div
                        className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-3 mb-5">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isDanger ? 'bg-red-100 text-red-600' : 'bg-pacho-blue/10 text-pacho-blue'
                                }`}>
                                {isDanger ? <AlertTriangle size={20} aria-hidden="true" /> : <HelpCircle size={20} aria-hidden="true" />}
                            </div>
                            <div className="min-w-0">
                                {pending.title && (
                                    <h2 className="font-display text-base font-semibold text-pacho-navy mb-1">{pending.title}</h2>
                                )}
                                <p id="confirm-dialog-message" className="text-sm text-pacho-navy/70 leading-relaxed">
                                    {pending.message}
                                </p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-3">
                            <button
                                ref={cancelButtonRef}
                                type="button"
                                onClick={() => settle(false)}
                                className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt transition-colors"
                            >
                                {pending.cancelLabel}
                            </button>
                            <button
                                type="button"
                                onClick={() => settle(true)}
                                className={`px-4 py-2 text-sm text-white rounded-md font-medium transition-colors ${isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-pacho-green hover:bg-pacho-green-dark'
                                    }`}
                            >
                                {pending.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ConfirmContext.Provider>
    );
};

/**
 * Hook para solicitar diálogos de confirmación desde los componentes.
 *
 * Devuelve la función confirm, que permite mostrar el diálogo y esperar
 * la decisión del usuario mediante una promesa.
 *
 * Debe utilizarse dentro de un componente descendiente de ConfirmProvider.
 *
 * @returns Función para solicitar confirmaciones.
 * @throws {Error} Cuando se utiliza fuera de ConfirmProvider.
 */
export const useConfirm = (): ConfirmFn => {
    const context = useContext(ConfirmContext);
    if (!context) {
        throw new Error('useConfirm debe utilizarse dentro de ConfirmProvider');
    }
    return context;
};
