import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { nice, startOf, type Lesson } from './lib';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let asked = false;
async function allowed() {
  if (Platform.OS === 'web' || !Device.isDevice) return false;
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('dersler', { name: 'Ders hatırlatmaları', importance: Notifications.AndroidImportance.HIGH });
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (asked || !cur.canAskAgain) return false;
  asked = true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Re-schedules local reminders for the student's upcoming lessons:
 * the evening before at 19:00 (also the last moment to cancel) and one hour before.
 * Local notifications need no server.
 */
export async function scheduleReminders(lessons: (Lesson & { no?: number })[], horseName: (id: string) => string) {
  try {
    if (!(await allowed())) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = Date.now();
    const upcoming = lessons.filter((l) => !l.cancel && startOf(l.date, l.time).getTime() > now).slice(0, 20);
    for (const l of upcoming) {
      const start = startOf(l.date, l.time);
      const eve = new Date(start); eve.setDate(eve.getDate() - 1); eve.setHours(19, 0, 0, 0);
      const hour = new Date(start.getTime() - 3600000);
      const what = `${l.no ? l.no + '. ' : ''}${l.type === 'pro' ? 'pro dersiniz' : 'dersiniz'}`;
      const trig = (date: Date) => ({ type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'dersler' }) as const;
      if (eve.getTime() > now)
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Yarın binicilik dersiniz var', body: `${nice(l.date)} ${l.time} · ${horseName(l.hid)} ile ${what}. Gelemeyecekseniz şimdi iptal edin.` },
          trigger: trig(eve),
        });
      if (hour.getTime() > now)
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Dersiniz 1 saat sonra', body: `${l.time} · ${horseName(l.hid)} ile ${what}.` },
          trigger: trig(hour),
        });
    }
  } catch (e) {
    console.warn('Hatırlatma kurulamadı', e);
  }
}

export async function clearReminders() {
  if (Platform.OS === 'web') return;
  try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch {}
}
