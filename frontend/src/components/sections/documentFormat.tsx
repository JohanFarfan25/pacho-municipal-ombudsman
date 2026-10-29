import React from 'react';
import { FileText, FileSpreadsheet, FileType, File as FileIcon } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface FormatMeta {
  icon: LucideIcon;
  badgeBg: string;
  badgeFg: string;
}

// Un documento se reconoce primero por su formato (todos sabemos qué color
// es un PDF o un Excel); el ícono y la etiqueta de la ficha reutilizan esa
// asociación en vez de un color decorativo sin significado.
const FORMAT_META: Record<string, FormatMeta> = {
  pdf: { icon: FileText, badgeBg: 'bg-red-50', badgeFg: 'text-red-600' },
  doc: { icon: FileType, badgeBg: 'bg-blue-50', badgeFg: 'text-blue-600' },
  docx: { icon: FileType, badgeBg: 'bg-blue-50', badgeFg: 'text-blue-600' },
  xls: { icon: FileSpreadsheet, badgeBg: 'bg-emerald-50', badgeFg: 'text-emerald-700' },
  xlsx: { icon: FileSpreadsheet, badgeBg: 'bg-emerald-50', badgeFg: 'text-emerald-700' },
};

const DEFAULT_META: FormatMeta = {
  icon: FileIcon,
  badgeBg: 'bg-pacho-navy/5',
  badgeFg: 'text-pacho-navy',
};

export const getDocumentFormatMeta = (format?: string | null): FormatMeta =>
  FORMAT_META[(format ?? '').toLowerCase()] ?? DEFAULT_META;

export const DocumentFormatIcon: React.FC<{ format?: string | null; size?: number; boxSize?: number }> = ({ format, size = 20, boxSize = 44 }) => {
  const meta = getDocumentFormatMeta(format);
  const Icon = meta.icon;
  return (
    <div
      className={`rounded-lg ${meta.badgeBg} ${meta.badgeFg} flex items-center justify-center shrink-0`}
      style={{ width: boxSize, height: boxSize }}
    >
      <Icon size={size} aria-hidden="true" />
    </div>
  );
};