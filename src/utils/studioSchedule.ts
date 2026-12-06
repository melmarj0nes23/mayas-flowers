const MANILA_TIME_ZONE = 'Asia/Manila';
export const SAME_DAY_CUTOFF_HOUR_PHT = 14; // 2:00 PM Philippine Time

export interface ManilaScheduleInfo {
  todayDateStr: string;
  hourPht: number;
  isPastSameDayCutoff: boolean;
}

/**
 * Returns the current date (YYYY-MM-DD) and 24-hour clock hour in Philippine Time (Asia/Manila),
 * so both local Batangas customers and overseas gift-senders see accurate same-day cutoff status.
 */
export function getManilaScheduleInfo(now: Date = new Date()): ManilaScheduleInfo {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: MANILA_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    const lookup = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? '';

    const year = lookup('year');
    const month = lookup('month');
    const day = lookup('day');
    const rawHour = Number.parseInt(lookup('hour'), 10);
    const hourPht = Number.isFinite(rawHour) ? rawHour % 24 : 0;

    if (year && month && day) {
      return {
        todayDateStr: `${year}-${month}-${day}`,
        hourPht,
        isPastSameDayCutoff: hourPht >= SAME_DAY_CUTOFF_HOUR_PHT,
      };
    }
  } catch {
    // Fallback to local clock if Intl timeZone is unavailable
  }

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hour = now.getHours();
  return {
    todayDateStr: `${year}-${month}-${day}`,
    hourPht: hour,
    isPastSameDayCutoff: hour >= SAME_DAY_CUTOFF_HOUR_PHT,
  };
}
