/* eslint-disable @next/next/no-html-link-for-pages */
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gizlilik ve Kullanım — Daha Yakın",
  description:
    "Daha Yakın çift oyununun veri saklama, gizlilik ve kullanım bilgileri.",
};

export default function PrivacyPage() {
  return (
    <main className="legal-page">
      <a className="legal-brand" href="/" aria-label="Daha Yakın ana sayfa">
        daha yakın<span>.</span>
      </a>

      <article>
        <span className="section-kicker">SON GÜNCELLEME · 29 TEMMUZ 2026</span>
        <h1>Gizlilik ve kullanım</h1>
        <p className="legal-lead">
          Daha Yakın iki kişinin aynı özel odada oyun oynayabilmesi için gereken
          en az miktarda veriyi kullanır. Reklam ağı, takip çerezi veya kişisel
          cevapları inceleyen üçüncü taraf analiz hizmeti kullanılmaz.
        </p>

        <section>
          <h2>Hangi bilgiler saklanır?</h2>
          <p>
            Oda kodu, oyuncuların yazdığı adlar, devam kodları, seçilen oyun
            ayarları, tur cevapları, çizimler, özel kartlar, puanlar ve oyun
            geçmişi odanın iki telefonda eş zamanlı çalışması için saklanır.
            E-posta adresi, telefon numarası, konum, rehber veya ödeme bilgisi
            istenmez.
          </p>
        </section>

        <section>
          <h2>Ne kadar süre saklanır?</h2>
          <p>
            Son etkinliğinin üzerinden 30 gün geçen odalar ve onlara bağlı oyun
            verileri otomatik temizleme sırasında kalıcı olarak silinir. Oda
            sahibi final ekranındaki silme seçeneğiyle bu süreyi beklemeden
            odanın tamamını silebilir.
          </p>
        </section>

        <section>
          <h2>Cihazında tutulan bilgiler</h2>
          <p>
            Oda ve devam kodu yalnızca kaldığın yerden dönebilmen için
            tarayıcının yerel depolama alanında tutulabilir. Odayı kalıcı olarak
            sildiğinde bu kayıtlar da ilgili cihazdan temizlenir. Tarayıcı
            verilerini temizlemek de cihazdaki kayıtları kaldırır.
          </p>
        </section>

        <section>
          <h2>Anonim kullanım ölçümleri</h2>
          <p>
            Hizmetin sağlıklı çalışmasını anlamak için yalnızca günlük toplam
            oda oluşturma, odaya katılma, tur başlatma, yeni oyun başlatma ve oda
            silme sayıları tutulur. Bu sayaçlarda oda kodu, oyuncu adı, cevap,
            cihaz kimliği veya IP adresi bulunmaz ve günlük kayıtlar en fazla
            12 ay saklanır.
          </p>
        </section>

        <section>
          <h2>Teknik kayıtlar</h2>
          <p>
            Barındırma altyapısı; hizmet güvenliği ve hata çözümü için istek
            zamanı, yol, yanıt durumu ve teknik hata ayrıntıları gibi kısa
            süreli sistem kayıtları oluşturabilir. Bu kayıtlar oyun cevaplarını
            analiz etmek veya reklam profili çıkarmak amacıyla kullanılmaz.
          </p>
        </section>

        <section>
          <h2>Kullanım kuralları</h2>
          <ul>
            <li>Oda kodunu yalnızca birlikte oynayacağın kişiyle paylaş.</li>
            <li>
              Partnerinin rızası olmadan özel cevapları veya çizimleri başka
              yerde yayımlama.
            </li>
            <li>
              Tehdit, taciz, yasa dışı içerik veya başkasının kişisel bilgisini
              içeren özel kartlar oluşturma.
            </li>
            <li>
              Daha Yakın profesyonel ilişki danışmanlığı veya acil destek
              hizmeti değildir.
            </li>
          </ul>
        </section>

        <aside>
          <strong>Kontrol sizde.</strong>
          <p>
            Oda sahibi final ekranından odayı ve bağlı tüm oyun verilerini geri
            alınamayacak biçimde silebilir.
          </p>
        </aside>

        <a className="legal-back" href="/">
          Oyuna dön <span>→</span>
        </a>
      </article>
    </main>
  );
}
