export type DateRange = { start: string; end: string };
export type DatePreset = '7days' | '21days' | 'month' | 'year';
export type AnalyticsPeriod = DatePreset | 'custom';

export const analyticsPeriods: ReadonlyArray<{ key: AnalyticsPeriod; label: string }> = [
  { key: '7days', label: '7 days' },
  { key: '21days', label: '21 days' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'custom', label: 'Custom' },
];

const iso = (date: Date) => date.toISOString().slice(0, 10);

export function analyticsToday(now = new Date()) {
  return iso(now);
}

function subtractMonths(date: Date, months: number) {
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - months);
  const lastDay = new Date(date);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(day, lastDay.getUTCDate()));
}

export function presetRange(preset: DatePreset, now = new Date()): DateRange {
  const end = analyticsToday(now);
  const start = new Date(end + 'T00:00:00Z');
  if (preset === '7days' || preset === '21days') {
    start.setUTCDate(start.getUTCDate() - (preset === '7days' ? 6 : 20));
  } else {
    subtractMonths(start, preset === 'month' ? 1 : 12);
    start.setUTCDate(start.getUTCDate() + 1);
  }
  return { start: iso(start), end };
}

export function isAnalyticsDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && iso(parsed) === value;
}

export function isAnalyticsRange(range: DateRange, today = analyticsToday()): boolean {
  return isAnalyticsDay(range.start) && isAnalyticsDay(range.end) && range.start <= range.end && range.end <= today;
}

export function bucketPublications(works: readonly { created_at?: string }[], buckets: readonly {day: string; through?: string}[]) {
  const dates=works.flatMap(work=>{
    const timestamp=Date.parse(work.created_at??'');
    return Number.isFinite(timestamp)?[iso(new Date(timestamp))]:[];
  });
  if(!dates.length)return new Map<string,number>();
  return new Map(buckets.map(({day,through})=>[day,dates.filter(date=>date>=day&&date<=(through??day)).length]));
}
