import React from 'react';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import { baseChartOptions, PALETTE } from '../../../utils/chartTheme';
import { ChartPanel } from './ChartPanel';
import type { CategoryMeta, CountItem } from './types';

interface Props {
    title: string;
    subtitle?: string;
    items: CountItem[];
    meta?: Record<string, CategoryMeta>;
}

/**
 * Barras horizontales: mejor lectura que un donut cuando las etiquetas son
 * más largas (tipos de PQRSD, roles de funcionarios) y no siempre suman 100%
 * de un mismo universo (ej. roles, donde un usuario puede tener más de uno).
 */
export const BarStatCard: React.FC<Props> = ({ title, subtitle, items, meta }) => {
    // Categorías sin ningún registro no aportan a la lectura de la barra —
    // se dejan fuera en vez de graficar una fila en cero.
    const nonEmpty = items.filter((i) => i.count > 0);
    if (nonEmpty.length === 0) return null;

    const categories = nonEmpty.map((i) => meta?.[i.key]?.label ?? i.key);
    const colors = nonEmpty.map((i) => meta?.[i.key]?.color ?? PALETTE.navy);

    const options: ApexOptions = {
        ...baseChartOptions,
        chart: { ...baseChartOptions.chart, type: 'bar' },
        plotOptions: { bar: { horizontal: true, borderRadius: 4, distributed: true, barHeight: '55%' } },
        xaxis: {
            categories,
            labels: { style: { colors: PALETTE.navy, fontSize: '11px' } },
            axisBorder: { show: false },
            axisTicks: { show: false },
        },
        yaxis: { labels: { style: { colors: PALETTE.navy, fontSize: '12px' } } },
        colors,
        legend: { show: false },
    };

    const series = [{ name: 'Cantidad', data: nonEmpty.map((i) => i.count) }];

    return (
        <ChartPanel title={title} subtitle={subtitle}>
            <Chart options={options} series={series} type="bar" height={Math.max(160, nonEmpty.length * 48)} />
        </ChartPanel>
    );
};