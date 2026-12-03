# Binicilik uygulaması: kurulum ve mağazaya yükleme rehberi

Bu uygulama iPhone ve Android'de çalışır. Tek kod, iki mağaza.

- **Yönetici (çiftlik sahibi ve eğitmenler):** günlük program tablosu (atlar × saatler), öğrenciler, ders sayaçları, atlar, saatler.
- **Öğrenci:** kendi ders sayısı, sıradaki/geçmiş dersleri, boş saatlere kendini yazma (ders numarası otomatik), 1 günden önce iptal.
- **Hatırlatma bildirimi:** öğrenciye dersten bir gün önce 19:00'da ve 1 saat önce telefonun kendi bildirimi gelir. Sunucu gerekmez.
- **Kurallar veritabanında:** öğrenci başkasının adını ya da dersini göremez, aynı at aynı saate iki kez verilemez, son 24 saatte öğrenci iptal edemez (ders yapılmış sayılır).

---

## 1. Firebase (veritabanı ve giriş), ücretsiz

1. https://console.firebase.google.com adresinde **Proje ekle** → ad: `binicilik` (Google Analytics gerekmez).
2. Sol menü **Build → Authentication → Başlayın** → **E-posta/Şifre**'yi etkinleştirin.
3. Sol menü **Build → Firestore Database → Veritabanı oluştur** → konum: `europe-west` (örn. `eur3`) → **Üretim modu**.
4. **Proje ayarları (⚙) → Uygulamalarınız → Web (</>)** → bir ad verin → çıkan `firebaseConfig` değerlerini proje klasöründe `.env` dosyasına yazın (`.env.example` dosyasını kopyalayıp doldurun).
5. Güvenlik kurallarını yükleyin. İki yol var:
   - Firestore → **Kurallar** sekmesine `firestore.rules` dosyasının içeriğini yapıştırıp **Yayınla**, ya da
   - bilgisayarda: `npx firebase-tools login` ve ardından `npx firebase-tools deploy --only firestore:rules --project PROJE_ID`

> Küçük bir çiftlik için Firebase'in ücretsiz (Spark) planı yeterlidir.

## 2. İlk açılış: çiftlik sahibini belirleme

1. Uygulamayı ilk kez **siz** açın, **Yeni hesap** ile kayıt olun.
2. "İlk kurulum" ekranında **Bu çiftliğin sahibi benim**'e basın. Bu bir kez yapılır, sonra kimse değiştiremez.
3. **Atlar** sekmesinden atları ekleyin (Don Juan, Malibu, Harley, Patrik, Tania, Spring, Serenity, Zeytin / Pumpkin).
   Ders saatleri hazır gelir (10:30 … 18:10); **Ayarlar** sekmesinden değiştirebilirsiniz.

## 3. Öğrenciler nasıl katılır?

1. Öğrenci uygulamayı indirir → **Yeni hesap** açar.
2. Siz **Öğrenciler** sekmesinde "Eşleşmeyi bekleyen hesaplar" listesinde onu görürsünüz → **Bağla** → yeni öğrenci olarak ekleyin ya da mevcut kayda bağlayın.
3. Öğrenci kaydında **paket ders sayısı** ve **daha önce aldığı ders sayısı**nı girin. Sonraki tüm ders numaraları otomatik hesaplanır.

Eğitmen eklemek için: eğitmen de uygulamada hesap açar → siz **Ayarlar → Eğitmenler → Eğitmen yap**.

## 4. Mağazalara yükleme (EAS: Expo'nun bulut derleme servisi)

Gerekenler:
| | |
|---|---|
| Expo hesabı | ücretsiz: https://expo.dev/signup |
| Apple Developer Program | yılda 99 $: https://developer.apple.com/programs/ |
| Google Play Console | tek seferlik 25 $: https://play.google.com/console/signup |

Kendi bilgisayarınızda (Mac gerekmez, Windows da olur), proje klasöründe:

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest init                      # projeyi Expo hesabınıza bağlar
npx eas-cli@latest build --platform android  # Play Store dosyası (.aab)
npx eas-cli@latest build --platform ios      # App Store dosyası; Apple hesabınızla giriş ister
npx eas-cli@latest submit --platform android
npx eas-cli@latest submit --platform ios
```

Önce `app.json` içindeki `com.ciftlik.binicilik` kimliğini kendinize özgü bir adla değiştirin (örn. `com.ciftlikadi.binicilik`). Mağazaya bir kez yüklendikten sonra değiştirilemez.

**Önce telefonda denemek için:** `npx eas-cli@latest build --profile preview --platform android` komutu, Android telefona doğrudan kurulabilen bir dosya (.apk) üretir. Mağaza onayı gerekmez.

### Mağaza başvurusunda istenecekler
- **Gizlilik politikası bağlantısı:** uygulama ad, e-posta, telefon ve ders kayıtlarını saklıyor. Basit bir sayfa yeterli.
- **Hesap silme:** Apple ve Google, hesap açılan uygulamalarda silme yolu ister. Şimdilik "silme talebi için çiftliği arayın" diye yazılabilir. İsterseniz uygulamaya bir "hesabımı sil" düğmesi eklenir.
- **İnceleme için deneme hesabı:** Apple inceleme ekibine bir öğrenci hesabı (e-posta ve şifre) verin.
- Ekran görüntüleri: yönetici tablosu ve öğrenci ekranı.

## 5. Geliştirme / test

```bash
npm install
npm run typecheck
npx expo start                 # geliştirme sunucusu (bildirimler için development build gerekir)
```

`EXPO_PUBLIC_USE_EMULATOR=1` ile uygulama yerel Firebase emülatörüne bağlanır (gerçek veriye dokunmadan test için).

## Dosyalar
- `src/app/index.tsx`: kim girdi? (sahip/eğitmen → yönetici ekranı, diğerleri → öğrenci ekranı)
- `src/screens/Admin.tsx`: program tablosu, öğrenciler, atlar, ayarlar
- `src/screens/Student.tsx`: öğrenci ekranı ve ders alma
- `src/data.ts`: ders kaydetme/iptal (atı ayıran slot kaydıyla birlikte, tek işlemde)
- `src/notify.ts`: hatırlatma bildirimleri
- `firestore.rules`: kim neyi görebilir/değiştirebilir
