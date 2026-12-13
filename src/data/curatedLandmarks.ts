import type { Landmark } from '../types/ibb';

export const CURATED_LANDMARKS: Landmark[] = [
  {
    id: 'old-ibb',
    name: 'مدينة إب القديمة',
    englishName: 'Old City of Ibb',
    lat: 13.976,
    lon: 44.171,
    category: 'historic',
    kindLabel: 'مدينة تاريخية',
    elevationM: 2045,
    era: 'القرن الرابع الهجري وما قبله',
    summary:
      'القلب التاريخي لمدينة إب، تتربع فوق مرتفع صخري تحيط به الأودية الخضراء، وتتميز بمبانيها الحجرية متعددة الطوابق، وأزقتها المرصوفة، وعقودها المزينة بالقمريات التقليدية.',
    architecturalNotes:
      'معمار جبلي يمني من الحجر البازلتي والحبشي المنحوت بارتفاع يتراوح بين 3 إلى 6 طوابق.',
    wp: 'Ibb',
    isCurated: true,
  },
  {
    id: 'great-mosque-ibb',
    name: 'الجامع الكبير – إب',
    englishName: 'Great Mosque of Ibb',
    lat: 13.9766,
    lon: 44.1718,
    category: 'historic',
    kindLabel: 'معلم ديني وتاريخي',
    elevationM: 2052,
    era: 'العهد الأيوبي / الرسولي',
    summary:
      'أحد أقدم المساجد التاريخية في مدينة إب القديمة، يشتهر بمئذنته الحجرية الشاهقة وزخارفه الجصية التقليدية وساحته المفتوحة التي تتوسط النسيج العمراني القديم.',
    architecturalNotes:
      'فناء مكشوف تحيط به أروقة مسقوفة بالأخشاب المزخرفة ومئذنة أسطوانية مضلعة.',
    isCurated: true,
  },
  {
    id: 'bab-al-kabeer',
    name: 'باب الكبير والسور القديم',
    englishName: 'Bab Al-Kabeer Gate',
    lat: 13.9744,
    lon: 44.1726,
    category: 'historic',
    kindLabel: 'بوابة وسور تاريخي',
    elevationM: 2018,
    era: 'التحصينات التاريخية للمدينة',
    summary:
      'البوابة التاريخية الرئيسية التي كانت تربط مدينة إب القديمة بالأسواق والطرق المؤدية جنوباً نحو جبلة، وتشكّل نقطة ارتكاز عمرانية وتجارية عريقة.',
    architecturalNotes:
      'مدخل حجري مقنطر متصل ببقايا السور الدفاعي والحارات القديمة.',
    isCurated: true,
  },
  {
    id: 'queen-arwa-mosque',
    name: 'جامع الملكة أروى – جبلة',
    englishName: 'Queen Arwa Mosque',
    lat: 13.9186,
    lon: 44.1469,
    category: 'historic',
    kindLabel: 'معلم أثري بارز',
    elevationM: 1840,
    era: '481 هـ / 1088 م (الدولة الصليحية)',
    summary:
      'تحفة معمارية صليحية أسستها السيدة الحرة أروى بنت أحمد الصليحي في مدينة جبلة، ويضم ضريحها الشهير ومئذنتين شامختين وسقفاً خشبياً مزخرفاً بالنقوش الإسلامية.',
    architecturalNotes:
      'تخطيط مربع بأربعة أروقة ومئذنتين حجريتين وقبة الضريح في الركن الشمالي الغربي.',
    wp: 'Queen Arwa Mosque',
    isCurated: true,
  },
  {
    id: 'jibla-historic-city',
    name: 'مدينة جبلة التاريخية',
    englishName: 'Historic Town of Jibla',
    lat: 13.9195,
    lon: 44.1482,
    category: 'historic',
    kindLabel: 'حاضرة تاريخية',
    elevationM: 1848,
    era: 'القرن الخامس الهجري',
    summary:
      'عاصمة الدولة الصليحية وموطن الملكة أروى، تمتد بين مجريين مائيين في سفوح جبل التعكر، وتحتفظ بنسيجها المعماري الحجري وجسورها المقوسة فوق الأودية.',
    architecturalNotes:
      'بيوت حجرية متراصة على ضفاف وادي السائلة متصلة بجسور وقناطر حجرية عتيقة.',
    wp: 'Jibla, Yemen',
    isCurated: true,
  },
  {
    id: 'queen-arwa-palace',
    name: 'قصر دار العز – جبلة',
    englishName: 'Dar Al-Izz Palace',
    lat: 13.9204,
    lon: 44.1474,
    category: 'historic',
    kindLabel: 'قصر تاريخي',
    elevationM: 1856,
    era: 'العصر الصليحي',
    summary:
      'أطلال القصر الملكي القديم المعروف بدار العز المطل على مدينة جبلة وجامعها، والذي يُنسب إليه احتواؤه قديماً على عشرات الغرف والممرات الحجرية المرتبطة بالسور.',
    architecturalNotes:
      'بقايا أساسات وأبراج مراقبة من الحجر المقطع تشرف على الوادي.',
    isCurated: true,
  },
  {
    id: 'jabal-badan',
    name: 'جبل بعدان – إطلالة اللواء الأخضر',
    englishName: 'Jabal Badan Overlook',
    lat: 13.972,
    lon: 44.204,
    category: 'nature',
    kindLabel: 'مرتفع جبلي ومدرجات',
    elevationM: 2820,
    era: 'معلم طبيعي',
    summary:
      'سلسلة جبلية خضراء تطل مباشرة على مدينة إب من جهة الشرق، تشتهر بمدرجاتها الزراعية المعلقة وضبابها الموسمي وقرى الحجر الموزعة على القمم.',
    architecturalNotes:
      'مدرجات زراعية حجرية متعاقبة تزرع البن والحبوب وتحفظ مياه الأمطار الموسمية.',
    isCurated: true,
  },
  {
    id: 'jabal-rabbi',
    name: 'جبل ربي – المتنزه الجبلي',
    englishName: 'Jabal Rabbi Park',
    lat: 13.9895,
    lon: 44.161,
    category: 'nature',
    kindLabel: 'متنزه ومطل طبيعي',
    elevationM: 2310,
    era: 'معلم طبيعي وسياحي',
    summary:
      'إطلالة بانورامية طبيعية شمال غرب مدينة إب، توفر مشهداً مفتوحاً على المدينة القديمة والأودية المحيطة والمزارع الجبلية.',
    architecturalNotes:
      'مطل صخري ومسارات مشاة متدرجة بين الغطاء النباتي الجبلي.',
    isCurated: true,
  },
  {
    id: 'wadi-almashanah',
    name: 'المشنة والمدرجات الخضراء',
    englishName: 'Al-Masha’nah Valley',
    lat: 13.9565,
    lon: 44.165,
    category: 'nature',
    kindLabel: 'وادي ومديرية',
    elevationM: 1965,
    era: 'نطاق عمراني وزراعي',
    summary:
      'الامتداد الجنوبي لمدينة إب باتجاه طريق جبلة، يجمع بين الأحياء الحديثة والمدرجات الزراعية الخصبة وممرات السيول الموسمية.',
    architecturalNotes:
      'نسيج مختلط من المباني الحديثة والمزارع المتدرجة على طول المحور الرئيسي.',
    isCurated: true,
  },
  {
    id: 'ibb-university',
    name: 'جامعة إب',
    englishName: 'Ibb University',
    lat: 13.9522,
    lon: 44.1782,
    category: 'urban',
    kindLabel: 'صرح تعليمي',
    elevationM: 1955,
    era: 'تأسست 1996 م',
    summary:
      'المؤسسة الأكاديمية الرئيسية في محافظة إب، يقع حرمها الجامعي في الجهة الجنوبية الشرقية من المدينة على محور يربط مركز المدينة بضواحيها.',
    architecturalNotes:
      'مبانٍ أكاديمية متسعة وساحات تعليمية مدمجة مع المنحدرات الشرقية.',
    isCurated: true,
  },
];
