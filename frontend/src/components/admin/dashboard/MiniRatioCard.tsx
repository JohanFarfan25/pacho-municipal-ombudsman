import React from 'react';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import type { LucideIcon } from 'lucide-react';
import { CHART_FONT, PALETTE } from '../../../utils/chartTheme';

interface Props {
    icon: LucideIcon;
    label: string;
    numerator: number;
    denominator: number;
    numeratorLabel: string;
    color: string;
}

/**
 * Tarjeta compacta para relaciones binarias (activos/total, visibles/total)
 * que no justifican una gráfica completa: un anillo de progreso pequeño
 * junto a la cifra, en vez de un donut de tamaño completo para dos valores.
 */
export const MiniRatioCard: React.FC<Props> = ({ icon: Icon, label, numerator, denominator, numeratorLabel, color }) => {
    // Sin universo (0 de 0) no hay proporción que mostrar — mejor no pintar
    // la tarjeta que mostrar un anillo en 0% engañoso.
    if (denominator <= 0) return null;

    const pct = Math.round((numerator / denominator) * 100);

    const options: ApexOptions = {
        chart: { type: 'radialBar', sparkline: { enabled: true }, fontFamily: CHART_FONT },
        colors: [color],
        plotOptions: {
            radialBar: {
                hollow: { size: '58%' },
                track: { background: 'rgba(43,47,67,0.08)' },
                dataLabels: {
                    // Sin esto, ApexCharts muestra el nombre de la serie ("Series-1")
                    // arriba del porcentaje — no aplica aquí, ya lo dice el texto de al lado.
                    name: { show: false },
                    value: { fontSize: '13px', fontWeight: 600, color: PALETTE.navy, offsetY: 5 },
                },
            },
        },
    };

    return (
        <div className="bg-white rounded-lg border border-pacho-navy/10 p-4 flex items-center gap-4">
            <div className="w-16 h-16 shrink-0">
                <Chart options={options} series={[pct]} type="radialBar" height={64} width={64} />
            </div>
            <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-pacho-navy/50">
                    <Icon size={13} aria-hidden="true" />
                    <p className="text-xs font-medium truncate">{label}</p>
                </div>
                <p className="text-sm font-semibold text-pacho-navy mt-0.5">
                    {numerator} de {denominator} {numeratorLabel}
                </p>
            </div>
        </div>
    );
};