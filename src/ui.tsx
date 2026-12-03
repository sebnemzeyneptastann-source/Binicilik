import React from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, KeyboardAvoidingView, Platform,
  type TextInputProps, type ViewStyle, type StyleProp,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, GK, parse, type Theme } from './lib';

export const font = { display: Platform.select({ ios: 'System', default: undefined }) };

export function H1({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.ink, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 }}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: any }) {
  const t = useTheme();
  return <Text style={[{ color: t.ink, fontSize: 21, fontWeight: '700', marginBottom: 10 }, style]}>{children}</Text>;
}
export function P({ children, mute, style }: { children: React.ReactNode; mute?: boolean; style?: any }) {
  const t = useTheme();
  return <Text style={[{ color: mute ? t.mute : t.ink, fontSize: mute ? 14 : 16, lineHeight: mute ? 20 : 23 }, style]}>{children}</Text>;
}

type BtnKind = 'primary' | 'ghost' | 'danger' | 'blue';
export function Btn({ title, onPress, kind = 'primary', disabled, style }: { title: string; onPress: () => void; kind?: BtnKind; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.ink : kind === 'blue' ? t.blue : 'transparent';
  const fg = kind === 'primary' ? t.bg : kind === 'blue' ? t.onBlue : kind === 'danger' ? t.red : t.ink;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 46, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: kind === 'ghost' ? 1 : 0, borderColor: t.line, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 },
        style,
      ]}>
      <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: t.mute, fontSize: 14 }}>{label}</Text>
      <TextInput
        placeholderTextColor={t.mute}
        {...p}
        style={[{ minHeight: 46, borderWidth: 1, borderColor: t.line, borderRadius: 12, paddingHorizontal: 12, fontSize: 16, color: t.ink, backgroundColor: t.bg }, p.style]}
      />
    </View>
  );
}

/** A row of pill-shaped choices. */
export function Choice<T extends string>({ label, value, options, onChange }: { label?: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ color: t.mute, fontSize: 14 }}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 999, backgroundColor: on ? t.blue : t.card, borderWidth: 1, borderColor: on ? t.blue : t.line }}>
              <Text style={{ color: on ? t.onBlue : t.ink, fontWeight: '600' }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.card, borderColor: t.line, borderWidth: 1, borderRadius: 14, padding: 14 }, style]}>{children}</View>;
}

export function Pill({ text, tone = 'plain' }: { text: string; tone?: 'plain' | 'ok' | 'warn' }) {
  const t = useTheme();
  const bg = tone === 'ok' ? t.blueT : tone === 'warn' ? (t.dark ? '#3A1C1C' : '#FBE3E3') : t.sand;
  const fg = tone === 'ok' ? t.blue : tone === 'warn' ? t.red : t.ink;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: t.sand2, borderRadius: 14, padding: 22, alignItems: 'center', gap: 10 }}>
      {typeof children === 'string' ? <Text style={{ color: t.mute, textAlign: 'center' }}>{children}</Text> : children}
    </View>
  );
}

export function Err({ text }: { text?: string }) {
  const t = useTheme();
  if (!text) return null;
  return <Text style={{ color: t.red, fontSize: 14 }}>{text}</Text>;
}

/** Bottom sheet modal used for every form. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const t = useTheme();
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: '#0007' }} onPress={onClose} accessibilityLabel="Kapat" />
        <View style={{ backgroundColor: t.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '88%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 20 + ins.bottom, gap: 14 }} keyboardShouldPersistTaps="handled">
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.line }} />
            <H2 style={{ marginBottom: 0 }}>{title}</H2>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Horizontal strip of day buttons. */
export function DayStrip({ days, value, onChange, marked }: { days: string[]; value: string; onChange: (d: string) => void; marked?: Set<string> }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
      {days.map((d) => {
        const x = parse(d);
        const on = d === value;
        return (
          <Pressable key={d} onPress={() => onChange(d)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={{ width: 56, paddingVertical: 6, borderRadius: 12, alignItems: 'center', backgroundColor: on ? t.blue : t.bg, borderWidth: 1, borderColor: on ? t.blue : t.sand2 }}>
            <Text style={{ color: on ? t.onBlue : t.ink, fontSize: 12 }}>{GK[x.getDay()]}</Text>
            <Text style={{ color: on ? t.onBlue : t.ink, fontSize: 19, fontWeight: '700' }}>{x.getDate()}</Text>
            <View style={{ width: 4, height: 4, borderRadius: 2, marginTop: 2, backgroundColor: marked?.has(d) ? (on ? t.onBlue : t.blue) : 'transparent' }} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
export type { Theme };
