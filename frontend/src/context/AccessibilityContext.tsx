
/**
 * Contexto de accesibilidad de la aplicación institucional.
 *
 * Centraliza las preferencias de accesibilidad relacionadas con el
 * contraste visual y el tamaño de fuente. Expone estas preferencias
 * mediante React Context para que los componentes consumidores puedan
 * consultarlas y modificarlas sin necesidad de prop drilling.
 *
 * Las preferencias se persisten en localStorage y se aplican al
 * documento mediante clases CSS y estilos del elemento raíz.
 *
 * @author Johan Alexander Farfán Sierra
 * @email johanfarfan25@gmail.com
 * @since 2026
 */

import React, { createContext, useContext, useState, useEffect } from 'react';

/**
 * Opciones de tamaño de fuente disponibles para la accesibilidad.
 *
 * - `normal`: tamaño de fuente de 16 px.
 * - `large`: tamaño de fuente de 18 px.
 * - `larger`: tamaño de fuente de 20 px.
 *
 * @typedef {('normal' | 'large' | 'larger')} FontSize
 */
type FontSize = 'normal' | 'large' | 'larger';

/**
 * Contrato de datos y operaciones expuestos por AccessibilityContext.
 *
 * Define el estado de contraste, el tamaño de fuente y las funciones
 * disponibles para modificar o restablecer las preferencias de accesibilidad.
 *
 * @interface AccessibilityContextType
 */
interface AccessibilityContextType {
    /** Indica si el modo de alto contraste está activado. */
    highContrast: boolean;

    /** Alterna entre el modo de alto contraste activado y desactivado. */
    toggleHighContrast: () => void;

    /** Tamaño de fuente actualmente seleccionado. */
    fontSize: FontSize;

    /** Aumenta el tamaño de fuente hasta el máximo disponible. */
    increaseFontSize: () => void;

    /** Disminuye el tamaño de fuente hasta el mínimo disponible. */
    decreaseFontSize: () => void;

    /** Restablece el tamaño de fuente a la opción normal. */
    resetFontSize: () => void;
}

/**
 * Contexto de React para compartir las preferencias de accesibilidad.
 *
 * Se inicializa como `undefined` para permitir detectar el uso del hook
 * consumidor fuera de AccessibilityProvider.
 *
 * @constant
 */
const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

/**
 * Proveedor de las preferencias de accesibilidad.
 *
 * Gestiona el estado del contraste visual y del tamaño de fuente.
 * Inicializa las preferencias desde localStorage, aplica los cambios
 * al documento y persiste las selecciones del usuario.
 *
 * Los componentes descendientes reciben el estado y las operaciones
 * mediante el valor de AccessibilityContext.Provider.
 *
 * @component
 * @param {object} props - Propiedades del componente proveedor.
 * @param {React.ReactNode} props.children - Componentes descendientes
 * que tendrán acceso al contexto de accesibilidad.
 * @returns {React.ReactElement} Proveedor del contexto de accesibilidad.
 */
export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    /**
     * Estado del modo de alto contraste.
     *
     * Inicializa su valor consultando la clave `accessibility_contrast`
     * de localStorage. Se considera activado únicamente cuando el valor
     * almacenado es la cadena `'true'`.
     */
    const [highContrast, setHighContrast] = useState<boolean>(() => {
        return localStorage.getItem('accessibility_contrast') === 'true';
    });

    /**
     * Estado del tamaño de fuente.
     *
     * Recupera la preferencia almacenada en la clave `accessibility_fontsize`.
     * Si no existe un valor almacenado, utiliza el tamaño normal.
     */
    const [fontSize, setFontSize] = useState<FontSize>(() => {
        return (localStorage.getItem('accessibility_fontsize') as FontSize) || 'normal';
    });

    /**
     * Efecto para aplicar y persistir el modo de alto contraste.
     *
     * Agrega o elimina la clase CSS `high-contrast` del elemento body
     * según el estado actual y guarda la preferencia en localStorage.
     *
     * Se ejecuta al montar el componente y cuando cambia highContrast.
     */
    useEffect(() => {
        if (highContrast) {
            document.body.classList.add('high-contrast');
        } else {
            document.body.classList.remove('high-contrast');
        }
        localStorage.setItem('accessibility_contrast', String(highContrast));
    }, [highContrast]);

    /**
     * Efecto para aplicar y persistir el tamaño de fuente.
     *
     * Modifica el tamaño de fuente del elemento raíz del documento
     * de acuerdo con la opción seleccionada y guarda la preferencia
     * en localStorage.
     *
     * Se ejecuta al montar el componente y cuando cambia fontSize.
     */
    useEffect(() => {
        const root = document.documentElement;
        if (fontSize === 'normal') {
            root.style.fontSize = '16px';
        } else if (fontSize === 'large') {
            root.style.fontSize = '18px';
        } else if (fontSize === 'larger') {
            root.style.fontSize = '20px';
        }
        localStorage.setItem('accessibility_fontsize', fontSize);
    }, [fontSize]);

    /**
     * Alterna el estado del modo de alto contraste.
     *
     * Utiliza la actualización funcional de estado para invertir
     * el valor anterior de highContrast.
     *
     * @returns {void}
     */
    const toggleHighContrast = () => setHighContrast((prev) => !prev);

    /**
     * Incrementa el tamaño de fuente un nivel.
     *
     * Transiciones permitidas:
     * `normal` → `large` → `larger`.
     *
     * Si ya se encuentra en `larger`, mantiene el tamaño actual.
     *
     * @returns {void}
     */
    const increaseFontSize = () => {
        setFontSize((prev) => {
            if (prev === 'normal') return 'large';
            if (prev === 'large') return 'larger';
            return prev;
        });
    };

    /**
     * Disminuye el tamaño de fuente un nivel.
     *
     * Transiciones permitidas:
     * `larger` → `large` → `normal`.
     *
     * Si ya se encuentra en `normal`, mantiene el tamaño actual.
     *
     * @returns {void}
     */
    const decreaseFontSize = () => {
        setFontSize((prev) => {
            if (prev === 'larger') return 'large';
            if (prev === 'large') return 'normal';
            return prev;
        });
    };

    /**
     * Restablece el tamaño de fuente a su valor normal.
     *
     * @returns {void}
     */
    const resetFontSize = () => setFontSize('normal');

    /**
     * Expone el estado y las operaciones de accesibilidad a los
     * componentes descendientes del proveedor.
     */
    return (
        <AccessibilityContext.Provider
            value={{
                highContrast,
                toggleHighContrast,
                fontSize,
                increaseFontSize,
                decreaseFontSize,
                resetFontSize,
            }}
        >
            {children}
        </AccessibilityContext.Provider>
    );
};

/**
 * Hook para consumir las preferencias y operaciones de accesibilidad.
 *
 * Obtiene el valor de AccessibilityContext y permite que los componentes
 * accedan al estado de contraste, al tamaño de fuente y a las funciones
 * para actualizar dichas preferencias.
 *
 * Debe utilizarse dentro de un componente descendiente de
 * AccessibilityProvider. Si se utiliza fuera del proveedor, lanza un error.
 *
 * @returns {AccessibilityContextType} Estado y operaciones de accesibilidad.
 * @throws {Error} Cuando se utiliza fuera de AccessibilityProvider.
 */
export const useAccessibility = () => {
    const context = useContext(AccessibilityContext);
    if (!context) {
        throw new Error('useAccessibility debe utilizarse dentro de AccessibilityProvider');
    }
    return context;
};
