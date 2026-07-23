export type GameMode =
  | "uyum"
  | "hangimiz"
  | "bes_saniye"
  | "quiz"
  | "tahmin"
  | "sohbet"
  | "ani"
  | "gorev"
  | "hizli"
  | "gelecek"
  | "emoji"
  | "ozel";

export type GameMood =
  | "karisik"
  | "eglenceli"
  | "romantik"
  | "derin"
  | "cesur";

export type GameCard = {
  type: GameMode;
  title: string;
  prompt: string;
  inputType: "choice" | "players" | "text" | "done";
  options?: string[];
};

const choice = (
  type: GameMode,
  title: string,
  prompt: string,
  options: string[],
): GameCard => ({ type, title, prompt, inputType: "choice", options });

const text = (type: GameMode, title: string, prompt: string): GameCard => ({
  type,
  title,
  prompt,
  inputType: "text",
});

const task = (prompt: string): GameCard => ({
  type: "gorev",
  title: "Uzakta Ama Birlikte",
  prompt,
  inputType: "done",
});

const playerChoice = (prompt: string): GameCard => ({
  type: "hangimiz",
  title: "Hangimiz Daha Çok?",
  prompt,
  inputType: "players",
});

const quick = (prompt: string, options: string[]): GameCard => {
  if (
    options.length < 2 ||
    options.length > 3 ||
    new Set(options).size !== options.length
  ) {
    throw new Error(
      "5 Saniyede Cevapla kartları 2 veya 3 farklı seçenek içermeli.",
    );
  }
  return choice(
    "bes_saniye",
    "5 Saniyede Cevapla",
    prompt,
    options,
  );
};

export const GAME_BANK: Record<GameMode, GameCard[]> = {
  uyum: [
    choice("uyum", "Aynı Frekans", "Şu an ışınlanabilsek nerede buluşurduk?", ["Sahilde", "Evde kanepede", "Yeni bir şehirde", "Sessiz bir kafede"]),
    choice("uyum", "Aynı Frekans", "Birlikte geçireceğimiz kusursuz akşam hangisi?", ["Film ve battaniye", "Uzun bir yürüyüş", "Şık bir yemek", "Plansız bir macera"]),
    choice("uyum", "Aynı Frekans", "İlişkimizi bir mevsime benzetsen hangisi?", ["İlkbahar", "Yaz", "Sonbahar", "Kış"]),
    choice("uyum", "Aynı Frekans", "Bizi en iyi anlatan ritim hangisi?", ["Sakin ve huzurlu", "Enerjik ve çılgın", "Romantik ve yavaş", "Her gün başka"]),
    choice("uyum", "Aynı Frekans", "Birlikte öğrenmek için neyi seçerdik?", ["Yeni bir dil", "Dans", "Yemek yapmak", "Bir enstrüman"]),
    choice("uyum", "Aynı Frekans", "Ortak evimizin vazgeçilmez köşesi ne olurdu?", ["Büyük bir mutfak", "Film köşesi", "Balkon", "Kitaplık"]),
    choice("uyum", "Aynı Frekans", "Bugün tek bir şey paylaşabilsek hangisi?", ["Bir kahve", "Bir manzara", "Bir şarkı", "Bir sarılma"]),
    choice("uyum", "Aynı Frekans", "Bizi bir filme çevirseler türü ne olurdu?", ["Romantik komedi", "Yol filmi", "Macera", "Tatlı bir dram"]),
    choice("uyum", "Aynı Frekans", "Birlikte kaybolmayı hangi yerde göze alırdık?", ["Dar şehir sokakları", "Doğa yolu", "Sahil kasabası", "Büyük bir müze"]),
    choice("uyum", "Aynı Frekans", "Hafta sonu planını kim yapsın?", ["Ben", "Sen", "Yazı tura", "Tamamen spontane"]),
    choice("uyum", "Aynı Frekans", "Telefon görüşmelerimizin en güzel kısmı?", ["İlk merhaba", "Günün dedikodusu", "Sessizce durmak", "Kapatamamak"]),
    choice("uyum", "Aynı Frekans", "Birlikte bir şey biriktirsek ne olurdu?", ["Fotoğraflar", "Biletler", "Mıknatıslar", "Mektuplar"]),
  ],
  hangimiz: [
    playerChoice("Hangimiz daha romantik sürprizler hazırlar?"),
    playerChoice("Hangimiz tartışmadan sonra ilk adımı daha çabuk atar?"),
    playerChoice("Hangimiz görüntülü aramada daha sık uyuyakalır?"),
    playerChoice("Hangimiz buluşma planını daha ayrıntılı yapar?"),
    playerChoice("Hangimiz diğerini güldürmekte daha iyidir?"),
    playerChoice("Hangimiz daha çok fotoğraf çeker?"),
    playerChoice("Hangimiz mesajlara daha hızlı cevap verir?"),
    playerChoice("Hangimiz özlediğini daha belli eder?"),
    playerChoice("Hangimiz birlikte yaşanacak evi daha çok hayal eder?"),
    playerChoice("Hangimiz sürpriz bir yolculuğa daha kolay ikna olur?"),
    playerChoice("Hangimiz önemli tarihleri daha iyi hatırlar?"),
    playerChoice("Hangimiz küçük şeylerden daha çabuk mutlu olur?"),
  ],
  bes_saniye: [
    quick("Bir sonraki buluşmada ilk ne yapmak istersin?", [
      "Uzun bir sarılma",
      "Birlikte yemek",
      "Yan yana yürümek",
    ]),
    quick("Şu an birlikte bir saatiniz olsa nasıl geçirirdin?", [
      "Uzun sohbet",
      "Aynı filmi izlemek",
      "Online oyun",
    ]),
    quick("Bugün hangi sürpriz seni daha çok mutlu ederdi?", [
      "Ansızın araması",
      "Ses kaydı",
      "Uzun mesaj",
    ]),
    quick("Kusursuz bir akşamı nerede geçirmek istersin?", [
      "Evde",
      "Sessiz bir kafede",
      "Açık havada",
    ]),
    quick("Mesafe bittiğinde ilk ortak rutininiz hangisi olsun?", [
      "Birlikte kahvaltı",
      "Akşam yürüyüşü",
      "Film gecesi",
    ]),
    quick("Şu an sevgini en çok nasıl göstermek istersin?", [
      "Güzel bir söz",
      "Küçük bir sürpriz",
      "Zaman ayırmak",
    ]),
    quick("Zor bir gününde partnerinden ilk ne beklersin?", [
      "Beni dinlemesi",
      "Beni güldürmesi",
      "Biraz alan vermesi",
    ]),
    quick("Uzak mesafede en değerli günlük rutin hangisi?", [
      "Günaydın mesajı",
      "Günün fotoğrafı",
      "Akşam araması",
    ]),
    quick("Aynı anda hangisini yapmak daha keyifli olur?", [
      "Kahve içmek",
      "Film izlemek",
      "Yemek hazırlamak",
    ]),
    quick("Çevrim içi buluşma için hangisini seçersin?", [
      "Oyun gecesi",
      "Film gecesi",
      "Soru gecesi",
    ]),
    quick("Bir iddiayı kaybeden hangisini yapsın?", [
      "Şarkı söylesin",
      "Komik fotoğraf atsın",
      "Üç iltifat etsin",
    ]),
    quick("Birlikte yeni bir şey öğrenecek olsanız hangisi?", [
      "Yeni bir dil",
      "Yemek yapmak",
      "Dans etmek",
    ]),
    quick("Plansız boş bir günü nasıl geçirirdin?", [
      "Küçük bir gezi",
      "Evde dinlenmek",
      "Yeni bir yer keşfetmek",
    ]),
    quick("Ortak çalma listenizin havası nasıl olsun?", [
      "Romantik",
      "Enerjik",
      "Nostaljik",
    ]),
    quick("Birlikte çekilecek fotoğrafta hangisini seçersin?", [
      "Doğal bir an",
      "Klasik selfie",
      "Komik poz",
    ]),
    quick("İlk uzun tatiliniz için hangisini seçersin?", [
      "Deniz tatili",
      "Doğa kaçamağı",
      "Şehir gezisi",
    ]),
    quick("Hayalinizdeki ev nerede olsun?", [
      "Şehir merkezinde",
      "Denize yakın",
      "Doğanın içinde",
    ]),
    quick("Gelecekteki pazar sabahınız nasıl başlasın?", [
      "Uzun kahvaltı",
      "Sabah yürüyüşü",
      "Yatakta dinlenmek",
    ]),
    quick("Bir başarıyı birlikte nasıl kutlamak istersin?", [
      "Güzel bir yemek",
      "Kısa bir gezi",
      "Evde özel bir akşam",
    ]),
    quick("Ortak bir gelenek başlatsanız hangisi olsun?", [
      "Aylık randevu",
      "Yıllık mektup",
      "Fotoğraf albümü",
    ]),
    quick("Birlikte küçük bir proje yapsanız hangisi?", [
      "Ortak çalma listesi",
      "Gezi haritası",
      "Tarif defteri",
    ]),
    quick("Bir anlaşmazlık olduğunda ilk adım ne olsun?", [
      "Hemen konuşmak",
      "Biraz sakinleşmek",
      "Mesajlaşıp sonra konuşmak",
    ]),
    quick("Uzakken kendini en yakın nasıl hissedersin?", [
      "Sesli aramada",
      "Görüntülü aramada",
      "Uzun mesajlaşırken",
    ]),
    quick("Bir özrü senin için en anlamlı yapan nedir?", [
      "Açıkça konuşmak",
      "Davranışı değiştirmek",
      "İkisini de yapmak",
    ]),
    quick("Özel bir günde seni en çok hangisi mutlu eder?", [
      "Planlı sürpriz",
      "Küçük bir detay",
      "Birlikte zaman",
    ]),
    quick("Geleceğinizle ilgili önce hangisini planlamak istersin?", [
      "Aynı şehir",
      "Ortak tatil",
      "Günlük rutinler",
    ]),
    quick("Bu geceyi hangisiyle bitirmek istersin?", [
      "Tatlı bir ses kaydı",
      "Sonraki planı yapmak",
      "İyi geceler araması",
    ]),
    quick("Günaydın mesajı mı, iyi geceler mesajı mı?", [
      "Günaydın",
      "İyi geceler",
    ]),
    quick("Buluşma planı nasıl olsun?", [
      "Önceden planlı",
      "Tamamen spontane",
    ]),
    quick("Birlikte dinlenmek için hangisini seçersin?", [
      "Sessizce konuşmak",
      "Müzik dinlemek",
      "Film izlemek",
    ]),
  ],
  quiz: [
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Zor bir günün sonunda hangisi bana daha iyi gelir?", ["Uzun bir konuşma", "Biraz yalnız kalmak", "Komik bir şey izlemek", "Sessizce yanında olmak"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Sürpriz bir tatilde ilk hangi yeri seçerim?", ["Sahil", "Dağ evi", "Büyük şehir", "Sakin kasaba"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Birlikte geçirilen kusursuz pazar benim için hangisi?", ["Geç kahvaltı", "Uzun yürüyüş", "Film maratonu", "Plansız gezi"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Benden gelen hangi şey beni daha çok mutlu eder?", ["Ses kaydı", "Uzun mesaj", "Sürpriz arama", "Fotoğraf"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Bir yeteneği anında kazanabilsem hangisini seçerim?", ["Yeni bir dil", "Enstrüman", "Dans", "Yemek yapmak"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "En çok hangi küçük ayrıntıya dikkat ederim?", ["Ses tonu", "Kelimeler", "Yüz ifadesi", "Zamanlama"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Bir akşam dışarı çıkmak yerine hangisini seçerim?", ["Oyun gecesi", "Birlikte yemek", "Film", "Uzun sohbet"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Beni en hızlı ne güldürür?", ["Kötü şaka", "Taklit", "Eski anı", "Komik video"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Hangi sevgi gösterisi bende daha çok iz bırakır?", ["Güzel söz", "Kaliteli zaman", "Küçük hediye", "Yardım etmek"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Birlikte yeni bir şey denesek ilk tercihim hangisi?", ["Dans kursu", "Yeni yemek", "Kamp", "Karaoke"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Tartışırken en çok neye ihtiyaç duyarım?", ["Dinlenmeye", "Açıklığa", "Biraz zamana", "Sarılmaya"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Buluşmaya giderken en çok hangisini düşünürüm?", ["Ne giyeceğim", "Ne konuşacağız", "Nereye gideceğiz", "Seni görünce ne hissedeceğim"]),
  ],
  tahmin: [
    choice("tahmin", "Beni Tahmin Et", "Şu an en çok hangisini isterdin?", ["Sarılmak", "Birlikte yemek", "Uzun bir sohbet", "Yan yana uyumak"]),
    choice("tahmin", "Beni Tahmin Et", "Sürpriz bir buluşmada ilk tepkin ne olurdu?", ["Donup kalırım", "Ağlarım", "Çığlık atarım", "Sana koşarım"]),
    choice("tahmin", "Beni Tahmin Et", "Moralim bozukken bana en iyi ne gelir?", ["Dinlenmek", "Güldürülmek", "Yalnız kalmak", "Çözüm bulmak"]),
    choice("tahmin", "Beni Tahmin Et", "İlk ortak tatil için hangisini seçerdim?", ["Deniz", "Dağ evi", "Avrupa şehri", "Karavan rotası"]),
    choice("tahmin", "Beni Tahmin Et", "Sevgimi en çok nasıl gösteririm?", ["Sözlerle", "İlgiyle", "Hediyelerle", "Yardım ederek"]),
    choice("tahmin", "Beni Tahmin Et", "Bir gün boyunca telefonlar kapalı olsa ne yapardım?", ["Uyurdum", "Dışarı çıkardım", "Kitap okurdum", "Seni düşünürdüm"]),
    choice("tahmin", "Beni Tahmin Et", "Birlikte fotoğraf çekerken hangisini tercih ederim?", ["Doğal an", "Komik poz", "Klasik selfie", "Manzara içinde"]),
    choice("tahmin", "Beni Tahmin Et", "Tartışma sonrası ilk adımım genelde ne olur?", ["Mesaj atmak", "Aramak", "Biraz beklemek", "Şaka yapmak"]),
    choice("tahmin", "Beni Tahmin Et", "Senden gelen hangi bildirim beni daha çok heyecanlandırır?", ["Günaydın mesajı", "Fotoğraf", "Ses kaydı", "Sürpriz arama"]),
    choice("tahmin", "Beni Tahmin Et", "Birlikte kutlamak istediğim şey hangisi?", ["Küçük başarılar", "Yıl dönümleri", "Sıradan günler", "Hepsi"]),
    choice("tahmin", "Beni Tahmin Et", "Benim için romantizm en çok nedir?", ["Planlı sürpriz", "Küçük detay", "Uzun mektup", "Kaliteli zaman"]),
    choice("tahmin", "Beni Tahmin Et", "Zor bir günün sonunda hangisini seçerim?", ["Görüntülü arama", "Müzik", "Erken uyku", "Tatlı bir şey"]),
  ],
  sohbet: [
    text("sohbet", "Gece Sohbeti", "Son zamanlarda söylemek isteyip de doğru anı bulamadığın güzel bir şeyi anlat."),
    text("sohbet", "Gece Sohbeti", "İlişkimiz sana kendin hakkında hangi yeni şeyi öğretti?"),
    text("sohbet", "Gece Sohbeti", "Çocukluğundaki halin bugünkü bizi görse ne düşünürdü?"),
    text("sohbet", "Gece Sohbeti", "Benden duyduğun ve hâlâ aklında kalan bir cümle hangisi?"),
    text("sohbet", "Gece Sohbeti", "Kendini en çok hangi anlarda bana yakın hissediyorsun?"),
    text("sohbet", "Gece Sohbeti", "Şu an hayatında seni en çok heyecanlandıran şey ne?"),
    text("sohbet", "Gece Sohbeti", "Birbirimize daha çok ayırmamızı istediğin şey nedir?"),
    text("sohbet", "Gece Sohbeti", "Sence ilişkimizin en güçlü tarafı hangisi?"),
    text("sohbet", "Gece Sohbeti", "Bana sormaya hep çekindiğin ama merak ettiğin tatlı bir soru sor."),
    text("sohbet", "Gece Sohbeti", "Kendini güvende ve sevilmiş hissetmen için ne yapabilirim?"),
    text("sohbet", "Gece Sohbeti", "Bir günümüzü tekrar yaşayabilsek hangisini seçerdin, neden?"),
    text("sohbet", "Gece Sohbeti", "Şu an ikimize bir dilek hakkı verilse ne dilerdin?"),
    text("sohbet", "Gece Sohbeti", "Benim sende hayran olduğumuzu düşündüğün özelliğin ne?"),
    text("sohbet", "Gece Sohbeti", "Birlikte yaşlanmak deyince zihninde beliren ilk sahne ne?"),
  ],
  ani: [
    text("ani", "Bizim Arşiv", "İlk konuşmalarımızdan unutamadığın küçük bir ayrıntıyı anlat."),
    text("ani", "Bizim Arşiv", "Bana karşı hislerinin değiştiğini ilk ne zaman fark ettin?"),
    text("ani", "Bizim Arşiv", "Birlikte en çok güldüğümüz anı kendi tarafından anlat."),
    text("ani", "Bizim Arşiv", "Beni ilk gördüğündeki düşüncen ile şimdiki düşüncen arasındaki fark ne?"),
    text("ani", "Bizim Arşiv", "Galerinde bizi anlatan tek bir fotoğraf seçsen hangisi olurdu?"),
    text("ani", "Bizim Arşiv", "En özlediğin ortak rutinimiz hangisi?"),
    text("ani", "Bizim Arşiv", "Sana söylediğim en komik şey neydi?"),
    text("ani", "Bizim Arşiv", "İlk buluşmamızın yönetmeni sen olsaydın sahneye ne eklerdin?"),
    text("ani", "Bizim Arşiv", "Birlikte aştığımız ve bizi güçlendiren bir anı anlat."),
    text("ani", "Bizim Arşiv", "İlişkimizin bir bölümüne isim versen hangi an ve hangi isim olurdu?"),
    text("ani", "Bizim Arşiv", "Benden gelen hangi mesajı tekrar okumak istersin?"),
    text("ani", "Bizim Arşiv", "Sesimi ilk kez duyduğun anı hatırlıyor musun? Ne hissetmiştin?"),
  ],
  gorev: [
    task("Bir dakika boyunca konuşmadan görüntülü aramada birbirinize bakın. İlk gülen kaybeder."),
    task("Telefonunuzdan birbirinizi hatırlatan bir fotoğraf bulun ve aynı anda gönderin."),
    task("30 saniyelik bir ses kaydıyla partnerinize bugün onu neden sevdiğinizi anlatın."),
    task("Bulunduğunuz yerde partnerinizin en sevdiği renkte bir eşya bulun ve gösterin."),
    task("Aynı şarkıyı açın, bir dakika boyunca birlikte dinleyin ve en sevdiğiniz satırı söyleyin."),
    task("Bir kâğıda birbirinizin küçük bir portresini çizin; 90 saniye sonra kameraya gösterin."),
    task("Mutfağa gidip aynı anda sıcak veya soğuk bir içecek hazırlayın; sonra küçük bir çevrim içi randevu yapın."),
    task("Birbirinize sadece emojilerden oluşan kısa bir iyi geceler mesajı gönderin."),
    task("Partnerinizin üç güzel özelliğini 20 saniyede sayın. Sıra sizdeyken duraksamak yok."),
    task("Bir sonraki buluşmada yapılacak tek bir şeyi birlikte seçip takviminize not edin."),
    task("Telefon duvar kâğıdınızı veya son çektiğiniz fotoğrafı birbirinize gösterip hikâyesini anlatın."),
    task("Aynı anda pencereye gidin, dışarıdaki gökyüzünü gösterin ve bir dilek tutun."),
    task("Partnerinizin söylediği bir kelimeyle 30 saniyelik uydurma bir aşk hikâyesi anlatın."),
    task("Birbirinize sanal bir sarılma verin: telefonu kalbinize koyup 10 saniye sessiz kalın."),
  ],
  hizli: [
    choice("hizli", "Hızlı Tur", "Hiç düşünmeden: tatlı mı tuzlu mu?", ["Tatlı", "Tuzlu"]),
    choice("hizli", "Hızlı Tur", "Gün doğumu mu gün batımı mı?", ["Gün doğumu", "Gün batımı"]),
    choice("hizli", "Hızlı Tur", "Mesaj mı ses kaydı mı?", ["Mesaj", "Ses kaydı"]),
    choice("hizli", "Hızlı Tur", "Planlı randevu mu spontane buluşma mı?", ["Planlı", "Spontane"]),
    choice("hizli", "Hızlı Tur", "Sarılmak mı el ele tutuşmak mı?", ["Sarılmak", "El ele"]),
    choice("hizli", "Hızlı Tur", "Evde film mi dışarıda macera mı?", ["Evde film", "Dışarıda macera"]),
    choice("hizli", "Hızlı Tur", "Kahve mi çay mı?", ["Kahve", "Çay"]),
    choice("hizli", "Hızlı Tur", "Deniz mi orman mı?", ["Deniz", "Orman"]),
    choice("hizli", "Hızlı Tur", "Sabaha kadar konuşmak mı erkenden buluşmak mı?", ["Sabaha kadar", "Erken buluşma"]),
    choice("hizli", "Hızlı Tur", "Fotoğraf çekmek mi anı sadece yaşamak mı?", ["Fotoğraf", "Anı yaşamak"]),
    choice("hizli", "Hızlı Tur", "Komedi mi korku filmi mi?", ["Komedi", "Korku"]),
    choice("hizli", "Hızlı Tur", "Uzun tatil mi sık kısa kaçamaklar mı?", ["Uzun tatil", "Kısa kaçamaklar"]),
    choice("hizli", "Hızlı Tur", "Hediye almak mı mektup almak mı?", ["Hediye", "Mektup"]),
    choice("hizli", "Hızlı Tur", "Sürpriz yapmak mı sürpriz yaşamak mı?", ["Yapmak", "Yaşamak"]),
    choice("hizli", "Hızlı Tur", "Aynı diziyi izlemek mi aynı kitabı okumak mı?", ["Dizi", "Kitap"]),
  ],
  gelecek: [
    choice("gelecek", "Bir Gün Biz", "İlk uzun seyahatimiz nasıl olsun?", ["Tren rotası", "Araba yolculuğu", "Uçakla uzaklar", "Karavan"]),
    choice("gelecek", "Bir Gün Biz", "Birlikte yaşayacağımız ev nerede olsun?", ["Şehir merkezinde", "Denize yakın", "Doğanın içinde", "Neresi olursa"]),
    choice("gelecek", "Bir Gün Biz", "Gelecekteki pazar sabahımız nasıl başlasın?", ["Geç kahvaltı", "Erken yürüyüş", "Yatakta kahve", "Plansızca"]),
    choice("gelecek", "Bir Gün Biz", "Ortak bir gelenek başlatsak hangisi?", ["Aylık küçük gezi", "Yıllık mektup", "Pazar kahvaltısı", "Fotoğraf albümü"]),
    choice("gelecek", "Bir Gün Biz", "Birlikte kutlayacağımız ilk büyük hedef ne olsun?", ["Aynı şehir", "Ortak tatil", "Yeni ev", "Bir proje"]),
    choice("gelecek", "Bir Gün Biz", "Hayalimizdeki randevu hangi saatte başlar?", ["Gün doğumunda", "Öğleden sonra", "Gün batımında", "Gece yarısı"]),
    choice("gelecek", "Bir Gün Biz", "Bir yıl sonra bizi hangi sahnede görmek istersin?", ["Yan yana kahvaltıda", "Yeni bir şehirde", "Ortak evimizde", "Bir başarıyı kutlarken"]),
    choice("gelecek", "Bir Gün Biz", "Ortak çalma listemizin adı ne hissettirsin?", ["Huzur", "Yolculuk", "Neşe", "Özlem"]),
    choice("gelecek", "Bir Gün Biz", "Birlikte gönüllü bir şey yapsak hangisi?", ["Hayvanlar", "Çocuklar", "Doğa", "Yaşlılar"]),
    choice("gelecek", "Bir Gün Biz", "İlk ortak bitkimize ne tür bir isim verirdik?", ["Komik", "Romantik", "Film karakteri", "İkimizin karışımı"]),
  ],
  emoji: [
    text("emoji", "Emoji Şifresi", "İlk buluşmamızı yalnızca 5 emojiyle anlat. Partnerin çözsün."),
    text("emoji", "Emoji Şifresi", "Şu anki ruh halini üç emoji ve tek kelimeyle anlat."),
    text("emoji", "Emoji Şifresi", "Hayalindeki bir sonraki buluşmayı sadece emojilerle tasarla."),
    text("emoji", "Emoji Şifresi", "Partnerinin en sevdiğin özelliğini doğrudan söylemeden üç ipucuyla anlat."),
    text("emoji", "Emoji Şifresi", "Ortak bir anımızı üç nesne adıyla şifrele."),
    text("emoji", "Emoji Şifresi", "İlişkimizi bir hava durumu, bir renk ve bir şarkı türüyle anlat."),
    text("emoji", "Emoji Şifresi", "Partnerine bir film adı uydur; konusu ikiniz olun ama isimlerinizi kullanma."),
    text("emoji", "Emoji Şifresi", "Beni tek bir yemek, şehir ve hayvanla eşleştir. Nedenini sonra anlat."),
    text("emoji", "Emoji Şifresi", "Bugün bana söylemek istediğin cümleyi kelimeler yerine emojilerle yaz."),
    text("emoji", "Emoji Şifresi", "Birlikte yaşamak istediğin bir günü 6 emojilik zaman çizelgesiyle anlat."),
    text("emoji", "Emoji Şifresi", "Aramızdaki mesafeyi komik bir benzetmeyle tarif et."),
    text("emoji", "Emoji Şifresi", "Partnerinin tahmin etmesi için ortak şarkınızı üç ipucuyla anlat."),
  ],
  ozel: [],
};

export const GAME_MODES = Object.keys(GAME_BANK) as GameMode[];
export const BUILT_IN_GAME_MODES = GAME_MODES.filter(
  (mode) => mode !== "ozel",
);
export const GAME_MOODS: GameMood[] = [
  "karisik",
  "eglenceli",
  "romantik",
  "derin",
  "cesur",
];

const MOOD_MODES: Record<GameMood, GameMode[]> = {
  karisik: BUILT_IN_GAME_MODES,
  eglenceli: ["uyum", "hangimiz", "bes_saniye", "quiz", "tahmin", "gorev", "hizli", "emoji"],
  romantik: ["uyum", "hangimiz", "quiz", "sohbet", "ani", "gorev", "gelecek"],
  derin: ["uyum", "hangimiz", "quiz", "tahmin", "sohbet", "ani", "gelecek"],
  cesur: ["uyum", "hangimiz", "bes_saniye", "quiz", "tahmin", "sohbet", "gorev", "hizli"],
};

const MOOD_BANK: Record<Exclude<GameMood, "karisik">, GameCard[]> = {
  eglenceli: [
    choice("uyum", "Aynı Kahkaha", "Birlikte saçma bir yarışmaya katılsak hangisini kazanırdık?", ["En kötü dans", "En komik selfie", "En hızlı atıştırma", "En tuhaf hikâye"]),
    choice("uyum", "Aynı Kahkaha", "İlişkimizin komedi dizisindeki bölüm adı ne olurdu?", ["İnternet Yine Gitti", "Kim Önce Özledi?", "Uyuyakalan Kazanır", "Mesafe Bize Söker mi?"]),
    choice("tahmin", "Beni Güldür", "Partnerin görüntülü aramada en çok neye güler?", ["Dil sürçmesine", "Komik filtreye", "Eski fotoğrafa", "Kötü şakaya"]),
    choice("tahmin", "Beni Güldür", "Partnerin bir günlüğüne hangi süper gücü seçerdi?", ["Işınlanmak", "Zihin okumak", "Görünmez olmak", "Zamanı durdurmak"]),
    task("30 saniye içinde odanızdaki en tuhaf eşyayı bulun ve kameraya aynı anda gösterin."),
    task("Birbirinizin taklidini 20 saniye yapın; ilk gülen küçük bir kalp borçlansın."),
    choice("hizli", "Kahkaha Turu", "Birlikte karaoke mi, dans oyunu mu?", ["Karaoke", "Dans oyunu"]),
    text("emoji", "Emoji Karmaşası", "Partnerini güldürecek tamamen emojilerden oluşan mini bir hikâye yaz."),
  ],
  romantik: [
    choice("uyum", "Kalpten Kalbe", "Şu an aynı yerde olsaydık ilk ne yapmak isterdik?", ["Sarılmak", "El ele yürümek", "Birlikte yemek", "Sessizce yan yana durmak"]),
    choice("uyum", "Kalpten Kalbe", "Bizi anlatan en romantik manzara hangisi?", ["Gün batımı", "Yıldızlı gece", "Yağmurlu sokak", "Deniz kıyısı"]),
    text("sohbet", "Kalpten Bir Cümle", "Bende sana kendini en çok seviliyor hissettiren küçük davranış hangisi?"),
    text("sohbet", "Kalpten Bir Cümle", "Şu an kulağıma tek bir romantik cümle fısıldayabilsen ne söylerdin?"),
    text("ani", "Bizim En Güzel Anımız", "Bana baktığında zamanın yavaşladığını hissettiğin bir anı anlat."),
    text("ani", "Bizim En Güzel Anımız", "Birlikte yaşadığımız hangi küçük anı sonsuza kadar saklamak istersin?"),
    task("Bir dakika ayırın ve birbirinize bugün neden yeniden âşık olduğunuzu anlatan kısa bir ses kaydı gönderin."),
    choice("gelecek", "Bir Sonraki Buluşma", "Kavuştuğumuz ilk akşam nasıl başlasın?", ["Uzun bir sarılma", "Sürpriz bir yemek", "Gece yürüyüşü", "Sadece yan yana oturmak"]),
  ],
  derin: [
    choice("uyum", "Derin Uyum", "Bir ilişkide ikiniz için de en önemli güven işareti hangisi?", ["Açık konuşmak", "Sözünü tutmak", "Zor anda yanında olmak", "Alan tanımak"]),
    choice("uyum", "Derin Uyum", "Bir sorun yaşadığımızda ilk ihtiyacımız hangisi?", ["Dinlenmek", "Anlaşılmak", "Biraz sakinleşmek", "Birlikte çözmek"]),
    choice("tahmin", "Seni Anlamak", "Partnerin kendini kırgın hissettiğinde en çok neye ihtiyaç duyar?", ["Dinlenmeye", "Sarılmaya", "Açıklamaya", "Biraz zamana"]),
    text("sohbet", "Gerçekten Konuşalım", "Bana daha kolay anlatabilmek istediğin ama kelimelere dökmekte zorlandığın bir duygu var mı?"),
    text("sohbet", "Gerçekten Konuşalım", "İletişimimizde kendini daha güvende hissetmen için birlikte neyi değiştirebiliriz?"),
    text("ani", "Bizi Büyüten Şey", "Aramızdaki bir zorluğun bize öğrettiği en değerli şeyi anlat."),
    text("ani", "Bizi Büyüten Şey", "Seni gerçekten anladığımı hissettiğin bir anı hatırlıyor musun?"),
    choice("gelecek", "Birlikte Büyümek", "Gelecekte ilişkimizi en çok hangi alışkanlık güçlendirir?", ["Düzenli açık sohbet", "Ortak hedefler", "Daha çok kaliteli zaman", "Küçük sürprizler"]),
  ],
  cesur: [
    choice("uyum", "Cesur Uyum", "Bir sonraki görüntülü buluşmada hangisini yapmaya cesaret ederiz?", ["Birbirimize şarkı söylemek", "Çocukluk fotoğrafı göstermek", "Aşk mektubu okumak", "İlk buluşmayı canlandırmak"]),
    choice("uyum", "Cesur Uyum", "Birbirimize şimdi hangi sürprizi yapmak daha heyecanlı olurdu?", ["Ansızın aramak", "Uzun ses kaydı", "Gizli mektup", "Buluşma planı"]),
    choice("tahmin", "Cesur Tahmin", "Partnerin senden duymayı en çok hangi itirafı isterdi?", ["İlk ne zaman âşık oldum", "En çok neyi özlüyorum", "Gizli hayalim", "Onu neden seçtim"]),
    text("sohbet", "Açık Kartlar", "Benden daha sık duymak istediğin ama söylemeye çekindiğin şey ne?"),
    text("sohbet", "Açık Kartlar", "İlişkimizde daha cesur davranmamızı istediğin bir konu var mı?"),
    task("Kamerayı açın ve 30 saniye boyunca hiç konuşmadan göz göze kalın; sonra ilk hissettiğiniz şeyi söyleyin."),
    task("Birbirinize daha önce söylemediğiniz samimi bir iltifatı sesli olarak söyleyin."),
    choice("hizli", "Cesur Seçim", "Şimdi hangisi: uzun bir itiraf mı, sürpriz bir plan mı?", ["İtiraf", "Sürpriz plan"]),
  ],
};

export function isGameMode(value: unknown): value is GameMode {
  return typeof value === "string" && GAME_MODES.includes(value as GameMode);
}

export function isGameMood(value: unknown): value is GameMood {
  return typeof value === "string" && GAME_MOODS.includes(value as GameMood);
}

export function normalizeGameModes(value: unknown) {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter(isGameMode)));
}

export function getDefaultModesForMood(mood: GameMood) {
  return [...MOOD_MODES[mood]];
}

export function chooseRandomMode(
  modePool: GameMode[],
  playedModes: GameMode[] = [],
) {
  const modes = modePool.length ? Array.from(new Set(modePool)) : GAME_MODES;
  const usage = new Map<GameMode, number>(
    modes.map((mode) => [mode, 0]),
  );
  for (const mode of playedModes) {
    if (usage.has(mode)) {
      usage.set(mode, (usage.get(mode) ?? 0) + 1);
    }
  }

  const minimumUsage = Math.min(
    ...modes.map((mode) => usage.get(mode) ?? 0),
  );
  let candidates = modes.filter(
    (mode) => (usage.get(mode) ?? 0) === minimumUsage,
  );
  const lastMode = playedModes.at(-1);
  if (candidates.length > 1 && lastMode) {
    candidates = candidates.filter((mode) => mode !== lastMode);
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function chooseCard(
  mode: GameMode,
  usedPrompts: string[],
  mood: GameMood = "karisik",
) {
  const themedCards =
    mood === "karisik"
      ? []
      : MOOD_BANK[mood].filter((card) => card.type === mode);
  const unusedThemed = themedCards.filter(
    (card) => !usedPrompts.includes(card.prompt),
  );
  if (unusedThemed.length) {
    return unusedThemed[Math.floor(Math.random() * unusedThemed.length)];
  }

  const available = GAME_BANK[mode].filter(
    (card) => !usedPrompts.includes(card.prompt),
  );
  const pool = available.length
    ? available
    : themedCards.length
      ? themedCards
      : GAME_BANK[mode];
  if (!pool.length) {
    throw new Error("Bu özel pakette henüz oynanacak kart yok.");
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
