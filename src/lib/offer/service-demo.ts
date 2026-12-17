import type { ManagedOfferService, ServiceBlock, ServiceBlockEntry, ServiceCatalog } from "./service-catalog";
/** Illustrative copy only. Never seeds the database or replaces edited content automatically. */
const entry = (
  title: string,
  description: string,
  icon?: ServiceBlockEntry["icon"],
  imageUrl = "",
  imageAlt = "",
): ServiceBlockEntry => ({ title, description, imageUrl, imageAlt, ...(icon ? { icon } : {}) });
const block = (
  id: string,
  kind: ServiceBlock["kind"],
  title: string,
  text: string,
  extra: Partial<ServiceBlock> = {},
): ServiceBlock => ({ id, kind, title, text, imageUrl: "", imageAlt: "", items: [], ...extra });
const cards = (title: string, text: string, entries: ServiceBlockEntry[]) =>
  block("demo-cards", "cards", title, text, { eyebrow: "Zakres pomocy", tone: "sand", entries });
const process = (title: string, text: string, entries: ServiceBlockEntry[]) =>
  block("demo-process", "steps", title, text, {
    eyebrow: "Krok po kroku",
    tone: "forest",
    wave: true,
    entries,
  });
const faq = (entries: ServiceBlockEntry[]) =>
  block(
    "demo-faq",
    "faq",
    "Pytania, które warto zadać",
    "Jeżeli potrzebują Państwo więcej informacji, zachęcamy do indywidualnej rozmowy.",
    { eyebrow: "Warto wiedzieć", entries },
  );
const note = (title: string, text: string) =>
  block("demo-note", "notice", title, text, { density: "compact" });
const text = (title: string, copy: string) =>
  block("demo-editorial", "text", title, copy, { eyebrow: "Indywidualne ustalenia" });
const photo = (title: string, copy: string, src: string, alt: string) =>
  block("demo-photo", "photo", title, copy, {
    imageUrl: src,
    imageAlt: alt,
    shape: "arch",
    imageSide: "right",
    eyebrow: "Z troską o szczegóły",
  });
const related = () =>
  block(
    "demo-related",
    "related",
    "W czym jeszcze możemy Państwu pomóc?",
    "Poznaj pozostałe obszary naszej oferty.",
    { eyebrow: "Kompleksowa pomoc", tone: "sand" },
  );
const docs = () =>
  block(
    "demo-docs",
    "documents",
    "Dokumenty i formalności",
    "W bibliotece dokumentów można znaleźć formularze i odnośniki przydatne podczas ustalania dalszych kroków.",
    { tone: "sand", eyebrow: "Przydatne informacje" },
  );
const demo: Record<string, { eyebrow: string; highlights: string[]; blocks: ServiceBlock[] }> = {
  "organizacja-pogrzebow": {
    eyebrow: "Godne pożegnanie",
    highlights: ["Indywidualne ustalenia", "Wsparcie w formalnościach", "Kontakt z rodziną"],
    blocks: [
      cards(
        "Pomoc na każdym etapie",
        "Podczas pierwszej rozmowy wspólnie określamy charakter ceremonii oraz sprawy, które wymagają uporządkowania.",
        [
          entry(
            "Charakter uroczystości",
            "Rozmowa o formie pożegnania, tradycjach, życzeniach i miejscu ceremonii.",
            "heart",
          ),
          entry(
            "Przygotowania",
            "Ustalenie kolejności działań i uzgodnienie elementów organizacyjnych.",
            "clock",
          ),
          entry(
            "Oprawa pożegnania",
            "Dobór elementów wyposażenia, kwiatów i muzyki odpowiednich do charakteru spotkania.",
            "flower",
          ),
        ],
      ),
      photo(
        "Pożegnanie, które pozostaje w pamięci",
        "Nie każda rodzina potrzebuje tego samego. Czasem ważna jest kameralna uroczystość, innym razem możliwość udziału szerszego grona bliskich. Wspólne ustalenia pozwalają przygotować ceremonię odpowiadającą potrzebom rodziny.\n\nWarto wcześniej porozmawiać o elementach, które mają szczególne znaczenie: muzyce, wspomnieniach, kwiatach lub sposobie pożegnania.",
        "/uslugi4-home.webp",
        "Jasna kompozycja kwiatowa",
      ),
      process("Od rozmowy do pożegnania", "Kolejne etapy pomagają uporządkować przygotowania.", [
        entry("Pierwszy kontakt", "Rozmawiamy o sytuacji i ustalamy najpilniejsze sprawy."),
        entry("Uzgodnienie szczegółów", "Określamy miejsce, charakter i planowany przebieg uroczystości."),
        entry("Przygotowania", "Ustalamy potrzebne dokumenty, wyposażenie i pozostałe elementy."),
        entry("Dzień ceremonii", "Rodzina zna ustaloną kolejność i może skupić się na pożegnaniu."),
      ]),
      docs(),
      faq([
        entry(
          "Od czego zacząć organizację?",
          "Najlepiej rozpocząć od rozmowy, podczas której ustala się sytuację, preferencje rodziny i dalsze kroki.",
        ),
        entry(
          "Czy można przygotować kameralne pożegnanie?",
          "Charakter uroczystości ustala się indywidualnie, uwzględniając dostępne możliwości i życzenia bliskich.",
        ),
        entry(
          "Czy można połączyć kilka usług?",
          "Podczas rozmowy można omówić transport, oprawę i wyposażenie jako elementy jednej organizacji.",
        ),
      ]),
      related(),
    ],
  },
  "oprawa-uroczystosci": {
    eyebrow: "Oprawa pełna szacunku",
    highlights: ["Charakter ceremonii", "Indywidualne życzenia", "Spójność przygotowań"],
    blocks: [
      photo(
        "Znaczenie drobnych gestów",
        "Muzyka, kwiaty i wybrane słowa mogą nadać pożegnaniu osobisty charakter. Warto zastanowić się, jakie elementy przywołują dobre wspomnienia i pasują do atmosfery uroczystości.\n\nWszystkie szczegóły powinny współgrać z miejscem ceremonii oraz ustaleniami rodziny.",
        "/uslugi4-home.webp",
        "Kompozycja z jasnych kwiatów",
      ),
      cards(
        "Elementy oprawy",
        "Wybór można dopasować do rodzaju uroczystości i indywidualnych preferencji.",
        [
          entry("Muzyka", "Omówienie utworów i momentów, w których mają się pojawić.", "heart"),
          entry("Kwiaty i dekoracje", "Dobór spokojnej kolorystyki, kompozycji i detali.", "flower"),
          entry("Wspomnienia", "Ustalenie miejsca na słowa pożegnania lub osobiste akcenty.", "file"),
        ],
      ),
      process("Przygotowanie oprawy", "Dobrze ustalony plan pozwala uniknąć pośpiechu.", [
        entry("Rozmowa o preferencjach", "Zbieramy pomysły i wskazówki bliskich."),
        entry("Sprawdzenie możliwości", "Ustalamy elementy odpowiednie do miejsca i przebiegu ceremonii."),
        entry("Uzgodnienie kolejności", "Porządkujemy wybrane akcenty w planie uroczystości."),
      ]),
      faq([
        entry(
          "Czy można zaproponować własny utwór?",
          "Warto wskazać wybrane utwory podczas rozmowy i sprawdzić, czy mogą zostać wykorzystane w danym miejscu.",
        ),
        entry(
          "Czy oprawa musi być rozbudowana?",
          "Nie. Prostota i kameralność również mogą odpowiadać charakterowi pożegnania.",
        ),
        entry(
          "Czy dekoracje można uzgodnić oddzielnie?",
          "Można omówić kolorystykę i preferencje florystyczne jako osobny element przygotowań.",
        ),
      ]),
      related(),
    ],
  },
  "transport-zmarlych": {
    eyebrow: "Spokojna organizacja transportu",
    highlights: ["Ustalenie trasy", "Koordynacja przygotowań", "Indywidualny kontakt"],
    blocks: [
      cards(
        "Transport dopasowany do sytuacji",
        "Każdy przewóz wymaga uzgodnienia miejsca odbioru, miejsca docelowego i okoliczności organizacyjnych.",
        [
          entry(
            "Transport krajowy",
            "Ustalenie przejazdu między miejscem odbioru a miejscem dalszych przygotowań lub ceremonii.",
            "truck",
          ),
          entry(
            "Transport międzynarodowy",
            "Omówienie sytuacji, możliwych rozwiązań i potrzebnych dokumentów.",
            "location",
          ),
          entry("Koordynacja", "Uzgodnienie terminu i kontaktu pomiędzy zaangażowanymi stronami.", "clock"),
        ],
      ),
      text(
        "Co warto przygotować do rozmowy?",
        "Pomocne będą informacje o miejscu, w którym znajduje się zmarła osoba, planowanym miejscu pochówku oraz danych kontaktowych osoby ustalającej szczegóły. Nie trzeba znać wszystkich formalności przed pierwszym kontaktem.\n\nPrzy przewozie między krajami zakres wymaganych dokumentów i sposób organizacji zależą od konkretnej sytuacji. Dlatego dalsze czynności wymagają indywidualnego uzgodnienia.",
      ),
      process(
        "Ustalenia krok po kroku",
        "Najpierw porządkujemy informacje, później uzgadniamy możliwy przebieg przewozu.",
        [
          entry("Zebranie informacji", "Miejsce odbioru, planowany cel i dane do kontaktu."),
          entry("Omówienie formalności", "Sprawdzenie, jakie ustalenia i dokumenty są potrzebne."),
          entry("Plan transportu", "Uzgodnienie trasy i terminu zależnie od możliwości."),
        ],
      ),
      note(
        "Przewóz międzynarodowy",
        "Szczegóły zależą od kraju, miejsca odbioru i wymaganych formalności. Termin i zakres przewozu należy potwierdzić indywidualnie.",
      ),
      faq([
        entry(
          "Jakie informacje są potrzebne na początku?",
          "Przede wszystkim miejsce odbioru, planowany cel przewozu i możliwość kontaktu z rodziną.",
        ),
        entry(
          "Czy można ustalić transport przed terminem ceremonii?",
          "Takie ustalenia warto rozpocząć wcześniej. Dokładne możliwości zależą od sytuacji i dokumentów.",
        ),
        entry(
          "Od czego zależy koszt transportu?",
          "Między innymi od trasy, zakresu przygotowań i warunków realizacji; szczegóły wymagają indywidualnej wyceny.",
        ),
      ]),
      related(),
    ],
  },
  "pogrzeby-w-kraju-i-za-granica": {
    eyebrow: "Organizacja mimo odległości",
    highlights: ["Miejsce pochówku", "Koordynacja ustaleń", "Wsparcie informacyjne"],
    blocks: [
      cards(
        "Gdy pożegnanie odbywa się w innym miejscu",
        "Odległość może oznaczać dodatkowe ustalenia. Warto omówić je możliwie wcześnie.",
        [
          entry("Miejsce ceremonii", "Rozpoznanie lokalnych warunków i dostępnych możliwości.", "location"),
          entry("Transport", "Ustalenie potrzeb przewozowych, miejsca odbioru i celu podróży.", "truck"),
          entry(
            "Kontakt z bliskimi",
            "Porządkowanie informacji, terminów i decyzji podejmowanych przez rodzinę.",
            "phone",
          ),
        ],
      ),
      text(
        "Wspólne ustalenia na odległość",
        "Rodzina nie zawsze mieszka w jednym miejscu. Organizacja pożegnania może wymagać rozmów z osobami w różnych miejscowościach oraz przekazywania informacji dotyczących planu ceremonii.\n\nNajważniejsze jest wyznaczenie osoby kontaktowej i omówienie kolejnych kroków, zanim zostaną ustalone szczegóły związane z miejscem pochówku.",
      ),
      process(
        "Od miejsca pochówku do planu uroczystości",
        "Zakres działań zależy od sytuacji i obowiązujących wymagań.",
        [
          entry("Określenie miejsca", "Ustalenie, gdzie ma odbyć się ceremonia."),
          entry(
            "Omówienie dokumentów i przewozu",
            "Sprawdzenie, jakie działania organizacyjne są potrzebne.",
          ),
          entry("Potwierdzenie planu", "Uzgodnienie przebiegu i terminu z uwzględnieniem dostępności."),
        ],
      ),
      note(
        "Ustalenia międzynarodowe",
        "Wymagania różnią się zależnie od kraju i sytuacji. Nie należy zakładać konkretnego terminu przed potwierdzeniem formalności.",
      ),
      faq([
        entry(
          "Czy można rozpocząć ustalenia telefonicznie?",
          "Wstępna rozmowa pomaga określić potrzeby rodziny i listę spraw do wyjaśnienia.",
        ),
        entry(
          "Czy trzeba znać dokładną datę pogrzebu?",
          "Nie wszystkie ustalenia muszą być gotowe na początku. Termin zależy od miejsca i możliwości organizacyjnych.",
        ),
        entry(
          "Czy transport i ceremonia mogą być omawiane razem?",
          "Warto uwzględnić oba tematy w planie, aby określić ich wzajemne zależności.",
        ),
      ]),
      related(),
    ],
  },
  autokar: {
    eyebrow: "Wspólny przejazd na uroczystość",
    highlights: ["Plan trasy", "Liczba uczestników", "Ustalenie godzin"],
    blocks: [
      cards(
        "Z myślą o uczestnikach pożegnania",
        "Wspólny przejazd może ułatwić rodzinie dotarcie na miejsce ceremonii, zwłaszcza gdy uczestnicy nie mają własnego transportu.",
        [
          entry("Trasa", "Omówienie punktów zbiórki, miejsca ceremonii i planowanego powrotu.", "location"),
          entry("Liczba osób", "Wstępne oszacowanie liczby uczestników i ich potrzeb.", "heart"),
          entry("Godziny", "Dopasowanie przejazdu do ustalonego planu uroczystości.", "clock"),
        ],
      ),
      text(
        "Przygotowanie przejazdu",
        "Warto wcześniej zastanowić się, skąd uczestnicy będą wyruszać, czy potrzebny jest transport między miejscami ceremonii oraz czy planowany jest powrót. Szczegóły pomagają ocenić dostępne możliwości.\n\nJeśli wśród uczestników znajdują się osoby o ograniczonej mobilności, ich potrzeby należy zgłosić podczas ustaleń.",
      ),
      process("Jak ustalić organizację?", "Trzy proste kroki porządkują plan przejazdu.", [
        entry("Podanie potrzeb", "Przybliżona liczba osób oraz miejsca zbiórki."),
        entry("Ustalenie trasy", "Omówienie czasu, przystanków i planowanego celu."),
        entry(
          "Potwierdzenie dostępności",
          "Uzgodnienie szczegółów przed ostatecznym potwierdzeniem przejazdu.",
        ),
      ]),
      faq([
        entry(
          "Kiedy warto zgłosić potrzebę autokaru?",
          "Najlepiej możliwie wcześnie, gdy znane są wstępna liczba uczestników i planowane miejsce ceremonii.",
        ),
        entry(
          "Czy można ustalić kilka miejsc zbiórki?",
          "Należy omówić proponowaną trasę i sprawdzić możliwości organizacyjne.",
        ),
        entry(
          "Czy cena jest ustalana z góry?",
          "Koszt zależy od uzgodnionego przejazdu i dostępności; wymaga indywidualnego potwierdzenia.",
        ),
      ]),
      related(),
    ],
  },
  "trumny-i-urny": {
    eyebrow: "Wyposażenie i oprawa",
    highlights: ["Pomoc w wyborze", "Indywidualne preferencje", "Spójność ceremonii"],
    blocks: [
      block(
        "demo-catalog",
        "catalog",
        "Elementy wyposażenia",
        "Poniższe fotografie ilustrują rodzaje wyposażenia, a nie aktualny katalog magazynowy.",
        {
          eyebrow: "Dostępne rozwiązania",
          tone: "sand",
          entries: [
            entry(
              "Trumny",
              "Dobór odpowiedniej formy, wyglądu i wyposażenia do charakteru ceremonii.",
              undefined,
              "/uslugi1-home.webp",
              "Przykładowa trumna z kompozycją kwiatową",
            ),
            entry(
              "Urny",
              "Omówienie preferowanego kształtu, wykończenia oraz dostępnych rozwiązań.",
              undefined,
              "/uslugi3-home.webp",
              "Przykładowa urna w otoczeniu świec i kwiatów",
            ),
            entry(
              "Krzyże i dodatki",
              "Uzgodnienie elementów zgodnych z życzeniami rodziny i charakterem pożegnania.",
            ),
          ],
        },
      ),
      text(
        "Wybór zgodny z charakterem ceremonii",
        "Rodzina może mieć konkretne oczekiwania dotyczące kolorystyki, formy lub symboliki. Warto je przedstawić podczas rozmowy, aby omówić rozwiązania odpowiadające potrzebom i możliwościom.\n\nW przypadku kremacji istotny jest dobór urny. Przy tradycyjnym pochówku wybór wyposażenia zależy od ustalonego przebiegu uroczystości.",
      ),
      process("Pomoc w podjęciu decyzji", "Nie ma potrzeby dokonywania wszystkich wyborów jednocześnie.", [
        entry("Określenie potrzeb", "Rozmowa o rodzaju ceremonii i preferencjach."),
        entry("Przedstawienie możliwości", "Omówienie dostępnych rozwiązań i ich cech."),
        entry("Potwierdzenie wyboru", "Uzgodnienie wyposażenia oraz pozostałych elementów pożegnania."),
      ]),
      faq([
        entry(
          "Czy zdjęcia pokazują aktualnie dostępne modele?",
          "Fotografie mają charakter ilustracyjny. Aktualną dostępność i szczegóły należy potwierdzić podczas kontaktu.",
        ),
        entry(
          "Czy można wybrać indywidualny wariant?",
          "Warto przedstawić preferencje dotyczące wyposażenia, aby sprawdzić możliwe rozwiązania.",
        ),
        entry(
          "Czy wyposażenie można dobrać razem z oprawą?",
          "Takie elementy można omówić wspólnie podczas planowania ceremonii.",
        ),
      ]),
      related(),
    ],
  },
  kremacje: {
    eyebrow: "Pożegnanie z godnością",
    highlights: ["Omówienie możliwości", "Pomoc w przygotowaniach", "Indywidualne ustalenia"],
    blocks: [
      cards(
        "Pożegnanie zgodne z potrzebami rodziny",
        "Wybór kremacji wiąże się z dodatkowymi decyzjami dotyczącymi przebiegu pożegnania oraz wyposażenia.",
        [
          entry("Forma ceremonii", "Omówienie pożegnania i jego indywidualnego charakteru.", "heart"),
          entry(
            "Przygotowania i dokumenty",
            "Ustalenie spraw, które trzeba uporządkować przed uroczystością.",
            "file",
          ),
          entry("Wybór urny", "Rozmowa o wyglądzie i dostępnych elementach wyposażenia.", "box"),
        ],
      ),
      photo(
        "Każde pożegnanie ma własny charakter",
        "Kremacja nie przesądza o atmosferze uroczystości. Rodzina może omówić kameralny charakter ceremonii, wybór muzyki, kwiatów czy innych osobistych akcentów.\n\nWarto w pierwszej rozmowie wskazać, które elementy pożegnania są szczególnie istotne dla bliskich. Pozwala to zaplanować spójną oprawę.",
        "/uslugi4-home.webp",
        "Kompozycja kwiatowa w jasnej kolorystyce",
      ),
      process("Jak wygląda organizacja?", "Plan przygotowań zależy od okoliczności i wyborów rodziny.", [
        entry("Pierwsza rozmowa", "Omówienie potrzeb i preferowanej formy pożegnania."),
        entry("Ustalenie formalności", "Sprawdzenie dokumentów oraz zakresu organizacji."),
        entry("Przygotowanie wyposażenia", "Uzgodnienie urny i pozostałych elementów ceremonii."),
        entry("Uroczystość", "Potwierdzenie przebiegu pożegnania z rodziną."),
      ]),
      block(
        "demo-gallery",
        "gallery",
        "Detale oprawy",
        "Przykładowe fotografie ilustrują charakter pożegnania.",
        {
          entries: [
            entry("Urna i świece", "", undefined, "/uslugi3-home.webp", "Urna przy zapalonych świecach"),
            entry(
              "Kompozycja kwiatowa",
              "",
              undefined,
              "/uslugi4-home.webp",
              "Jasne kwiaty i zielone liście",
            ),
          ],
        },
      ),
      docs(),
      faq([
        entry(
          "Czy kremacja wyklucza ceremonię pożegnalną?",
          "Nie. Charakter i przebieg pożegnania można omówić indywidualnie, z uwzględnieniem możliwości organizacyjnych.",
        ),
        entry(
          "Kiedy wybrać urnę?",
          "Wybór warto omówić podczas przygotowań, aby ustalić odpowiedni wariant i dostępność.",
        ),
        entry(
          "Jakie formalności są potrzebne?",
          "Zakres dokumentów należy ustalić w konkretnej sytuacji. Podczas rozmowy można uporządkować dalsze kroki.",
        ),
      ]),
      related(),
    ],
  },
  ekshumacje: {
    eyebrow: "Profesjonalna organizacja",
    highlights: ["Ustalenie zakresu", "Wymagane formalności", "Indywidualna rozmowa"],
    blocks: [
      cards(
        "Sprawy wymagające szczególnej uwagi",
        "Ekshumacja jest sytuacją wymagającą odpowiedniego przygotowania i ustaleń.",
        [
          entry("Okoliczności", "Omówienie powodu oraz miejsca planowanych czynności.", "heart"),
          entry("Dokumenty", "Ustalenie, jakie zgody i dokumenty są wymagane w konkretnej sprawie.", "file"),
          entry("Organizacja", "Określenie możliwości dalszych działań i terminu.", "clock"),
        ],
      ),
      text(
        "Indywidualne podejście do każdej sprawy",
        "Rodziny mogą potrzebować pomocy przy zmianie miejsca pochówku lub innych okolicznościach związanych z ekshumacją. Na początku warto przedstawić sytuację i ustalić, jakie podmioty powinny uczestniczyć w dalszych uzgodnieniach.\n\nZakres usługi zależy od obowiązujących wymagań oraz warunków konkretnego miejsca. Nie wszystkie czynności można zaplanować przed wyjaśnieniem formalności.",
      ),
      process(
        "Przygotowanie kolejnych kroków",
        "Wstępny plan nie zastępuje indywidualnej weryfikacji wymagań.",
        [
          entry("Omówienie sytuacji", "Ustalenie miejsca pochówku oraz potrzeb rodziny."),
          entry("Weryfikacja formalności", "Rozpoznanie wymaganych zgód, dokumentów i ograniczeń."),
          entry("Uzgodnienie organizacji", "Potwierdzenie możliwości i terminu po uporządkowaniu spraw."),
        ],
      ),
      note(
        "Ważne przed ustaleniem terminu",
        "Ekshumacje podlegają wymaganiom prawnym i sanitarnym. Wymagania oraz możliwość wykonania czynności trzeba sprawdzić indywidualnie przed potwierdzeniem terminu.",
      ),
      faq([
        entry(
          "Czy można od razu ustalić termin?",
          "Termin zależy od wymaganych ustaleń i możliwości realizacji, dlatego najpierw należy wyjaśnić sytuację.",
        ),
        entry(
          "Jakie dokumenty będą potrzebne?",
          "Zależy to od okoliczności. Nie należy opierać się wyłącznie na ogólnej liście dokumentów.",
        ),
        entry(
          "Czy można omówić zmianę miejsca pochówku?",
          "Takie potrzeby należy przedstawić podczas rozmowy, aby określić dalsze kroki.",
        ),
      ]),
      related(),
    ],
  },
  "odziez-okolicznosciowa": {
    eyebrow: "Dbałość o szczegóły",
    highlights: ["Preferencje rodziny", "Dobór wyposażenia", "Indywidualny kontakt"],
    blocks: [
      cards(
        "Odzież dobrana do oczekiwań",
        "Dobór odzieży i pozostałych elementów może uwzględniać osobiste preferencje oraz charakter pożegnania.",
        [
          entry("Charakter ubioru", "Omówienie oczekiwanej formy i kolorystyki.", "heart"),
          entry(
            "Rozmiar i dopasowanie",
            "Ustalenie potrzebnych informacji oraz dostępnych wariantów.",
            "check",
          ),
          entry("Dodatki", "Rozmowa o elementach, które mają znaczenie dla bliskich.", "box"),
        ],
      ),
      text(
        "W zgodzie z indywidualnymi życzeniami",
        "Wybór odzieży jest często osobistą decyzją rodziny. Niektóre osoby chcą zachować styl bliskiej osoby, inne preferują spokojną, tradycyjną oprawę.\n\nWarto omówić te oczekiwania podczas przygotowań, aby sprawdzić możliwości oraz ustalić, które elementy wymagają dodatkowych uzgodnień.",
      ),
      process(
        "Jak dokonać ustaleń?",
        "Dostępność konkretnych wariantów należy potwierdzić podczas kontaktu.",
        [
          entry(
            "Przedstawienie preferencji",
            "Rozmowa o charakterze ubioru i szczegółach ważnych dla rodziny.",
          ),
          entry("Omówienie możliwości", "Przedstawienie dostępnych rozwiązań i potrzebnych informacji."),
          entry("Potwierdzenie wyboru", "Uzgodnienie elementów w ramach przygotowań do pożegnania."),
        ],
      ),
      faq([
        entry(
          "Czy rodzina może wskazać własne preferencje?",
          "Tak, warto przedstawić oczekiwania podczas rozmowy, aby omówić możliwe rozwiązania.",
        ),
        entry(
          "Czy można sprawdzić dostępność przed wyborem?",
          "Informacje o aktualnych wariantach wymagają bezpośredniego potwierdzenia.",
        ),
        entry(
          "Czy odzież można omówić razem z wyposażeniem?",
          "Oba tematy można uwzględnić w trakcie uzgadniania szczegółów ceremonii.",
        ),
      ]),
      related(),
    ],
  },
  "pomniki-i-nagrobki": {
    eyebrow: "Miejsce pamięci",
    highlights: ["Indywidualna koncepcja", "Ustalenia dotyczące miejsca", "Pomoc informacyjna"],
    blocks: [
      cards(
        "Pamięć wyrażona w szczegółach",
        "Pomnik jest trwałym elementem miejsca pamięci. Warto rozważyć zarówno jego wygląd, jak i wymagania miejsca pochówku.",
        [
          entry("Forma i proporcje", "Omówienie preferowanego charakteru i wyglądu pomnika.", "box"),
          entry(
            "Napisy i symbolika",
            "Ustalenie elementów, które mają szczególne znaczenie dla bliskich.",
            "heart",
          ),
          entry(
            "Warunki miejsca",
            "Uwzględnienie wymagań i ograniczeń związanych z konkretnym cmentarzem.",
            "location",
          ),
        ],
      ),
      text(
        "Rozwiązanie dopasowane do miejsca pamięci",
        "Każda rodzina może inaczej wyobrażać sobie wygląd miejsca pochówku. Punktem wyjścia może być prosta forma, tradycyjna symbolika lub określony sposób upamiętnienia.\n\nPrzed dokonaniem wyboru warto zebrać informacje o miejscu, wymiarach i indywidualnych oczekiwaniach. Pozwoli to omówić rzeczywiście dostępne rozwiązania bez składania przedwczesnych deklaracji.",
      ),
      process("Od pomysłu do ustaleń", "Szczegółowy zakres oferty i realizacji wymaga potwierdzenia.", [
        entry("Rozmowa o oczekiwaniach", "Ustalenie preferowanej formy oraz elementów upamiętnienia."),
        entry("Sprawdzenie warunków", "Omówienie miejsca i jego wymagań."),
        entry("Przedstawienie możliwości", "Uzgodnienie dostępnych rozwiązań, kosztów i dalszych działań."),
      ]),
      faq([
        entry(
          "Czy można przedstawić własny projekt?",
          "Warto przynieść inspiracje lub szkic, aby omówić preferencje i możliwości.",
        ),
        entry(
          "Od czego zależy wybór pomnika?",
          "Między innymi od warunków miejsca pochówku, oczekiwań rodziny i dostępnych rozwiązań.",
        ),
        entry(
          "Czy można wcześniej poznać koszt?",
          "Koszt wymaga indywidualnych ustaleń po określeniu zakresu oferty.",
        ),
      ]),
      related(),
    ],
  },
};
export function demoForService(item: ManagedOfferService): Partial<ManagedOfferService> | null {
  const example = demo[item.id];
  if (!example) return null;
  return {
    heroEyebrow: example.eyebrow,
    heroHighlights: [...example.highlights],
    blocks: structuredClone(example.blocks),
  };
}
/** Only enrich exact, unindexed original sample records. Explicit blocks: [] is an opt-out. */
export function enrichDemoCatalog(catalog: ServiceCatalog, baseline: ServiceCatalog): ServiceCatalog {
  return {
    ...catalog,
    items: catalog.items.map((item) => {
      const original = baseline.items.find((s) => s.id === item.id);
      if (
        !original ||
        item.blocks !== undefined ||
        item.heroEyebrow !== undefined ||
        item.heroHighlights !== undefined ||
        item.seo?.index === true
      )
        return item;
      const fields = [
        "title",
        "lead",
        "details",
        "bullets",
        "note",
        "faq",
        "imageUrl",
        "categoryId",
      ] as const;
      if (fields.some((key) => JSON.stringify(item[key]) !== JSON.stringify(original[key]))) return item;
      const example = demoForService(item);
      return example ? { ...item, ...example } : item;
    }),
  };
}
