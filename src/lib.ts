import { useColorScheme } from 'react-native';

export type Horse = { id: string; name: string; note?: string; order?: number };
export type Student = { id: string; name: string; tel?: string; pkg?: number; prior?: number; uid?: string };
export type Cancel = '' | 'iptal' | 'gec';
export type Lesson = {
  id: string;
  sid: string;
  uid: string;
  hid: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  type: 'ders' | 'pro';
  cancel: Cancel;
  src: 'yonetici' | 'ogrenci';
};
export type Slot = { id: string; date: string; time: string; hid: string; lessonId: string };
export type AppUser = { id: string; name: string; email?: string };

export const DEF_SLOTS = ['10:30', '11:00', '11:30', '12:00', '12:35', '13:10', '13:45', '14:30', '15:05', '15:40', '16:15', '16:50', '17:35', '18:10'];
export const RULE = 'Randevu iptallerini en geç 1 gün önceden bildiriniz. Aksi takdirde dersiniz yapılmış sayılır.';
export const DAY = 86400000;

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const GK = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

export const iso = (d: Date) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const nice = (s: string) => {
  const d = parse(s);
  return `${d.getDate()} ${AY[d.getMonth()]} ${GUN[d.getDay()]}`;
};
export const startOf = (date: string, time: string) => {
  const d = parse(date);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
};
export const isPast = (l: { date: string; time: string }) => startOf(l.date, l.time).getTime() < Date.now();
export const slotId = (date: string, time: string, hid: string) => `${date}_${time.replace(':', '')}_${hid}`;

/** Counts toward the package: everything except an on-time cancel. A late cancel counts. */
export const counts = (l: Lesson) => l.cancel !== 'iptal';
/** Occupies a horse: only lessons that are not cancelled at all. */
export const active = (l: Lesson) => !l.cancel;

const byTime = (a: Lesson, b: Lesson) => (a.date + a.time).localeCompare(b.date + b.time);

/** Lesson number per lesson id: prior lessons + position among counted lessons, by date and time. */
export function numberLessons(lessons: Lesson[], students: Student[]) {
  const out: Record<string, number> = {};
  const by: Record<string, Lesson[]> = {};
  for (const l of lessons) if (counts(l)) (by[l.sid] ??= []).push(l);
  for (const sid in by) {
    const off = Number(students.find((s) => s.id === sid)?.prior || 0);
    by[sid].sort(byTime).forEach((l, i) => (out[l.id] = off + i + 1));
  }
  return out;
}

export function studentStats(s: Student, lessons: Lesson[]) {
  const ls = lessons.filter((l) => l.sid === s.id && counts(l));
  const prior = Number(s.prior || 0);
  const done = ls.filter(isPast).length + prior;
  const total = ls.length + prior;
  const pkg = Number(s.pkg || 0);
  return { done, total, pkg, left: pkg ? pkg - total : null, upcoming: ls.filter((l) => !isPast(l)).length };
}

/** What number this lesson would be if booked at date/time. */
export function nextNumber(s: Student, lessons: Lesson[], date: string, time: string) {
  const k = date + time;
  return Number(s.prior || 0) + lessons.filter((l) => l.sid === s.id && counts(l) && l.date + l.time < k).length + 1;
}

export function useTheme() {
  const dark = useColorScheme() === 'dark';
  return dark
    ? { dark, bg: '#121110', ink: '#F1EBE1', mute: '#A99F92', sand: '#2A241B', sand2: '#3A3225', line: '#332C23', blue: '#7AA2FF', blueT: '#1B2440', red: '#FF8A80', card: '#1A1815', onBlue: '#0B1020' }
    : { dark, bg: '#FFFFFF', ink: '#1B1712', mute: '#6B6258', sand: '#EFE2C6', sand2: '#E3D0A8', line: '#E6DCCB', blue: '#1D4ED8', blueT: '#E6EDFF', red: '#C62828', card: '#FBF8F2', onBlue: '#FFFFFF' };
}
export type Theme = ReturnType<typeof useTheme>;
