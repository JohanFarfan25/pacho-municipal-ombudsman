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
    meta: Record<string, CategoryMeta>;
}

export const DonutStatCard: React.FC<Props> = ({ title, subtitle, items, meta }) => {
    const total = items.reduce((sum, i) => sum + i.count, 0);
    if (total === 0) return null;

    const labels = items.map((i) => meta[i.key]?.label ?? i.key);
    const colors = items.map((i) => meta[i.key]?.color ?? PALETTE.slate);
    const series = items.map((i) => i.count);

    const options: ApexOptions = {
        ...baseChartOptions,
        chart: { ...baseChartOptions.chart, type: 'donut' },
        labels,
        colors,
        legend: { ...baseChartOptions.legend, position: 'bottom' },
        plotOptions: {
            pie: {
                donut: {
                    size: '68%',
                    labels: {
                        show: true,
                        value: { color: PALETTE.navy, fontSize: '22px', fontWeight: 600, offsetY: -4 },
                        total: {
                            show: true,
                            label: 'Total',
                            color: PALETTE.navy,
                            fontSize: '12px',
                            formatter: () => String(total),
                        },
                    },
                },
            },
        },
    };

    return (
        <ChartPanel title={title} subtitle={subtitle}>
            <Chart options={options} series={series} type="donut" height={260} />
        </ChartPanel>
    );
};