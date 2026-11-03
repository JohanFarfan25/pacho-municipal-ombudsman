/**
 * Editor de texto enriquecido para los campos de contenido del CMS.
 *
 * Permite dar formato al texto (negrilla, cursiva, subrayado, tachado,
 * colores, títulos, listas, alineación y enlaces) y entrega el resultado
 * como HTML. El portal ya muestra ese HTML saneado con DOMPurify
 * (TextImageSection), por lo que no se requieren cambios en el backend.
 *
 * Los textos guardados antes de existir el editor (texto plano con saltos
 * de línea) se convierten a párrafos al abrirlos, sin perder contenido.
 */

import React, { useEffect, useRef } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import {
    AlignCenter,
    AlignJustify,
    AlignLeft,
    AlignRight,
    Bold,
    Heading3,
    Italic,
    Link as LinkIcon,
    List,
    ListOrdered,
    Pilcrow,
    Redo2,
    RemoveFormatting,
    Strikethrough,
    Underline as UnderlineIcon,
    Undo2,
} from 'lucide-react';

/** Colores de la identidad visual institucional ofrecidos en la barra. */
const TEXT_COLORS = [
    { value: '#2b2f43', label: 'Azul oscuro institucional' },
    { value: '#078930', label: 'Verde institucional' },
    { value: '#0f47af', label: 'Azul institucional' },
    { value: '#ff6600', label: 'Naranja institucional' },
    { value: '#c62828', label: 'Rojo' },
    { value: '#000000', label: 'Negro' },
];

const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i;

const escapeHtml = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Convierte texto plano antiguo (con saltos de línea) en párrafos HTML. */
const toEditorHtml = (value: string) => {
    if (!value) return '';
    if (HTML_TAG_PATTERN.test(value)) return value;
    return value
        .split('\n')
        .map(line => `<p>${escapeHtml(line)}</p>`)
        .join('');
};

interface ToolbarButtonProps {
    label: string;
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({ label, active, disabled, onClick, children }) => (
    <button
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onMouseDown={e => e.preventDefault()}
        onClick={onClick}
        className={`p-1.5 rounded transition-colors disabled:opacity-30 ${
            active ? 'bg-pacho-green text-white' : 'text-pacho-navy/70 hover:bg-pacho-navy/10'
        }`}
    >
        {children}
    </button>
);

const Divider = () => <span className="w-px h-5 bg-pacho-navy/15 mx-0.5" aria-hidden="true" />;

const Toolbar: React.FC<{ editor: Editor }> = ({ editor }) => {
    // Se vuelve a renderizar solo cuando cambia el estado de los botones.
    const state = useEditorState({
        editor,
        selector: ({ editor: e }) => ({
            bold: e.isActive('bold'),
            italic: e.isActive('italic'),
            underline: e.isActive('underline'),
            strike: e.isActive('strike'),
            heading: e.isActive('heading', { level: 3 }),
            paragraph: e.isActive('paragraph') && !e.isActive('bulletList') && !e.isActive('orderedList'),
            bulletList: e.isActive('bulletList'),
            orderedList: e.isActive('orderedList'),
            link: e.isActive('link'),
            color: (e.getAttributes('textStyle').color as string | undefined) ?? '',
            alignLeft: e.isActive({ textAlign: 'left' }),
            alignCenter: e.isActive({ textAlign: 'center' }),
            alignRight: e.isActive({ textAlign: 'right' }),
            alignJustify: e.isActive({ textAlign: 'justify' }),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
        }),
    });

    const chain = () => editor.chain().focus();

    const setLink = () => {
        const previous = (editor.getAttributes('link').href as string | undefined) ?? '';
        const url = window.prompt('Dirección del enlace (déjelo vacío para quitarlo):', previous || 'https://');
        if (url === null) return;
        if (url.trim() === '' || url.trim() === 'https://') {
            chain().extendMarkRange('link').unsetLink().run();
            return;
        }
        chain().extendMarkRange('link').setLink({ href: url.trim() }).run();
    };

    return (
        <div className="flex flex-wrap items-center gap-0.5 px-1.5 py-1 border-b border-pacho-navy/15 bg-pacho-navy/[0.03] rounded-t-md">
            <ToolbarButton label="Negrilla (Ctrl+B)" active={state.bold} onClick={() => chain().toggleBold().run()}>
                <Bold size={15} />
            </ToolbarButton>
            <ToolbarButton label="Cursiva (Ctrl+I)" active={state.italic} onClick={() => chain().toggleItalic().run()}>
                <Italic size={15} />
            </ToolbarButton>
            <ToolbarButton label="Subrayado (Ctrl+U)" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
                <UnderlineIcon size={15} />
            </ToolbarButton>
            <ToolbarButton label="Tachado" active={state.strike} onClick={() => chain().toggleStrike().run()}>
                <Strikethrough size={15} />
            </ToolbarButton>

            <Divider />

            <ToolbarButton label="Párrafo normal" active={state.paragraph} onClick={() => chain().setParagraph().run()}>
                <Pilcrow size={15} />
            </ToolbarButton>
            <ToolbarButton label="Subtítulo" active={state.heading} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
                <Heading3 size={15} />
            </ToolbarButton>
            <ToolbarButton label="Lista con viñetas" active={state.bulletList} onClick={() => chain().toggleBulletList().run()}>
                <List size={15} />
            </ToolbarButton>
            <ToolbarButton label="Lista numerada" active={state.orderedList} onClick={() => chain().toggleOrderedList().run()}>
                <ListOrdered size={15} />
            </ToolbarButton>

            <Divider />

            <ToolbarButton label="Alinear a la izquierda" active={state.alignLeft} onClick={() => chain().setTextAlign('left').run()}>
                <AlignLeft size={15} />
            </ToolbarButton>
            <ToolbarButton label="Centrar" active={state.alignCenter} onClick={() => chain().setTextAlign('center').run()}>
                <AlignCenter size={15} />
            </ToolbarButton>
            <ToolbarButton label="Alinear a la derecha" active={state.alignRight} onClick={() => chain().setTextAlign('right').run()}>
                <AlignRight size={15} />
            </ToolbarButton>
            <ToolbarButton label="Justificar" active={state.alignJustify} onClick={() => chain().setTextAlign('justify').run()}>
                <AlignJustify size={15} />
            </ToolbarButton>

            <Divider />

            <div className="flex items-center gap-1 px-1" role="group" aria-label="Color del texto">
                {TEXT_COLORS.map(color => (
                    <button
                        key={color.value}
                        type="button"
                        title={color.label}
                        aria-label={`Color: ${color.label}`}
                        aria-pressed={state.color.toLowerCase() === color.value}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => chain().setColor(color.value).run()}
                        className={`w-4 h-4 rounded-full border transition-transform hover:scale-110 ${
                            state.color.toLowerCase() === color.value
                                ? 'ring-2 ring-offset-1 ring-pacho-navy/60 border-white'
                                : 'border-pacho-navy/20'
                        }`}
                        style={{ backgroundColor: color.value }}
                    />
                ))}
                <label
                    title="Otro color"
                    className="relative w-4 h-4 rounded-full border border-pacho-navy/20 cursor-pointer overflow-hidden"
                    style={{ background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}
                >
                    <span className="sr-only">Otro color</span>
                    <input
                        type="color"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        value={state.color || '#2b2f43'}
                        onChange={e => chain().setColor(e.target.value).run()}
                    />
                </label>
            </div>

            <Divider />

            <ToolbarButton label="Enlace" active={state.link} onClick={setLink}>
                <LinkIcon size={15} />
            </ToolbarButton>
            <ToolbarButton
                label="Quitar formato"
                onClick={() => chain().unsetAllMarks().unsetTextAlign().setParagraph().run()}
            >
                <RemoveFormatting size={15} />
            </ToolbarButton>

            <Divider />

            <ToolbarButton label="Deshacer (Ctrl+Z)" disabled={!state.canUndo} onClick={() => chain().undo().run()}>
                <Undo2 size={15} />
            </ToolbarButton>
            <ToolbarButton label="Rehacer (Ctrl+Y)" disabled={!state.canRedo} onClick={() => chain().redo().run()}>
                <Redo2 size={15} />
            </ToolbarButton>
        </div>
    );
};

interface RichTextEditorProps {
    /** HTML (o texto plano antiguo) del campo. */
    value: string;
    /** Recibe el HTML resultante; cadena vacía si el editor queda vacío. */
    onChange: (html: string) => void;
    /** Id del área editable, para asociarla a un <label htmlFor>. */
    id?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({ value, onChange, id }) => {
    /** Último HTML emitido, para no reescribir el editor con su propio cambio. */
    const lastEmitted = useRef(value);
    const onChangeRef = useRef(onChange);
    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [3] },
                code: false,
                codeBlock: false,
                // Evita guardar un párrafo vacío extra al final del texto.
                trailingNode: false,
                link: {
                    openOnClick: false,
                    autolink: true,
                    defaultProtocol: 'https',
                    HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' },
                },
            }),
            TextStyle,
            Color,
            TextAlign.configure({ types: ['heading', 'paragraph'] }),
        ],
        content: toEditorHtml(value),
        editorProps: {
            attributes: {
                ...(id ? { id } : {}),
                class: 'cms-content min-h-[8rem] px-3 py-2 text-sm text-pacho-navy/80 leading-relaxed focus:outline-none',
            },
        },
        onUpdate: ({ editor: e }) => {
            const html = e.isEmpty ? '' : e.getHTML();
            lastEmitted.current = html;
            onChangeRef.current(html);
        },
    });

    // Si el valor cambia desde fuera (otro bloque, restablecer formulario),
    // se carga en el editor sin registrar el cambio en el historial.
    useEffect(() => {
        if (!editor || value === lastEmitted.current) return;
        lastEmitted.current = value;
        editor.commands.setContent(toEditorHtml(value), { emitUpdate: false });
    }, [editor, value]);

    if (!editor) return null;

    return (
        <div className="border border-pacho-navy/20 rounded-md bg-white focus-within:ring-2 focus-within:ring-pacho-green">
            <Toolbar editor={editor} />
            <EditorContent editor={editor} />
        </div>
    );
};
