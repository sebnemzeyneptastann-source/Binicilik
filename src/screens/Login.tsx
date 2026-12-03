import React, { useState } from 'react';
import { ScrollView, View, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, updateProfile,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, configured } from '../firebase';
import { useTheme } from '../lib';
import { Btn, Choice, Err, Field, H1, P } from '../ui';

const tr = (code: string) =>
  ({
    'auth/invalid-email': 'E-posta adresi geçersiz.',
    'auth/missing-password': 'Şifre girin.',
    'auth/weak-password': 'Şifre en az 6 karakter olmalı.',
    'auth/email-already-in-use': 'Bu e-posta ile zaten bir hesap var. “Giriş yap”ı seçin.',
    'auth/invalid-credential': 'E-posta ya da şifre hatalı.',
    'auth/user-not-found': 'Bu e-postayla kayıtlı hesap yok.',
    'auth/wrong-password': 'Şifre hatalı.',
    'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.',
    'auth/network-request-failed': 'İnternet bağlantısı yok.',
  })[code] ?? 'Bir sorun oluştu. Tekrar deneyin.';

export default function Login() {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  async function go() {
    setErr(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'up') {
        if (!name.trim()) throw { code: 'name' };
        const c = await createUserWithEmailAndPassword(auth, email.trim(), pass);
        await updateProfile(c.user, { displayName: name.trim() });
        await setDoc(doc(db, 'users', c.user.uid), { name: name.trim(), email: email.trim(), createdAt: serverTimestamp() });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), pass);
      }
    } catch (e: any) {
      setErr(e?.code === 'name' ? 'Adınızı ve soyadınızı yazın.' : tr(e?.code));
    }
    setBusy(false);
  }
  async function reset() {
    setErr(''); setInfo('');
    if (!email.trim()) return setErr('Önce e-posta adresinizi yazın.');
    try { await sendPasswordResetEmail(auth, email.trim()); setInfo('Şifre yenileme bağlantısı e-postanıza gönderildi.'); }
    catch (e: any) { setErr(tr(e?.code)); }
  }

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: t.sand, paddingTop: ins.top + 40, paddingHorizontal: 20, paddingBottom: 28 }}>
        <Text style={{ fontSize: 44 }} accessibilityElementsHidden>🐎</Text>
        <H1>Binicilik ders programı</H1>
        <P mute style={{ marginTop: 6 }}>Derslerinizi görün, boş saatlere kendinizi yazın.</P>
      </View>
      <View style={{ padding: 20, gap: 14 }}>
        {!configured ? <Err text="Firebase ayarları henüz girilmedi (src/firebase.ts). Kurulum rehberine bakın." /> : null}
        <Choice value={mode} onChange={setMode} options={[{ value: 'in', label: 'Giriş yap' }, { value: 'up', label: 'Yeni hesap' }]} />
        {mode === 'up' ? <Field label="Ad soyad" value={name} onChangeText={setName} autoComplete="name" textContentType="name" /> : null}
        <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
        <Field label="Şifre" value={pass} onChangeText={setPass} secureTextEntry autoComplete={mode === 'up' ? 'new-password' : 'current-password'} onSubmitEditing={go} />
        <Err text={err} />
        {info ? <P style={{ color: t.blue }}>{info}</P> : null}
        <Btn title={busy ? 'Bekleyin…' : mode === 'up' ? 'Hesap oluştur' : 'Giriş yap'} onPress={go} disabled={busy} />
        {mode === 'in' ? <Btn kind="ghost" title="Şifremi unuttum" onPress={reset} /> : null}
        <P mute>Yeni öğrenciyseniz hesap oluşturun. Çiftlik yöneticisi hesabınızı öğrenci kaydınızla eşleştirdiğinde dersleriniz görünür.</P>
      </View>
    </ScrollView>
  );
}
