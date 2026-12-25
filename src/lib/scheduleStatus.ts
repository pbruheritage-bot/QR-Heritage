export interface BreakfastLiveStatus {
  phase: 'upcoming' | 'serving' | 'ended';
  progressPct: number;
  hours: number;
  minutes: number;
}

export interface CheckoutLiveStatus {
  phase: 'plenty' | 'soon' | 'reached';
  progressPct: number;
  hours: number;
  minutes: number;
}

const TIME_PATTERN = /(\d{1,2})[:.](\d{2})/g;

function extractMinutesFromText(text: string): number[] {
  const matches: number[] = [];
  const regex = new RegExp(TIME_PATTERN.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (Number.isInteger(h) && Number.isInteger(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      matches.push(h * 60 + m);
    }
  }
  return matches;
}

function splitDuration(totalMinutes: number): { hours: number; minutes: number } {
  const safe = Math.max(0, Math.round(totalMinutes));
  return {
    hours: Math.floor(safe / 60),
    minutes: safe % 60,
  };
}

export function getBreakfastStatus(rawText: string, now: Date): BreakfastLiveStatus | null {
  const times = extractMinutesFromText(rawText);
  if (times.length < 2) return null;

  const start = times[0];
  const end = times[1];
  if (end <= start) return null;

  const current = now.getHours() * 60 + now.getMinutes();

  if (current < start) {
    const { hours, minutes } = splitDuration(start - current);
    return { phase: 'upcoming', progressPct: 0, hours, minutes };
  }
  if (current < end) {
    const progressPct = Math.min(100, Math.max(4, ((current - start) / (end - start)) * 100));
    const { hours, minutes } = splitDuration(end - current);
    return { phase: 'serving', progressPct, hours, minutes };
  }
  return { phase: 'ended', progressPct: 100, hours: 0, minutes: 0 };
}

export function getCheckoutStatus(rawText: string, now: Date): CheckoutLiveStatus | null {
  const times = extractMinutesFromText(rawText);
  if (times.length < 1) return null;

  const target = times[0];
  const current = now.getHours() * 60 + now.getMinutes();

  if (current >= target) {
    return { phase: 'reached', progressPct: 100, hours: 0, minutes: 0 };
  }

  const remaining = target - current;
  const { hours, minutes } = splitDuration(remaining);
  const windowStart = Math.max(0, target - 180); // 3-hour visual countdown window
  const progressPct =
    current <= windowStart
      ? 0
      : Math.min(100, Math.max(5, ((current - windowStart) / (target - windowStart)) * 100));

  return {
    phase: remaining <= 120 ? 'soon' : 'plenty',
    progressPct,
    hours,
    minutes,
  };
}
