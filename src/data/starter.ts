// Built-in "Starter" pack: common beginner Modern Standard Arabic words.
// Stored in the same JSON shape the AI prompt asks for, so it goes through the normal importer.

export const STARTER_UNIT = 'Starter · بِدَايَة'

type Row = [
  arabic: string,
  transliteration: string,
  english: string,
  type: string,
  gender: string,
  plural: string,
  root: string,
  tags: string,
  exampleAr?: string,
  exampleEn?: string,
]

const ROWS: Row[] = [
  // Greetings & phrases
  ['مَرْحَبًا', 'marhaban', 'hello', 'phrase', '', '', 'ر ح ب', 'greetings'],
  ['أَهْلًا', 'ahlan', 'hi, welcome', 'phrase', '', '', '', 'greetings'],
  ['السَّلَامُ عَلَيْكُمْ', 'as-salaamu ʿalaykum', 'peace be upon you', 'phrase', '', '', '', 'greetings'],
  ['صَبَاحُ الْخَيْرِ', 'sabaah al-khayr', 'good morning', 'phrase', '', '', '', 'greetings'],
  ['مَسَاءُ الْخَيْرِ', 'masaaʾ al-khayr', 'good evening', 'phrase', '', '', '', 'greetings'],
  ['شُكْرًا', 'shukran', 'thank you', 'phrase', '', '', 'ش ك ر', 'greetings', 'شُكْرًا جَزِيلًا', 'Thank you very much'],
  ['مِنْ فَضْلِكَ', 'min fadlik', 'please', 'phrase', '', '', '', 'greetings'],
  ['نَعَمْ', 'naʿam', 'yes', 'other', '', '', '', 'basics'],
  ['لَا', 'laa', 'no', 'other', '', '', '', 'basics'],
  ['مَعَ السَّلَامَةِ', 'maʿa as-salaama', 'goodbye', 'phrase', '', '', '', 'greetings'],
  ['كَيْفَ حَالُكَ؟', 'kayfa haaluka', 'how are you?', 'phrase', '', '', '', 'greetings'],

  // Pronouns & questions
  ['أَنَا', 'anaa', 'I', 'other', '', '', '', 'pronouns', 'أَنَا طَالِبٌ', 'I am a student'],
  ['أَنْتَ', 'anta', 'you (m)', 'other', '', '', '', 'pronouns'],
  ['هُوَ', 'huwa', 'he', 'other', '', '', '', 'pronouns', 'هُوَ صَدِيقِي', 'He is my friend'],
  ['هِيَ', 'hiya', 'she', 'other', '', '', '', 'pronouns'],
  ['مَاذَا', 'maadhaa', 'what?', 'other', '', '', '', 'questions'],
  ['أَيْنَ', 'ayna', 'where?', 'other', '', '', '', 'questions', 'أَيْنَ الْبَابُ؟', 'Where is the door?'],
  ['مَنْ', 'man', 'who?', 'other', '', '', '', 'questions'],

  // People & family
  ['أَب', 'ab', 'father', 'noun', 'm', 'آبَاء', 'أ ب و', 'family'],
  ['أُمّ', 'umm', 'mother', 'noun', 'f', 'أُمَّهَات', 'أ م م', 'family'],
  ['أَخ', 'akh', 'brother', 'noun', 'm', 'إِخْوَة', 'أ خ و', 'family'],
  ['أُخْت', 'ukht', 'sister', 'noun', 'f', 'أَخَوَات', 'أ خ و', 'family'],
  ['وَلَد', 'walad', 'boy', 'noun', 'm', 'أَوْلَاد', 'و ل د', 'people'],
  ['بِنْت', 'bint', 'girl', 'noun', 'f', 'بَنَات', 'ب ن ي', 'people'],
  ['رَجُل', 'rajul', 'man', 'noun', 'm', 'رِجَال', 'ر ج ل', 'people'],
  ['اِمْرَأَة', 'imraʾa', 'woman', 'noun', 'f', 'نِسَاء', 'م ر أ', 'people'],
  ['صَدِيق', 'sadeeq', 'friend', 'noun', 'm', 'أَصْدِقَاء', 'ص د ق', 'people'],
  ['مُعَلِّم', 'muʿallim', 'teacher (m)', 'noun', 'm', 'مُعَلِّمُون', 'ع ل م', 'people, school'],
  ['طَالِب', 'taalib', 'student (m)', 'noun', 'm', 'طُلَّاب', 'ط ل ب', 'people, school'],

  // Places & things
  ['بَيْت', 'bayt', 'house', 'noun', 'm', 'بُيُوت', 'ب ي ت', 'home', 'الْبَيْتُ كَبِيرٌ', 'The house is big'],
  ['بَاب', 'baab', 'door', 'noun', 'm', 'أَبْوَاب', 'ب و ب', 'home'],
  ['كِتَاب', 'kitaab', 'book', 'noun', 'm', 'كُتُب', 'ك ت ب', 'school', 'هٰذَا كِتَابٌ جَدِيدٌ', 'This is a new book'],
  ['قَلَم', 'qalam', 'pen', 'noun', 'm', 'أَقْلَام', 'ق ل م', 'school'],
  ['سَيَّارَة', 'sayyaara', 'car', 'noun', 'f', 'سَيَّارَات', 'س ي ر', 'travel', 'السَّيَّارَةُ جَدِيدَةٌ', 'The car is new'],
  ['مَدْرَسَة', 'madrasa', 'school', 'noun', 'f', 'مَدَارِس', 'د ر س', 'school', 'الْمَدْرَسَةُ قَرِيبَةٌ', 'The school is near'],
  ['مَدِينَة', 'madeena', 'city', 'noun', 'f', 'مُدُن', 'م د ن', 'places', 'الْمَدِينَةُ جَمِيلَةٌ', 'The city is beautiful'],
  ['شَارِع', 'shaariʿ', 'street', 'noun', 'm', 'شَوَارِع', 'ش ر ع', 'places'],

  // Food & drink
  ['مَاء', 'maaʾ', 'water', 'noun', 'm', '', 'م و ه', 'food', 'أَشْرَبُ الْمَاءَ', 'I drink water'],
  ['خُبْز', 'khubz', 'bread', 'noun', 'm', '', 'خ ب ز', 'food'],
  ['قَهْوَة', 'qahwa', 'coffee', 'noun', 'f', '', 'ق ه و', 'food', 'أُرِيدُ قَهْوَةً', 'I want coffee'],
  ['شَاي', 'shaay', 'tea', 'noun', 'm', '', '', 'food'],
  ['طَعَام', 'taʿaam', 'food', 'noun', 'm', '', 'ط ع م', 'food'],
  ['تُفَّاحَة', 'tuffaaha', 'apple', 'noun', 'f', 'تُفَّاح', 'ت ف ح', 'food'],

  // Descriptions
  ['كَبِير', 'kabeer', 'big', 'adjective', 'm', '', 'ك ب ر', 'descriptions'],
  ['صَغِير', 'sagheer', 'small', 'adjective', 'm', '', 'ص غ ر', 'descriptions'],
  ['جَمِيل', 'jameel', 'beautiful', 'adjective', 'm', '', 'ج م ل', 'descriptions'],
  ['جَدِيد', 'jadeed', 'new', 'adjective', 'm', '', 'ج د د', 'descriptions'],
  ['قَدِيم', 'qadeem', 'old (thing)', 'adjective', 'm', '', 'ق د م', 'descriptions'],
  ['سَعِيد', 'saʿeed', 'happy', 'adjective', 'm', '', 'س ع د', 'descriptions'],

  // Verbs (past tense, "he …")
  ['كَتَبَ', 'kataba', 'he wrote', 'verb', '', '', 'ك ت ب', 'verbs'],
  ['قَرَأَ', 'qaraʾa', 'he read', 'verb', '', '', 'ق ر أ', 'verbs', 'قَرَأَتِ الْبِنْتُ الْكِتَابَ', 'The girl read the book'],
  ['أَكَلَ', 'akala', 'he ate', 'verb', '', '', 'أ ك ل', 'verbs', 'أَكَلَ الْوَلَدُ الْخُبْزَ', 'The boy ate the bread'],
  ['شَرِبَ', 'shariba', 'he drank', 'verb', '', '', 'ش ر ب', 'verbs'],
  ['ذَهَبَ', 'dhahaba', 'he went', 'verb', '', '', 'ذ ه ب', 'verbs', 'ذَهَبَ إِلَى الْمَدْرَسَةِ', 'He went to school'],

  // Numbers
  ['وَاحِد', 'waahid', 'one', 'other', '', '', 'و ح د', 'numbers'],
  ['اِثْنَان', 'ithnaan', 'two', 'other', '', '', 'ث ن ي', 'numbers'],
  ['ثَلَاثَة', 'thalaatha', 'three', 'other', '', '', 'ث ل ث', 'numbers'],
]

export const STARTER_PACK = {
  unit: STARTER_UNIT,
  words: ROWS.map(([arabic, transliteration, english, type, gender, plural, root, tags, exampleAr = '', exampleEn = '']) => ({
    arabic,
    transliteration,
    english,
    type,
    gender,
    plural,
    root,
    example_ar: exampleAr,
    example_en: exampleEn,
    tags: tags.split(',').map((t) => t.trim()),
  })),
}

export const STARTER_COUNT = ROWS.length
