# Daha Yakın

> İki ekran, bir biz.

Uzak mesafedeki çiftlerin iki ayrı telefondan aynı özel odaya bağlanarak testler, hızlı oyunlar, ortak görevler ve rekabetçi maçlar oynayabildiği mobil öncelikli web uygulaması.

[Canlı demoyu aç](https://aramizda-iki-kalp.melih-02031.chatgpt.site/)

![Daha Yakın sosyal paylaşım görseli](public/og.png)

## Öne çıkan özellikler

- İki telefonda eş zamanlı oda deneyimi
- Oda sahibinin yönettiği oyun ve tur seçimi
- 18 farklı oyun türü ve kişiselleştirilebilir oyun havuzu
- Hazır gece paketleri ve özel soru/görev kartları
- Birlikte ve rekabetçi oyun biçimleri
- Joker, puanlama, maç ödülleri ve final mesajı
- Bağlantı kesildiğinde devam koduyla kaldığın yere dönme
- Final sonrasında yeni oyun, odadan çıkış ve kalıcı veri silme
- 30 gün etkin olmayan odalar için otomatik veri temizliği
- Kişisel bilgi içermeyen günlük kullanım sayaçları
- Mobil tarayıcı, klavye ve dokunmatik kullanım desteği

## Oyunlar

Ne Kadar Uyumluyuz, Hangimiz Daha Çok, 5 Saniyede Cevapla, Partnerini Tanıyor musun, Beni Tahmin Et, Gece Sohbeti, Bizim Arşiv, Uzakta Ama Birlikte, Hızlı Tur, Bir Gün Biz, Emoji Şifresi, Çiz ve Tahmin Et, Yasak Kelime, Sıralamanı Karşılaştır, Gizli Görev, Kelime Zinciri, Hafıza Kartları ve özel paketler.

## Teknolojiler

- React 19 ve Next.js uyumlu Vinext
- TypeScript
- Cloudflare Workers
- Cloudflare D1 ve Drizzle ORM
- Tailwind CSS 4 altyapısı ile özel CSS tasarım sistemi
- Node.js yerleşik test koşucusu

## Yerel geliştirme

Gereksinim: Node.js 22.13 veya üzeri.

```bash
npm install
npm run dev
```

Üretim kontrolü:

```bash
npm test
```

Bu komut tür kontrolünü, üretim derlemesini ve temel ürün sözleşmesi testlerini çalıştırır.

## Gizlilik

Daha Yakın hesap, e-posta, telefon numarası veya konum istemez. Oyun odasındaki bilgiler eş zamanlı deneyim ve kaldığın yerden devam edebilme amacıyla saklanır. Etkin olmayan odalar 30 gün sonra temizlenir; oda sahibi final ekranından tüm oda verilerini daha erken silebilir.

Anonim kullanım ölçümleri yalnızca günlük toplam olay sayılarını içerir; oda kodu, isim, cevap veya cihaz kimliği kaydedilmez.

[Gizlilik ve kullanım bilgileri](https://aramizda-iki-kalp.melih-02031.chatgpt.site/gizlilik)

## Lisans

Bu proje [MIT Lisansı](LICENSE) ile yayımlanır.
