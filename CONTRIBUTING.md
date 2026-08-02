# Katkıda Bulunma Rehberi

Daha Yakın'a katkıda bulunmak istediğiniz için teşekkürler.

## Başlamadan önce

1. Mevcut Issue'ları kontrol edin.
2. Büyük özellikler için kod yazmadan önce bir özellik isteği açın.
3. Gerçek oda kodu, oyuncu adı veya özel cevap paylaşmayın.

## Yerel kurulum

```bash
npm install
npm run dev
```

## Değişiklik hazırlama

- Her değişikliği tek ve anlaşılır bir amaç etrafında tutun.
- Mobil görünümü ve iki oyunculu senkronizasyonu koruyun.
- Yeni oyun kuralları, soruları ve seçenekleri açık ve tutarlı yazın.
- Veritabanı değişikliklerinde migration ekleyin.
- Kullanıcı verisi toplayan yeni davranışlardan kaçının.

## Göndermeden önce

```bash
npm test
npm run lint
```

Pull Request açıklamasında şunları belirtin:

- Ne değişti?
- Neden değişti?
- Kullanıcı deneyimini nasıl etkiliyor?
- Hangi kontroller çalıştırıldı?

## Commit mesajları

Kısa, emir kipinde ve değişikliği anlatan mesajlar kullanın.

Örnekler:

- `Kelime zinciri sonuç ekranını iyileştir`
- `Mobil oda katılımını düzelt`
- `Yeni romantik kartlar ekle`
