import type { Chart } from '@/lib/types';

const COLORS = ['#16140F', '#B3261E', '#5C574C', '#8F1D17'];

export function ChartFigure({ chart }: { chart: Chart }) {
  const width = 640;
  const height = 250;
  const left = 48;
  const right = 620;
  const top = 16;
  const bottom = 200;
  const values = chart.series.flatMap((series) => series.values);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.12;
  min -= pad;
  max += pad;
  const count = Math.max(chart.x.length, 1);
  const sx = (index: number) => (count === 1 ? (left + right) / 2 : left + (index * (right - left)) / (count - 1));
  const sy = (value: number) => bottom - ((value - min) / (max - min)) * (bottom - top);
  const yTicks = [0, 1, 2, 3].map((step) => {
    const value = max - ((max - min) * step) / 3;
    return { y: sy(value), label: formatTick(value) };
  });
  const xIndexes = [0, Math.floor((count - 1) / 2), count - 1].filter((value, index, all) => all.indexOf(value) === index);
  const caption = chart.isSample
    ? `${chart.source || 'Sample data'}. Not a real strategy or result.`
    : chart.source;

  return (
    <figure className="chart">
      <div className="t">{chart.title}</div>
      {chart.subtitle ? <div className="s">{chart.subtitle}</div> : null}
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${chart.title}. ${chart.series.map((series) => series.name).join(', ')}.`} style={{ width: '100%', height: 'auto' }}>
        {yTicks.map((tick) => (
          <g key={tick.label + tick.y}>
            <line x1={left} x2={right} y1={tick.y} y2={tick.y} stroke="#E2DED3" />
            <text x={left - 8} y={tick.y + 4} textAnchor="end" fontSize="11" fill="#5C574C">{tick.label}</text>
          </g>
        ))}
        {chart.series.map((series, index) => (
          <polyline
            key={series.name}
            fill="none"
            stroke={COLORS[index % COLORS.length]}
            strokeWidth="2.5"
            strokeDasharray={index === 0 ? undefined : '6 4'}
            points={series.values.map((value, i) => `${sx(i)},${sy(value)}`).join(' ')}
          />
        ))}
        {xIndexes.map((index) => (
          <text key={index} x={sx(index)} y={bottom + 22} textAnchor="middle" fontSize="11" fill="#5C574C">
            {chart.xLabel ? `${chart.xLabel} ${chart.x[index]}` : chart.x[index]}
          </text>
        ))}
      </svg>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 18px', marginTop: 8 }}>
        {chart.series.map((series, index) => (
          <span key={series.name} className="meta" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            <svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke={COLORS[index % COLORS.length]} strokeWidth="2.5" strokeDasharray={index === 0 ? undefined : '4 3'} /></svg>
            {series.name}
          </span>
        ))}
      </div>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

function formatTick(value: number): string {
  const rounded = Math.round(value);
  return Math.abs(value - rounded) < 0.05 ? String(rounded) : value.toFixed(1);
}
