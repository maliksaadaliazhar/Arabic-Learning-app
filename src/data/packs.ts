// Ready-made Modern Standard Arabic word packs by topic.
// Words use the same JSON shape the AI prompt asks for, so they go through the normal importer.

type Row = [arabic: string, transliteration: string, english: string, type: string, gender: string, plural: string, root: string]

export interface PackWord {
  arabic: string
  transliteration: string
  english: string
  type: string
  gender: string
  plural: string
  root: string
  tags: string[]
}

export interface WordPack {
  id: string
  emoji: string
  title: string
  text: string
  unit: string
  words: PackWord[]
}

function pack(info: Omit<WordPack, 'words'>, rows: Row[]): WordPack {
  return {
    ...info,
    words: rows.map(([arabic, transliteration, english, type, gender, plural, root]) => ({
      arabic,
      transliteration,
      english,
      type,
      gender,
      plural,
      root,
      tags: [info.id],
    })),
  }
}

export const ARABIC_PACKS: WordPack[] = [
  pack({ id: 'travel', emoji: '✈️', title: 'Travel', text: 'Airports, hotels and finding your way.', unit: 'Travel · سَفَر' }, [
    ['سَفَر', 'safar', 'travel', 'noun', 'm', 'أَسْفَار', 'س ف ر'],
    ['مَطَار', 'mataar', 'airport', 'noun', 'm', 'مَطَارَات', 'ط ي ر'],
    ['طَائِرَة', 'taaʾira', 'airplane', 'noun', 'f', 'طَائِرَات', 'ط ي ر'],
    ['قِطَار', 'qitaar', 'train', 'noun', 'm', 'قِطَارَات', 'ق ط ر'],
    ['حَافِلَة', 'haafila', 'bus', 'noun', 'f', 'حَافِلَات', 'ح ف ل'],
    ['مَحَطَّة', 'mahatta', 'station', 'noun', 'f', 'مَحَطَّات', 'ح ط ط'],
    ['تَذْكِرَة', 'tadhkira', 'ticket', 'noun', 'f', 'تَذَاكِر', 'ذ ك ر'],
    ['جَوَازُ السَّفَرِ', 'jawaaz as-safar', 'passport', 'noun', 'm', 'جَوَازَاتُ السَّفَرِ', ''],
    ['حَقِيبَة', 'haqeeba', 'bag, suitcase', 'noun', 'f', 'حَقَائِب', 'ح ق ب'],
    ['فُنْدُق', 'funduq', 'hotel', 'noun', 'm', 'فَنَادِق', ''],
    ['غُرْفَة', 'ghurfa', 'room', 'noun', 'f', 'غُرَف', 'غ ر ف'],
    ['مِفْتَاح', 'miftaah', 'key', 'noun', 'm', 'مَفَاتِيح', 'ف ت ح'],
    ['طَرِيق', 'tareeq', 'road, way', 'noun', 'm', 'طُرُق', 'ط ر ق'],
    ['خَرِيطَة', 'khareeta', 'map', 'noun', 'f', 'خَرَائِط', 'خ ر ط'],
    ['يَمِين', 'yameen', 'right (side)', 'noun', 'm', '', 'ي م ن'],
    ['يَسَار', 'yasaar', 'left (side)', 'noun', 'm', '', 'ي س ر'],
    ['قَرِيب', 'qareeb', 'near', 'adjective', 'm', '', 'ق ر ب'],
    ['بَعِيد', 'baʿeed', 'far', 'adjective', 'm', '', 'ب ع د'],
    ['بِكَمْ هٰذَا؟', 'bikam haadhaa', 'how much is this?', 'phrase', '', '', ''],
    ['أَيْنَ الْفُنْدُقُ؟', 'ayna al-funduq', 'where is the hotel?', 'phrase', '', '', ''],
  ]),
  pack({ id: 'food', emoji: '🍽️', title: 'Food & meals', text: 'Ingredients, meals and eating out.', unit: 'Food · طَعَام' }, [
    ['لَحْم', 'lahm', 'meat', 'noun', 'm', 'لُحُوم', 'ل ح م'],
    ['دَجَاج', 'dajaaj', 'chicken', 'noun', 'm', '', 'د ج ج'],
    ['سَمَك', 'samak', 'fish', 'noun', 'm', 'أَسْمَاك', 'س م ك'],
    ['أَرُزّ', 'aruzz', 'rice', 'noun', 'm', '', ''],
    ['بَيْض', 'bayd', 'eggs', 'noun', 'm', '', 'ب ي ض'],
    ['جُبْن', 'jubn', 'cheese', 'noun', 'm', 'أَجْبَان', 'ج ب ن'],
    ['حَلِيب', 'haleeb', 'milk', 'noun', 'm', '', 'ح ل ب'],
    ['سُكَّر', 'sukkar', 'sugar', 'noun', 'm', '', ''],
    ['مِلْح', 'milh', 'salt', 'noun', 'm', 'أَمْلَاح', 'م ل ح'],
    ['زَيْت', 'zayt', 'oil', 'noun', 'm', 'زُيُوت', 'ز ي ت'],
    ['عَصِير', 'ʿaseer', 'juice', 'noun', 'm', 'عَصَائِر', 'ع ص ر'],
    ['فَاكِهَة', 'faakiha', 'fruit', 'noun', 'f', 'فَوَاكِه', 'ف ك ه'],
    ['خُضْرَوَات', 'khudrawaat', 'vegetables', 'noun', 'f', '', 'خ ض ر'],
    ['تَمْر', 'tamr', 'dates (fruit)', 'noun', 'm', 'تُمُور', 'ت م ر'],
    ['عِنَب', 'ʿinab', 'grapes', 'noun', 'm', 'أَعْنَاب', 'ع ن ب'],
    ['مَوْز', 'mawz', 'bananas', 'noun', 'm', '', 'م و ز'],
    ['مَطْعَم', 'matʿam', 'restaurant', 'noun', 'm', 'مَطَاعِم', 'ط ع م'],
    ['مَطْبَخ', 'matbakh', 'kitchen', 'noun', 'm', 'مَطَابِخ', 'ط ب خ'],
    ['فَطُور', 'fatoor', 'breakfast', 'noun', 'm', '', 'ف ط ر'],
    ['غَدَاء', 'ghadaaʾ', 'lunch', 'noun', 'm', '', 'غ د و'],
    ['عَشَاء', 'ʿashaaʾ', 'dinner', 'noun', 'm', '', 'ع ش و'],
    ['لَذِيذ', 'ladheedh', 'delicious', 'adjective', 'm', '', 'ل ذ ذ'],
  ]),
  pack({ id: 'time', emoji: '🗓️', title: 'Time & days', text: 'Days of the week, today, tomorrow and more.', unit: 'Time · وَقْت' }, [
    ['يَوْم', 'yawm', 'day', 'noun', 'm', 'أَيَّام', 'ي و م'],
    ['الْيَوْم', 'al-yawm', 'today', 'adverb', '', '', 'ي و م'],
    ['غَدًا', 'ghadan', 'tomorrow', 'adverb', '', '', 'غ د و'],
    ['أَمْسِ', 'amsi', 'yesterday', 'adverb', '', '', 'أ م س'],
    ['الْآن', 'al-aan', 'now', 'adverb', '', '', ''],
    ['دَقِيقَة', 'daqeeqa', 'minute', 'noun', 'f', 'دَقَائِق', 'د ق ق'],
    ['سَاعَة', 'saaʿa', 'hour, clock', 'noun', 'f', 'سَاعَات', 'س و ع'],
    ['أُسْبُوع', 'usbooʿ', 'week', 'noun', 'm', 'أَسَابِيع', 'س ب ع'],
    ['شَهْر', 'shahr', 'month', 'noun', 'm', 'أَشْهُر', 'ش ه ر'],
    ['سَنَة', 'sana', 'year', 'noun', 'f', 'سَنَوَات', 'س ن و'],
    ['صَبَاح', 'sabaah', 'morning', 'noun', 'm', '', 'ص ب ح'],
    ['مَسَاء', 'masaaʾ', 'evening', 'noun', 'm', '', 'م س و'],
    ['لَيْل', 'layl', 'night', 'noun', 'm', '', 'ل ي ل'],
    ['الْأَحَد', 'al-ahad', 'Sunday', 'noun', 'm', '', ''],
    ['الِاثْنَيْن', 'al-ithnayn', 'Monday', 'noun', 'm', '', ''],
    ['الثُّلَاثَاء', 'ath-thulaathaaʾ', 'Tuesday', 'noun', 'm', '', ''],
    ['الْأَرْبِعَاء', 'al-arbiʿaaʾ', 'Wednesday', 'noun', 'm', '', ''],
    ['الْخَمِيس', 'al-khamees', 'Thursday', 'noun', 'm', '', ''],
    ['الْجُمُعَة', 'al-jumuʿa', 'Friday', 'noun', 'f', '', ''],
    ['السَّبْت', 'as-sabt', 'Saturday', 'noun', 'm', '', ''],
  ]),
  pack({ id: 'quran', emoji: '📖', title: 'Quranic words', text: 'Common words you’ll meet in the Quran.', unit: 'Quranic · قُرْآن' }, [
    ['اللَّه', 'allaah', 'Allah, God', 'noun', 'm', '', 'أ ل ه'],
    ['رَبّ', 'rabb', 'Lord', 'noun', 'm', 'أَرْبَاب', 'ر ب ب'],
    ['رَحْمَة', 'rahma', 'mercy', 'noun', 'f', '', 'ر ح م'],
    ['سَمَاء', 'samaaʾ', 'sky, heaven', 'noun', 'f', 'سَمَاوَات', 'س م و'],
    ['أَرْض', 'ard', 'earth, land', 'noun', 'f', 'أَرَاضِي', 'أ ر ض'],
    ['نَاس', 'naas', 'people, mankind', 'noun', 'm', '', ''],
    ['قَلْب', 'qalb', 'heart', 'noun', 'm', 'قُلُوب', 'ق ل ب'],
    ['نَفْس', 'nafs', 'soul, self', 'noun', 'f', 'أَنْفُس', 'ن ف س'],
    ['حَقّ', 'haqq', 'truth, right', 'noun', 'm', 'حُقُوق', 'ح ق ق'],
    ['عِلْم', 'ʿilm', 'knowledge', 'noun', 'm', 'عُلُوم', 'ع ل م'],
    ['إِيمَان', 'eemaan', 'faith', 'noun', 'm', '', 'أ م ن'],
    ['صَلَاة', 'salaah', 'prayer', 'noun', 'f', 'صَلَوَات', 'ص ل و'],
    ['صَبْر', 'sabr', 'patience', 'noun', 'm', '', 'ص ب ر'],
    ['نُور', 'noor', 'light', 'noun', 'm', 'أَنْوَار', 'ن و ر'],
    ['نَار', 'naar', 'fire', 'noun', 'f', 'نِيرَان', 'ن و ر'],
    ['جَنَّة', 'janna', 'garden, paradise', 'noun', 'f', 'جَنَّات', 'ج ن ن'],
    ['آيَة', 'aaya', 'verse, sign', 'noun', 'f', 'آيَات', 'أ ي ي'],
    ['رَسُول', 'rasool', 'messenger', 'noun', 'm', 'رُسُل', 'ر س ل'],
    ['نَبِيّ', 'nabiyy', 'prophet', 'noun', 'm', 'أَنْبِيَاء', 'ن ب أ'],
    ['عَبْد', 'ʿabd', 'servant, worshipper', 'noun', 'm', 'عِبَاد', 'ع ب د'],
    ['دُنْيَا', 'dunyaa', 'this world', 'noun', 'f', '', 'د ن و'],
    ['آخِرَة', 'aakhira', 'the hereafter', 'noun', 'f', '', 'أ خ ر'],
    ['قَالَ', 'qaala', 'he said', 'verb', '', '', 'ق و ل'],
    ['آمَنَ', 'aamana', 'he believed', 'verb', '', '', 'أ م ن'],
  ]),
]
