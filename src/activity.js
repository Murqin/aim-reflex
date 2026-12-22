const DAY_MS = 86400000;
export const WEEKS = 53;
export const CELLS = WEEKS * 7;
/** Minutes of play from which a day gets the next darker shade. The first shade starts with any play at all. */
export const SHADES = [0, 10, 20, 40];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Days are counted from 1970 in the time zone of the player, so a day ends at their midnight. */
export const dayNumber = (date = new Date()) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / DAY_MS);
/** 1 January 1970 was a Thursday. */
const weekday = (day) => (day + 3) % 7;
/** The first cell is a Monday, and the week of `today` fills the last column. */
export const firstDay = (today) => today - weekday(today) - (WEEKS - 1) * 7;

/** `days` maps a day number to [seconds, kills]. Whatever has left the calendar is dropped. */
export function addPlay(days, today, seconds, kills) {
    const [s, k] = days[today] ?? [0, 0];
    days[today] = [s + seconds, k + kills];
    for (const day of Object.keys(days)) if (Number(day) < firstDay(today)) delete days[day];
}

export const shade = (seconds = 0) => (seconds > 0 ? SHADES.filter((minutes) => seconds >= minutes * 60).length : 0);

/** Shade of every cell from 0 to 4, column by column; -1 for days that are still to come. */
export const calendar = (days, today) => Array.from({ length: CELLS }, (_, i) => (firstDay(today) + i > today ? -1 : shade(days[firstDay(today) + i]?.[0])));

const dateOf = (day) => new Date(day * DAY_MS);
/** Name of the month above every column in which one begins. */
export const monthLabels = (today) => Array.from({ length: WEEKS }, (_, week) => {
    const first = Array.from({ length: 7 }, (_, i) => dateOf(firstDay(today) + week * 7 + i)).find((d) => d.getUTCDate() === 1);
    return first ? MONTHS[first.getUTCMonth()] : "";
});

export function duration(seconds) {
    const minutes = Math.floor(seconds / 60);
    if (minutes < 1) return seconds > 0 ? "<1 min" : "0 min";
    return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function describeDay(days, day) {
    const date = dateOf(day), [seconds, kills] = days[day] ?? [0, 0];
    const name = `${WEEKDAYS[weekday(day)]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
    return seconds ? `${name}: ${duration(seconds)}, ${kills} kills` : `${name}: no training`;
}

/** Totals of the calendar. A streak that reached yesterday is still alive: today can be played yet. */
export function overview(days, today) {
    const played = Object.keys(days).map(Number).filter((d) => d >= firstDay(today) && d <= today && days[d][0] > 0).sort((a, b) => a - b);
    let run = 0, longest = 0;
    played.forEach((day, i) => {
        run = played[i - 1] === day - 1 ? run + 1 : 1;
        longest = Math.max(longest, run);
    });
    const sum = (k) => played.reduce((total, day) => total + days[day][k], 0);
    return { active: played.length, time: duration(sum(0)), frags: sum(1), current: played.at(-1) >= today - 1 ? run : 0, longest };
}
