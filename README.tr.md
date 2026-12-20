[English](README.md) · **Türkçe**

<p align="center">
  <img src="public/og.png" alt="Arada mesafe var. Biz daha yakınız." width="100%" />
</p>

<h1 align="center">Daha Yakın</h1>

<p align="center">
  <strong>İki ekran, bir biz.</strong><br />
  Uzak mesafedeki çiftler için iki telefonda eş zamanlı çalışan mobil web oyunu.
</p>

<p align="center">
  <a href="https://aramizda-iki-kalp.melih-02031.chatgpt.site/">
    <img src="https://img.shields.io/badge/Canlı_Demo-Oyna-ff6f61?style=for-the-badge" alt="Canlı demoyu aç" />
  </a>
  <a href="https://github.com/melih-kck/daha-yakin/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/melih-kck/daha-yakin/ci.yml?branch=main&style=for-the-badge&label=CI" alt="CI durumu" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/github/license/melih-kck/daha-yakin?style=for-the-badge&color=7f5caf" alt="MIT Lisansı" />
  </a>
</p>

<p align="center">
  <a href="https://aramizda-iki-kalp.melih-02031.chatgpt.site/"><strong>Canlı Demo</strong></a>
  ·
  <a href="#öne-çıkanlar">Öne Çıkanlar</a>
  ·
  <a href="#18-oyun-tek-gece">Oyunlar</a>
  ·
  <a href="#yerel-geliştirme">Kurulum</a>
  ·
  <a href="https://aramizda-iki-kalp.melih-02031.chatgpt.site/gizlilik">Gizlilik</a>
</p>

> **Production ready:** Gerçek iki telefonla uçtan uca test edildi. Otomatik testler, üretim derlemesi ve GitHub Actions kontrolleri başarıyla çalışıyor.

<details>
  <summary>Mobil arayüzü görüntüle</summary>
  <p align="center"><img src="docs/mobile.png" width="320" alt="Daha Yakın oda oluşturma ve odaya katılma ekranı" /></p>
</details>

## Proje hakkında

Daha Yakın, uzak mesafedeki iki kişinin aynı özel odaya bağlanıp birlikte vakit geçirebilmesi için tasarlandı. Oyuncular oyun havuzunu ve tur sayısını belirler; sorular, tahminler, çizimler, kelime düelloları ve ortak görevler seçilen akış içinde karışık olarak ilerler.

Uygulama hesap açtırmaz. Bir oyuncu oda oluşturur, partneri kısa oda koduyla katılır ve bütün oyun durumu iki telefon arasında senkronize edilir.

## Öne çıkanlar

| Alan | Deneyim |
| --- | --- |
| **İki telefon, tek oda** | Cevaplar, sıralar, sayaçlar ve sonuçlar iki cihaz arasında senkronize edilir. |
| **Oda sahibi kontrolü** | Oyunlar, hazır gece paketi, tur sayısı ve rekabet biçimi yalnızca oda sahibi tarafından belirlenir. |
| **18 oyun türü** | Hızlı seçimlerden çizime, hafızadan kelime düellosuna uzanan geniş oyun havuzu. |
| **Sakin ve rekabetçi mod** | Birlikte sohbet etme veya puan, joker ve maç ödülleriyle yarışma seçeneği. |
| **Kaldığın yerden devam** | Bağlantı kesildiğinde devam bilgisiyle aynı odaya geri dönülebilir. |
| **Kişisel final** | Belirlenen tur sayısı tamamlandığında çifte özel final mesajı açılır. |
| **PWA ve mobil öncelik** | Ana ekrana eklenebilir; dokunmatik ekran, mobil klavye ve küçük ekranlar için optimize edilmiştir. |
| **Gizlilik odaklı** | Hesap veya konum istemez; etkin olmayan odalar 30 gün sonra otomatik temizlenir. |

## Nasıl çalışır?

```mermaid
flowchart LR
    A["Oda sahibi geceyi hazırlar"] --> B["Kısa oda kodu oluşur"]
    B --> C["Partner ikinci telefondan katılır"]
    C --> D["Seçilen oyunlar karışık ilerler"]
    D --> E["Puanlar ve ortak sonuçlar açılır"]
    E --> F["Kişisel final mesajına ulaşılır"]
```

## 18 oyun, tek gece

| Kategori | Oyunlar |
| --- | --- |
| **Uyum ve hızlı karar** | Ne Kadar Uyumluyuz?, Hangimiz Daha Çok?, 5 Saniyede Cevapla, Hızlı Tur |
| **Partnerini tanı** | Partnerini Tanıyor musun?, Beni Tahmin Et, Sıralamanı Karşılaştır |
| **Sohbet ve hikâye** | Gece Sohbeti, Bizim Arşiv, Bir Gün Biz, Emoji Şifresi |
| **Birlikte üret** | Uzakta Ama Birlikte, Çiz ve Tahmin Et, Gizli Görev |
| **Kelime ve hafıza** | Yasak Kelime, Kelime Zinciri, Hafıza Kartları |
| **Kişisel içerik** | Bizim Gizli Paketimiz |

### Özel oyun mekanikleri

- **Kelime Zinciri:** Oyuncular önceki kelimenin son harfiyle sırayla devam eder; süresi ilk dolan oyuncu elenir.
- **Çiz ve Tahmin Et:** Gizli kelime yalnızca çizen oyuncuda görünür, partner çizim üzerinden tahmin eder.
- **Yasak Kelime:** Hedef, ekrandaki yasak sözcükler kullanılmadan anlatılır.
- **Gizli Görev:** Oyuncular birbirinden farklı görevleri tamamlar ve sonuçları birlikte değerlendirir.
- **Hafıza Kartları:** Önce daha az hamle, eşitlikte daha kısa süre kazananı belirler.

## Geceyi kişiselleştirme

- **Tur uzunluğu:** 4, 8, 12 veya 16 tur
- **Ruh hâli:** Karışık, eğlenceli, romantik, derin veya cesur
- **Hazır paketler:** Farklı oyun gecesi akışları
- **Oyun seçimi:** İstenen oyunları havuza ekleme veya çıkarma
- **Bizim Gizli Paketimiz:** Çifte özel soru ve görev kartları
- **Final mesajı:** Tur sonunda açılan kişisel metin

## Rekabetçi sistem

Rekabetçi mod; oyun türüne göre dengelenmiş puanlama, çift puan, ekstra süre ve cevap tahmini jokerleri içerir. Maç sonunda toplam puanların yanında oyun performansından üretilen özel ödüller de gösterilir.

## Teknik mimari

```mermaid
flowchart TB
    P1["Telefon A · Oda sahibi"] --> API["Cloudflare Worker API"]
    P2["Telefon B · Partner"] --> API
    API --> DB["Cloudflare D1"]
    DB --> API
    API --> P1
    API --> P2
```

| Katman | Teknoloji |
| --- | --- |
| Arayüz | React 19, TypeScript, Vinext |
| Stil sistemi | Tailwind CSS 4 altyapısı, özel responsive CSS |
| Sunucu | Cloudflare Workers uyumlu API rotaları |
| Veri | Cloudflare D1, Drizzle ORM, SQLite migrationları |
| Kalite | TypeScript typecheck, üretim derlemesi, Node.js test runner, GitHub Actions |
| Mobil deneyim | Web App Manifest, PWA ikonları, dokunmatik hedefler, responsive tipografi |

## Proje yapısı

```text
app/                 Arayüz, sayfalar ve oda API rotaları
db/                  D1 veri erişimi ve oda durumu
drizzle/             Veritabanı migrationları
lib/                 Oyun bankası, puanlama ve ortak kurallar
public/              Fontlar, ikonlar, PWA ve sosyal paylaşım görselleri
tests/               Ürün sözleşmesi ve iki oyunculu akış testleri
worker/              Arka plan temizleme işleri
```

## Yerel geliştirme

Gereksinim: **Node.js 22.13 veya üzeri**.

```bash
git clone https://github.com/melih-kck/daha-yakin.git
cd daha-yakin
npm install
npm run dev
```

### Kalite kontrolleri

```bash
npm test
npm run lint
```

`npm test`; tip kontrolünü, üretim derlemesini ve ürün davranış testlerini tek komutta çalıştırır. Aynı kontrol her `main` güncellemesinde GitHub Actions tarafından tekrar edilir.

## Gizlilik ve veri yaşam döngüsü

- Hesap, e-posta, telefon numarası veya konum istenmez.
- Oyun cevapları yalnızca ortak oda deneyimi için saklanır.
- Oda sahibi final ekranından oda verilerini kalıcı olarak silebilir.
- 30 gün etkin olmayan odalar otomatik olarak temizlenir.
- Kullanım ölçümleri oda kodu, isim, cevap veya cihaz kimliği içermez.

Ayrıntılar için [Gizlilik ve Kullanım Bilgileri](https://aramizda-iki-kalp.melih-02031.chatgpt.site/gizlilik) sayfasını inceleyebilirsiniz.

## Katkıda bulunma

Hata bildirimi ve geliştirme önerileri için GitHub Issue şablonları kullanılabilir. Kod katkısı yapmadan önce [CONTRIBUTING.md](CONTRIBUTING.md) dosyasını inceleyin.

## Sürüm durumu

**v1.0.0 — Kararlı sürüm**

- Canlı yayın aktif
- Gerçek iki telefon testi tamamlandı
- Otomatik testler ve CI başarılı
- Mobil, PWA, gizlilik ve veri temizleme akışları hazır

Sürüm ayrıntıları için [CHANGELOG.md](CHANGELOG.md) dosyasına bakabilirsiniz.

## Geliştirici

**Melih Küçük** · [@melih-kck](https://github.com/melih-kck)

## Lisans

Bu proje [MIT Lisansı](LICENSE) ile yayımlanır.
