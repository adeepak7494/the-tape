export type ChartData = { x: string[]; series: { name: string; values: number[] }[] };

export function parseCsv(text: string): ChartData | { error: string } {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((line) => line.trim());
  if (lines.length < 2) return { error: 'CSV needs a header and at least one row' };
  const header = splitCsvLine(lines[0]);
  if (header.length < 2) return { error: 'CSV needs an x column and at least one series' };
  if (header.some((cell) => !cell)) return { error: 'CSV headers cannot be empty' };
  const x: string[] = [];
  const series = header.slice(1).map((name) => ({ name, values: [] as number[] }));
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    if (cells.length !== header.length) return { error: 'every CSV row must have the same number of columns' };
    x.push(cells[0]);
    for (let i = 0; i < series.length; i++) {
      const value = Number(cells[i + 1]);
      if (!Number.isFinite(value)) return { error: `series "${series[i].name}" must be numbers` };
      series[i].values.push(value);
    }
  }
  return { x, series };
}

export function assertChartData(data: ChartData): string | null {
  if (!Array.isArray(data.x) || !Array.isArray(data.series) || data.series.length === 0) return 'needs x and series';
  for (const series of data.series) {
    if (!series || typeof series.name !== 'string' || !series.name.trim()) return 'each series needs a name';
    if (!Array.isArray(series.values) || series.values.length !== data.x.length) return `series "${series.name}" length must equal x length`;
    if (series.values.some((value) => typeof value !== 'number' || !Number.isFinite(value))) return `series "${series.name}" values must be numbers`;
  }
  return null;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else quoted = false;
      } else current += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else current += ch;
  }
  cells.push(current.trim());
  return cells;
}
