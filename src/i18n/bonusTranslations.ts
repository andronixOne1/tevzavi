import {
  resolveGearSetId,
  type AnyMythicPerkId,
  type BraidStatId,
  type GearSetId,
  type GearStatId,
  type LureStatId,
  type MythicBraidPerkId,
  type MythicReelPerkId,
  type MythicRodPerkId,
  type TerminalStatId,
  type UpgradePartOption,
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
      desc: 'Speeds up freeing snags and reduces overload. At 15%+ total, unlocks freeing Dead Snags.',
    },
    ru: {
      label: 'Мощность отцепа',
      short: 'Вырыв',
      desc: 'Ускоряет освобождение и снижает риск обрыва. При 15%+ позволяет вырывать мёртвые зацепы.',
    },
    ka: {
      label: 'ჩაჭედვიდან გამოხსნა',
      short: 'გამოხსნა',
      desc: 'აჩქარებს ჩაჭედვის გამოხსნას და ამცირებს გაწყვეტის რისკს. 15%+ ბონუსით ხსნის მკვდარ ჩაჭედვასაც.',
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
      desc: 'Cannot snap from tension overload or casts, and can pry Dead Snags free (watch spool-outs!).',
    },
    ru: {
      label: 'Неразрывный шнур',
      short: 'Неразрывн.',
      desc: 'Не рвётся от перегруза и позволяет вырывать мёртвые зацепы (следите за размоткой шпули!).',
    },
    ka: {
      label: 'უწყვეტი ძუა',
      short: 'უწყვეტი',
      desc: 'არ წყდება ზედმეტი დაჭიმულობისას და შეუძლია მკვდარი ჩაჭედვის გამოხსნაც (ყურადღება მიაქციეთ ბაბინის ამოწურვას!).',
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
  set_tournament_blitz: {
    en: {
      two: '+45% Fish Activity & +35% Hookset',
      three: 'Zero Short-Strike Misses & +45% Fish Fatigue',
      four: '+40% FishCoins + +30% 2× Payout & +35% Softbait Save',
    },
    ru: {
      two: '+45% Активность рыбы и +35% Подсечка',
      three: 'Без холостых поклёвок и +45% Усталость рыбы',
      four: '+40% FishCoins + +30% 2× цена и +35% Эконом. силикона',
    },
    ka: {
      two: '+45% თევზის აქტიურობა და +35% მოკვრა',
      three: 'უცდენი მოკვრა და +45% თევზის დაღლა',
      four: '+40% FishCoins + +30% 2× ფასი და +35% სილიკ. დაზოგვა',
    },
  },
  set_storm_breaker: {
    en: {
      two: 'Storm Immunity (No Weather/Passive Penalty) & +50% All-Weather',
      three: 'Chameleon Coat & +40% Snag Resist',
      four: '+35% Bite Sensitivity + +30% Cast Distance & +35% FishCoins',
    },
    ru: {
      two: 'Иммунитет к шторму (без штрафов погоды) и +50% Всепогод.',
      three: 'Хамелеон и +40% Защ. от зацепа',
      four: '+35% Чувств. + +30% Дальность и +35% FishCoins',
    },
    ka: {
      two: 'შტორმის იმუნიტეტი (ამინდის ჯარიმის გარეშე) და +50% ამინდ.',
      three: 'ქამელეონი და +40% ჩაკეტვის დაცვა',
      four: '+35% მგრძნობ. + +30% მანძილი და +35% FishCoins',
    },
  },
  set_marsh_tench: {
    en: {
      two: '+150% Tench, Crucian & Chub (2.5×) & +30% Light Cast',
      three: 'Ghost Stealth & +40% Snag Resist',
      four: 'Hydro-Glide (+22% Finesse) + +35% Trophy FC & +25% Goldfish Sense',
    },
    ru: {
      two: '+150% Линь, карась и голавль (2.5×) и +30% Лёгк. заброс',
      three: 'Невидимость и +40% Защ. от зацепа',
      four: 'Гидро-глайд (+22% Финесс) + +35% Трофей FC и +25% Зол. рыбка',
    },
    ka: {
      two: '+150% გუწუ, კარჩხანა და ქაშაპი (2.5×) და +30% მსუბ. სროლა',
      three: 'უხილავი ძუა და +40% ჩაკეტვის დაცვა',
      four: 'ჰიდრო-გლაიდი (+22% ფინესი) + +35% ტროფ. FC და +25% ოქრ. თევზი',
    },
  },
  set_carp_sovereign: {
    en: {
      two: '+150% Carp & Grass Carp (2.5×) & +35% Shock Cushion',
      three: 'Drag Overdrive (+30% Fatigue) & +35% Hook Hold',
      four: 'Unbreakable Line + +40% Trophy FC & +25% Bigger Fish',
    },
    ru: {
      two: '+150% Карп и белый амур (2.5×) и +35% Амортизация',
      three: 'Форсаж фрикциона (+30% уст.) и +35% Удержание',
      four: 'Неразрывный шнур + +40% Трофей FC и +25% Размер рыбы',
    },
    ka: {
      two: '+150% კობრი და ამური (2.5×) და +35% ამორტიზ.',
      three: 'ოვერდრაივი (+30% დაღლა) და +35% დაჭერა',
      four: 'უწყვეტი ძუა + +40% ტროფეი FC და +25% ზომა',
    },
  },
  set_ambush_stalker: {
    en: {
      two: '3× Ambush Double-Catch Rate (≤55cm Prey) & +35% Razor Guard',
      three: 'Apex Ambush (+35% Larger Predator, Never Lets Go) & Chameleon',
      four: '2× Ambush Catch Payout + Indestructible Lure & +30% 2nd Strike',
    },
    ru: {
      two: '3× Шанс засады (добыча ≤55см) и +35% Защ. от среза',
      three: 'Хищник засады (+35% крупнее, не отпустит) и Хамелеон',
      four: '2× Оплата за засаду + Нетеряемая и +30% 2-й шанс',
    },
    ka: {
      two: '3× ჩასაფრების ორმაგი შანსი (≤55სმ) და +35% კბილ. დაცვა',
      three: 'ჩასაფრების მტაცებელი (+35% დიდი, არ გაუშვებს) და ქამელეონი',
      four: '2× ჩასაფრების ფასი + უკარგავი და +30% მე-2 შანსი',
    },
  },
  set_mythic_seeker: {
    en: {
      two: '2× Mythic Drop Rate (Rigs & Leaders) & +25% Bigger Fish',
      three: '+1 Bonus Specimen/Giant Drop & Ignores Rod Weight Limit',
      four: 'Trophy Resonance (+30% Size & +35% Trophy FC) & +30% Key Finder',
    },
    ru: {
      two: '2× Шанс мифич. оснастки и поводка, +25% Размер рыбы',
      three: '+1 Бонус-дроп трофея/гиганта и Без лимита веса',
      four: 'Трофейный резонанс (+30% размер, +35% FC) и +30% Ключи',
    },
    ka: {
      two: '2× მითური მონტაჟის/ლიდერის შანსი და +25% ზომა',
      three: '+1 ბონუს ტროფ./გიგ. დროპი და წონის ლიმიტის გარეშე',
      four: 'ტროფ. რეზონანსი (+30% ზომა, +35% FC) და +30% გას.',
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
      two: '+100% Perch (2×) & +20% Bite Sensitivity',
      three: 'Hydro-Glide (+22% Finesse, +24% Jig Crisp)',
      four: 'Chameleon Coat + +45% FishCoins & +40% Key Finder',
    },
    ru: {
      two: '+100% Окунь (2×) и +20% Чуйка',
      three: 'Гидро-глайд (+22% тонкость, +24% джиг)',
      four: 'Хамелеон + +45% FishCoins и +40% Ключи',
    },
    ka: {
      two: '+100% ქორჭილა (2×) და +20% მგრძნობ.',
      three: 'ჰიდრო-გლაიდი (+22% ფინესი, +24% ჯიგი)',
      four: 'ქამელეონი + +45% FishCoins და +40% გას.',
    },
  },
  set_topwater_phantom: {
    en: {
      two: '+50% Surface Strike (All Topwater Species) & +55% Razor Guard',
      three: 'Indestructible Lure & All-Weather Topwater Edge',
      four: '+45% 2nd Strike + Chameleon Coat & +30% Trophy FC',
    },
    ru: {
      two: '+50% Поверхностный клёв (все виды) и +55% Защ. от среза',
      three: 'Нетеряемая приманка и Всепогодный топвотер',
      four: '+45% 2-й шанс + Хамелеон и +30% Трофей FC',
    },
    ka: {
      two: '+50% ზედაპირის კენკვა (ყველა სახეობა) და +55% კბილ. დაცვა',
      three: 'უკარგავი სატყუარა და ყველა ამინდის ტოპვოტერი',
      four: '+45% მე-2 შანსი + ქამელეონი და +30% ტროფეი FC',
    },
  },
  set_nano_grandmaster: {
    en: {
      two: '+100% Whitefish (2×) & +25% Finesse',
      three: 'Ghost Stealth & +25% Bite Sensitivity',
      four: 'Unbreakable Line + +45% Fatigue & +30% 2× Payout',
    },
    ru: {
      two: '+100% Белая рыба (2×) и +25% Финесс',
      three: 'Невидимость и +25% Чуйка',
      four: 'Неразрывный шнур + +45% Усталость и +30% 2× цена',
    },
    ka: {
      two: '+100% თეთრი თევზი (2×) და +25% ფინესი',
      three: 'უხილავი ძუა და +25% მგრძნობ.',
      four: 'უწყვეტი ძუა + +45% დაღლა და +30% 2× ფასი',
    },
  },
  set_abyssal_zander: {
    en: {
      two: '+100% Big Zander (2×) & +20% Bite Sensitivity',
      three: 'Deep Nocturnal Edge (+30% Night & Sink) & +25% Hook Hold',
      four: 'Chameleon Coat + Drag Overdrive (+35% Fatigue) + +45% Trophy FC & +20% Size',
    },
    ru: {
      two: '+100% Крупн. судак (2×) и +20% Чуйка',
      three: 'Ночная глубина (+30% ночь/погруж.) и +25% Удержание',
      four: 'Хамелеон + Форсаж (+35% уст.) + +45% Трофей FC и +20% Размер',
    },
    ka: {
      two: '+100% დიდი ფარგა (2×) და +20% მგრძნობ.',
      three: 'ღამის სიღრმე (+30% ღამე/ჩაძ.) და +25% დაჭერა',
      four: 'ქამელეონი + ოვერდრაივი (+35% დაღლა) + +45% ტროფეი FC და +20% ზომა',
    },
  },
  set_apex_surface: {
    en: {
      two: '+100% Big Pike (2×) & +25% Cast Weight',
      three: 'Indestructible Lure & +30% Cast Distance',
      four: 'Apex Trophy (+30% Size) + +35% 2nd Strike & +35% Trophy FC',
    },
    ru: {
      two: '+100% Крупн. щука (2×) и +25% Тест заброса',
      three: 'Нетеряемая приманка и +30% Дальность',
      four: 'Трофей (+30% размер) + +35% 2-й шанс и +35% Трофей FC',
    },
    ka: {
      two: '+100% დიდი ქარიყლაპია (2×) და +25% წონის გამძლ.',
      three: 'უკარგავი სატყუარა და +30% მანძილი',
      four: 'ტროფეი (+30% ზომა) + +35% მე-2 შანსი და +35% ტროფეი FC',
    },
  },
  set_gilded_fortune: {
    en: {
      two: '+60% Key Finder & +45% Treasure Magnet',
      three: 'Ignores Rod Weight Limit & +20% Goldfish Sense',
      four: '+35% 2× Payout + Hydro-Glide & +25% Activity',
    },
    ru: {
      two: '+60% Ключи и +45% Магнит сокровищ',
      three: 'Без лимита веса и +20% Золотая рыбка',
      four: '+35% 2× цена + Гидро-глайд и +25% Активность',
    },
    ka: {
      two: '+60% გასაღებები და +45% ნადავლის მაგნიტი',
      three: 'ანკესის ლიმიტის გარეშე და +20% ოქროს თევზი',
      four: '+35% 2× ფასი + ჰიდრო-გლაიდი და +25% აქტიურობა',
    },
  },
  set_stream_trout: {
    en: {
      two: '+150% Brown Trout (2.5×) & Candle-Jump Anchor (No Jump Throws)',
      three: 'Ghost Stealth & +30% Hook Hold',
      four: 'Chameleon Coat + +40% Trophy FC & +20% Goldfish Sense',
    },
    ru: {
      two: '+150% Форель (2.5×) и Якорь свечки (без сходов в прыжке)',
      three: 'Призрачная скрытность и +30% Удержание',
      four: 'Хамелеон + +40% Трофей FC и +20% Зол. рыбка',
    },
    ka: {
      two: '+150% კალმახი (2.5×) და ნახტომის ღუზა (სხლტომის გარეშე)',
      three: 'უხილავი სტელსი და +30% დაჭერა',
      four: 'ქამელეონი + +40% ტროფეი FC და +20% ოქრ. თევზი',
    },
  },
  set_silver_torpedo: {
    en: {
      two: '+150% Asp (2.5×) & +30% Cast Distance',
      three: 'Hydro-Glide (+22% Finesse, +22% Jig) & +25% Hook Hold',
      four: 'All-Weather Topwater Edge + +35% 2nd Strike & +25% Goldfish Rate',
    },
    ru: {
      two: '+150% Жерех (2.5×) и +30% Дальность',
      three: 'Гидро-глайд (+22% Деликат., +22% Джиг) и +25% Удержание',
      four: 'Всепогодный топвотер + +35% 2-й шанс и +25% Зол. рыбка',
    },
    ka: {
      two: '+150% ჭერეხი (2.5×) და +30% მანძილი',
      three: 'ჰიდრო-გლაიდი (+22% ფინესი, +22% ჯიგი) და +25% დაჭერა',
      four: 'ყველა ამინდის ტოპვოტერი + +35% მე-2 შანსი და +25% ოქრ. თევზი',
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
  mythic_double_gear_stats: {
    en: {
      label: 'Twin Echo (2× Gear Stats)',
      short: '2× Gear Stats',
      desc: 'Doubles all rolled numeric RPG stats on equipped Rod, Reel & Braid (does not double Set bonuses or Boolean perks). Always indestructible.',
    },
    ru: {
      label: 'Двойное эхо (2× статы)',
      short: '2× статы',
      desc: 'Удваивает все числовые RPG-статы на удочке, катушке и шнуре (не удваивает бонусы сетов и булевы перки). Нетеряемый.',
    },
    ka: {
      label: 'ორმაგი ექო (2× სტატები)',
      short: '2× სტატები',
      desc: 'აორმაგებს ანკესის, კოჭისა და ძუის ყველა რიცხვით RPG სტატს (სეტის ბონუსებისა და ბულის პერკების გარეშე). უკარგავი.',
    },
  },
  mythic_drag_50kg: {
    en: {
      label: 'Titan Drag (50kg)',
      short: '50kg Drag',
      desc: 'Sets your reel max drag to 50kg regardless of equipped reel (mind line break strength unless using Unbreakable braid). Always indestructible.',
    },
    ru: {
      label: 'Титан-фрикцион (50кг)',
      short: '50кг фрик.',
      desc: 'Устанавливает фрикцион катушки на 50кг независимо от катушки (следите за прочностью шнура, если он не неразрывный). Нетеряемый.',
    },
    ka: {
      label: 'ტიტანის ფრიქციონი (50კგ)',
      short: '50კგ ფრიქც.',
      desc: 'კოჭის მაქსიმალურ ფრიქციონს 50კგ-ზე აყენებს ნებისმიერი კოჭით (გაითვალისწინე ძუის სიმტკიცე, თუ უწყვეტი არაა). უკარგავი.',
    },
  },
  mythic_omni_test: {
    en: {
      label: 'Omni-Test (0.1–100g)',
      short: '0.1–100g Test',
      desc: 'Sets your equipped rod test range to 0.1–100g with optimal loading and zero cast break risk. Always indestructible.',
    },
    ru: {
      label: 'Омни-тест (0.1–100г)',
      short: '0.1–100г тест',
      desc: 'Делает тест удочки 0.1–100г с идеальной загрузкой и без риска поломки на забросе. Нетеряемый.',
    },
    ka: {
      label: 'ომნი-ტესტი (0.1–100გ)',
      short: '0.1–100გ ტესტი',
      desc: 'ანკესის ტესტი ხდება 0.1–100გ იდეალური დატვირთვით და გატეხვის რისკის გარეშე. უკარგავი.',
    },
  },
  mythic_double_rewards: {
    en: {
      label: 'Double Spoils (2×)',
      short: '2× Spoils',
      desc: '2× FishCoins, 2× regular catch drops (keys & lure packs), and +50% extra giant/specimen drops (max +3). Goldfish FC gets +50%. Always indestructible.',
    },
    ru: {
      label: 'Двойная добыча (2×)',
      short: '2× награды',
      desc: '2× FishCoins, 2× обычного дропа (ключи и пачки приманок) и +50% доп. наград за гигантов (макс. +3). Золотая рыбка: +50% FC. Нетеряемый.',
    },
    ka: {
      label: 'ორმაგი ნადავლი (2×)',
      short: '2× ჯილდო',
      desc: '2× FishCoins, 2× ჩვეულებრივი დროპი (გასაღებები და სატყუარები) და +50% ბონუს ნადავლი გიგანტებზე (მაქს. +3). ოქროს თევზი: +50% FC. უკარგავი.',
    },
  },
  mythic_cast_200m: {
    en: {
      label: 'Horizon Cast (200m)',
      short: '200m Cast',
      desc: 'Unlocks extreme casting up to 200m (clamped by lake shore & remaining spool line). Pairs brilliantly with Infinite Spool. Always indestructible.',
    },
    ru: {
      label: 'Горизонт (200м заброс)',
      short: '200м заброс',
      desc: 'Открывает сверхдальний заброс до 200м (ограничен берегом и остатком шнура). Идеально с Бесконечной шпулей. Нетеряемый.',
    },
    ka: {
      label: 'ჰორიზონტი (200მ სროლა)',
      short: '200მ სროლა',
      desc: 'ხსნის შორს გასროლას 200მ-მდე (ლიმიტი ნაპირი და ძუის მარაგი). იდეალურია უსასრულო კოჭასთან. უკარგავი.',
    },
  },
  mythic_golden_ring: {
    en: {
      label: 'Golden Ring (35 Catches)',
      short: 'Golden Ring',
      desc: 'Every 35 active catches while equipped spawns a 5s Golden Ring on the water. Cast inside for guaranteed Trophy or 10× Goldfish odds (35% upgrade). Always indestructible.',
    },
    ru: {
      label: 'Золотое кольцо (35 рыб)',
      short: 'Золотое кольцо',
      desc: 'Каждые 35 активных поимок открывает на воде 5-сек. Золотое кольцо. Попади забросом — гарант. трофей или 10× шанс Золотой рыбки (35% апгрейд). Нетеряемый.',
    },
    ka: {
      label: 'ოქროს რგოლი (35 თევზი)',
      short: 'ოქროს რგოლი',
      desc: 'ყოველ 35 დაჭერილ თევზზე წყალზე ჩნდება 5წმ-იანი ოქროს რგოლი. ჩააგდე შიგნით გარანტ. ტროფეის ან 10× ოქროს თევზისთვის (35% აფგრეიდი). უკარგავი.',
    },
  },
  mythic_rarity_ascend: {
    en: {
      label: 'Ascended Drops (+1 Tier)',
      short: '+1 Drop Tier',
      desc: 'Upgrades all caught-fish gear/lure drops by +1 rarity tier (up to Unique) and doubles Set drop chance on trophy & giant catches. Always indestructible.',
    },
    ru: {
      label: 'Возвышенный лут (+1 тир)',
      short: '+1 редкость',
      desc: 'Повышает редкость всего дропа с рыбы на +1 тир (до Уникального) и удваивает шанс Сета на трофеях и гигантах. Нетеряемый.',
    },
    ka: {
      label: 'ამაღლებული დროპი (+1)',
      short: '+1 იშვიათობა',
      desc: 'თევზისგან მიღებულ ყველა სატყუარას/ნივთს ზრდის +1 იშვიათობით (უნიკალურამდე) და აორმაგებს სეტის შანსს ტროფეებზე. უკარგავი.',
    },
  },
  mythic_key_surge: {
    en: {
      label: 'Key Surge (2× Chance, +1)',
      short: 'Key Surge',
      desc: 'Doubles Lootbox Key drop chance from fish (up to 98%) and adds +1 bonus key whenever keys drop (excludes Goldfish jackpot). Always indestructible.',
    },
    ru: {
      label: 'Поток ключей (2× шанс, +1)',
      short: 'Ключи+',
      desc: 'Удваивает шанс выпадения ключей с рыбы (до 98%) и даёт +1 бонусный ключ при каждом дропе (кроме джекпота Золотой рыбки). Нетеряемый.',
    },
    ka: {
      label: 'გასაღებების ტალღა (2×, +1)',
      short: 'გასაღ.+',
      desc: 'აორმაგებს გასაღების პოვნის შანსს (98%-მდე) და ამატებს +1 ბონუს გასაღებს ყოველ დროპზე (ოქროს თევზის გარეშე). უკარგავი.',
    },
  },
  mythic_phantom_wire: {
    en: {
      label: 'Phantom Wire (Bite-Proof + Stealth)',
      short: 'Phantom Wire',
      desc: '100% pike bite-proof with 1.45× ghost stealth and zero finesse penalty — never spooks shy fish or trout. Always indestructible.',
    },
    ru: {
      label: 'Фантом-поводок (1.45× + 0% срез)',
      short: 'Фантом-поводок',
      desc: '100% защита от зубов щуки, 1.45× невидимость и ноль штрафа к деликатности — не пугает осторожную рыбу. Нетеряемый.',
    },
    ka: {
      label: 'ფანტომ-ლიდერი (1.45× + 0%)',
      short: 'ფანტომ-ლიდ.',
      desc: '100% დაცვა ქარიყლაპიის კბილებისგან, 1.45× უხილავობა და ფინესის ჯარიმის გარეშე — არ აფრთხობს თევზს. უკარგავი.',
    },
  },
  mythic_titan_shock: {
    en: {
      label: 'Apex Knot (Zero Misses + 60% Fatigue)',
      short: 'Apex Knot',
      desc: 'Eliminates short-strike hookset misses, adds +50% shock cushion, and tires hooked fish +60% faster. Always indestructible.',
    },
    ru: {
      label: 'Идеал. узел (0 промах + 60%)',
      short: 'Идеал. узел',
      desc: 'Убирает холостые подсечки, даёт +50% амортизацию рывков и утомляет рыбу на +60% быстрее. Нетеряемый.',
    },
    ka: {
      label: 'აპექს კვანძი (0 აცილ. + 60%)',
      short: 'აპექს კვანძი',
      desc: 'აქრობს გაცდენილ კენკვებს, ამატებს +50% ამორტიზაციას და +60%-ით უფრო სწრაფად ღლის თევზს. უკარგავი.',
    },
  },
  mythic_snag_ghost: {
    en: {
      label: 'Phase Leader (Snag Immune + 35% Size)',
      short: 'Phase Leader',
      desc: '100% immunity to reed and bottom snags plus +35% bigger fish size on every cast. Always indestructible.',
    },
    ru: {
      label: 'Фазовый поводок (0 зацеп + 35%)',
      short: '0 зацепов',
      desc: '100% иммунитет к зацепам в камышах и на дне, а также +35% к размеру рыбы. Нетеряемый.',
    },
    ka: {
      label: 'ფაზური ლიდერი (0 ჩაბმა + 35%)',
      short: '0 ჩაბმა',
      desc: '100% იმუნიტეტი ლერწამსა და ფსკერზე ჩაბმისგან და +35% უფრო დიდი თევზები. უკარგავი.',
    },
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
  setId: GearSetId | string,
  tier: 'two' | 'three' | 'four',
  lang: AppLang
): string {
  const resolved = resolveGearSetId(setId);
  if (!resolved) return '';
  const rec = GEAR_SET_BONUS_I18N[resolved];
  return rec?.[lang]?.[tier] ?? rec?.en?.[tier] ?? '';
}

export function formatSetPieceLabel(count: 2 | 3 | 4, lang: AppLang): string {
  if (lang === 'ru') return `${count} шт.`;
  if (lang === 'ka') return `${count} ც.`;
  return `${count}pc`;
}

export const MYTHIC_GEAR_PERK_I18N: Record<
  MythicRodPerkId | MythicReelPerkId | MythicBraidPerkId,
  Record<AppLang, LocalizedStatEntry>
> = {
  // Mythic Rods
  mythic_rod_apex_filter: {
    en: {
      label: 'Apex Filter Blank',
      short: 'No Small Fish',
      desc: 'Deletes the Small bracket — every catch is guaranteed Big or Trophy (≥55% species range) with 2× Trophy weight.',
    },
    ru: {
      label: 'Бланк Апекс-Фильтр',
      short: 'Без мелочи',
      desc: 'Полностью убирает мелкую рыбу — каждый улов гарантированно Крупный или Трофей (≥55% вида) с 2× шансом трофея.',
    },
    ka: {
      label: 'აპექს-ფილტრის ბლანკი',
      short: 'წვრილის გარეშე',
      desc: 'შლის წვრილი თევზის ზომას — ყოველი დაჭერა გარანტირებულად დიდი ან ტროფეია (≥55%) და 2× ტროფეის შანსი.',
    },
  },
  mythic_rod_sovereign_core: {
    en: {
      label: 'Sovereign Core',
      short: '2× Set Piece',
      desc: 'Counts as +2 matching pieces toward your highest equipped Gear Set (lets 2 pieces complete a 4pc Set).',
    },
    ru: {
      label: 'Ядро Суверена',
      short: '2× Сет-предмет',
      desc: 'Считается как +2 предмета для вашего самого крупного надетого сета (2 предмета дают полный бонус 4 шт.).',
    },
    ka: {
      label: 'სუვერენის ბირთვი',
      short: '2× სეტის ნაწ.',
      desc: 'ითვლება +2 ნაწილად თქვენს უდიდეს ჩაცმულ სეტში (2 ნაწილი სრულ 4-ცალიან სეტს ხურავს).',
    },
  },
  mythic_rod_live_sonar: {
    en: {
      label: 'Live Sonar Blank',
      short: '3D Hotspots',
      desc: 'Reveals live fish hotspots on the 3D water. Casting inside triggers a rapid bite & guaranteed Big/Trophy fish.',
    },
    ru: {
      label: 'Бланк Живой Сонар',
      short: '3D Точки',
      desc: 'Показывает активные стаи рыбы прямо на 3D воде. Заброс в кольцо даёт быструю поклёвку и гарантированный Big/Трофей.',
    },
    ka: {
      label: 'ცოცხალი სონარის ბლანკი',
      short: '3D წერტილები',
      desc: 'აჩვენებს ცოცხალ თევზის წერტილებს 3D წყალზე. შიგნით სროლა იძლევა სწრაფ კენკვას და Big/ტროფეი თევზს.',
    },
  },
  mythic_rod_apex_activity: {
    en: {
      label: 'Apex Activity Blank',
      short: 'Peak + Omni',
      desc: 'Forces Peak fish activity (95/100) ignoring time/weather and counts every retrieve as all techniques simultaneously.',
    },
    ru: {
      label: 'Бланк Пик Активности',
      short: 'Пик + Омни',
      desc: 'Всегда держит пиковую активность рыбы (95/100) вне зависимости от погоды/времени и засчитывает все техники сразу.',
    },
    ka: {
      label: 'პიკის აქტიურობის ბლანკი',
      short: 'პიკი + ომნი',
      desc: 'ინარჩუნებს თევზის პიკის აქტიურობას (95/100) ამინდისა და დროის მიუხედავად და ყველა ტექნიკას ერთდროულად თვლის.',
    },
  },
  mythic_rod_predator_call: {
    en: {
      label: 'Predator Call Blank',
      short: '55% Ambush',
      desc: 'Hooking any fish ≤65cm has a 55% chance to trigger a monster Apex Ambush double-catch (on Pike/Zander/Catfish lakes).',
    },
    ru: {
      label: 'Зов Хищника',
      short: '55% Засада',
      desc: 'При поимке любой рыбы ≤65 см — 55% шанс засады крупного хищника (двойной улов на озёрах со щукой/судаком/сомом).',
    },
    ka: {
      label: 'მტაცებლის ძახილი',
      short: '55% ჩასაფრება',
      desc: '≤65სმ თევზის დაჭერისას 55% შანსია დიდი მტაცებლის ჩასაფრებისა (ორმაგი ნადავლი ქარიყლაპია/ფარგა/ლოქოს ტბებზე).',
    },
  },
  // Mythic Reels
  mythic_reel_echo_spool: {
    en: {
      label: 'Echo Spool',
      short: 'Echo ×3 Chain',
      desc: 'Landing a Big/Trophy drops an Echo buoy (90s). Recasting guarantees the same species +6–12% larger (chains up to 3×).',
    },
    ru: {
      label: 'Эхо-Шпуля',
      short: 'Эхо ×3 цепь',
      desc: 'Поимка Big/Трофея ставит Эхо-буй (90 с). Повторный заброс гарантирует тот же вид на 6–12% крупнее (до 3 раз подряд).',
    },
    ka: {
      label: 'ექო ბაბინა',
      short: 'ექო ×3 ჯაჭვი',
      desc: 'Big/ტროფეის დაჭერა ტოვებს ექო-ტივტივას (90წმ). ხელახალი სროლა იძლევა იმავე სახეობას +6–12% უფრო დიდს (×3).',
    },
  },
  mythic_reel_momentum: {
    en: {
      label: 'Momentum Gearbox',
      short: '5× Streak',
      desc: 'Consecutive catches build up to 5 stacks: +40% size, +60% bite speed, +50% loot drops & +75% FC. Resets on loss/snag.',
    },
    ru: {
      label: 'Редуктор Инерции',
      short: 'Серия 5×',
      desc: 'Последовательные поимки дают до 5 стаков: +40% размер, +60% клёв, +50% лут и +75% FC. Сброс при сходе или зацепе.',
    },
    ka: {
      label: 'იმპულსის კოლოფი',
      short: 'სერია 5×',
      desc: 'ზედიზედ დაჭერა აგროვებს 5 სტაკამდე: +40% ზომა, +60% კენკვა, +50% ლუტი და +75% FC. იშლება დაკარგვისას.',
    },
  },
  mythic_reel_chrono_winch: {
    en: {
      label: 'Chrono-Winch',
      short: '2× Tempo',
      desc: 'Cuts fight duration in half, doubles retrieve/winch speed & eliminates slack-line fish losses.',
    },
    ru: {
      label: 'Хроно-Лебёдка',
      short: '2× Темп',
      desc: 'Сокращает вываживание вдвое, удваивает скорость проводки/подмотки и убирает сходы на провисе.',
    },
    ka: {
      label: 'ქრონო-კოჭა',
      short: '2× ტემპი',
      desc: 'ანახევრებს ბრძოლის დროს, აორმაგებს გატარების/დახვევის სიჩქარეს და აქრობს მოდუნებაზე თევზის დაკარგვას.',
    },
  },
  mythic_reel_sovereign_amp: {
    en: {
      label: 'Sovereign Amplifier',
      short: '+50% Sets · ★5',
      desc: 'Boosts all numeric 2pc/3pc/4pc Gear Set bonuses by +50% and unlocks ★5 Temper cap in the Workshop.',
    },
    ru: {
      label: 'Усилитель Суверена',
      short: '+50% Сеты · ★5',
      desc: 'Усиливает все числовые бонусы сетов (2/3/4 шт.) на +50% и открывает закалку ★5 в Мастерской.',
    },
    ka: {
      label: 'სუვერენის გამაძლიერებელი',
      short: '+50% სეტ. · ★5',
      desc: 'ზრდის ყველა რიცხვით სეტ-ბონუსს (2/3/4 ც.) +50%-ით და ხსნის ★5 ტემპერინგს სახელოსნოში.',
    },
  },
  mythic_reel_vault_forger: {
    en: {
      label: 'Vault Forger',
      short: 'Crate & Token',
      desc: 'Every Trophy has 15% chance to drop a free 5-key Playstyle Crate (else +1 Set Pity), plus +1 Free Reroll Token per 10 Trophies.',
    },
    ru: {
      label: 'Кузнец Сейфов',
      short: 'Кейс и жетон',
      desc: 'Каждый Трофей даёт 15% шанс на бесплатный кейс за 5 ключей (иначе +1 к гаранту), а за 10 Трофеев — +1 жетон реролла.',
    },
    ka: {
      label: 'სეიფების მჭედელი',
      short: 'ყუთი და ჟეტონი',
      desc: 'ყოველ ტროფეიზე 15% შანსია უფასო 5-გასაღებიანი ყუთისა (ან +1 გარანტი) და 10 ტროფეიზე +1 უფასო რეროლ-ჟეტონი.',
    },
  },
  // Mythic Braids
  mythic_braid_overcap: {
    en: {
      label: 'Over-Cap Filament',
      short: '+15% Max Cap',
      desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus breaks every species’ max length cap by +15%!',
    },
    ru: {
      label: 'Сверх-Филамент',
      short: '+15% Макс. размер',
      desc: 'Неразрывный + Бесконечная шпуля + Невидимость, плюс пробивает лимит макс. длины любого вида на +15%!',
    },
    ka: {
      label: 'ზე-კაპის ძუა',
      short: '+15% მაქს. ზომა',
      desc: 'უწყვეტი + უსასრულო ბაბინა + სტელსი, დამატებით ზრდის ყველა სახეობის მაქსიმალურ ზომას +15%-ით!',
    },
  },
  mythic_braid_tandem: {
    en: {
      label: 'Tandem Weave',
      short: '35% 2× Hook',
      desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus 35% chance on any catch to hook a second fish simultaneously.',
    },
    ru: {
      label: 'Тандемное Плетение',
      short: '35% 2× улов',
      desc: 'Неразрывный + Бесконечная шпуля + Невидимость, плюс 35% шанс зацепить вторую рыбу на тот же заброс.',
    },
    ka: {
      label: 'ტანდემური ქსოვა',
      short: '35% 2× თევზი',
      desc: 'უწყვეტი + უსასრულო ბაბინა + სტელსი, დამატებით 35% შანსი ერთდროულად მეორე თევზის დაჭერისა.',
    },
  },
  mythic_braid_pheromone: {
    en: {
      label: 'Pheromone Silk',
      short: 'Species Lock',
      desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus a HUD lock shifting ~65% of bites to your chosen lake species.',
    },
    ru: {
      label: 'Феромоновый Шёлк',
      short: 'Выбор вида',
      desc: 'Неразрывный + Бесконечная шпуля + Невидимость, плюс выбор вида на HUD (~65% поклёвок от выбранной рыбы).',
    },
    ka: {
      label: 'ფერომონის აბრეშუმი',
      short: 'სახეობის ჩაკ.',
      desc: 'უწყვეტი + უსასრულო ბაბინა + სტელსი, დამატებით HUD-ში არჩეულ სახეობაზე გადადის კენკვების ~65%.',
    },
  },
  mythic_braid_prismatic: {
    en: {
      label: 'Prismatic Thread',
      short: '+1 All Sets',
      desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus counts as +1 matching piece for EVERY equipped Gear Set.',
    },
    ru: {
      label: 'Призматическая Нить',
      short: '+1 ко всем сетам',
      desc: 'Неразрывный + Бесконечная шпуля + Невидимость, плюс даёт +1 предмет к КАЖДОМУ надетому сету одновременно.',
    },
    ka: {
      label: 'პრიზმული ძაფი',
      short: '+1 ყველა სეტს',
      desc: 'უწყვეტი + უსასრულო ბაბინა + სტელსი, დამატებით ითვლება +1 ნაწილად ყველა ჩაცმული სეტისთვის.',
    },
  },
  mythic_braid_depth_lock: {
    en: {
      label: 'Depth-Lock Singularity',
      short: 'Depth Lock',
      desc: 'Unbreakable + Infinite Spool + Stealth chassis, plus a HUD lock holding your lure at any exact depth.',
    },
    ru: {
      label: 'Сингулярность Глубины',
      short: 'Фикс. глубина',
      desc: 'Неразрывный + Бесконечная шпуля + Невидимость, плюс фиксатор на HUD для удержания приманки на любой глубине.',
    },
    ka: {
      label: 'სიღრმის ფიქსატორი',
      short: 'სიღრმის ჩაკ.',
      desc: 'უწყვეტი + უსასრულო ბაბინა + სტელსი, დამატებით HUD ფიქსატორი სატყუარის ზუსტ სიღრმეზე დასაჭერად.',
    },
  },
};

export function getLocalizedMythicPerk(
  id: AnyMythicPerkId,
  lang: AppLang
): LocalizedStatEntry {
  const gearRec = (MYTHIC_GEAR_PERK_I18N as Record<string, Record<AppLang, LocalizedStatEntry>>)[id];
  if (gearRec) return gearRec[lang] ?? gearRec.en;
  return getLocalizedTerminalStat(id as TerminalStatId, lang);
}
