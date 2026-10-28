import type { ApexOptions } from 'apexcharts';

// Misma familia tipográfica y paleta institucional que el resto del portal
// (ver index.css) — las gráficas no traen su propio lenguaje visual aparte.
export const CHART_FONT = 'Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif';

export const PALETTE = {
  green: '#078930',
  greenDark: '#05601f',
  blue: '#0f47af',
  blueDark: '#0b3785',
  navy: '#2b2f43',
  navyDark: '#1c1f2e',
  orange: '#ff6600',
  orangeDark: '#cc5200',
  slate: '#94a3b8',
  red: '#dc2626',
} as const;

export const baseChartOptions: ApexOptions = {
  chart: {
    fontFamily: CHART_FONT,
    toolbar: { show: false },
    animations: { speed: 350 },
  },
  dataLabels: { enabled: false },
  legend: { fontFamily: CHART_FONT, fontSize: '12px', labels: { colors: PALETTE.navy } },
  tooltip: { theme: 'light' },
  grid: { borderColor: 'rgba(43, 47, 67, 0.08)', strokeDashArray: 3 },
  states: {
    hover: { filter: { type: 'darken' } },
  },
};