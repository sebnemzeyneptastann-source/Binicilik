import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { signOut, type User } from 'firebase/auth';
import { auth } from '../firebase';
import { useLive, useDocLive, q, saveLesson, cancelLesson } from '../data';
import {
  DAY, DEF_SLOTS, RULE, addDays, counts, iso, isPast, nice, nextNumber, startOf, studentStats, useTheme,
  type Horse, type Lesson, type Slot, type Student as StudentT,
} from '../lib';
import { Btn, Card, Choice, DayStrip, Empty, Err, H1, H2, P, Pill, Sheet } from '../ui';
import { scheduleReminders } from '../notify';

export default function Student({ user }: { user: User }) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const today = iso(new Date());
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i)), [today]);
  const [day, setDay] = useState(today);
  const [pick, setPick] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const mine = useLive<StudentT>(() => q('students', ['uid', '==', user.uid]), 's' + user.uid);
  const student = mine.rows[0];
  const lessonsQ = useLive<Lesson>(() => q('lessons', ['uid', '==', user.uid]), 'l' + user.uid);
  const horses = useLive<Horse>(() => q('horses'), 'h');
  const settings = useDocLive<{ slots?: string[] }>('settings/main');
  const slotsQ = useLive<Slot>(() => q('slots', ['date', '>=', today], ['date', '<=', days[13]]), 'sl' + today);

  const hs = [...horses.rows].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const hName = (id: string) => hs.find((h) => h.id === id)?.name ?? 'At';
  const times = settings.data?.slots?.length ? settings.data.slots : DEF_SLOTS;

  // Only this student's lessons, numbered automatically (prior lessons + order by date).
  const lessons = useMemo(() => {
    if (!student) return [];
    const ls = lessonsQ.rows.filter((l) => l.sid === student.id);
    const counted = ls.filter(counts).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const no: Record<string, number> = {};
    counted.forEach((l, i) => (no[l.id] = Number(student.prior || 0) + i + 1));
    return ls.map((l) => ({ ...l, no: no[l.id] })).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }, [lessonsQ.rows, student]);

  useEffect(() => {
    if (student && lessonsQ.ready && horses.ready) scheduleReminders(lessons, hName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons, horses.ready]);

  if (!mine.ready) return <Loading />;

  const header = (
    <View style={{ backgroundColor: t.sand, paddingTop: ins.top + 18, paddingHorizontal: 20, paddingBottom: 20 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <P mute>Öğrenci</P>
          <H1>{student ? `Merhaba ${student.name.split(' ')[0]}` : 'Hoş geldiniz'}</H1>
        </View>
        <Btn kind="ghost" title="Çıkış" onPress={() => signOut(auth)} />
      </View>
    </View>
  );

  if (!student)
    return (
      <ScrollView style={{ backgroundColor: t.bg }}>
        {header}
        <View style={{ padding: 20, gap: 12 }}>
          <H2>Hesabınız henüz bir öğrenci kaydına bağlı değil</H2>
          <P>Çiftlik yöneticisi hesabınızı öğrenci kaydınızla eşleştirdiğinde dersleriniz burada görünür ve boş saatlere kendinizi yazabilirsiniz.</P>
          <Card><P mute>Yöneticiye söyleyeceğiniz ad: </P><P style={{ fontWeight: '700' }}>{user.displayName || user.email}</P></Card>
          <P mute>Bu ekran eşleştirme yapılınca kendiliğinden güncellenir.</P>
        </View>
      </ScrollView>
    );

  const st = studentStats(student, lessonsQ.rows);
  const future = lessons.filter((l) => !isPast(l) && !l.cancel);
  const past = lessons.filter((l) => isPast(l) && counts(l)).reverse();
  const full = st.pkg > 0 && st.total >= st.pkg;

  const taken = (d: string, tm: string) => slotsQ.rows.filter((x) => x.date === d && x.time === tm).map((x) => x.hid);
  const nowKey = iso(new Date()) + new Date().toTimeString().slice(0, 5);
  const mineAt = new Set(lessons.filter((l) => !l.cancel).map((l) => l.date + l.time));

  async function cancel(l: Lesson) {
    setMsg('');
    if (startOf(l.date, l.time).getTime() - Date.now() < DAY) {
      setMsg('1 günden az kaldığı için bu dersi uygulamadan iptal edemezsiniz; ders yapılmış sayılır. Lütfen çiftliği arayın.');
      return;
    }
    try { await cancelLesson(l, 'iptal'); } catch { setMsg('İptal edilemedi. İnternet bağlantınızı kontrol edin.'); }
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={() => setMsg('')} />} contentContainerStyle={{ paddingBottom: ins.bottom + 30 }}>
        {header}
        <View style={{ padding: 20, gap: 22 }}>
          {/* Counter */}
          <View>
            <P mute>Tamamlanan ders</P>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              <Text style={{ color: t.ink, fontSize: 76, fontWeight: '800', letterSpacing: -2, lineHeight: 80 }}>{st.done}</Text>
              {st.pkg ? <Text style={{ color: t.mute, fontSize: 30, fontWeight: '700', marginBottom: 10 }}>/ {st.pkg}</Text> : null}
            </View>
            <P mute>{st.upcoming} ders planlı{st.pkg ? ` · ${Math.max(0, st.pkg - st.total)} ders hakkı kaldı` : ''}</P>
            {st.pkg ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {Array.from({ length: st.pkg }, (_, i) => (
                  <View key={i} style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: t.blue, borderStyle: i >= st.done && i < st.total ? 'dashed' : 'solid', backgroundColor: i < st.done ? t.blue : 'transparent' }} />
                ))}
              </View>
            ) : null}
          </View>

          {/* Booking */}
          <View style={{ gap: 10 }}>
            <H2 style={{ marginBottom: 0 }}>Ders al</H2>
            {full ? (
              <Empty>Ders paketinizin tüm hakları planlandı. Yeni paket için çiftlikle görüşün.</Empty>
            ) : (
              <>
                <DayStrip days={days} value={day} onChange={(d) => { setDay(d); setMsg(''); }} />
                <P mute>{nice(day)}</P>
                {times.filter((tm) => day + tm > nowKey).map((tm) => {
                  const free = hs.length - taken(day, tm).length;
                  const has = mineAt.has(day + tm);
                  return (
                    <View key={tm} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingLeft: 14, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.card, opacity: free <= 0 && !has ? 0.5 : 1, minHeight: 60 }}>
                      <Text style={{ color: t.ink, fontSize: 20, fontWeight: '700', width: 62 }}>{tm}</Text>
                      <Text style={{ color: t.mute, flex: 1 }}>{has ? 'Bu saatte dersiniz var' : free > 0 ? `${free} at boş` : 'Dolu'}</Text>
                      {!has && free > 0 ? <Btn title="Kendimi yaz" onPress={() => setPick(tm)} /> : null}
                    </View>
                  );
                })}
                {times.filter((tm) => day + tm > nowKey).length === 0 ? <Empty>Bu gün için uygun saat kalmadı.</Empty> : null}
              </>
            )}
            <Err text={msg} />
          </View>

          {/* Upcoming */}
          <View style={{ gap: 8 }}>
            <H2 style={{ marginBottom: 0 }}>Sıradaki dersler</H2>
            {future.length ? future.map((l) => <LessonRow key={l.id} l={l} horse={hName(l.hid)} onCancel={() => cancel(l)} />) : <Empty>Planlanmış ders yok. Yukarıdan boş bir saat seçin.</Empty>}
            <P mute>{RULE} 1 günden az kalan dersler için çiftliği arayın.</P>
          </View>

          <View style={{ gap: 8 }}>
            <H2 style={{ marginBottom: 0 }}>Geçmiş dersler</H2>
            {past.length ? past.map((l) => <LessonRow key={l.id} l={l} horse={hName(l.hid)} past />) : <Empty>Henüz geçmiş ders yok.</Empty>}
          </View>
        </View>
      </ScrollView>

      <BookSheet
        visible={!!pick}
        onClose={() => setPick(null)}
        date={day}
        time={pick ?? ''}
        number={pick ? nextNumber(student, lessonsQ.rows, day, pick) : 0}
        free={pick ? hs.filter((h) => !taken(day, pick).includes(h.id)) : []}
        onBook={async (hid, type) => {
          const free = hs.filter((h) => !taken(day, pick!).includes(h.id));
          const horse = hid || free[0]?.id;
          if (!horse) throw new Error('Bu saat az önce doldu, başka bir saat seçin.');
          await saveLesson({ sid: student.id, uid: user.uid, hid: horse, date: day, time: pick!, type, cancel: '', src: 'ogrenci' });
          setPick(null);
        }}
      />
    </View>
  );
}

function LessonRow({ l, horse, past, onCancel }: { l: Lesson & { no?: number }; horse: string; past?: boolean; onCancel?: () => void }) {
  const t = useTheme();
  const [sure, setSure] = useState(false);
  const far = startOf(l.date, l.time).getTime() - Date.now() >= DAY;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.card }}>
      <Text style={{ width: 44, textAlign: 'center', fontSize: 22, fontWeight: '800', color: past ? t.mute : t.blue }}>{l.no ?? '–'}.</Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.ink, fontSize: 16, fontWeight: '700' }}>{nice(l.date)} · {l.time}</Text>
        <Text style={{ color: t.mute, fontSize: 14 }}>{l.type === 'pro' ? 'Pro ders' : 'Ders'} · {horse}</Text>
      </View>
      {l.cancel === 'gec' ? <Pill tone="warn" text="Geç iptal, sayıldı" /> : past ? <Pill text="Yapıldı" /> : onCancel && far ? (
        <Pressable onPress={() => (sure ? onCancel() : setSure(true))} accessibilityRole="button" style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 }}>
          <Text style={{ color: t.red, fontWeight: '600' }}>{sure ? 'Emin misiniz?' : 'İptal et'}</Text>
        </Pressable>
      ) : <Pill tone="ok" text="Planlandı" />}
    </View>
  );
}

function BookSheet({ visible, onClose, date, time, number, free, onBook }: {
  visible: boolean; onClose: () => void; date: string; time: string; number: number; free: Horse[];
  onBook: (hid: string, type: 'ders' | 'pro') => Promise<void>;
}) {
  const t = useTheme();
  const [hid, setHid] = useState('');
  const [type, setType] = useState<'ders' | 'pro'>('ders');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) { setHid(''); setType('ders'); setErr(''); } }, [visible]);
  return (
    <Sheet visible={visible} onClose={onClose} title={`${date ? nice(date) : ''} · ${time}`}>
      <Text style={{ color: t.blue, fontSize: 44, fontWeight: '800', letterSpacing: -1 }}>{number}. dersiniz</Text>
      <P mute>Ders numaranız otomatik hesaplandı.</P>
      <Choice label="At tercihi" value={hid} onChange={setHid} options={[{ value: '', label: 'Fark etmez' }, ...free.map((h) => ({ value: h.id, label: h.name }))]} />
      <Choice label="Ders türü" value={type} onChange={setType} options={[{ value: 'ders', label: 'Ders' }, { value: 'pro', label: 'Pro ders' }]} />
      <P mute>{RULE}</P>
      <Err text={err} />
      <Btn kind="blue" title={busy ? 'Kaydediliyor…' : 'Dersi ayırt'} disabled={busy} onPress={async () => {
        setBusy(true); setErr('');
        try { await onBook(hid, type); }
        catch (e: any) { setErr(/dolu|doldu/.test(e?.message) ? e.message : e?.code === 'permission-denied' ? 'Bu saat artık uygun değil ya da hesabınız henüz onaylanmadı.' : 'Kaydedilemedi. İnternet bağlantınızı kontrol edin.'); }
        setBusy(false);
      }} />
      <Btn kind="ghost" title="Vazgeç" onPress={onClose} />
    </Sheet>
  );
}

export function Loading() {
  const t = useTheme();
  return <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.mute }}>Yükleniyor…</Text></View>;
}
