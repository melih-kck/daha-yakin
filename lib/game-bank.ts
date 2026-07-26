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
  | "ciz_tahmin"
  | "yasak_kelime"
  | "siralama"
  | "gizli_gorev"
  | "kelime_zinciri"
  | "hafiza"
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
  inputType:
    | "choice"
    | "players"
    | "text"
    | "done"
    | "drawing"
    | "taboo"
    | "ranking"
    | "secret_task"
    | "word_chain"
    | "memory";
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

const drawing = (word: string): GameCard => ({
  type: "ciz_tahmin",
  title: "Çiz ve Tahmin Et",
  prompt: "Gizli kelimeyi çiz; harf veya sayı kullanma.",
  inputType: "drawing",
  options: [word],
});

const taboo = (
  word: string,
  forbiddenWords: [string, string, string, string],
): GameCard => ({
  type: "yasak_kelime",
  title: "Yasak Kelime",
  prompt: "Hedef kelimeyi yasak sözcükleri kullanmadan anlat.",
  inputType: "taboo",
  options: [word, ...forbiddenWords],
});

const ranking = (prompt: string, options: [string, string, string, string]): GameCard => ({
  type: "siralama",
  title: "Sıralamanı Karşılaştır",
  prompt,
  inputType: "ranking",
  options,
});

const secretMission = (first: string, second: string): GameCard => ({
  type: "gizli_gorev",
  title: "Gizli Görev",
  prompt: "Sana özel görevi tamamla; partnerinin görevi şimdilik gizli.",
  inputType: "secret_task",
  options: [first, second],
});

const wordChain = (seed: string): GameCard => ({
  type: "kelime_zinciri",
  title: "Kelime Zinciri Düellosu",
  prompt: `“${seed}” kelimesinin son harfiyle başlayan yeni bir kelime yaz.`,
  inputType: "word_chain",
  options: [seed],
});

const memory = (
  title: string,
  symbols: string[],
): GameCard => ({
  type: "hafiza",
  title: "Hafıza Kartları",
  prompt: `${title}: ${symbols.length} çifti önce az hamleyle, sonra hızlı tamamla.`,
  inputType: "memory",
  options: symbols.flatMap((symbol) => [symbol, symbol]),
});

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
    task("Bir dakika boyunca konuşmadan görüntülü aramada birbirinize bakın. Gülmeden tamamlamaya çalışın."),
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
  ciz_tahmin: [
    drawing("Kahve"),
    drawing("Kalp"),
    drawing("Uçak"),
    drawing("Şemsiye"),
    drawing("Gün batımı"),
    drawing("Piknik"),
    drawing("Kedi"),
    drawing("Pasta"),
    drawing("Kulaklık"),
    drawing("Bavul"),
    drawing("Fotoğraf makinesi"),
    drawing("Kamp çadırı"),
    drawing("Bisiklet"),
    drawing("Dondurma"),
    drawing("Ay"),
    drawing("Deniz feneri"),
    drawing("Hediye"),
    drawing("Tren"),
    drawing("Film gecesi"),
    drawing("Yıldız"),
    drawing("Kitap"),
    drawing("Çiçek"),
    drawing("Pizza"),
    drawing("Sarılmak"),
  ],
  yasak_kelime: [
    taboo("Sarılmak", ["Kol", "Yakın", "Dokunmak", "Sevgi"]),
    taboo("Kahve", ["Fincan", "İçmek", "Sabah", "Kafe"]),
    taboo("Tatil", ["Deniz", "Otel", "Yolculuk", "Dinlenmek"]),
    taboo("Sürpriz", ["Gizli", "Hediye", "Beklenmedik", "Şaşırmak"]),
    taboo("Gün batımı", ["Güneş", "Akşam", "Ufuk", "Turuncu"]),
    taboo("Mesaj", ["Telefon", "Yazmak", "Göndermek", "Bildirim"]),
    taboo("Film", ["Sinema", "İzlemek", "Oyuncu", "Ekran"]),
    taboo("Müzik", ["Şarkı", "Dinlemek", "Ses", "Ritim"]),
    taboo("Fotoğraf", ["Kamera", "Çekmek", "Poz", "Albüm"]),
    taboo("Doğum günü", ["Pasta", "Mum", "Kutlamak", "Yaş"]),
    taboo("Uçak", ["Hava", "Pilot", "Uçmak", "Havalimanı"]),
    taboo("Piknik", ["Çimen", "Sepet", "Yemek", "Park"]),
    taboo("Yağmur", ["Bulut", "Islanmak", "Şemsiye", "Damla"]),
    taboo("Dondurma", ["Soğuk", "Külah", "Tatlı", "Erimek"]),
    taboo("Kitap", ["Okumak", "Sayfa", "Yazar", "Roman"]),
    taboo("Yıldız", ["Gece", "Gökyüzü", "Parlamak", "Uzay"]),
    taboo("Dans", ["Müzik", "Hareket", "Ritim", "Adım"]),
    taboo("Kedi", ["Hayvan", "Miyav", "Pati", "Tüy"]),
    taboo("Pizza", ["Peynir", "Dilim", "Fırın", "Hamur"]),
    taboo("Bavul", ["Seyahat", "Kıyafet", "Hazırlamak", "Valiz"]),
    taboo("Kamp", ["Çadır", "Doğa", "Ateş", "Orman"]),
    taboo("Tren", ["Ray", "İstasyon", "Vagon", "Yolculuk"]),
    taboo("Hediye", ["Paket", "Vermek", "Sürpriz", "Doğum günü"]),
    taboo("Telefon", ["Aramak", "Ekran", "Mesaj", "Uygulama"]),
  ],
  siralama: [
    ranking("Kusursuz bir buluşmayı en önemliden başlayarak sırala.", [
      "Açık sohbet",
      "Birlikte gülmek",
      "Güzel bir ortam",
      "Küçük sürpriz",
    ]),
    ranking("Uzak mesafede yakın hissettiren şeyleri önem sırasına koy.", [
      "Görüntülü arama",
      "Günaydın mesajı",
      "Ses kaydı",
      "Günün fotoğrafı",
    ]),
    ranking("Bir sonraki buluşmada yapmak istediklerini sırala.", [
      "Uzun sarılma",
      "Birlikte yemek",
      "Yürüyüş yapmak",
      "Fotoğraf çekmek",
    ]),
    ranking("Ortak tatil seçeneklerini tercih sırasına koy.", [
      "Deniz tatili",
      "Doğa kaçamağı",
      "Şehir gezisi",
      "Karavan yolculuğu",
    ]),
    ranking("Evde geçirilecek bir akşamın parçalarını sırala.", [
      "Birlikte yemek",
      "Film izlemek",
      "Uzun sohbet",
      "Oyun oynamak",
    ]),
    ranking("Sevgiyi hissettiren davranışları önem sırasına koy.", [
      "Kaliteli zaman",
      "Güzel sözler",
      "Küçük sürprizler",
      "Yardım etmek",
    ]),
    ranking("Zor bir günde ihtiyaç duyduklarını sırala.", [
      "Dinlenmek",
      "Anlaşılmak",
      "Güldürülmek",
      "Biraz yalnız kalmak",
    ]),
    ranking("Gelecekte birlikte kurmak istediğiniz rutinleri sırala.", [
      "Ortak kahvaltı",
      "Akşam yürüyüşü",
      "Haftalık film",
      "Aylık küçük gezi",
    ]),
    ranking("Birlikte kutlamak istediklerinizi öncelik sırasına koy.", [
      "Yıl dönümü",
      "Küçük başarılar",
      "Doğum günleri",
      "Sıradan güzel günler",
    ]),
    ranking("Ortak evinizde en çok istediğin köşeleri sırala.", [
      "Rahat salon",
      "Büyük mutfak",
      "Balkon",
      "Çalışma köşesi",
    ]),
    ranking("Çevrim içi buluşma fikirlerini tercih sırasına koy.", [
      "Oyun gecesi",
      "Aynı filmi izlemek",
      "Birlikte yemek",
      "Soru gecesi",
    ]),
    ranking("Bir tartışmayı çözmek için adımları önem sırasına koy.", [
      "Sakinleşmek",
      "Açıkça konuşmak",
      "Gerçekten dinlemek",
      "Çözüm belirlemek",
    ]),
    ranking("Birlikte öğrenmek istediğiniz şeyleri sırala.", [
      "Yeni bir dil",
      "Yemek yapmak",
      "Dans etmek",
      "Bir enstrüman",
    ]),
    ranking("Sürpriz fikirlerini en çok isteyenden başlayarak sırala.", [
      "Ansızın ziyaret",
      "Uzun mektup",
      "Küçük hediye",
      "Özel video",
    ]),
    ranking("Hafta sonu planlarını tercih sırasına koy.", [
      "Kısa gezi",
      "Evde dinlenme",
      "Yeni yer keşfi",
      "Arkadaşlarla plan",
    ]),
    ranking("Birlikte biriktirmek istediklerinizi sırala.", [
      "Fotoğraflar",
      "Mektuplar",
      "Biletler",
      "Küçük hatıralar",
    ]),
  ],
  gizli_gorev: [
    secretMission(
      "Partnerine hiç kullanmadığın bir iltifat söyle.",
      "Partnerinde en güvende hissettiğin özelliği anlat.",
    ),
    secretMission(
      "Bulunduğun yerde partnerini hatırlatan bir eşya bul ve göster.",
      "Galerinden sizi anlatan bir fotoğraf seçip hikâyesini anlat.",
    ),
    secretMission(
      "20 saniyelik romantik bir ses kaydı gönder.",
      "Partnerine üç cümlelik mini bir mektup oku.",
    ),
    secretMission(
      "Partnerinin en sevdiğin huyunu bir örnekle anlat.",
      "İlişkinizde gurur duyduğunuz bir anı anlat.",
    ),
    secretMission(
      "Bir sonraki buluşma için küçük bir sürpriz fikri söyle.",
      "Bir sonraki buluşmada yapmak istediğin tek şeyi söyle.",
    ),
    secretMission(
      "Partnerinin seçtiği bir kelimeyle kısa bir aşk cümlesi kur.",
      "İlişkinizi anlatan üç kelime seç ve nedenini açıkla.",
    ),
    secretMission(
      "Kameraya bakarak 10 saniye boyunca hiç konuşmadan gülümse.",
      "Partnerine sanal bir sarılma verip 10 saniye sessiz kal.",
    ),
    secretMission(
      "Birlikte dinlemek istediğin şarkıyı aç.",
      "Partnerine sizi hatırlatan bir şarkı öner.",
    ),
    secretMission(
      "Çocukluğundan komik bir anıyı bir dakikada anlat.",
      "Partnerinin daha önce duymadığı küçük bir anını paylaş.",
    ),
    secretMission(
      "Partnerinin adını kullanmadan onu üç ipucuyla anlat.",
      "Partnerinin seni üç ipucuyla tahmin edeceği bir anı seç.",
    ),
    secretMission(
      "Bir kâğıda küçük bir kalp çizip kameraya göster.",
      "Bir kâğıda ikinizi anlatan tek kelime yazıp göster.",
    ),
    secretMission(
      "Partnerine bugün teşekkür etmek istediğin bir şeyi söyle.",
      "Partnerinin son zamanlarda yaptığı güzel bir şeyi hatırlat.",
    ),
    secretMission(
      "Birlikte gitmek istediğin yeri 20 saniyede tarif et.",
      "Hayalindeki ortak tatili üç ayrıntıyla anlat.",
    ),
    secretMission(
      "Partnerini güldürmek için kötü bir şaka yap.",
      "Partnerinin taklidini 15 saniye boyunca yap.",
    ),
    secretMission(
      "Bugünkü ruh halini yalnızca üç emojiyle anlat.",
      "Partnerine söylemek istediğin cümleyi emojilerle gönder.",
    ),
    secretMission(
      "Gelecekteki ortak evinizden bir köşeyi tarif et.",
      "Gelecekteki sıradan bir gününüzü kısaca anlat.",
    ),
  ],
  kelime_zinciri: [
    wordChain("Kalp"),
    wordChain("Sevgi"),
    wordChain("Hayal"),
    wordChain("Gülümseme"),
    wordChain("Yıldız"),
    wordChain("Mesafe"),
    wordChain("Buluşma"),
    wordChain("Kahkaha"),
    wordChain("Sürpriz"),
    wordChain("Mutluluk"),
    wordChain("Gelecek"),
    wordChain("Huzur"),
  ],
  hafiza: [
    memory("Bizim küçük dünyamız", ["♥", "☕", "♫", "✈"]),
    memory("Tatlı bir buluşma", ["🍓", "🌙", "🌹", "🎁"]),
    memory("Birlikte yolculuk", ["🚗", "🧭", "🏕️", "📷"]),
    memory("Film gecesi", ["🎬", "🍿", "🥤", "⭐"]),
    memory("Ortak hayaller", ["🏡", "🐾", "🌊", "🌿"]),
    memory("Kahkaha turu", ["😂", "🎈", "🎲", "🍕"]),
  ],
  ozel: [],
};

const EXPANSION_CARDS: Partial<Record<GameMode, GameCard[]>> = {
  uyum: [
    choice("uyum", "Aynı Frekans", "Birlikte uyanacağımız ilk sabah nasıl başlasın?", ["Kahvaltı hazırlayarak", "Biraz daha uyuyarak", "Yürüyüşe çıkarak", "Müzik açarak"]),
    choice("uyum", "Aynı Frekans", "İkimizin ortak süper gücü hangisi olurdu?", ["Birbirini sakinleştirmek", "Her şeye gülmek", "Çözüm bulmak", "Umut vermek"]),
    choice("uyum", "Aynı Frekans", "Birlikte açacağımız küçük dükkân ne satardı?", ["Kahve", "Kitap", "Çiçek", "Tatlı"]),
    choice("uyum", "Aynı Frekans", "Yağmurlu bir günü nasıl değerlendirirdik?", ["Film maratonu", "Uzun sohbet", "Birlikte yemek", "Yağmurda yürüyüş"]),
    choice("uyum", "Aynı Frekans", "Ortak tatilimizin tek kuralı ne olsun?", ["Alarm yok", "Plan yok", "Telefon az", "Her gün fotoğraf"]),
    choice("uyum", "Aynı Frekans", "Bizi anlatan küçük sembol hangisi olsun?", ["Pusula", "Yıldız", "Dalga", "Anahtar"]),
  ],
  hangimiz: [
    playerChoice("Hangimiz bir tartışmada konuyu daha çabuk toparlar?"),
    playerChoice("Hangimiz plansız bir maceraya daha kolay evet der?"),
    playerChoice("Hangimiz gelecekle ilgili daha çok hayal kurar?"),
    playerChoice("Hangimiz partnerinin ses tonundaki değişimi daha hızlı fark eder?"),
    playerChoice("Hangimiz birlikte izlenecek filmi seçerken daha kararsız kalır?"),
    playerChoice("Hangimiz sürprizi son ana kadar saklamakta daha iyidir?"),
  ],
  quiz: [
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Kendime ayırdığım boş bir saatte ilk ne yaparım?", ["Müzik dinlerim", "Uyurum", "Dışarı çıkarım", "Bir şey izlerim"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Bir sürprizde en çok hangi ayrıntıya değer veririm?", ["Emek verilmesine", "Zamanlamaya", "Gizli kalmasına", "Kişisel olmasına"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Yeni bir şehirde önce nereyi görmek isterim?", ["Tarihi sokaklar", "Manzara noktası", "Yerel restoran", "Müze"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Beni sakinleştiren ses hangisidir?", ["Yağmur", "Deniz", "Müzik", "Senin sesin"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Birlikte yarışsak hangi konuda daha iddialı olurum?", ["Bilgi", "Hız", "Yaratıcılık", "Şans"]),
    choice("quiz", "Partnerini Ne Kadar Tanıyorsun?", "Kendimi en çok ne zaman anlaşılmış hissederim?", ["Sözüm kesilmeden dinlenince", "Detaylar hatırlanınca", "Duygum sorulunca", "Yanımda sessizce kalınınca"]),
  ],
  tahmin: [
    choice("tahmin", "Beni Tahmin Et", "Şu an kapım çalsa elinde ne olmasını isterdim?", ["Kahve", "Çiçek", "En sevdiğim yemek", "Sadece sen"]),
    choice("tahmin", "Beni Tahmin Et", "Birlikte bir kursa yazılsak hangisini seçerdim?", ["Dans", "Seramik", "Yemek", "Fotoğraf"]),
    choice("tahmin", "Beni Tahmin Et", "Beklenmedik boş bir günüm olsa nasıl değerlendirirdim?", ["Uyuyarak", "Gezerek", "Seni arayarak", "Film izleyerek"]),
    choice("tahmin", "Beni Tahmin Et", "Beni en hızlı hangi cümle rahatlatır?", ["Yanındayım", "Seni anlıyorum", "Birlikte çözeriz", "Acele etmene gerek yok"]),
    choice("tahmin", "Beni Tahmin Et", "Ortak evde en çok hangi köşeyi sahiplenirdim?", ["Mutfak", "Kanepe", "Balkon", "Çalışma masası"]),
    choice("tahmin", "Beni Tahmin Et", "Bir anımızı çerçeveletsem hangisini seçerdim?", ["İlk fotoğraf", "En komik fotoğraf", "Bir yolculuk", "Sıradan güzel bir gün"]),
  ],
  sohbet: [
    text("sohbet", "Gece Sohbeti", "Benden daha sık duymak istediğin ama istemeye çekindiğin cümle ne?"),
    text("sohbet", "Gece Sohbeti", "Bir anlaşmazlıkta seni gerçekten duyduğumu nasıl gösterebilirim?"),
    text("sohbet", "Gece Sohbeti", "Önümüzdeki üç ay içinde ilişkimiz için yapmak istediğin küçük değişiklik ne?"),
    text("sohbet", "Gece Sohbeti", "Birbirimize verdiğimiz en güzel cesaret hangi konudaydı?"),
  ],
  ani: [
    text("ani", "Bizim Arşiv", "Benden gelen ve gününü beklemediğin kadar güzelleştiren bir mesajı anlat."),
    text("ani", "Bizim Arşiv", "İlk kez gerçekten anlaşılmış hissettiğin ortak anımız hangisiydi?"),
    text("ani", "Bizim Arşiv", "Bir fotoğrafımızın arkasına tek cümle yazsan ne yazardın?"),
    text("ani", "Bizim Arşiv", "Uzakta olduğumuz halde birlikteymişiz gibi hissettiğin bir anı anlat."),
    text("ani", "Bizim Arşiv", "İlişkimizin en komik yanlış anlaşılması neydi?"),
    text("ani", "Bizim Arşiv", "Beni özlediğini ilk kez çok güçlü hissettiğin an hangisiydi?"),
  ],
  gorev: [
    task("İkiniz de üç dakika içinde aynı renkte bir eşya bulun; kamerada aynı anda gösterin."),
    task("Birbiriniz için iki şarkılık mini çalma listesi hazırlayıp seçim nedeninizi açıklayın."),
    task("Bir kâğıda sonraki buluşmanın en güzel anını hayal edip tek cümleyle yazın ve aynı anda gösterin."),
    task("Partnerinizin bugün ihtiyaç duyabileceği tek bir destek cümlesi söyleyin."),
  ],
  hizli: [
    choice("hizli", "Hızlı Tur", "Gece yolculuğu mu sabah yolculuğu mu?", ["Gece", "Sabah"]),
    choice("hizli", "Hızlı Tur", "Sürpriz ziyaret mi planlı geri sayım mı?", ["Sürpriz ziyaret", "Geri sayım"]),
    choice("hizli", "Hızlı Tur", "Birlikte yemek yapmak mı dışarıda keşfetmek mi?", ["Birlikte yapmak", "Dışarıda keşfetmek"]),
  ],
  gelecek: [
    choice("gelecek", "Bir Gün Biz", "Aynı şehirdeki ilk haftamızın en önemli planı ne olsun?", ["Evi düzenlemek", "Şehri gezmek", "Arkadaşlarla kutlamak", "Sadece dinlenmek"]),
    choice("gelecek", "Bir Gün Biz", "Ortak evimizde ilk birlikte alacağımız şey ne olsun?", ["Kahve makinesi", "Rahat koltuk", "Büyük masa", "Bir bitki"]),
    choice("gelecek", "Bir Gün Biz", "Her yıl tekrarlayacağımız gelenek hangisi olsun?", ["Aynı yere gitmek", "Birbirimize mektup", "Ortak fotoğraf", "Yeni bir şey denemek"]),
    choice("gelecek", "Bir Gün Biz", "Birlikte yaşarken korunmasını istediğin kişisel rutin hangisi?", ["Yalnız kalma zamanı", "Arkadaş zamanı", "Hobi zamanı", "Sessiz sabah"]),
    choice("gelecek", "Bir Gün Biz", "Gelecekte zor bir haftayı nasıl kapatalım?", ["Evde özel yemek", "Uzun yürüyüş", "Kısa kaçamak", "Telefonsuz akşam"]),
    choice("gelecek", "Bir Gün Biz", "Ortak hayal panomuzun ilk başlığı ne olsun?", ["Ev", "Seyahat", "Kariyer", "Küçük mutluluklar"]),
    choice("gelecek", "Bir Gün Biz", "Birlikte öğrenip yıllarca sürdürmek istediğin beceri hangisi?", ["Yeni dil", "Dans", "Yemek", "Bir spor"]),
    choice("gelecek", "Bir Gün Biz", "Beş yıl sonraki bize bugün hangi notu bırakmak istersin?", ["Sabırlı olun", "Birbirinizi dinleyin", "Macera yaratın", "Küçük şeyleri kutlayın"]),
  ],
  emoji: [
    text("emoji", "Emoji Şifresi", "Partnerinin bugününü dört emojiyle tahmin et; sonra gerçeğini dinle."),
    text("emoji", "Emoji Şifresi", "Bir sonraki buluşmanın ilk on dakikasını yalnızca emojilerle anlat."),
    text("emoji", "Emoji Şifresi", "İlişkimizin şimdiye kadarki üç bölümünü üç ayrı emoji grubuyla özetle."),
    text("emoji", "Emoji Şifresi", "Partnerine gizli bir iltifatı iki emoji ve tek ipucuyla anlat."),
    text("emoji", "Emoji Şifresi", "Ortak evimizin havasını beş emojiyle tasarla."),
    text("emoji", "Emoji Şifresi", "Bugün aramızdaki mesafeyi yenmek için yapabileceğimiz şeyi emojiyle anlat."),
  ],
  ciz_tahmin: [
    drawing("Pusula"),
    drawing("Köprü"),
    drawing("Balon"),
    drawing("Anahtar"),
    drawing("Deniz kabuğu"),
    drawing("Gökkuşağı"),
    drawing("Mum"),
    drawing("Karavan"),
  ],
  yasak_kelime: [
    taboo("Özlemek", ["Uzak", "Hasret", "Görmek", "Beklemek"]),
    taboo("Randevu", ["Buluşmak", "Saat", "Mekân", "Plan"]),
    taboo("Mektup", ["Yazmak", "Kâğıt", "Zarf", "Posta"]),
    taboo("Gülümseme", ["Mutlu", "Dudak", "Gülmek", "Yüz"]),
    taboo("Macera", ["Heyecan", "Yolculuk", "Keşfetmek", "Risk"]),
    taboo("Köprü", ["Nehir", "Geçmek", "Bağlamak", "Yol"]),
    taboo("Hatıra", ["Geçmiş", "Anı", "Fotoğraf", "Hatırlamak"]),
    taboo("Pusula", ["Yön", "Kuzey", "Harita", "Bulmak"]),
  ],
  siralama: [
    ranking("Birlikte yaşarken korumak istediğin değerleri sırala.", ["Açık iletişim", "Güven", "Kişisel alan", "Ortak zaman"]),
    ranking("Uzak mesafe ilişkisinde iyi gelen sürprizleri sırala.", ["Ansızın arama", "Küçük paket", "Uzun ses kaydı", "Planlı ziyaret"]),
  ],
  gizli_gorev: [
    secretMission("Partnerine onda hayran olduğun bir gücü örnekle anlat.", "Partnerinin zor bir zamanda gösterdiği cesareti hatırlat."),
    secretMission("On saniyede partnerine özel küçük bir slogan uydur.", "İlişkinize komik ama tatlı bir takım adı bul."),
    secretMission("Bir sonraki buluşma için ücretsiz bir etkinlik öner.", "Bir sonraki çevrim içi buluşma için yaratıcı bir fikir öner."),
    secretMission("Partnerine gözlerini kapatıp dinlemesini söyle ve kısa bir teşekkür konuşması yap.", "Partnerine seni dinlemesini söyle ve onda sevdiğin üç küçük ayrıntıyı say."),
    secretMission("Bulunduğun odada ilişkinizi temsil eden bir nesne seçip nedenini anlat.", "Bulunduğun yerde geleceğinizi temsil eden bir nesne bulup göster."),
    secretMission("Partnerinin moralini yükseltecek tek cümlelik bir not yazıp göster.", "Partnerine zor bir günde okuyabileceği tek cümlelik bir not hazırla."),
    secretMission("Ortak bir anınızı haber spikeri gibi anlat.", "Bir sonraki buluşmanızı film fragmanı gibi anlat."),
    secretMission("Partnerine yalnızca ikinizin anlayacağı tatlı bir şifreli mesaj gönder.", "Ortak bir anınızı üç kelimelik şifreye dönüştür."),
  ],
  kelime_zinciri: [
    wordChain("Umut"),
    wordChain("Yolculuk"),
    wordChain("Rüya"),
    wordChain("Güven"),
    wordChain("Neşe"),
    wordChain("Birlik"),
    wordChain("Sohbet"),
    wordChain("Macera"),
  ],
  hafiza: [
    memory("Sakin başlangıç", ["♥", "☕", "♫", "✈"]),
    memory("Tatlı ayrıntılar", ["🍓", "🌙", "🌹", "🎁", "🍰"]),
    memory("Yol arkadaşlığı", ["🚗", "🧭", "🏕️", "📷", "🗺️"]),
    memory("Ortak gelecek", ["🏡", "🐾", "🌊", "🌿", "🔑", "✨"]),
    memory("Renkli randevu", ["🎈", "🍕", "🎬", "🎧", "🌈", "🕯️"]),
    memory("Gece gökyüzü", ["🌙", "⭐", "☁️", "🚀", "🪐", "🌌"]),
    memory("Kahvaltı masası", ["🥐", "🍯", "🫖", "🍊"]),
    memory("Sahil günü", ["🏖️", "🐚", "🕶️", "🍉", "⛵"]),
    memory("Yağmurlu akşam", ["☔", "🧣", "📚", "🍵", "🕯️"]),
    memory("Küçük kutlama", ["🎂", "🎊", "🎀", "🥳", "💌", "🎶"]),
    memory("Şehir keşfi", ["🚋", "🗺️", "🏛️", "🥨", "📸", "🎒"]),
    memory("Evde huzur", ["🛋️", "🪴", "🧩", "🫶", "🧸", "🍪"]),
  ],
};

for (const [mode, cards] of Object.entries(EXPANSION_CARDS)) {
  GAME_BANK[mode as GameMode].push(...(cards ?? []));
}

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
  eglenceli: ["uyum", "hangimiz", "bes_saniye", "quiz", "tahmin", "gorev", "hizli", "emoji", "ciz_tahmin", "yasak_kelime", "siralama", "gizli_gorev", "kelime_zinciri", "hafiza"],
  romantik: ["uyum", "hangimiz", "quiz", "sohbet", "ani", "gorev", "gelecek", "ciz_tahmin", "siralama", "gizli_gorev"],
  derin: ["uyum", "hangimiz", "quiz", "tahmin", "sohbet", "ani", "gelecek", "siralama", "gizli_gorev"],
  cesur: ["uyum", "hangimiz", "bes_saniye", "quiz", "tahmin", "sohbet", "gorev", "hizli", "ciz_tahmin", "yasak_kelime", "gizli_gorev"],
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
  usedCards: Array<
    | string
    | {
        prompt: string;
        optionsJson?: string;
      }
  >,
  mood: GameMood = "karisik",
) {
  const usedKeys = usedCards.map((entry) =>
    typeof entry === "string"
      ? entry
      : cardKey(entry.prompt, parseStoredOptions(entry.optionsJson)),
  );
  const recentKeys = new Set(usedKeys.slice(-4));
  const hasBeenUsed = (card: GameCard) =>
    usedKeys.includes(card.prompt) ||
    usedKeys.includes(cardKey(card.prompt, card.options ?? []));
  const themedCards =
    mood === "karisik"
      ? []
      : MOOD_BANK[mood].filter((card) => card.type === mode);
  const unusedThemed = themedCards.filter(
    (card) => !hasBeenUsed(card),
  );
  if (unusedThemed.length) {
    return unusedThemed[Math.floor(Math.random() * unusedThemed.length)];
  }

  const available = GAME_BANK[mode].filter(
    (card) => !hasBeenUsed(card),
  );
  const fallbackPool = themedCards.length ? themedCards : GAME_BANK[mode];
  const cooledFallback = fallbackPool.filter(
    (card) => !recentKeys.has(cardKey(card.prompt, card.options ?? [])),
  );
  const pool = available.length
    ? available
    : cooledFallback.length
      ? cooledFallback
      : fallbackPool;
  if (!pool.length) {
    throw new Error("Bu özel pakette henüz oynanacak kart yok.");
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

function cardKey(prompt: string, options: string[]) {
  const normalizedOptions = [...options].sort((first, second) =>
    first.localeCompare(second, "tr-TR"),
  );
  return `${prompt}\u0000${JSON.stringify(normalizedOptions)}`;
}

function parseStoredOptions(value?: string) {
  try {
    const parsed = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
