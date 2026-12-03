import { useEffect, useState } from 'react';
import {
  collection, doc, onSnapshot, query, where, runTransaction, deleteDoc, setDoc, updateDoc, addDoc,
  Timestamp, type Query,
} from 'firebase/firestore';
import { db } from './firebase';
import { slotId, startOf, type Lesson, type Cancel } from './lib';

/** Live list of a query. Pass null to skip. `key` must change when the query changes. */
export function useLive<T>(make: () => Query | null, key: string): { rows: T[]; ready: boolean; error?: string } {
  const [state, set] = useState<{ rows: T[]; ready: boolean; error?: string }>({ rows: [], ready: false });
  useEffect(() => {
    const q = make();
    if (!q) return;
    return onSnapshot(
      q,
      (s) => set({ rows: s.docs.map((d) => ({ id: d.id, ...d.data() }) as T), ready: true }),
      (e) => set((p) => ({ ...p, ready: true, error: e.message })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export function useDocLive<T>(path: string | null): { data: T | null; ready: boolean } {
  const [state, set] = useState<{ data: T | null; ready: boolean }>({ data: null, ready: false });
  useEffect(() => {
    if (!path) return;
    return onSnapshot(
      doc(db, path),
      (s) => set({ data: s.exists() ? ({ id: s.id, ...s.data() } as T) : null, ready: true }),
      () => set({ data: null, ready: true }),
    );
  }, [path]);
  return state;
}

export const col = (name: string) => collection(db, name);
export const q = (name: string, ...w: [string, any, any][]) => query(col(name), ...w.map(([a, b, c]) => where(a, b, c)));

type NewLesson = Omit<Lesson, 'id'>;

/**
 * Create or change a lesson together with the slot document that reserves its horse.
 * The slot id (date_time_horse) is unique, so two people can never take the same horse at the same time.
 */
export async function saveLesson(data: NewLesson, existing?: Lesson) {
  const lessonRef = existing ? doc(db, 'lessons', existing.id) : doc(col('lessons'));
  const newSlot = !data.cancel && data.hid ? slotId(data.date, data.time, data.hid) : null;
  const oldSlot = existing && !existing.cancel && existing.hid ? slotId(existing.date, existing.time, existing.hid) : null;
  await runTransaction(db, async (tx) => {
    if (newSlot && newSlot !== oldSlot) {
      const s = await tx.get(doc(db, 'slots', newSlot));
      if (s.exists()) throw new Error('Bu at bu saatte dolu.');
    }
    tx.set(lessonRef, { ...data, start: Timestamp.fromDate(startOf(data.date, data.time)) });
    if (oldSlot && oldSlot !== newSlot) tx.delete(doc(db, 'slots', oldSlot));
    if (newSlot && newSlot !== oldSlot)
      tx.set(doc(db, 'slots', newSlot), { date: data.date, time: data.time, hid: data.hid, lessonId: lessonRef.id });
  });
  return lessonRef.id;
}

export async function deleteLesson(l: Lesson) {
  await runTransaction(db, async (tx) => {
    if (!l.cancel && l.hid) tx.delete(doc(db, 'slots', slotId(l.date, l.time, l.hid)));
    tx.delete(doc(db, 'lessons', l.id));
  });
}

/** Cancel: frees the horse. 'iptal' does not count, 'gec' (late) counts as taken. */
export async function cancelLesson(l: Lesson, kind: Exclude<Cancel, ''>) {
  await runTransaction(db, async (tx) => {
    if (!l.cancel && l.hid) tx.delete(doc(db, 'slots', slotId(l.date, l.time, l.hid)));
    tx.update(doc(db, 'lessons', l.id), { cancel: kind });
  });
}

export { doc, setDoc, updateDoc, addDoc, deleteDoc, db };
