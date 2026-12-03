import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useTheme } from '../lib';
import { Btn, Err, H1, P } from '../ui';
import { clearReminders } from '../notify';
import Login from '../screens/Login';
import Admin from '../screens/Admin';
import Student, { Loading } from '../screens/Student';

type Role = { owner: string | null | undefined; isAdmin: boolean | undefined };

/** Decides which app the signed-in person sees: owner/trainer → Admin, everyone else → Student. */
export default function Home() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [role, setRole] = useState<Role>({ owner: undefined, isAdmin: undefined });

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); if (!u) clearReminders(); }), []);

  useEffect(() => {
    if (!user) return;
    setRole({ owner: undefined, isAdmin: undefined });
    const a = onSnapshot(doc(db, 'config', 'owner'), (s) => setRole((r) => ({ ...r, owner: s.exists() ? (s.data().uid as string) : null })), () => setRole((r) => ({ ...r, owner: null })));
    const b = onSnapshot(doc(db, 'admins', user.uid), (s) => setRole((r) => ({ ...r, isAdmin: s.exists() })), () => setRole((r) => ({ ...r, isAdmin: false })));
    // Keep a profile so the owner can match this account to a student record.
    setDoc(doc(db, 'users', user.uid), { name: user.displayName || user.email || 'İsimsiz', email: user.email ?? '', createdAt: serverTimestamp() }, { merge: true }).catch(() => {});
    return () => { a(); b(); };
  }, [user?.uid]);

  if (user === undefined) return <Loading />;
  if (!user) return <Login />;
  if (role.owner === undefined || role.isAdmin === undefined) return <Loading />;
  if (role.owner === null) return <ClaimOwner user={user} />;
  const owner = role.owner === user.uid;
  if (owner || role.isAdmin) return <Admin user={user} owner={owner} />;
  return <Student user={user} />;
}

/** First run only: the farm owner makes themselves the owner. Afterwards nobody else can. */
function ClaimOwner({ user }: { user: User }) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [err, setErr] = useState('');
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 20, paddingTop: ins.top + 40, gap: 14 }}>
      <H1>İlk kurulum</H1>
      <P>Uygulamaya henüz bir çiftlik sahibi atanmadı. Siz çiftlik sahibiyseniz aşağıdaki düğmeye basın. Bu işlem bir kez yapılır ve geri alınamaz; sonra kimse sahip olamaz.</P>
      <P mute>Hesap: {user.email}</P>
      <Err text={err} />
      <Btn kind="blue" title="Bu çiftliğin sahibi benim" onPress={async () => {
        try { await setDoc(doc(db, 'config', 'owner'), { uid: user.uid }); }
        catch { setErr('Kaydedilemedi. Başka biri sahip olmuş olabilir ya da güvenlik kuralları yüklenmedi.'); }
      }} />
      <View style={{ height: 8 }} />
      <Btn kind="ghost" title="Ben öğrenciyim, çıkış yap" onPress={() => signOut(auth)} />
    </ScrollView>
  );
}
