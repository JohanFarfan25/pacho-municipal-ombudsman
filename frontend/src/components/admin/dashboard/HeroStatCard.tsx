import React from 'react';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import { CHART_FONT } from '../../../utils/chartTheme';
import type { TrendPoint } from './types';

interface Props {
    label: string;
    total: number;
    trend: TrendPoint[];
    trendDays: number;
    color: string;
}

const formatShortDate = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

/**
 * La cifra que define la función misma de la entidad (radicados PQRSD
 * atendidos) lleva el tratamiento más grande del panel — un número con su
 * tendencia de los últimos 30 días, no otra tarjeta idéntica a las demás.
 */
export const HeroStatCard: React.FC<Props> = ({ label, total, trend, trendDays, color }) => {
    const windowTotal = trend.reduce((sum, p) => sum + p.count, 0);

    const options: ApexOptions = {
        chart: {
            type: 'area',
            sparkline: { enabled: true },
            fontFamily: CHART_FONT,
            animations: { speed: 350 },
        },
        stroke: { curve: 'smooth', width: 2 },
        fill: {
            type: 'gradient',
            gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0, stops: [0, 90, 100] },
        },
        colors: [color],
        tooltip: {
            theme: 'light',
            x: { formatter: (_v, opts) => formatShortDate(trend[opts?.dataPointIndex ?? -1]?.date ?? '') },
            y: { formatter: (v) => `${v} radicados` },
        },
    };

    const series = [{ name: 'Radicados', data: trend.map((p) => p.count) }];

    return (
        <div className="bg-white rounded-lg border border-pacho-navy/10 p-6 flex flex-col justify-between">
            <div>
                <p className="text-sm text-pacho-navy/60 font-medium">{label}</p>
                <p className="font-display text-5xl font-semibold text-pacho-navy mt-1">{total.toLocaleString('es-CO')}</p>
            </div>
            <div className="mt-4">
                <Chart options={options} series={series} type="area" height={70} />
                <p className="text-xs text-pacho-navy/40 mt-1">
                    {windowTotal.toLocaleString('es-CO')} radicados en los últimos {trendDays} días
                </p>
            </div>
        </div>
    );
};