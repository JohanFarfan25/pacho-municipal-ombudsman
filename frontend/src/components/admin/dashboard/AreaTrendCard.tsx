import React from 'react';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import { baseChartOptions, PALETTE } from '../../../utils/chartTheme';
import { ChartPanel } from './ChartPanel';
import type { TrendPoint } from './types';

interface Props {
    title: string;
    subtitle?: string;
    trend: TrendPoint[];
    color: string;
}

const formatShortDate = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });

export const AreaTrendCard: React.FC<Props> = ({ title, subtitle, trend, color }) => {
    const total = trend.reduce((sum, p) => sum + p.count, 0);
    if (total === 0) return null;

    const options: ApexOptions = {
        ...baseChartOptions,
        chart: { ...baseChartOptions.chart, type: 'area' },
        stroke: { curve: 'smooth', width: 2 },
        fill: {
            type: 'gradient',
            gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0.02 },
        },
        colors: [color],
        xaxis: {
            categories: trend.map((p) => p.date),
            labels: { style: { colors: PALETTE.navy, fontSize: '10px' }, formatter: formatShortDate },
            axisBorder: { show: false },
            axisTicks: { show: false },
        },
        yaxis: { labels: { style: { colors: PALETTE.navy, fontSize: '11px' } } },
    };

    const series = [{ name: 'Eventos', data: trend.map((p) => p.count) }];

    return (
        <ChartPanel title={title} subtitle={subtitle}>
            <Chart options={options} series={series} type="area" height={220} />
        </ChartPanel>
    );
};