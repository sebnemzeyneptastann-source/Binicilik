import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { signOut, type User } from 'firebase/auth';
import { auth } from '../firebase';
import {
  useLive, useDocLive, q, col, doc, db, addDoc, setDoc, updateDoc, deleteDoc, saveLesson, deleteLesson, cancelLesson,
} from '../data';
import {
  DEF_SLOTS, RULE, active, addDays, counts, iso, nice, numberLessons, parse, studentStats, useTheme,
  type AppUser, type Horse, type Lesson, type Student, type Cancel,
} from '../lib';
import { Btn, Card, Choice, DayStrip, Empty, Err, Field, H1, H2, P, Pill, Sheet } from '../ui';
import { Loading } from './Student';

type Tab = 'program' | 'ogr' | 'at' | 'ayar';
const COLW = 132, ROWH = 70, TIMEW = 76;

export default function Admin({ user, owner }: { user: User; owner: boolean }) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('program');
  const [day, setDay] = useState(iso(new Date()));

  const horsesQ = useLive<Horse>(() => col('horses'), 'h');
  const studentsQ = useLive<Student>(() => col('students'), 's');
  const lessonsQ = useLive<Lesson>(() => col('lessons'), 'l');
  const usersQ = useLive<AppUser>(() => col('users'), 'u');
  const settings = useDocLive<{ slots?: string[] }>('settings/main');
  const adminsQ = useLive<{ id: string }>(() => col('admins'), 'a');
  const ownerDoc = useDocLive<{ uid: string }>('config/owner');
  const staff = useMemo(() => new Set([...adminsQ.rows.map((a) => a.id), ownerDoc.data?.uid ?? '']), [adminsQ.rows, ownerDoc.data]);

  const horses = useMemo(() => [...horsesQ.rows].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [horsesQ.rows]);
  const students = useMemo(() => [...studentsQ.rows].sort((a, b) => a.name.localeCompare(b.name, 'tr')), [studentsQ.rows]);
  const lessons = lessonsQ.rows;
  const slots = settings.data?.slots?.length ? settings.data.slots : DEF_SLOTS;
  const num = useMemo(() => numberLessons(lessons, students), [lessons, students]);

  if (!horsesQ.ready || !studentsQ.ready || !lessonsQ.ready) return <Loading />;
  const users = usersQ.rows.filter((u) => !staff.has(u.id));
  const ctx = { horses, students, lessons, slots, num, day, setDay, users, allUsers: usersQ.rows, owner, setTab };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ backgroundColor: t.sand, paddingTop: ins.top + 14, paddingHorizontal: 16, paddingBottom: 10, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <P mute>Yönetici{owner ? ' · çiftlik sahibi' : ' · eğitmen'}</P>
            <H1>Ders programı</H1>
          </View>
          <Btn kind="ghost" title="Çıkış" onPress={() => signOut(auth)} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {([['program', 'Günlük program'], ['ogr', 'Öğrenciler'], ['at', 'Atlar'], ['ayar', 'Ayarlar']] as [Tab, string][]).map(([k, label]) => {
            const on = tab === k;
            const badge = k === 'ogr' ? unlinkedUsers(users, students).length : 0;
            return (
              <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={{ minHeight: 42, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? t.ink : 'transparent' }}>
                <Text style={{ color: on ? t.bg : t.ink, fontWeight: '600', fontSize: 15 }}>{label}{badge ? ` (${badge})` : ''}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      {tab === 'program' ? <Program {...ctx} /> : tab === 'ogr' ? <Students {...ctx} /> : tab === 'at' ? <Horses {...ctx} /> : <Settings {...ctx} me={user.uid} />}
    </View>
  );
}

type Ctx = {
  horses: Horse[]; students: Student[]; lessons: Lesson[]; slots: string[]; num: Record<string, number>;
  day: string; setDay: (d: string) => void; users: AppUser[]; allUsers: AppUser[]; owner: boolean; setTab: (t: Tab) => void;
};
const unlinkedUsers = (users: AppUser[], students: Student[]) => {
  const linked = new Set(students.map((s) => s.uid).filter(Boolean));
  return users.filter((u) => !linked.has(u.id));
};

/* ───────────── Program board ───────────── */
function Program({ horses, students, lessons, slots, num, day, setDay, setTab }: Ctx) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [edit, setEdit] = useState<{ hid: string; time: string; lesson?: Lesson } | null>(null);
  const mon = useMemo(() => { const d = parse(day); return addDays(day, -((d.getDay() + 6) % 7)); }, [day]);
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const marked = new Set(lessons.filter(active).map((l) => l.date));
  const dl = lessons.filter((l) => l.date === day);
  const times = [...new Set([...slots, ...dl.map((l) => l.time)])].sort();
  const sn = (id: string) => students.find((s) => s.id === id);

  if (!horses.length)
    return <View style={{ padding: 20 }}><Empty><H2>Önce atları ekleyin</H2><Btn title="Atlara git" onPress={() => setTab('at')} /></Empty></View>;

  const sums: [string, (h: Horse) => number][] = [
    ['Öğrenci', (h) => new Set(dl.filter((l) => l.hid === h.id && active(l)).map((l) => l.sid)).size],
    ['Ders', (h) => dl.filter((l) => l.hid === h.id && active(l) && l.type !== 'pro').length],
    ['Pro ders', (h) => dl.filter((l) => l.hid === h.id && active(l) && l.type === 'pro').length],
  ];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: ins.bottom + 30 }}>
      <View style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Btn kind="ghost" title="‹" onPress={() => setDay(addDays(day, -7))} style={{ paddingHorizontal: 12 }} />
          <View style={{ flex: 1 }}><DayStrip days={week} value={day} onChange={setDay} marked={marked} /></View>
          <Btn kind="ghost" title="›" onPress={() => setDay(addDays(day, 7))} style={{ paddingHorizontal: 12 }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <H2 style={{ marginBottom: 0 }}>{nice(day)}</H2>
          <Pressable onPress={() => setDay(iso(new Date()))}><Text style={{ color: t.blue, fontWeight: '600' }}>Bugün</Text></Pressable>
        </View>
        <P mute>{dl.filter(active).length} ders · boş kutuya dokunarak ders ekleyin</P>
      </View>

      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.line }}>
        {/* fixed time column */}
        <View style={{ width: TIMEW, backgroundColor: t.card, borderRightWidth: 1, borderColor: t.line }}>
          <View style={{ height: 48, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: t.mute, fontWeight: '600' }}>Saat</Text></View>
          {times.map((tm) => (
            <View key={tm} style={{ height: ROWH, justifyContent: 'center', paddingHorizontal: 8, borderTopWidth: 1, borderColor: t.line }}>
              <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>{tm}</Text>
            </View>
          ))}
          {sums.map(([k]) => (
            <View key={k} style={{ height: 36, justifyContent: 'center', paddingHorizontal: 8, borderTopWidth: k === 'Öğrenci' ? 2 : 1, borderColor: k === 'Öğrenci' ? t.ink : t.line }}>
              <Text style={{ color: t.ink, fontSize: 12, fontWeight: '600' }}>{k}</Text>
            </View>
          ))}
        </View>
        {/* horse columns scroll sideways */}
        <ScrollView horizontal>
          {horses.map((h) => (
            <View key={h.id} style={{ width: COLW, borderRightWidth: 1, borderColor: t.line }}>
              <View style={{ height: 48, justifyContent: 'center', paddingHorizontal: 10, backgroundColor: t.card }}>
                <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>{h.name}</Text>
                {h.note ? <Text style={{ color: t.mute, fontSize: 11 }} numberOfLines={1}>{h.note}</Text> : null}
              </View>
              {times.map((tm) => {
                const ls = dl.filter((l) => l.time === tm && l.hid === h.id);
                const l = ls.find(active) ?? ls[0];
                const s = l ? sn(l.sid) : undefined;
                const clash = l && active(l) && dl.filter((x) => x.time === tm && x.sid === l.sid && active(x)).length > 1;
                return (
                  <Pressable key={tm} onPress={() => setEdit({ hid: h.id, time: tm, lesson: l })} accessibilityLabel={`${h.name} ${tm}`}
                    style={({ pressed }) => ({ height: ROWH, padding: 5, borderTopWidth: 1, borderColor: t.line, backgroundColor: pressed ? t.card : t.bg })}>
                    {l ? (
                      <View style={{ flex: 1, borderRadius: 8, borderLeftWidth: 4, paddingHorizontal: 7, paddingVertical: 4, justifyContent: 'center',
                        borderLeftColor: clash ? t.red : l.type === 'pro' ? t.ink : t.blue, backgroundColor: l.type === 'pro' ? t.sand : t.blueT, opacity: counts(l) ? 1 : 0.45 }}>
                        <Text style={{ color: t.ink, fontWeight: '600', fontSize: 14, textDecorationLine: counts(l) ? 'none' : 'line-through' }} numberOfLines={1}>{s?.name ?? 'Silinmiş öğrenci'}</Text>
                        <Text style={{ color: t.mute, fontSize: 12 }} numberOfLines={1}>
                          {!counts(l) ? 'İptal' : `${num[l.id]}. ${l.type === 'pro' ? 'pro' : 'ders'}${s?.pkg ? ' / ' + s.pkg : ''}`}
                          {l.cancel === 'gec' ? ' · geç iptal' : ''}
                        </Text>
                      </View>
                    ) : <Text style={{ color: t.line, fontSize: 24, paddingLeft: 6, lineHeight: ROWH - 12 }}>+</Text>}
                  </Pressable>
                );
              })}
              {sums.map(([k, f]) => (
                <View key={k} style={{ height: 36, justifyContent: 'center', paddingHorizontal: 10, backgroundColor: t.card, borderTopWidth: k === 'Öğrenci' ? 2 : 1, borderColor: k === 'Öğrenci' ? t.ink : t.line }}>
                  <Text style={{ color: t.ink, fontWeight: '600' }}>{f(h) || ''}</Text>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
      <View style={{ padding: 16 }}><P mute>{RULE}</P></View>

      <LessonSheet
        visible={!!edit}
        onClose={() => setEdit(null)}
        init={edit}
        day={day}
        horses={horses}
        students={students}
        lessons={lessons}
        slots={times}
      />
    </ScrollView>
  );
}

function LessonSheet({ visible, onClose, init, day, horses, students, lessons, slots }: {
  visible: boolean; onClose: () => void; init: { hid: string; time: string; lesson?: Lesson } | null; day: string;
  horses: Horse[]; students: Student[]; lessons: Lesson[]; slots: string[];
}) {
  const t = useTheme();
  const l = init?.lesson;
  const [sid, setSid] = useState('');
  const [hid, setHid] = useState('');
  const [time, setTime] = useState('');
  const [date, setDate] = useState(day);
  const [type, setType] = useState<'ders' | 'pro'>('ders');
  const [cancel, setCancel] = useState<Cancel>('');
  const [find, setFind] = useState('');
  const [err, setErr] = useState('');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!visible || !init) return;
    setSid(l?.sid ?? ''); setHid(l?.hid ?? init.hid); setTime(l?.time ?? init.time); setDate(l?.date ?? day);
    setType(l?.type ?? 'ders'); setCancel(l?.cancel ?? ''); setFind(''); setErr(''); setSure(false);
  }, [visible, init]);

  const list = students.filter((s) => !find || s.name.toLocaleLowerCase('tr').includes(find.toLocaleLowerCase('tr'))).slice(0, 12);
  const sel = students.find((s) => s.id === sid);

  async function save() {
    setErr('');
    if (!sel) return setErr('Öğrenci seçin.');
    const clash = lessons.find((x) => x.id !== l?.id && active(x) && !cancel && x.date === date && x.time === time && x.sid === sid);
    if (clash && !sure) { setSure(true); return setErr('Bu öğrencinin bu saatte başka dersi var. Yine de kaydetmek için tekrar basın.'); }
    setBusy(true);
    try {
      if (l && cancel && cancel !== l.cancel && !l.cancel && l.date === date && l.time === time && l.hid === hid && l.sid === sid && l.type === type)
        await cancelLesson(l, cancel);
      else
        await saveLesson({ sid, uid: sel.uid ?? '', hid, date, time, type, cancel, src: l?.src ?? 'yonetici' }, l);
      onClose();
    } catch (e: any) { setErr(e?.message?.includes('dolu') ? e.message : 'Kaydedilemedi: ' + (e?.message ?? '')); }
    setBusy(false);
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={l ? 'Dersi düzenle' : 'Ders ekle'}>
      <P mute>{nice(date)}{l?.src === 'ogrenci' ? ' · öğrenci kendisi yazdı' : ''}</P>
      {sel ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontWeight: '700', fontSize: 17 }}>{sel.name}</Text>
            <Text style={{ color: t.mute }}>{studentStats(sel, lessons).total} ders kayıtlı{sel.pkg ? ` · paket ${sel.pkg}` : ''}</Text></View>
          <Pressable onPress={() => setSid('')}><Text style={{ color: t.blue, fontWeight: '600' }}>Değiştir</Text></Pressable>
        </Card>
      ) : (
        <View style={{ gap: 8 }}>
          <Field label="Öğrenci ara" value={find} onChangeText={setFind} placeholder="Ad yazın" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {list.map((s) => (
              <Pressable key={s.id} onPress={() => setSid(s.id)} style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: t.line, backgroundColor: t.card }}>
                <Text style={{ color: t.ink, fontWeight: '600' }}>{s.name}</Text>
              </Pressable>
            ))}
            {!students.length ? <P mute>Önce “Öğrenciler” sekmesinden öğrenci ekleyin.</P> : null}
          </View>
        </View>
      )}
      <Choice label="At" value={hid} onChange={setHid} options={horses.map((h) => ({ value: h.id, label: h.name }))} />
      <Choice label="Saat" value={time} onChange={setTime} options={slots.map((s) => ({ value: s, label: s }))} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn kind="ghost" title="‹ Önceki gün" onPress={() => setDate(addDays(date, -1))} />
        <Btn kind="ghost" title="Sonraki gün ›" onPress={() => setDate(addDays(date, 1))} />
      </View>
      <Choice label="Ders türü" value={type} onChange={setType} options={[{ value: 'ders', label: 'Ders' }, { value: 'pro', label: 'Pro ders' }]} />
      {l ? <Choice label="Durum" value={cancel} onChange={setCancel} options={[{ value: '', label: 'Yapılacak / yapıldı' }, { value: 'iptal', label: 'Zamanında iptal (sayılmaz)' }, { value: 'gec', label: 'Geç iptal (sayılır)' }]} /> : null}
      <Err text={err} />
      <Btn title={busy ? 'Kaydediliyor…' : 'Kaydet'} onPress={save} disabled={busy} />
      {l ? <DangerBtn title="Dersi sil" onConfirm={async () => { await deleteLesson(l); onClose(); }} /> : null}
      <Btn kind="ghost" title="Vazgeç" onPress={onClose} />
    </Sheet>
  );
}

function DangerBtn({ title, onConfirm }: { title: string; onConfirm: () => Promise<void> | void }) {
  const [sure, setSure] = useState(false);
  return <Btn kind="danger" title={sure ? 'Emin misiniz? Tekrar basın' : title} onPress={() => (sure ? onConfirm() : setSure(true))} />;
}

/* ───────────── Students ───────────── */
function Students({ students, lessons, users }: Ctx) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [edit, setEdit] = useState<Student | 'new' | null>(null);
  const [linkUser, setLinkUser] = useState<AppUser | null>(null);
  const waiting = unlinkedUsers(users, students);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: ins.bottom + 30 }}>
      {waiting.length ? (
        <View style={{ gap: 8 }}>
          <H2 style={{ marginBottom: 0 }}>Eşleşmeyi bekleyen hesaplar</H2>
          <P mute>Bu kişiler uygulamada hesap açtı. Bir öğrenci kaydına bağladığınızda kendi derslerini görür ve ders alabilir.</P>
          {waiting.map((u) => (
            <Card key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontWeight: '700' }}>{u.name}</Text><Text style={{ color: t.mute, fontSize: 13 }}>{u.email}</Text></View>
              <Btn kind="blue" title="Bağla" onPress={() => setLinkUser(u)} />
            </Card>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <H2 style={{ marginBottom: 0 }}>Öğrenciler ({students.length})</H2>
        <Btn title="+ Öğrenci" onPress={() => setEdit('new')} />
      </View>
      {students.length ? students.map((s) => {
        const k = studentStats(s, lessons);
        const pct = k.pkg ? Math.min(100, (k.done / k.pkg) * 100) : 0;
        return (
          <Pressable key={s.id} onPress={() => setEdit(s)}>
            <Card style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={{ color: t.ink, fontWeight: '700', fontSize: 17 }}>{s.name}</Text>
                {s.uid ? <Pill tone="ok" text="Uygulamada" /> : null}
                {k.left !== null ? <Pill tone={k.left <= 2 ? 'warn' : 'plain'} text={k.left <= 0 ? 'Paket doldu' : `${k.left} ders kaldı`} /> : null}
              </View>
              <Text style={{ color: t.mute }}>{k.done} ders yapıldı · {k.upcoming} planlı{k.pkg ? ` · paket ${k.pkg}` : ''}</Text>
              {k.pkg ? <View style={{ height: 8, borderRadius: 4, backgroundColor: t.line, overflow: 'hidden' }}><View style={{ width: `${pct}%`, height: 8, backgroundColor: t.blue }} /></View> : null}
            </Card>
          </Pressable>
        );
      }) : <Empty>Henüz öğrenci yok.</Empty>}
      <P mute>Ders numarası otomatik hesaplanır: önceki ders sayısı + tarih sırasına göre dersler. Zamanında iptal sayılmaz, geç iptal sayılır.</P>

      <StudentSheet student={edit} onClose={() => setEdit(null)} users={users} students={students} />
      <Sheet visible={!!linkUser} onClose={() => setLinkUser(null)} title={`${linkUser?.name ?? ''} kimin hesabı?`}>
        <Btn kind="blue" title="Yeni öğrenci olarak ekle" onPress={async () => {
          await addDoc(col('students'), { name: linkUser!.name, tel: '', pkg: 0, prior: 0, uid: linkUser!.id });
          setLinkUser(null);
        }} />
        <P mute>ya da mevcut kayda bağlayın:</P>
        {students.filter((s) => !s.uid).map((s) => (
          <Btn key={s.id} kind="ghost" title={s.name} onPress={async () => { await updateDoc(doc(db, 'students', s.id), { uid: linkUser!.id }); await relinkLessons(s.id, linkUser!.id, lessons); setLinkUser(null); }} />
        ))}
        <DangerBtn title="Hesabı listeden kaldır" onConfirm={async () => { await deleteDoc(doc(db, 'users', linkUser!.id)); setLinkUser(null); }} />
      </Sheet>
    </ScrollView>
  );
}

/** Lessons carry the student's account id so the student can read them; update it when linking. */
async function relinkLessons(sid: string, uid: string, lessons: Lesson[]) {
  for (const l of lessons.filter((x) => x.sid === sid && x.uid !== uid)) await updateDoc(doc(db, 'lessons', l.id), { uid });
}

function StudentSheet({ student, onClose, users, students }: { student: Student | 'new' | null; onClose: () => void; users: AppUser[]; students: Student[] }) {
  const s = student && student !== 'new' ? student : null;
  const lessonsQ = useLive<Lesson>(() => (s ? q('lessons', ['sid', '==', s.id]) : null), 'sl' + (s?.id ?? ''));
  const [name, setName] = useState(''); const [tel, setTel] = useState(''); const [pkg, setPkg] = useState(''); const [prior, setPrior] = useState('');
  const [uid, setUid] = useState(''); const [err, setErr] = useState('');
  useEffect(() => {
    if (!student) return;
    setName(s?.name ?? ''); setTel(s?.tel ?? ''); setPkg(s?.pkg ? String(s.pkg) : ''); setPrior(s?.prior ? String(s.prior) : ''); setUid(s?.uid ?? ''); setErr('');
  }, [student]);
  const acct = users.find((u) => u.id === uid);
  const free = unlinkedUsers(users, students);
  async function save() {
    if (!name.trim()) return setErr('Ad soyad yazın.');
    const data = { name: name.trim(), tel: tel.trim(), pkg: Number(pkg) || 0, prior: Number(prior) || 0, uid };
    if (s) { await setDoc(doc(db, 'students', s.id), data); if (uid !== (s.uid ?? '')) await relinkLessons(s.id, uid, lessonsQ.rows); }
    else await addDoc(col('students'), data);
    onClose();
  }
  return (
    <Sheet visible={!!student} onClose={onClose} title={s ? s.name : 'Yeni öğrenci'}>
      <Field label="Ad soyad" value={name} onChangeText={setName} />
      <Field label="Telefon" value={tel} onChangeText={setTel} keyboardType="phone-pad" />
      <Field label="Paketteki ders sayısı" value={pkg} onChangeText={setPkg} keyboardType="number-pad" placeholder="ör. 10" />
      <Field label="Daha önce aldığı ders sayısı" value={prior} onChangeText={setPrior} keyboardType="number-pad" placeholder="0" />
      <P mute>Uygulama hesabı: {acct ? `${acct.name} (${acct.email ?? ''})` : 'bağlı değil'}</P>
      {uid ? <Btn kind="ghost" title="Hesap bağlantısını kaldır" onPress={() => setUid('')} /> :
        free.length ? <Choice label="Hesaba bağla" value={uid} onChange={setUid} options={free.map((u) => ({ value: u.id, label: u.name }))} /> : null}
      <Err text={err} />
      <Btn title="Kaydet" onPress={save} />
      {s ? <DangerBtn title="Öğrenciyi sil (dersleri kalır)" onConfirm={async () => { await deleteDoc(doc(db, 'students', s.id)); onClose(); }} /> : null}
      <Btn kind="ghost" title="Vazgeç" onPress={onClose} />
    </Sheet>
  );
}

/* ───────────── Horses ───────────── */
function Horses({ horses, lessons, day }: Ctx) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [name, setName] = useState(''); const [note, setNote] = useState('');
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: ins.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 10 }}>
        <Field label="At adı" value={name} onChangeText={setName} />
        <Field label="Not (ör. yeni başlayanlar)" value={note} onChangeText={setNote} />
        <Btn title="Atı ekle" disabled={!name.trim()} onPress={async () => {
          await addDoc(col('horses'), { name: name.trim(), note: note.trim(), order: horses.length }); setName(''); setNote('');
        }} />
      </Card>
      {horses.map((h, i) => (
        <Card key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.ink, fontWeight: '700', fontSize: 17 }}>{h.name}</Text>
            <Text style={{ color: t.mute }}>{h.note ? h.note + ' · ' : ''}seçili günde {lessons.filter((l) => l.hid === h.id && l.date === day && active(l)).length} ders</Text>
          </View>
          <Btn kind="ghost" title="↑" disabled={i === 0} onPress={async () => {
            const p = horses[i - 1];
            await updateDoc(doc(db, 'horses', h.id), { order: i - 1 }); await updateDoc(doc(db, 'horses', p.id), { order: i });
          }} style={{ paddingHorizontal: 12 }} />
          <DangerBtn title="Sil" onConfirm={() => deleteDoc(doc(db, 'horses', h.id))} />
        </Card>
      ))}
    </ScrollView>
  );
}

/* ───────────── Settings ───────────── */
function Settings({ slots, allUsers: users, owner, me }: Ctx & { me: string }) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [text, setText] = useState(slots.join(', '));
  const [saved, setSaved] = useState('');
  const admins = useLive<{ id: string }>(() => (owner ? col('admins') : null), 'a' + owner);
  const adminIds = new Set(admins.rows.map((a) => a.id));
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: ins.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <H2 style={{ marginBottom: 0 }}>Ders saatleri</H2>
      <P mute>Programda satır olan ve öğrencilerin seçebildiği saatler. Virgülle ayırın.</P>
      <Field label="Saatler" value={text} onChangeText={setText} multiline />
      <Btn title="Saatleri kaydet" onPress={async () => {
        const v = text.split(/[,\s]+/).map((x) => x.trim()).filter((x) => /^\d{1,2}[:.]\d{2}$/.test(x)).map((x) => x.replace('.', ':').padStart(5, '0'));
        await setDoc(doc(db, 'settings', 'main'), { slots: [...new Set(v)].sort() }); setSaved('Kaydedildi.');
      }} />
      {saved ? <P style={{ color: t.blue }}>{saved}</P> : null}

      {owner ? (
        <View style={{ gap: 8, marginTop: 10 }}>
          <H2 style={{ marginBottom: 0 }}>Eğitmenler</H2>
          <P mute>Eğitmen yaptığınız kişi tüm programı görür ve düzenler. Öğrencileri eğitmen yapmayın.</P>
          {users.filter((u) => u.id !== me).map((u) => (
            <Card key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}><Text style={{ color: t.ink, fontWeight: '700' }}>{u.name}</Text><Text style={{ color: t.mute, fontSize: 13 }}>{u.email}</Text></View>
              {adminIds.has(u.id)
                ? <DangerBtn title="Eğitmenlikten çıkar" onConfirm={() => deleteDoc(doc(db, 'admins', u.id))} />
                : <Btn kind="ghost" title="Eğitmen yap" onPress={() => setDoc(doc(db, 'admins', u.id), { at: Date.now() })} />}
            </Card>
          ))}
          {users.length <= 1 ? <P mute>Eğitmen önce uygulamada hesap açmalı, sonra burada görünür.</P> : null}
        </View>
      ) : null}
    </ScrollView>
  );
}
