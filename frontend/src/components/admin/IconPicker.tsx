import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { ICON_OPTIONS, findIconOption, type IconOption } from '../../utils/iconRegistry';

interface Props {
    value?: string | null;
    onChange: (name: string) => void;
    id?: string;
}

const normalizeText = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Selector visual de íconos: muestra el ícono elegido y abre una cuadrícula
 * con buscador (por nombre en español o en inglés) agrupada por categoría.
 * Guarda el nombre en kebab-case (ej. "shield-check").
 */
export const IconPicker: React.FC<Props> = ({ value, onChange, id }) => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const rootRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const selected = findIconOption(value);
    const unknownValue = !!value && !selected;

    useEffect(() => {
        if (!open) return;
        searchRef.current?.focus();
        const onClick = (e: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const groups = useMemo(() => {
        const q = normalizeText(query.trim());
        const filtered = q
            ? ICON_OPTIONS.filter(o => normalizeText(`${o.label} ${o.name} ${o.group}`).includes(q))
            : ICON_OPTIONS;
        const map = new Map<string, IconOption[]>();
        filtered.forEach(o => {
            if (!map.has(o.group)) map.set(o.group, []);
            map.get(o.group)!.push(o);
        });
        return [...map.entries()];
    }, [query]);

    const choose = (name: string) => {
        onChange(name);
        setOpen(false);
        setQuery('');
    };

    const SelectedIcon = selected?.icon;

    return (
        <div ref={rootRef} className="relative">
            <button
                id={id}
                type="button"
                onClick={() => setOpen(o => !o)}
                aria-haspopup="listbox"
                aria-expanded={open}
                className="w-full flex items-center gap-2 px-3 py-2 border border-pacho-navy/20 rounded-md text-sm text-left bg-white focus:outline-none focus:ring-2 focus:ring-pacho-green"
            >
                <span className="w-7 h-7 rounded bg-paper-alt text-pacho-navy flex items-center justify-center shrink-0">
                    {SelectedIcon ? <SelectedIcon size={16} aria-hidden="true" /> : <span className="text-pacho-navy/30 text-xs">—</span>}
                </span>
                <span className="flex-1 truncate">
                    {selected ? (
                        <>
                            {selected.label} <span className="text-pacho-navy/40 text-xs">({selected.name})</span>
                        </>
                    ) : unknownValue ? (
                        <span className="text-amber-700">"{value}" no está en el catálogo</span>
                    ) : (
                        <span className="text-pacho-navy/40">Sin ícono — elegir…</span>
                    )}
                </span>
                <ChevronDown size={16} className="text-pacho-navy/50 shrink-0" aria-hidden="true" />
            </button>

            {open && (
                <div className="absolute z-30 mt-1 w-full min-w-[18rem] bg-white border border-pacho-navy/15 rounded-md shadow-lg">
                    <div className="p-2 border-b border-pacho-navy/10 flex items-center gap-2">
                        <Search size={14} className="text-pacho-navy/40 shrink-0" aria-hidden="true" />
                        <input
                            ref={searchRef}
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Buscar ícono (ej. teléfono, justicia, documento)"
                            className="flex-1 text-sm focus:outline-none"
                        />
                        {value && (
                            <button
                                type="button"
                                onClick={() => choose('')}
                                className="text-xs text-pacho-navy/60 hover:text-red-600 flex items-center gap-1"
                                title="Quitar ícono"
                            >
                                <X size={12} /> Quitar
                            </button>
                        )}
                    </div>
                    <div className="max-h-72 overflow-y-auto p-2 space-y-3" role="listbox">
                        {groups.length === 0 && (
                            <p className="text-xs text-pacho-navy/50 text-center py-4">No se encontraron íconos.</p>
                        )}
                        {groups.map(([group, options]) => (
                            <div key={group}>
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-pacho-navy/50 mb-1.5">{group}</p>
                                <div className="grid grid-cols-5 sm:grid-cols-6 gap-1">
                                    {options.map(opt => {
                                        const Icon = opt.icon;
                                        const isSelected = selected?.name === opt.name;
                                        return (
                                            <button
                                                key={opt.name}
                                                type="button"
                                                role="option"
                                                aria-selected={isSelected}
                                                title={`${opt.label} (${opt.name})`}
                                                onClick={() => choose(opt.name)}
                                                className={`aspect-square flex items-center justify-center rounded-md border transition-colors ${
                                                    isSelected
                                                        ? 'border-pacho-green bg-pacho-green/10 text-pacho-navy'
                                                        : 'border-transparent text-pacho-navy/70 hover:bg-paper-alt hover:text-pacho-navy'
                                                }`}
                                            >
                                                <Icon size={20} aria-hidden="true" />
                                                <span className="sr-only">{opt.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
