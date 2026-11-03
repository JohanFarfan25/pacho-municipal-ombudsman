import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Tiempo máximo de espera a que el contenido de la página (API) aparezca. */
const WAIT_MS = 6000;
/** Aire entre el encabezado fijo y el inicio de la sección. */
const GAP_PX = 16;

/**
 * Lleva la vista a la sección indicada en la URL (#ancla).
 *
 * En una SPA el navegador no puede hacerlo solo: las secciones llegan de la
 * API después de cargar la página y React Router no desplaza al navegar.
 * Este componente espera a que exista el elemento con ese id y desplaza
 * descontando la altura del encabezado fijo (data-sticky-header) para que el
 * título no quede tapado. Sin ancla, al cambiar de página vuelve arriba.
 */
export const ScrollToHash: React.FC = () => {
    const { pathname, hash, key } = useLocation();

    useEffect(() => {
        if (!hash) {
            window.scrollTo({ top: 0 });
            return;
        }

        const id = decodeURIComponent(hash.slice(1));
        let observer: MutationObserver | null = null;
        let timeout: number | undefined;

        const scrollTo = (target: HTMLElement) => {
            const header = document.querySelector<HTMLElement>('[data-sticky-header]');
            const offset = (header?.offsetHeight ?? 0) + GAP_PX;
            const top = target.getBoundingClientRect().top + window.scrollY - offset;
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
        };

        const tryScroll = () => {
            const target = document.getElementById(id);
            if (!target) return false;
            observer?.disconnect();
            window.clearTimeout(timeout);
            // Un cuadro más para que imágenes y estilos ya ubicados no muevan el destino.
            requestAnimationFrame(() => scrollTo(target));
            return true;
        };

        if (!tryScroll()) {
            observer = new MutationObserver(() => tryScroll());
            observer.observe(document.body, { childList: true, subtree: true });
            timeout = window.setTimeout(() => observer?.disconnect(), WAIT_MS);
        }

        return () => {
            observer?.disconnect();
            window.clearTimeout(timeout);
        };
    }, [pathname, hash, key]);

    return null;
};
