import type {
  BraidStatId,
  GearSetId,
  GearStatId,
  LureStatId,
  TerminalStatId,
  UpgradePartOption,
} from '../data/rpgItems';
import type { AppLang } from './translations';

export interface LocalizedStatEntry {
  label: string;
  short: string;
  desc: string;
}

export const GEAR_STAT_I18N: Record<GearStatId, Record<AppLang, LocalizedStatEntry>> = {
  // === STANDARD GEAR STATS (15) ===
  cast_distance: {
    en: {
      label: 'Cast Distance',
      short: 'Cast Dist.',
      desc: 'Increases maximum cast distance so you can reach deeper drops and far hotspots.',
    },
    ru: {
      label: 'Дальность заброса',
      short: 'Дальность',
      desc: 'Увеличивает максимальную дальность заброса, позволяя доставать до дальних бровок.',
    },
    ka: {
      label: 'სროლის მანძილი',
      short: 'მანძილი',
      desc: 'ზრდის სროლის მაქსიმალურ მანძილს შორეული წერტილებისა და სიღრმეების მისაღწევად.',
    },
  },
  durability: {
    en: {
      label: 'Durability',
      short: 'Durability',
      desc: 'Reduces rod/reel overload wear and lowers cast breakage risk.',
    },
    ru: {
      label: 'Прочность',
      short: 'Прочность',
      desc: 'Снижает износ при перегрузке и риск поломки снасти на забросе.',
    },
    ka: {
      label: 'გამძლეობა',
      short: 'გამძლეობა',
      desc: 'ამცირებს გადატვირთვის ცვეთას და ანკესის/კოჭის გატეხვის რისკს სროლისას.',
    },
  },
  light_lure_cast: {
    en: {
      label: 'Light Lure Cast',
      short: 'Light Cast',
      desc: 'Improves casting distance with ultra-light lures under 5g.',
    },
    ru: {
      label: 'Лёгкий заброс',
      short: 'Лёгкий заб.',
      desc: 'Увеличивает дальность заброса ультралёгких приманок до 5 г.',
    },
    ka: {
      label: 'მსუბუქი სატყუარის სროლა',
      short: 'მსუბ. სროლა',
      desc: 'ზრდის სროლის მანძილს 5 გრამამდე ულტრალაით სატყუარებზე.',
    },
  },
  heavy_lure_tolerance: {
    en: {
      label: 'Heavy Lure Tolerance',
      short: 'Heavy Tol.',
      desc: 'Raises effective rod and reel weight ceiling for heavier rigs and swimbaits.',
    },
    ru: {
      label: 'Запас по весу',
      short: 'Запас веса',
      desc: 'Повышает допустимый предел веса удилища и катушки для тяжёлых монтажей.',
    },
    ka: {
      label: 'მძიმე წონის მარაგი',
      short: 'მძიმე წონა',
      desc: 'ზრდის ანკესისა და კოჭის დასაშვებ წონით ზღვარს მძიმე სატყუარებისთვის.',
    },
  },
  snag_resist: {
    en: {
      label: 'Snag Resistance',
      short: 'Snag Res.',
      desc: 'Lowers the chance of snagging in reeds, rocks, or bottom structure.',
    },
    ru: {
      label: 'Антизацеп',
      short: 'Антизацеп',
      desc: 'Снижает вероятность зацепа в камышах, камнях и донном коряжнике.',
    },
    ka: {
      label: 'ჩაჭედვის საწინააღმდეგო',
      short: 'არაჩაჭედ.',
      desc: 'ამცირებს ლერწამში, ქვებში ან ფსკერზე ჩაჭედვის შანსს.',
    },
  },
  bite_sensitivity: {
    en: {
      label: 'Bite Sensitivity',
      short: 'Sens.',
      desc: 'Boosts haptic sensitivity and helps detect subtle nibbles and bottom taps.',
    },
    ru: {
      label: 'Чувствительность',
      short: 'Чуйка',
      desc: 'Усиливает виброотклик и помогает чувствовать аккуратные поклёвки и отбой дна.',
    },
    ka: {
      label: 'ჩაკვრის მგრძნობელობა',
      short: 'მგრძნობ.',
      desc: 'აძლიერებს ვიბრაციულ შეგრძნებას სუსტი ჩაკვრებისა და ფსკერზე დარტყმის აღმოსაჩენად.',
    },
  },
  hookset_reliability: {
    en: {
      label: 'Hookset Reliability',
      short: 'Hookset',
      desc: 'Increases the chance that strikes convert cleanly into solid hookups.',
    },
    ru: {
      label: 'Надёжность подсечки',
      short: 'Подсечка',
      desc: 'Повышает шанс успешной подсечки и снижает количество пустых ударов.',
    },
    ka: {
      label: 'ამოკვრის სიზუსტე',
      short: 'ამოკვრა',
      desc: 'ზრდის შანსს, რომ ჩაკვრა სუფთად გადაიზარდოს თევზის გამოკვრაში.',
    },
  },
  hook_hold: {
    en: {
      label: 'Hook Hold',
      short: 'Hook Hold',
      desc: 'Reduces the chance of a fish throwing the hook during fights.',
    },
    ru: {
      label: 'Удержание крючка',
      short: 'Сходы-',
      desc: 'Снижает вероятность схода рыбы с крючка во время вываживания.',
    },
    ka: {
      label: 'ნემსკავზე მოჭიდება',
      short: 'მოჭიდება',
      desc: 'ამცირებს ბრძოლის დროს თევზის ნემსკავიდან ჩამოძრომის შანსს.',
    },
  },
  shock_absorption: {
    en: {
      label: 'Shock Absorption',
      short: 'Shock',
      desc: 'Cushions sudden head-shakes and hard surges to protect your line from snapping.',
    },
    ru: {
      label: 'Амортизация рывков',
      short: 'Вязкость',
      desc: 'Гасит резкие рывки и тряску головой, защищая шнур от обрыва.',
    },
    ka: {
      label: 'დარტყმების ამორტიზაცია',
      short: 'ამორტიზ.',
      desc: 'არბილებს უეცარ გაქცევებსა და თავის ქნევას, რაც ძუას გაწყვეტისგან იცავს.',
    },
  },
  fish_fatigue: {
    en: {
      label: 'Fish Fatigue Rate',
      short: 'Fatigue',
      desc: 'Drains hooked fish stamina faster so lighter gear can land bigger fish.',
    },
    ru: {
      label: 'Утомление рыбы',
      short: 'Усталость',
      desc: 'Быстрее расходует выносливость рыбы, помогая вываживать трофеи лёгкой снастью.',
    },
    ka: {
      label: 'თევზის დაღლის სიჩქარე',
      short: 'დაღლა',
      desc: 'უფრო სწრაფად აცლის ძალას გამოკრულ თევზს, რაც დიდი თევზის გამოყვანას აადვილებს.',
    },
  },
  retrieve_finesse: {
    en: {
      label: 'Retrieve Finesse',
      short: 'Finesse',
      desc: 'Smoother slow presentation boosts bite rates from cautious and passive fish.',
    },
    ru: {
      label: 'Плавность проводки',
      short: 'Финесс',
      desc: 'Более деликатная подача увеличивает поклёвки осторожной и пассивной рыбы.',
    },
    ka: {
      label: 'გატარების ფინესი',
      short: 'ფინესი',
      desc: 'უფრო რბილი და ნელი გატარება ზრდის ფრთხილი და პასიური თევზის ჩაკვრას.',
    },
  },
  snag_free_power: {
    en: {
      label: 'Snag Free Power',
      short: 'Un-Snag',
      desc: 'Increases your chance to pop a snagged lure free without losing it.',
    },
    ru: {
      label: 'Мощность отцепа',
      short: 'Вырыв',
      desc: 'Повышает шанс освободить застрявшую приманку без обрыва.',
    },
    ka: {
      label: 'ჩაჭედვიდან გამოხსნა',
      short: 'გამოხსნა',
      desc: 'ზრდის ჩაჭედილი სატყუარის დაუკარგავად გამოხსნის შანსს.',
    },
  },
  drag_smoothness: {
    en: {
      label: 'Drag Smoothness',
      short: 'Drag Smooth',
      desc: 'Softens tension spikes when fish peel line against the reel drag.',
    },
    ru: {
      label: 'Плавность фрикциона',
      short: 'Фрикцион',
      desc: 'Сглаживает скачки натяжения, когда рыба стравливает шнур с фрикциона.',
    },
    ka: {
      label: 'ფრიქციონის სირბილე',
      short: 'ფრიქციონი',
      desc: 'არბილებს დაჭიმულობის ნახტომებს, როცა თევზი ძუას ფრიქციონზე გადის.',
    },
  },
  softbait_preservation: {
    en: {
      label: 'Softbait Preservation',
      short: 'Bait Save',
      desc: 'Reduces softbait durability loss and tear-off chance on bites and snags.',
    },
    ru: {
      label: 'Сохранность силикона',
      short: 'Сохр. рез.',
      desc: 'Замедляет износ силиконовых приманок и снижает шанс их разрыва.',
    },
    ka: {
      label: 'სილიკონის დაცვა',
      short: 'სილიკ. დაც.',
      desc: 'ამცირებს სილიკონის სატყუარების ცვეთას და გახევის შანსს ჩაკვრისას.',
    },
  },
  jig_crispness: {
    en: {
      label: 'Jig Crispness',
      short: 'Jig Crisp',
      desc: 'Sharper rod-tip hop transfer makes jigging animation livelier and more enticing.',
    },
    ru: {
      label: 'Резкость джига',
      short: 'Джиг+',
      desc: 'Улучшает передачу рывка вершинки, делая джиговую проводку более привлекательной.',
    },
    ka: {
      label: 'ჯიგის სიმკვეთრე',
      short: 'ჯიგის სიმკვ.',
      desc: 'უფრო მკვეთრი მოძრაობა გადაეცემა სატყუარას ჯიგით თევზაობისას.',
    },
  },

  // === EXTRA-RARE (UNIQUE-ONLY) GEAR STATS (13) ===
  double_fish_price: {
    en: {
      label: 'Double Fish Price Chance',
      short: '2× Payout',
      desc: 'Grants a chance to double the FishCoin payout when selling a landed catch.',
    },
    ru: {
      label: 'Шанс 2× цены рыбы',
      short: '2× цена',
      desc: 'Даёт шанс удвоить выплату в FishCoins при продаже пойманной рыбы.',
    },
    ka: {
      label: 'თევზის 2× ფასის შანსი',
      short: '2× ფასი',
      desc: 'გაძლევთ შანსს გაორმაგდეს FishCoin-ების შემოსავალი თევზის გაყიდვისას.',
    },
  },
  bigger_fish: {
    en: {
      label: 'Bigger Fish Chance',
      short: 'Big Fish',
      desc: 'Biases hooked fish rolls toward heavier Big and Trophy specimens.',
    },
    ru: {
      label: 'Шанс крупной рыбы',
      short: 'Крупн. рыба',
      desc: 'Повышает вероятность поклёвки крупных и трофейных экземпляров.',
    },
    ka: {
      label: 'დიდი თევზის შანსი',
      short: 'დიდი თევზი',
      desc: 'ზრდის უფრო დიდი და ტროფეული ზომის თევზის დაჭერის შანსს.',
    },
  },
  fish_activity: {
    en: {
      label: 'Fish Activity Boost',
      short: 'Activity+',
      desc: 'Boosts effective fish feeding activity while equipped for more frequent bites.',
    },
    ru: {
      label: 'Бонус активности рыбы',
      short: 'Активн.+',
      desc: 'Повышает эффективную активность клёва рыбы при использовании снасти.',
    },
    ka: {
      label: 'თევზის აქტიურობის ზრდა',
      short: 'აქტიურ.+',
      desc: 'ზრდის თევზის ეფექტურ აქტიურობას და ჩაკვრების სიხშირეს.',
    },
  },
  key_finder: {
    en: {
      label: 'Lootbox Key Finder',
      short: 'Key Finder',
      desc: 'Increases the chance to find Lootbox Keys when landing fish.',
    },
    ru: {
      label: 'Поиск ключей',
      short: 'Ключи+',
      desc: 'Повышает шанс получить ключи от лутбоксов за пойманную рыбу.',
    },
    ka: {
      label: 'გასაღებების პოვნა',
      short: 'გასაღ.+',
      desc: 'ზრდის თევზის დაჭერისას ლუთბოქსის გასაღების მიღების შანსს.',
    },
  },
  treasure_magnet: {
    en: {
      label: 'Treasure Magnet',
      short: 'Treasure+',
      desc: 'Increases the chance to recover bonus rare lures from catches and water.',
    },
    ru: {
      label: 'Магнит сокровищ',
      short: 'Находки+',
      desc: 'Повышает шанс вытянуть бонусные редкие приманки с уловом.',
    },
    ka: {
      label: 'ნადავლის მაგნიტი',
      short: 'ნადავლი+',
      desc: 'ზრდის იშვიათი ბონუს სატყუარების პოვნის შანსს თევზაობისას.',
    },
  },
  pike_hunter: {
    en: {
      label: 'Pike Hunter',
      short: 'Pike Bite+',
      desc: 'Boosts bite attraction weight specifically for Pike across all lakes.',
    },
    ru: {
      label: 'Охотник на щуку',
      short: 'Щука+',
      desc: 'Усиливает вероятность поклёвки щуки на всех водоёмах.',
    },
    ka: {
      label: 'ქარიყლაპიას მონადირე',
      short: 'ქარიყლ.+',
      desc: 'ზრდის ქარიყლაპიას ჩაკვრის შანსს ყველა ტბაზე.',
    },
  },
  big_perch_specialist: {
    en: {
      label: 'Big Perch Specialist',
      short: 'Big Perch+',
      desc: 'Attracts more trophy 26–55 cm Big Perch.',
    },
    ru: {
      label: 'Специалист по окуню',
      short: 'Кр. окунь+',
      desc: 'Привлекает больше крупного и трофейного окуня (26–55 см).',
    },
    ka: {
      label: 'დიდი ქორჭილას სპეციალისტი',
      short: 'დ. ქორჭ.+',
      desc: 'იზიდავს მეტ დიდ და ტროფეულ ქორჭილას (26–55 სმ).',
    },
  },
  stealth_rig: {
    en: {
      label: 'Stealth Rig',
      short: 'Stealth+',
      desc: 'Reduces leader visibility penalty so thick leaders spook cautious fish less.',
    },
    ru: {
      label: 'Скрытность оснастки',
      short: 'Скрытн.+',
      desc: 'Снижает заметность поводка, чтобы осторожная рыба меньше пугалась.',
    },
    ka: {
      label: 'შეუმჩნეველი მონტაჟი',
      short: 'შეუმჩნ.+',
      desc: 'ამცირებს სადავის ხილვადობას ფრთხილი და პასიური თევზისთვის.',
    },
  },
  razor_guard: {
    en: {
      label: 'Razor Guard',
      short: 'Pike Guard',
      desc: 'Reduces the risk of Pike teeth biting through fluorocarbon or braid.',
    },
    ru: {
      label: 'Защита от зубов',
      short: 'От среза',
      desc: 'Снижает риск среза флюорокарбона или шнура зубами щуки.',
    },
    ka: {
      label: 'კბილებისგან დაცვა',
      short: 'კბილდაცვა',
      desc: 'ამცირებს ქარიყლაპიას კბილებით ძუის ან ფლუოროკარბონის გადაჭრის რისკს.',
    },
  },
  lucky_salvage: {
    en: {
      label: 'Lucky Salvage',
      short: 'Salvage+',
      desc: 'Gives a chance to save your lure when a snag snaps your line.',
    },
    ru: {
      label: 'Удачное спасение',
      short: 'Спасение+',
      desc: 'Даёт шанс сохранить приманку при обрыве на зацепе.',
    },
    ka: {
      label: 'იღბლიანი გადარჩენა',
      short: 'გადარჩენა',
      desc: 'გაძლევთ შანსს გადაარჩინოთ სატყუარა ჩაბმის გაწყვეტის დროს.',
    },
  },
  all_weather_edge: {
    en: {
      label: 'All-Weather Edge',
      short: 'Weather+',
      desc: 'Softens penalties from bad weather and mismatched lure colors.',
    },
    ru: {
      label: 'Всепогодность',
      short: 'Всепогод.+',
      desc: 'Смягчает штрафы за плохую погоду и неподходящий цвет приманки.',
    },
    ka: {
      label: 'ყველა ამინდის უპირატესობა',
      short: 'ამინდი+',
      desc: 'ამცირებს ცუდი ამინდისა და შეუსაბამო ფერის ჯარიმებს ჩაკვრაზე.',
    },
  },
  trophy_payout: {
    en: {
      label: 'Trophy Payout Bonus',
      short: 'Trophy FC',
      desc: 'Awards bonus FishCoins when selling Big and Trophy specimens.',
    },
    ru: {
      label: 'Бонус за трофеи',
      short: 'Трофей FC',
      desc: 'Дополнительные FishCoins при продаже крупной и трофейной рыбы.',
    },
    ka: {
      label: 'ტროფეის ფასის ბონუსი',
      short: 'ტროფეი FC',
      desc: 'დამატებითი FishCoin-ები დიდი და ტროფეული თევზის გაყიდვისას.',
    },
  },
  second_chance_strike: {
    en: {
      label: 'Second-Chance Strike',
      short: '2nd Strike',
      desc: 'Chance to convert a missed short-strike back into a solid hookup.',
    },
    ru: {
      label: 'Второй шанс подсечки',
      short: '2-й шанс',
      desc: 'Даёт шанс превратить пустую поклёвку или промах в успешную подсечку.',
    },
    ka: {
      label: 'მეორე შანსის ჩაკვრა',
      short: 'მე-2 შანსი',
      desc: 'გაძლევთ შანსს აცილებული ამოკვრა მაინც გადაიზარდოს გამოკვრაში.',
    },
  },
  goldfish_sense: {
    en: {
      label: 'Goldfish Sense',
      short: 'Goldfish+',
      desc: 'Boosts Mythic Goldfish encounter rate while fishing.',
    },
    ru: {
      label: 'Чутьё на золотую рыбку',
      short: 'Зол. рыбка+',
      desc: 'Повышает шанс встречи с мифической золотой рыбкой.',
    },
    ka: {
      label: 'ოქროს თევზის ალღო',
      short: 'ოქრ. თევზი+',
      desc: 'ზრდის მითიური ოქროს თევზის შეხვედრის შანსს.',
    },
  },
};

export const LURE_STAT_I18N: Record<LureStatId, Record<AppLang, LocalizedStatEntry>> = {
  lure_snag_guard: {
    en: {
      label: 'Snag Guard',
      short: 'Snag-',
      desc: 'Reduces the chance this lure gets snagged in reeds or on bottom.',
    },
    ru: {
      label: 'Защита от зацепа',
      short: 'Зацеп-',
      desc: 'Снижает вероятность зацепа этой приманки в траве или на дне.',
    },
    ka: {
      label: 'ჩაჭედვისგან დაცვა',
      short: 'ჩაჭედ-',
      desc: 'ამცირებს ამ სატყუარის ლერწამში ან ფსკერზე ჩაჭედვის შანსს.',
    },
  },
  lure_cast_distance: {
    en: {
      label: 'Aero Flight',
      short: 'Fly+',
      desc: 'Improves aerodynamics so this lure flies farther through wind.',
    },
    ru: {
      label: 'Аэродинамика',
      short: 'Полёт+',
      desc: 'Приманка летит дальше и лучше пробивает ветер при забросе.',
    },
    ka: {
      label: 'აეროდინამიკა',
      short: 'ფრენა+',
      desc: 'სატყუარა უფრო შორს მიფრინავს და უკეთ ჭრის ქარს.',
    },
  },
  lure_attract_more: {
    en: {
      label: 'Flash Attractor',
      short: 'Attract+',
      desc: 'Draws more fish bites from a wider radius around the lure.',
    },
    ru: {
      label: 'Привлекательность',
      short: 'Привл.+',
      desc: 'Притягивает больше поклёвок с большего расстояния.',
    },
    ka: {
      label: 'მოზიდვის ბზინვარება',
      short: 'მოზიდვა+',
      desc: 'იზიდავს მეტ ჩაკვრას სატყუარის გარშემო უფრო დიდი რადიუსიდან.',
    },
  },
  lure_bigger_fish: {
    en: {
      label: 'Trophy Profile',
      short: 'Big Fish+',
      desc: 'Biases strikes on this lure toward heavier and larger specimens.',
    },
    ru: {
      label: 'Трофейный профиль',
      short: 'Трофей+',
      desc: 'Смещает поклёвки на эту приманку в сторону более крупной рыбы.',
    },
    ka: {
      label: 'ტროფეული პროფილი',
      short: 'დიდი+',
      desc: 'იზიდავს უფრო მძიმე და დიდ თევზებს ამ სატყუარაზე.',
    },
  },
  lure_deep_runner: {
    en: {
      label: 'Deep Diver',
      short: 'Deep+',
      desc: 'Sinks faster and holds deeper water — ideal for Zander and Wels Catfish.',
    },
    ru: {
      label: 'Глубинный ход',
      short: 'Глубина+',
      desc: 'Быстрее тонет и держит глубину — отлично подходит для судака и сома.',
    },
    ka: {
      label: 'ღრმა მყვინთავი',
      short: 'სიღრმე+',
      desc: 'სწრაფად იძირება და ინარჩუნებს სიღრმეს — იდეალურია ფარგისა და ლოქოსთვის.',
    },
  },
  lure_predator_strike: {
    en: {
      label: 'Predator Trigger',
      short: 'Pred+',
      desc: 'Boosts attraction and strike commitment from Pike, Zander, Catfish, Brown Trout, and Asp.',
    },
    ru: {
      label: 'Провокатор хищника',
      short: 'Хищник+',
      desc: 'Усиливает реакцию и агрессию щуки, судака, сома, форели и жереха.',
    },
    ka: {
      label: 'მტაცებლის ტრიგერი',
      short: 'მტაცებ.+',
      desc: 'აძლიერებს ქარიყლაპიას, ფარგის, ლოქოს, კალმახისა და ჭერეხის ჩაკვრის სურვილს.',
    },
  },
  lure_chameleon: {
    en: {
      label: 'Chameleon Coat',
      short: 'Chameleon',
      desc: 'Automatically adapts to the optimal lure color for current weather and water clarity.',
    },
    ru: {
      label: 'Хамелеон',
      short: 'Хамелеон',
      desc: 'Автоматически подстраивается под лучший цвет для текущей погоды и воды.',
    },
    ka: {
      label: 'ქამელეონის საფარი',
      short: 'ქამელეონი',
      desc: 'ავტომატურად იღებს საუკეთესო ფერს მიმდინარე ამინდისა და წყლისთვის.',
    },
  },
  lure_cannot_lose: {
    en: {
      label: 'Indestructible',
      short: 'Cannot Lose',
      desc: 'Cannot be lost to snags or pike bite-offs; softbaits never wear out.',
    },
    ru: {
      label: 'Нетеряемая',
      short: 'Нетеряемая',
      desc: 'Нельзя потерять на зацепах или срезах щуки; силикон не изнашивается.',
    },
    ka: {
      label: 'უკარგავი სატყუარა',
      short: 'უკარგავი',
      desc: 'არ იკარგება ჩაჭედვისა და ქარიყლაპიას გადაჭრისას; სილიკონი არ ცვდება.',
    },
  },
  lure_perch_2x: {
    en: {
      label: '2× Perch (+100%)',
      short: '+100% Perch',
      desc: 'Doubles (2×) your chance to catch Perch, stacking on top of all gear stats.',
    },
    ru: {
      label: '2× Окунь (+100%)',
      short: '+100% Окунь',
      desc: 'Удваивает (2×) шанс поймать окуня, складываясь со всеми бонусами снастей.',
    },
    ka: {
      label: '2× ქორჭილა (+100%)',
      short: '+100% ქორჭილა',
      desc: 'აორმაგებს (2×) ქორჭილას დაჭერის შანსს და ემატება აღჭურვილობის სტატებს.',
    },
  },
  lure_whitefish_2x: {
    en: {
      label: '2× Whitefish (+100%)',
      short: '+100% Whitefish',
      desc: 'Doubles (2×) catch chance for Carp, Crucian, Grass Carp, Chub, Roach, and Tench.',
    },
    ru: {
      label: '2× Белая рыба (+100%)',
      short: '+100% Белая',
      desc: 'Удваивает (2×) шанс поймать карпа, карася, амура, голавля, плотву и линя.',
    },
    ka: {
      label: '2× თეთრი თევზი (+100%)',
      short: '+100% თეთრი',
      desc: 'აორმაგებს (2×) კობრის, კარჩხანას, ამურის, ქაშაპის, ნაფოტასა და გუწუს დაჭერის შანსს.',
    },
  },
  lure_big_zander_2x: {
    en: {
      label: '2× Bigger Zander (+100%)',
      short: '+100% Big Zander',
      desc: 'Doubles (2×) Zander catch chance and Big/Trophy Zander size odds.',
    },
    ru: {
      label: '2× Крупный судак (+100%)',
      short: '+100% Кр. судак',
      desc: 'Удваивает (2×) шанс поймать судака и вероятность крупного/трофейного размера.',
    },
    ka: {
      label: '2× დიდი ფარგა (+100%)',
      short: '+100% დ. ფარგა',
      desc: 'აორმაგებს (2×) ფარგისა და დიდი/ტროფეული ზომის ფარგის დაჭერის შანსს.',
    },
  },
  lure_big_pike_2x: {
    en: {
      label: '2× Bigger Pike (+100%)',
      short: '+100% Big Pike',
      desc: 'Doubles (2×) Big Pike catch chance and Trophy Pike size odds.',
    },
    ru: {
      label: '2× Крупная щука (+100%)',
      short: '+100% Кр. щука',
      desc: 'Удваивает (2×) шанс крупной щуки и вероятность трофейного размера.',
    },
    ka: {
      label: '2× დიდი ქარიყლაპია (+100%)',
      short: '+100% დ. ქარიყლ.',
      desc: 'აორმაგებს (2×) დიდი ქარიყლაპიასა და ტროფეული ზომის შანსს.',
    },
  },
  lure_big_perch_2x: {
    en: {
      label: '2× Bigger Perch (+100%)',
      short: '+100% Big Perch',
      desc: 'Doubles (2×) Big Perch catch chance and Trophy Perch size odds.',
    },
    ru: {
      label: '2× Крупный окунь (+100%)',
      short: '+100% Кр. окунь',
      desc: 'Удваивает (2×) шанс крупного окуня и вероятность трофейного размера.',
    },
    ka: {
      label: '2× დიდი ქორჭილა (+100%)',
      short: '+100% დ. ქორჭ.',
      desc: 'აორმაგებს (2×) დიდი ქორჭილასა და ტროფეული ზომის შანსს.',
    },
  },
  lure_big_catfish_2x: {
    en: {
      label: '2× Bigger Catfish (+100%)',
      short: '+100% Big Catfish',
      desc: 'Doubles (2×) Wels Catfish catch chance and Big/Trophy Catfish size odds.',
    },
    ru: {
      label: '2× Крупный сом (+100%)',
      short: '+100% Кр. сом',
      desc: 'Удваивает (2×) шанс поймать сома и вероятность крупного/трофейного размера.',
    },
    ka: {
      label: '2× დიდი ლოქო (+100%)',
      short: '+100% დ. ლოქო',
      desc: 'აორმაგებს (2×) ლოქოსა და დიდი/ტროფეული ზომის ლოქოს დაჭერის შანსს.',
    },
  },
  lure_goldfish_caller: {
    en: {
      label: 'Goldfish Caller (+25%)',
      short: '+25% Goldfish',
      desc: 'Finesse collector aura that boosts Mythic Goldfish encounter rate by +25%.',
    },
    ru: {
      label: 'Приманка для золотой рыбки (+25%)',
      short: '+25% Зол. рыбка',
      desc: 'Аура коллекционера, повышающая шанс встречи с мифической золотой рыбкой на 25%.',
    },
    ka: {
      label: 'ოქროს თევზის მიმზიდველი (+25%)',
      short: '+25% ოქრ. თევზი',
      desc: 'კოლექციონერის აურა, რომელიც მითიური ოქროს თევზის შანსს +25%-ით ზრდის.',
    },
  },
  lure_trout_asp_2x: {
    en: {
      label: '2× Trout & Asp (+100%)',
      short: '+100% Trout/Asp',
      desc: 'Doubles (2×) catch chance for Brown Trout and Asp plus higher Big/Trophy odds.',
    },
    ru: {
      label: '2× Форель и жерех (+100%)',
      short: '+100% Форель/Жер.',
      desc: 'Удваивает (2×) шанс поймать форель и жереха и вероятность крупного размера.',
    },
    ka: {
      label: '2× კალმახი და ჭერეხი (+100%)',
      short: '+100% კალმ./ჭერ.',
      desc: 'აორმაგებს (2×) კალმახისა და ჭერეხის დაჭერისა და დიდი ზომის შანსს.',
    },
  },
};

export const BRAID_STAT_I18N: Record<BraidStatId, Record<AppLang, LocalizedStatEntry>> = {
  braid_cast_distance: {
    en: {
      label: 'Cast Distance',
      short: 'Cast Dist.',
      desc: 'Multiplies total cast distance thanks to ultra-smooth line coating.',
    },
    ru: {
      label: 'Дальность заброса',
      short: 'Дальность',
      desc: 'Умножает общую дальность заброса благодаря гладкому покрытию шнура.',
    },
    ka: {
      label: 'სროლის მანძილი',
      short: 'მანძილი',
      desc: 'ამრავლებს სროლის საერთო მანძილს ძუის გლუვი საფარის წყალობით.',
    },
  },
  braid_cast_weight: {
    en: {
      label: 'Cast Weight Cap',
      short: 'Weight Cap',
      desc: 'Increases safe maximum lure weight this braid can cast without snapping.',
    },
    ru: {
      label: 'Предел веса заброса',
      short: 'Предел веса',
      desc: 'Увеличивает безопасный максимальный вес приманки на забросе.',
    },
    ka: {
      label: 'სროლის წონის ზღვარი',
      short: 'წონის ზღვარი',
      desc: 'ზრდის სატყუარის უსაფრთხო მაქსიმალურ წონას სროლისას გაწყვეტის გარეშე.',
    },
  },
  braid_stealth: {
    en: {
      label: 'Ghost Stealth (No Spook)',
      short: 'Ghost Stealth',
      desc: 'Line becomes virtually invisible underwater — cautious fish will not spook.',
    },
    ru: {
      label: 'Невидимость (не пугает)',
      short: 'Невидимка',
      desc: 'Шнур почти невидим в воде — осторожная рыба не пугается.',
    },
    ka: {
      label: 'უხილავი ძუა (არ აფრთხობს)',
      short: 'უხილავი',
      desc: 'ძუა წყალში თითქმის უხილავია — ფრთხილი თევზი აღარ ფრთხება.',
    },
  },
  braid_activity: {
    en: {
      label: 'Fish Activity',
      short: 'Activity+',
      desc: 'Raises effective fish bite activity while this braid is spooled.',
    },
    ru: {
      label: 'Активность рыбы',
      short: 'Активн.+',
      desc: 'Повышает эффективную активность клёва рыбы при использовании шнура.',
    },
    ka: {
      label: 'თევზის აქტიურობა',
      short: 'აქტიურ.+',
      desc: 'ზრდის თევზის ეფექტურ აქტიურობას ამ ძუის გამოყენებისას.',
    },
  },
  braid_knot_strength: {
    en: {
      label: 'Knot Break Load',
      short: 'Knot Load',
      desc: 'Boosts effective breaking strength at the knot during heavy fights.',
    },
    ru: {
      label: 'Прочность на узле',
      short: 'Узел+',
      desc: 'Повышает эффективную разрывную нагрузку шнура на узле в борьбе.',
    },
    ka: {
      label: 'კვანძის სიმტკიცე',
      short: 'კვანძი+',
      desc: 'ზრდის ძუის ეფექტურ გაწყვეტის ზღვარს კვანძზე მძიმე ბრძოლისას.',
    },
  },
  braid_spool_capacity: {
    en: {
      label: 'Spool Capacity',
      short: 'Spool Cap',
      desc: 'Increases the total line length stored on this spool.',
    },
    ru: {
      label: 'Ёмкость шпули',
      short: 'Шпуля+',
      desc: 'Увеличивает общую длину шнура, намотанного на эту шпулю.',
    },
    ka: {
      label: 'ბაბინის ტევადობა',
      short: 'ტევადობა+',
      desc: 'ზრდის ამ ბაბინაზე დახვეული ძუის საერთო სიგრძეს.',
    },
  },
  braid_abrasion_guard: {
    en: {
      label: 'Abrasion & Snag Shield',
      short: 'Abrasion-',
      desc: 'Protects against shells, rocks, snags, and pike tooth bite-offs.',
    },
    ru: {
      label: 'Защита от истирания',
      short: 'Абразив-',
      desc: 'Защищает от ракушки, камней, зацепов и зубов щуки.',
    },
    ka: {
      label: 'გახეხვისა და ჩაჭედვის დაცვა',
      short: 'დაცვა+',
      desc: 'იცავს ძუას ქვების, ჩაჭედვისა და ქარიყლაპიას კბილებისგან.',
    },
  },
  braid_zero_stretch: {
    en: {
      label: 'Zero-Stretch Hookset',
      short: 'Zero-Stretch',
      desc: 'Boosts hookset reliability and bite sensitivity through zero-stretch fibers.',
    },
    ru: {
      label: 'Нулевая растяжимость',
      short: '0-растяж.',
      desc: 'Повышает надёжность подсечки и чувствительность поклёвки.',
    },
    ka: {
      label: 'ნულოვანი გაწელვა',
      short: '0-გაწელვა',
      desc: 'ზრდის ამოკვრის სიზუსტესა და ჩაკვრის მგრძნობელობას.',
    },
  },
  braid_ignore_rod_limit: {
    en: {
      label: 'Ignores Rod Limit',
      short: 'No Rod Limit',
      desc: 'Lets you safely exceed your rod weight rating without cast break risk.',
    },
    ru: {
      label: 'Без лимита удилища',
      short: 'Без лимита',
      desc: 'Позволяет превышать тест удилища без риска поломки на забросе.',
    },
    ka: {
      label: 'ანკესის ლიმიტის გარეშე',
      short: 'ულიმიტო',
      desc: 'გაძლევთ საშუალებას გადააჭარბოთ ანკესის ტესტს გატეხვის რისკის გარეშე.',
    },
  },
  braid_unbreakable: {
    en: {
      label: 'Unbreakable Line',
      short: 'Unbreakable',
      desc: 'This braid cannot snap from tension overload or casts (watch spool-outs!).',
    },
    ru: {
      label: 'Неразрывный шнур',
      short: 'Неразрывн.',
      desc: 'Шнур невозможно порвать перегрузом натяжения (следите за размоткой шпули!).',
    },
    ka: {
      label: 'უწყვეტი ძუა',
      short: 'უწყვეტი',
      desc: 'ძუა არ წყდება ზედმეტი დაჭიმულობისას (ყურადღება მიაქციეთ ბაბინის ამოწურვას!).',
    },
  },
  braid_infinite_spool: {
    en: {
      label: 'Infinite Spool',
      short: '∞ Spool',
      desc: 'No matter how far a giant fish runs, this spool never runs out of line.',
    },
    ru: {
      label: 'Бесконечная шпуля',
      short: '∞ Шпуля',
      desc: 'Как бы далеко ни уходила рыба, шнур на шпуле никогда не закончится.',
    },
    ka: {
      label: 'უსასრულო ბაბინა',
      short: '∞ ბაბინა',
      desc: 'რამდენად შორსაც არ უნდა გაიქცეს თევზი, ძუა ბაბინაზე არასდროს იწურება.',
    },
  },
  braid_hydro_glide: {
    en: {
      label: 'Hydro-Glide (Zero Water Drag)',
      short: 'Hydro-Glide',
      desc: 'Slices cleanly through current — adds +18% Finesse and +20% Jig Crispness.',
    },
    ru: {
      label: 'Гидро-глайд (без трения)',
      short: 'Гидро-глайд',
      desc: 'Легко режет воду — даёт +18% Финесса и +20% Резкости джига.',
    },
    ka: {
      label: 'ჰიდრო-გლაიდი (ნულოვანი წინაღობა)',
      short: 'ჰიდრო-გლაიდი',
      desc: 'სუფთად ჭრის წყალს — ამატებს +18% ფინესს და +20% ჯიგის სიმკვეთრეს.',
    },
  },
  braid_trophy_magnet: {
    en: {
      label: 'Apex Trophy Resonance',
      short: 'Trophy +25%',
      desc: 'Boosts fish size odds by +25% and increases Trophy payout by +18%.',
    },
    ru: {
      label: 'Резонанс трофеев',
      short: 'Трофей +25%',
      desc: 'Повышает шанс крупного размера на +25% и выплату за трофеи на +18%.',
    },
    ka: {
      label: 'ტროფეის რეზონანსი',
      short: 'ტროფეი +25%',
      desc: 'ზრდის დიდი თევზის შანსს +25%-ით და ტროფეის ფასს +18%-ით.',
    },
  },
  braid_drag_overdrive: {
    en: {
      label: 'Drag Overdrive',
      short: 'Tire +30%',
      desc: 'Boosts Drag Smoothness by +25% and tires fighting fish +30% faster.',
    },
    ru: {
      label: 'Форсаж фрикциона',
      short: 'Усталость +30%',
      desc: 'Даёт +25% плавности фрикциона и на +30% быстрее утомляет рыбу.',
    },
    ka: {
      label: 'ფრიქციონის ოვერდრაივი',
      short: 'დაღლა +30%',
      desc: 'ამატებს +25% ფრიქციონის სირბილეს და +30%-ით სწრაფად ღლის თევზს.',
    },
  },
};

export const UPGRADE_SLOT_I18N: Record<
  'rod' | 'reel',
  Record<string, Record<AppLang, { label: string; desc: string }>>
> = {
  rod: {
    reel_seat: {
      en: { label: 'Reel Seat', desc: 'Transfers blank resonance straight into your palm.' },
      ru: { label: 'Катушкодержатель', desc: 'Передаёт резонанс бланка прямо в ладонь.' },
      ka: { label: 'კოჭის დამჭერი', desc: 'გადასცემს ბლანკის რეზონანსს პირდაპირ ხელისგულში.' },
    },
    blank: {
      en: { label: 'Blank Wrap', desc: 'Reinforces the carbon backbone & casting snap.' },
      ru: { label: 'Обмотка бланка', desc: 'Усиливает карбоновый хребет и хлёсткость заброса.' },
      ka: { label: 'ბლანკის გამაგრება', desc: 'აძლიერებს კარბონის ბირთვს და სროლის სიმკვეთრეს.' },
    },
    o_rings: {
      en: { label: 'Guide O-Rings', desc: 'Low-friction ceramic inserts protect thin PE braid.' },
      ru: { label: 'Вставки колец', desc: 'Гладкая керамика бережёт тонкий шнур PE.' },
      ka: { label: 'რგოლის კერამიკა', desc: 'დაბალი ხახუნის კერამიკა იცავს თხელ PE ძუას.' },
    },
    ring_seats: {
      en: { label: 'Ring Frames', desc: 'Guide frames tune tip recovery & tangle resistance.' },
      ru: { label: 'Оправы колец', desc: 'Рамы колец улучшают возврат вершинки и защиту от перехлёста.' },
      ka: { label: 'რგოლის ბუდეები', desc: 'აუმჯობესებს წვერის დაბრუნებას და ჩახლართვისგან დაცვას.' },
    },
    handle: {
      en: { label: 'Handle Grip', desc: 'Ergonomic grip shape for balance, leverage & comfort.' },
      ru: { label: 'Рукоять', desc: 'Эргономичный хват для баланса, рычага и комфорта.' },
      ka: { label: 'ტარი', desc: 'ერგონომიული ხელი ბალანსის, ბერკეტისა და კომფორტისთვის.' },
    },
  },
  reel: {
    ball_bearings: {
      en: { label: 'Ball Bearings', desc: 'High-grade shielded bearings elevate smoothness & feel.' },
      ru: { label: 'Подшипники', desc: 'Защищённые подшипники повышают плавность хода и чуйку.' },
      ka: { label: 'საკისრები', desc: 'დაცული საკისრები აუმჯობესებს სირბილესა და შეგრძნებას.' },
    },
    handle: {
      en: { label: 'Crank Handle', desc: 'Balanced machined arm changes torque vs finesse.' },
      ru: { label: 'Ручка катушки', desc: 'Балансированный рычаг влияет на тягу и деликатность.' },
      ka: { label: 'სახელური', desc: 'დაბალანსებული ბერკეტი აძლიერებს გაწევას ან ფინესს.' },
    },
    knob: {
      en: { label: 'Handle Knob', desc: 'Grip texture enhances control during fast fights.' },
      ru: { label: 'Кноб', desc: 'Хват кноба улучшает контроль при быстром вываживании.' },
      ka: { label: 'ნობი', desc: 'უკეთესი მოჭიდება სწრაფი ბრძოლისა და კონტროლისთვის.' },
    },
    gears: {
      en: { label: 'Main & Pinion Gears', desc: 'Hardened teeth boost drag smoothness & load life.' },
      ru: { label: 'Главная пара', desc: 'Усиленные шестерни улучшают фрикцион и ресурс под нагрузкой.' },
      ka: { label: 'მთავარი კბილანები', desc: 'გამყარებული კბილანები ზრდის ფრიქციონის სირბილესა და რესურსს.' },
    },
    spool: {
      en: { label: 'Aftermarket Spool', desc: 'Shallow or long-cast lip changes flight & micro-line release.' },
      ru: { label: 'Тюнинг-шпуля', desc: 'Мелкий или дальнебойный бортик улучшает сход тонкого шнура.' },
      ka: { label: 'ტუნინგ ბაბინა', desc: 'შორს სროლის ან ფინეს ბაბინა აუმჯობესებს ძუის ჩამოსვლას.' },
    },
  },
};

export const GEAR_SET_BONUS_I18N: Record<
  GearSetId,
  Record<AppLang, { two: string; three: string; four: string }>
> = {
  set_lisi_perch: {
    en: {
      two: '+100% Perch (2×)',
      three: 'Hydro-Glide (+18% Finesse, +20% Jig Crisp)',
      four: 'Chameleon Coat + +35% FishCoins & +25% Key Finder',
    },
    ru: {
      two: '+100% Окунь (2×)',
      three: 'Гидро-глайд (+18% Финесс, +20% Джиг)',
      four: 'Хамелеон + +35% FishCoins и +25% Ключи',
    },
    ka: {
      two: '+100% ქორჭილა (2×)',
      three: 'ჰიდრო-გლაიდი (+18% ფინესი, +20% ჯიგი)',
      four: 'ქამელეონი + +35% FishCoin და +25% გასაღებები',
    },
  },
  set_reed_stalker: {
    en: {
      two: '+100% Whitefish (2×) & +35% Big Perch',
      three: 'Ghost Stealth & +40% Snag Resist',
      four: 'All-Weather Topwater Edge + +20% Bite Sensitivity & +25% 2× Payout',
    },
    ru: {
      two: '+100% Белая рыба (2×) и +35% Крупный окунь',
      three: 'Невидимость и +40% Защита от зацепа',
      four: 'Всепогодный топвотер + +20% Чувствительность и +25% 2× цена',
    },
    ka: {
      two: '+100% თეთრი თევზი (2×) და +35% დიდი ქორჭილა',
      three: 'უხილავი ძუა და +40% ჩაკეტვისგან დაცვა',
      four: 'ყველა ამინდის ტოპვოთერი + +20% მგრძნობელობა და +25% 2× ფასი',
    },
  },
  set_mormish_whisperer: {
    en: {
      two: '+100% Whitefish (2×)',
      three: 'Ghost Stealth',
      four: 'Unbreakable Line + +40% Fatigue & +20% 2× Payout',
    },
    ru: {
      two: '+100% Белая рыба (2×)',
      three: 'Невидимость (не пугает)',
      four: 'Неразрывный шнур + +40% Усталость и +20% 2× цена',
    },
    ka: {
      two: '+100% თეთრი თევზი (2×)',
      three: 'უხილავი ძუა',
      four: 'უწყვეტი ძუა + +40% დაღლა და +20% 2× ფასი',
    },
  },
  set_night_sentinel: {
    en: {
      two: '+100% Big Zander (2×)',
      three: 'Deep Nocturnal Edge (+25% Night & Sink)',
      four: 'Chameleon Coat + Drag Overdrive & +30% Trophy FC',
    },
    ru: {
      two: '+100% Крупный судак (2×)',
      three: 'Ночная глубина (+25% ночь и погружение)',
      four: 'Хамелеон + Форсаж фрикциона и +30% Трофей FC',
    },
    ka: {
      two: '+100% დიდი ფარგა (2×)',
      three: 'ღამის სიღრმე (+25% ღამე და ჩაძირვა)',
      four: 'ქამელეონი + ფრიქც. ოვერდრაივი და +30% ტროფეი FC',
    },
  },
  set_surface_predator: {
    en: {
      two: '+100% Big Pike (2×)',
      three: 'Indestructible Lure',
      four: 'Apex Trophy (+25% Size) + +35% Cast & +25% 2nd Strike',
    },
    ru: {
      two: '+100% Крупная щука (2×)',
      three: 'Нетеряемая приманка',
      four: 'Резонанс трофеев (+25%) + +35% Дальность и +25% 2-й шанс',
    },
    ka: {
      two: '+100% დიდი ქარიყლაპია (2×)',
      three: 'უკარგავი სატყუარა',
      four: 'ტროფეის რეზონანსი (+25%) + +35% მანძილი და +25% მე-2 შანსი',
    },
  },
  set_treasure_diver: {
    en: {
      two: '+45% Key Finder & +45% Treasure Magnet',
      three: 'Ignores Rod Weight Limit',
      four: '+30% 2× Payout + Hydro-Glide & +20% Activity',
    },
    ru: {
      two: '+45% Ключи и +45% Магнит сокровищ',
      three: 'Без лимита веса удилища',
      four: '+30% 2× цена + Гидро-глайд и +20% Активность',
    },
    ka: {
      two: '+45% გასაღებები და +45% ნადავლის მაგნიტი',
      three: 'ანკესის ლიმიტის გარეშე',
      four: '+30% 2× ფასი + ჰიდრო-გლაიდი და +20% აქტიურობა',
    },
  },
  set_evergreen_sovereign: {
    en: {
      two: '+100% Big Perch & +100% Whitefish',
      three: 'Unbreakable Line',
      four: 'Ghost Stealth + Hydro-Glide + +30% Size & +35% Trophy FC',
    },
    ru: {
      two: '+100% Крупн. окунь и +100% Белая рыба',
      three: 'Неразрывный шнур',
      four: 'Невидимость + Гидро-глайд + +30% Размер и +35% Трофей FC',
    },
    ka: {
      two: '+100% დიდი ქორჭილა და +100% თეთრი თევზი',
      three: 'უწყვეტი ძუა',
      four: 'უხილავი + ჰიდრო-გლაიდი + +30% ზომა და +35% ტროფეი FC',
    },
  },
  set_apex_leviathan: {
    en: {
      two: '+100% Big Catfish (2×)',
      three: 'Infinite Spool (Never Spools Out)',
      four: 'Drag Overdrive (+35% Fatigue) + Indestructible & +40% Trophy FC & +50% Keys',
    },
    ru: {
      two: '+100% Крупный сом (2×)',
      three: 'Бесконечная шпуля',
      four: 'Форсаж (+35% уст.) + Нетеряемая + +40% Трофей FC и +50% Ключи',
    },
    ka: {
      two: '+100% დიდი ლოქო (2×)',
      three: 'უსასრულო ბაბინა',
      four: 'ოვერდრაივი (+35% დაღლა) + უკარგავი + +40% ტროფეი FC და +50% გას.',
    },
  },
  set_zephyr_overlord: {
    en: {
      two: '+100% Big Pike & +100% Big Zander',
      three: 'Chameleon Coat & Indestructible Lure',
      four: 'Apex Trophy (+25% Size & +25% 2nd Strike) + +25% 2× Payout & +35% Cast',
    },
    ru: {
      two: '+100% Крупн. щука и +100% Крупн. судак',
      three: 'Хамелеон и Нетеряемая приманка',
      four: 'Трофей (+25% размер и +25% 2-й шанс) + +25% 2× цена и +35% Дальность',
    },
    ka: {
      two: '+100% დიდი ქარიყლაპია და +100% დიდი ფარგა',
      three: 'ქამელეონი და უკარგავი სატყუარა',
      four: 'ტროფეი (+25% ზომა და +25% მე-2 შანსი) + +25% 2× ფასი და +35% მანძილი',
    },
  },
  set_perch_monarch: {
    en: {
      two: '+100% Perch (2×) & +15% Bite Sensitivity',
      three: 'Hydro-Glide (+18% Finesse, +20% Jig Crisp)',
      four: 'Chameleon Coat + +45% FishCoins & +35% Key Finder',
    },
    ru: {
      two: '+100% Окунь (2×) и +15% Чуйка',
      three: 'Гидро-глайд (+18% тонкость, +20% джиг)',
      four: 'Хамелеон + +45% FishCoins и +35% Ключи',
    },
    ka: {
      two: '+100% ქორჭილა (2×) და +15% მგრძნობ.',
      three: 'ჰიდრო-გლაიდი (+18% ფინესი, +20% ჯიგი)',
      four: 'ქამელეონი + +45% FishCoins და +35% გას.',
    },
  },
  set_topwater_phantom: {
    en: {
      two: '+65% Pike Bite & +55% Razor Guard',
      three: 'Indestructible Lure',
      four: '+35% 2nd Strike + All-Weather Topwater Edge & +20% Trophy FC',
    },
    ru: {
      two: '+65% Щука и +55% Защита от среза',
      three: 'Нетеряемая приманка',
      four: '+35% 2-й шанс + Всепогодный топвотер и +20% Трофей FC',
    },
    ka: {
      two: '+65% ქარიყლაპია და +55% კბილ. დაცვა',
      three: 'უკარგავი სატყუარა',
      four: '+35% მე-2 შანსი + ყველა ამინდის ტოპვოტერი და +20% ტროფეი FC',
    },
  },
  set_nano_grandmaster: {
    en: {
      two: '+100% Whitefish (2×) & +20% Retrieve Finesse',
      three: 'Ghost Stealth',
      four: 'Unbreakable Line + +45% Fatigue & +25% 2× Payout',
    },
    ru: {
      two: '+100% Белая рыба (2×) и +20% Тонкость',
      three: 'Невидимость',
      four: 'Неразрывный шнур + +45% Усталость и +25% 2× цена',
    },
    ka: {
      two: '+100% თეთრი თევზი (2×) და +20% ფინესი',
      three: 'უხილავი ძუა',
      four: 'უწყვეტი ძუა + +45% დაღლა და +25% 2× ფასი',
    },
  },
  set_abyssal_zander: {
    en: {
      two: '+100% Big Zander (2×)',
      three: 'Deep Nocturnal Edge (+30% Night & Sink)',
      four: 'Chameleon Coat + Drag Overdrive (+30% Fatigue) & +35% Trophy FC',
    },
    ru: {
      two: '+100% Крупный судак (2×)',
      three: 'Ночная глубина (+30% ночь и погруж.)',
      four: 'Хамелеон + Форсаж (+30% уст.) и +35% Трофей FC',
    },
    ka: {
      two: '+100% დიდი ფარგა (2×)',
      three: 'ღამის სიღრმე (+30% ღამე და ჩაძირვა)',
      four: 'ქამელეონი + ოვერდრაივი (+30% დაღლა) და +35% ტროფეი FC',
    },
  },
  set_apex_surface: {
    en: {
      two: '+100% Big Pike (2×)',
      three: 'Indestructible Lure',
      four: 'Apex Trophy (+25% Size) + +40% Cast & +30% 2nd Strike',
    },
    ru: {
      two: '+100% Крупная щука (2×)',
      three: 'Нетеряемая приманка',
      four: 'Трофей (+25% размер) + +40% Дальность и +30% 2-й шанс',
    },
    ka: {
      two: '+100% დიდი ქარიყლაპია (2×)',
      three: 'უკარგავი სატყუარა',
      four: 'ტროფეი (+25% ზომა) + +40% მანძილი და +30% მე-2 შანსი',
    },
  },
  set_gilded_fortune: {
    en: {
      two: '+55% Key Finder & +55% Treasure Magnet',
      three: 'Ignores Rod Weight Limit',
      four: '+35% 2× Payout + Hydro-Glide & +25% Activity',
    },
    ru: {
      two: '+55% Ключи и +55% Магнит сокровищ',
      three: 'Без лимита веса удилища',
      four: '+35% 2× цена + Гидро-глайд и +25% Активность',
    },
    ka: {
      two: '+55% გასაღებები და +55% ნადავლის მაგნიტი',
      three: 'ანკესის ლიმიტის გარეშე',
      four: '+35% 2× ფასი + ჰიდრო-გლაიდი და +25% აქტიურობა',
    },
  },
  set_stream_trout: {
    en: {
      two: '+100% Brown Trout & Asp (2×) & +20% Hook Hold',
      three: 'Ghost Stealth',
      four: 'Chameleon Coat + +35% Trophy FC & +15% Goldfish Sense',
    },
    ru: {
      two: '+100% Форель и жерех (2×) и +20% Удержание',
      three: 'Призрачная скрытность',
      four: 'Хамелеон + +35% Трофей FC и +15% Зол. рыбка',
    },
    ka: {
      two: '+100% კალმახი და ჭერეხი (2×) და +20% დაჭერა',
      three: 'უხილავი სტელსი',
      four: 'ქამელეონი + +35% ტროფეი FC და +15% ოქრ. თევზი',
    },
  },
  set_silver_torpedo: {
    en: {
      two: '+100% Brown Trout & Asp (2×) & +20% Cast Distance',
      three: 'Hydro-Glide (+20% Finesse, +20% Jig Crisp) & +25% Hook Hold',
      four: 'All-Weather Topwater Edge + +35% 2nd Strike & +25% Goldfish Rate',
    },
    ru: {
      two: '+100% Форель и жерех (2×) и +20% Дальность',
      three: 'Гидро-глайд (+20% Деликат., +20% Джиг) и +25% Удержание',
      four: 'Погода на поверхности + +35% 2-й шанс и +25% Зол. рыбка',
    },
    ka: {
      two: '+100% კალმახი და ჭერეხი (2×) და +20% მანძილი',
      three: 'ჰიდრო-გლაიდი (+20% ფინესი, +20% ჯიგი) და +25% დაჭერა',
      four: 'ამინდის უპირატ. + +35% მე-2 შანსი და +25% ოქრ. თევზი',
    },
  },
};

export const UPGRADE_BONUS_KEY_TO_STAT: Record<string, GearStatId> = {
  castDistPct: 'cast_distance',
  durabilityPct: 'durability',
  lightCastPct: 'light_lure_cast',
  heavyTolPct: 'heavy_lure_tolerance',
  snagResistPct: 'snag_resist',
  biteSensPct: 'bite_sensitivity',
  hooksetPct: 'hookset_reliability',
  hookHoldPct: 'hook_hold',
  shockAbsPct: 'shock_absorption',
  fatiguePct: 'fish_fatigue',
  finessePct: 'retrieve_finesse',
  snagFreePct: 'snag_free_power',
  dragSmoothPct: 'drag_smoothness',
  softbaitSavePct: 'softbait_preservation',
  jigCrispPct: 'jig_crispness',
};

export function getLocalizedGearStat(id: GearStatId, lang: AppLang): LocalizedStatEntry {
  const rec = GEAR_STAT_I18N[id];
  return rec?.[lang] ?? rec?.en ?? { label: id, short: id, desc: '' };
}

export function getLocalizedLureStat(id: LureStatId, lang: AppLang): LocalizedStatEntry {
  const rec = LURE_STAT_I18N[id];
  return rec?.[lang] ?? rec?.en ?? { label: id, short: id, desc: '' };
}

export function getLocalizedBraidStat(id: BraidStatId, lang: AppLang): LocalizedStatEntry {
  const rec = BRAID_STAT_I18N[id];
  return rec?.[lang] ?? rec?.en ?? { label: id, short: id, desc: '' };
}

const TERMINAL_STAT_I18N: Record<TerminalStatId, Record<AppLang, LocalizedStatEntry>> = {
  term_razor_guard: {
    en: { label: 'Razor Guard', short: 'Razor Guard', desc: 'Reduces pike bite-off chance.' },
    ru: { label: 'Защита от среза', short: 'Анти-срез', desc: 'Снижает шанс среза щукой.' },
    ka: { label: 'კბილდაცვა', short: 'კბილდაც.', desc: 'ამცირებს ქარიყლაპიას გადაჭრას.' },
  },
  term_stealth_rig: {
    en: { label: 'Ghost Stealth', short: 'Stealth', desc: 'Reduces fish spooking from thick leaders.' },
    ru: { label: 'Скрытность', short: 'Скрытн.', desc: 'Меньше пугает осторожную рыбу.' },
    ka: { label: 'შეუმჩნევლობა', short: 'შეუმჩნ.', desc: 'ნაკლებად აფრთხობს თევზს.' },
  },
  term_shock_abs: {
    en: { label: 'Shock Cushion', short: 'Cushion', desc: 'Absorbs sudden headshakes during fights.' },
    ru: { label: 'Амортизация', short: 'Амортиз.', desc: 'Гасит резкие рывки рыбы.' },
    ka: { label: 'ამორტიზაცია', short: 'ამორტიზ.', desc: 'არბილებს თევზის უეცარ ბიძგებს.' },
  },
  term_snag_resist: {
    en: { label: 'Snag Shield', short: 'Snag Resist', desc: 'Reduces bottom and weed snag chance.' },
    ru: { label: 'Антизацеп', short: 'Зацеп', desc: 'Снижает риск зацепа.' },
    ka: { label: 'ჩაკეტვის დაცვა', short: 'ჩაკეტ.', desc: 'ამცირებს ფსკერზე ჩაკეტვას.' },
  },
  term_hookset: {
    en: { label: 'Hookset Crisp', short: 'Hookset', desc: 'Boosts clean hookset chance on strikes.' },
    ru: { label: 'Подсечка', short: 'Подсеч.', desc: 'Повышает шанс успешной подсечки.' },
    ka: { label: 'ამოკვრა', short: 'ამოკვ.', desc: 'ზრდის ზუსტი ამოკვრის შანსს.' },
  },
  term_hook_hold: {
    en: { label: 'Hook Hold', short: 'Hook Hold', desc: 'Reduces thrown hooks during jumps and fights.' },
    ru: { label: 'Удержание крючка', short: 'Удерж.', desc: 'Меньше сходов на вываживании.' },
    ka: { label: 'ნემსკავის ჭერა', short: 'ჭერა', desc: 'ამცირებს თევზის გაქცევას.' },
  },
  term_bite_sens: {
    en: { label: 'Bite Feel', short: 'Sens.', desc: 'Sharper bite and bottom-tap sensitivity.' },
    ru: { label: 'Чувствительность', short: 'Чувств.', desc: 'Лучше чувствуются поклёвки и дно.' },
    ka: { label: 'მგრძნობელობა', short: 'მგრძნ.', desc: 'უკეთესი კენკვის შეგრძნება.' },
  },
  term_cast_dist: {
    en: { label: 'Cast Distance', short: 'Cast', desc: 'Adds extra casting range.' },
    ru: { label: 'Дальность заброса', short: 'Заброс', desc: 'Увеличивает дальность заброса.' },
    ka: { label: 'გასროლა', short: 'გასრ.', desc: 'ზრდის გასროლის მანძილს.' },
  },
  term_durability: {
    en: { label: 'Wear Resist', short: 'Durab.', desc: 'Slows leader and rig durability wear.' },
    ru: { label: 'Износостойкость', short: 'Износ', desc: 'Замедляет износ оснастки.' },
    ka: { label: 'ცვეთამედეგობა', short: 'ცვეთა', desc: 'ანელებს გამძლეობის ცვეთას.' },
  },
  term_finesse: {
    en: { label: 'Finesse Glide', short: 'Finesse', desc: 'Boosts bites from passive and shy fish.' },
    ru: { label: 'Финнес-игра', short: 'Финнес', desc: 'Больше поклёвок пассивной рыбы.' },
    ka: { label: 'ფინესი', short: 'ფინეს.', desc: 'მეტი კენკვა პასიური თევზისგან.' },
  },
  term_jig_crisp: {
    en: { label: 'Jig Crispness', short: 'Jig Crisp', desc: 'Improves jig hop response and control.' },
    ru: { label: 'Чёткость джига', short: 'Джиг', desc: 'Более чёткий отбой и подрыв.' },
    ka: { label: 'ჯიგის სიზუსტე', short: 'ჯიგი', desc: 'უფრო მკვეთრი ჯიგის ანიმაცია.' },
  },
  term_softbait_save: {
    en: { label: 'Softbait Save', short: 'Soft Save', desc: 'Chance not to lose softbait durability on catch.' },
    ru: { label: 'Сохран. силикона', short: 'Сил. сейв', desc: 'Шанс сберечь силикон при поимке.' },
    ka: { label: 'სილიკონის დაცვა', short: 'სილ.დაც.', desc: 'შანსი არ დაკარგო სილიკონი.' },
  },
  term_attract: {
    en: { label: 'Fish Attract', short: 'Attract', desc: 'Increases overall bite frequency.' },
    ru: { label: 'Привлекательность', short: 'Привл.', desc: 'Чаще провоцирует поклёвки.' },
    ka: { label: 'მიმზიდველობა', short: 'მიმზ.', desc: 'ზრდის კენკვის სიხშირეს.' },
  },
  term_lucky_salvage: {
    en: { label: 'Lucky Salvage', short: 'Salvage', desc: 'Chance to save lure & terminal gear on snag.' },
    ru: { label: 'Шанс спасения', short: 'Спас.', desc: 'Шанс спасти снасть при зацепе.' },
    ka: { label: 'გადარჩენა', short: 'გადარჩ.', desc: 'შანსი გადაარჩინო სატყუარა.' },
  },
  term_bigger_fish: {
    en: { label: 'Bigger Fish', short: 'Big Fish', desc: 'Biases hooked fish toward larger sizes.' },
    ru: { label: 'Крупная рыба', short: 'Крупн.', desc: 'Чаще клюёт рыба покрупнее.' },
    ka: { label: 'დიდი თევზი', short: 'დიდი', desc: 'მეტი შანსი დიდ ეგზემპლარზე.' },
  },
  term_pike_hunter: {
    en: { label: 'Pike Hunter', short: 'Pike', desc: 'Increases pike bite rate.' },
    ru: { label: 'Охотник на щуку', short: 'Щука', desc: 'Чаще клюёт щука.' },
    ka: { label: 'ქარიყლაპია', short: 'ქარ.', desc: 'ზრდის ქარიყლაპიას კენკვას.' },
  },
  term_big_perch: {
    en: { label: 'Big Perch', short: 'Big Perch', desc: 'Increases big perch bite rate.' },
    ru: { label: 'Крупный окунь', short: 'Кр. окунь', desc: 'Чаще клюёт крупный окунь.' },
    ka: { label: 'დიდი ქორჭილა', short: 'დ.ქორჭ.', desc: 'ზრდის დიდი ქორჭილას კენკვას.' },
  },
  term_trophy_payout: {
    en: { label: 'Trophy Payout', short: 'Trophy FC', desc: 'Bonus FishCoins for trophy catches.' },
    ru: { label: 'Трофейные FC', short: 'Троф. FC', desc: 'Бонус FC за трофейный улов.' },
    ka: { label: 'ტროფეის FC', short: 'ტროფ. FC', desc: 'დამატებითი FC ტროფეებზე.' },
  },
  term_second_chance: {
    en: { label: '2nd Strike', short: '2nd Strike', desc: 'Chance fish re-strikes after a miss.' },
    ru: { label: 'Повторная атака', short: '2-й шанс', desc: 'Шанс повторной поклёвки.' },
    ka: { label: 'მე-2 შანსი', short: 'მე-2 შან.', desc: 'განმეორებითი კენკვის შანსი.' },
  },
  term_double_price: {
    en: { label: '2× Payout', short: '2× FC', desc: 'Chance for double FishCoins on catch.' },
    ru: { label: '2× цена рыбы', short: '2× FC', desc: 'Шанс двойной награды FC.' },
    ka: { label: '2× ფასი', short: '2× FC', desc: 'ორმაგი FC-ის შანსი.' },
  },
  term_key_finder: {
    en: { label: 'Key Finder', short: 'Keys', desc: 'Increases chance to find lootbox keys.' },
    ru: { label: 'Поиск ключей', short: 'Ключи', desc: 'Выше шанс найти ключи.' },
    ka: { label: 'გასაღებები', short: 'გასაღ.', desc: 'მეტი შანსი გასაღების პოვნაზე.' },
  },
  term_indestructible: {
    en: { label: 'Indestructible', short: 'Indestructible', desc: 'Never wears out or breaks on snags/cutoffs.' },
    ru: { label: 'Неразрушимый', short: 'Нетеряемый', desc: 'Не изнашивается и не теряется.' },
    ka: { label: 'უკარგავი', short: 'უკარგავი', desc: 'არ ცვდება და არ იკარგება.' },
  },
};

export function getLocalizedTerminalStat(id: TerminalStatId, lang: AppLang): LocalizedStatEntry {
  const rec = TERMINAL_STAT_I18N[id];
  return rec?.[lang] ?? rec?.en ?? { label: id, short: id, desc: '' };
}

export function getLocalizedUpgradeSlot(
  kind: 'rod' | 'reel',
  slotId: string,
  lang: AppLang
): { label: string; desc: string } {
  const rec = UPGRADE_SLOT_I18N[kind]?.[slotId];
  return rec?.[lang] ?? rec?.en ?? { label: slotId, desc: '' };
}

export function formatUpgradePartBonus(
  bonus: UpgradePartOption['bonus'],
  lang: AppLang
): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(bonus)) {
    if (typeof v !== 'number' || v === 0) continue;
    const statId = UPGRADE_BONUS_KEY_TO_STAT[k];
    const lbl = statId ? getLocalizedGearStat(statId, lang).short : k;
    parts.push(`+${v}% ${lbl}`);
  }
  return parts.join(' · ');
}

export function getLocalizedSetBonus(
  setId: GearSetId,
  tier: 'two' | 'three' | 'four',
  lang: AppLang
): string {
  const rec = GEAR_SET_BONUS_I18N[setId];
  return rec?.[lang]?.[tier] ?? rec?.en?.[tier] ?? '';
}

export function formatSetPieceLabel(count: 2 | 3 | 4, lang: AppLang): string {
  if (lang === 'ru') return `${count} шт.`;
  if (lang === 'ka') return `${count} ც.`;
  return `${count}pc`;
}
