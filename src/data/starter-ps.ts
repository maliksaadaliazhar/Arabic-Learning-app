// Built-in Pashto "Starter" pack: common beginner Pashto words.
// Stored in the same JSON shape the AI prompt asks for, so it goes through the normal importer.

export const PASHTO_STARTER_UNIT = 'Starter · پیل'

type Row = [
  pashto: string,
  transliteration: string,
  english: string,
  type: string,
  gender: string,
  plural: string,
  tags: string,
  examplePs?: string,
  exampleEn?: string,
]

const ROWS: Row[] = [
  // Greetings & phrases
  ['سلام', 'salaam', 'hello', 'phrase', '', '', 'greetings'],
  ['په خیر راغلئ', 'pa khayr raaghalay', 'welcome', 'phrase', '', '', 'greetings'],
  ['السلام علیکم', 'as-salaamu alaykum', 'peace be upon you', 'phrase', '', '', 'greetings'],
  ['سهار مو پخیر', 'sahaar mo pa khayr', 'good morning', 'phrase', '', '', 'greetings'],
  ['ماښام مو پخیر', 'maakhaam mo pa khayr', 'good evening', 'phrase', '', '', 'greetings'],
  ['مننه', 'manana', 'thank you', 'phrase', '', '', 'greetings', 'ډېره مننه', 'Thank you very much'],
  ['مهرباني وکړئ', 'mehrabaani wokray', 'please', 'phrase', '', '', 'greetings'],
  ['هو', 'ho', 'yes', 'other', '', '', 'basics'],
  ['نه', 'na', 'no', 'other', '', '', 'basics'],
  ['د خدای پامان', 'da khudaay paamaan', 'goodbye', 'phrase', '', '', 'greetings'],
  ['تاسو څنګه یاست؟', 'taaso tsanga yaast?', 'how are you?', 'phrase', '', '', 'greetings'],

  // Pronouns & questions
  ['زه', 'za', 'I', 'other', '', '', 'pronouns', 'زه زده کوونکی یم', 'I am a student'],
  ['ته', 'ta', 'you (singular)', 'other', '', '', 'pronouns'],
  ['هغه', 'hagha', 'he / she', 'other', '', '', 'pronouns', 'هغه زما ملګری دی', 'He is my friend'],
  ['موږ', 'moozh', 'we', 'other', '', '', 'pronouns'],
  ['تاسو', 'taaso', 'you (plural / polite)', 'other', '', '', 'pronouns'],
  ['څه', 'tsa', 'what?', 'other', '', '', 'questions'],
  ['چېرته', 'cherta', 'where?', 'other', '', '', 'questions', 'دروازه چېرته ده؟', 'Where is the door?'],
  ['څوک', 'tsok', 'who?', 'other', '', '', 'questions'],

  // People & family
  ['پلار', 'plaar', 'father', 'noun', 'm', 'پلرونه', 'family'],
  ['مور', 'mor', 'mother', 'noun', 'f', 'میندې', 'family'],
  ['ورور', 'wror', 'brother', 'noun', 'm', 'وروڼه', 'family'],
  ['خور', 'khor', 'sister', 'noun', 'f', 'خویندې', 'family'],
  ['هلک', 'halak', 'boy', 'noun', 'm', 'هلکان', 'people'],
  ['نجلۍ', 'njilay', 'girl', 'noun', 'f', 'نجونې', 'people'],
  ['سړی', 'saray', 'man', 'noun', 'm', 'سړي', 'people'],
  ['ښځه', 'khudza', 'woman', 'noun', 'f', 'ښځې', 'people'],
  ['ملګری', 'malgaray', 'friend (m)', 'noun', 'm', 'ملګري', 'people'],
  ['ښوونکی', 'khowoonkay', 'teacher (m)', 'noun', 'm', 'ښوونکي', 'people, school'],
  ['زده کوونکی', 'zda kawoonkay', 'student (m)', 'noun', 'm', 'زده کوونکي', 'people, school'],

  // Places & things
  ['کور', 'kor', 'house / home', 'noun', 'm', 'کورونه', 'home', 'کور لوی دی', 'The house is big'],
  ['دروازه', 'darwaaza', 'door', 'noun', 'f', 'دروازې', 'home'],
  ['کتاب', 'kitaab', 'book', 'noun', 'm', 'کتابونه', 'school', 'دا نوی کتاب دی', 'This is a new book'],
  ['قلم', 'qalam', 'pen', 'noun', 'm', 'قلمونه', 'school'],
  ['موټر', 'motar', 'car', 'noun', 'm', 'موټرونه', 'travel', 'موټر نوی دی', 'The car is new'],
  ['ښوونځی', 'khowoonzay', 'school', 'noun', 'm', 'ښوونځي', 'school', 'ښوونځی نږدې دی', 'The school is near'],
  ['ښار', 'khaar', 'city', 'noun', 'm', 'ښارونه', 'places', 'ښار ښکلی دی', 'The city is beautiful'],
  ['سړک', 'sarak', 'street / road', 'noun', 'm', 'سړکونه', 'places'],

  // Food & drink
  ['اوبه', 'oba', 'water', 'noun', 'f', '', 'food', 'زه اوبه څښم', 'I drink water'],
  ['ډوډۍ', 'doday', 'bread / meal', 'noun', 'f', '', 'food'],
  ['چای', 'chaay', 'tea', 'noun', 'm', '', 'food', 'زه چای غواړم', 'I want tea'],
  ['شیدې', 'sheede', 'milk', 'noun', 'f', '', 'food'],
  ['خواړه', 'khwaara', 'food', 'noun', 'm', '', 'food'],
  ['مڼه', 'mana', 'apple', 'noun', 'f', 'مڼې', 'food'],

  // Descriptions
  ['لوی', 'loy', 'big', 'adjective', 'm', '', 'descriptions'],
  ['کوچنی', 'kochnay', 'small', 'adjective', 'm', '', 'descriptions'],
  ['ښکلی', 'khkulay', 'beautiful', 'adjective', 'm', '', 'descriptions'],
  ['نوی', 'naway', 'new', 'adjective', 'm', '', 'descriptions'],
  ['زوړ', 'zor', 'old (thing)', 'adjective', 'm', '', 'descriptions'],
  ['خوشحاله', 'khoshhaala', 'happy', 'adjective', '', '', 'descriptions'],
  ['ښه', 'kha', 'good', 'adjective', 'm', '', 'descriptions'],

  // Verbs (infinitive)
  ['لیکل', 'leekal', 'to write', 'verb', '', '', 'verbs'],
  ['لوستل', 'lwastal', 'to read', 'verb', '', '', 'verbs', 'نجلۍ کتاب لولي', 'The girl reads the book'],
  ['خوړل', 'khwaral', 'to eat', 'verb', '', '', 'verbs', 'هلک ډوډۍ خوري', 'The boy eats bread'],
  ['څښل', 'tsakhal', 'to drink', 'verb', '', '', 'verbs'],
  ['تلل', 'tlal', 'to go', 'verb', '', '', 'verbs', 'هغه ښوونځي ته ځي', 'He goes to school'],

  // Numbers
  ['یو', 'yaw', 'one', 'other', '', '', 'numbers'],
  ['دوه', 'dwa', 'two', 'other', '', '', 'numbers'],
  ['درې', 'dre', 'three', 'other', '', '', 'numbers'],
]

export const PASHTO_STARTER_PACK = {
  unit: PASHTO_STARTER_UNIT,
  words: ROWS.map(([arabic, transliteration, english, type, gender, plural, tags, exampleAr = '', exampleEn = '']) => ({
    arabic,
    transliteration,
    english,
    type,
    gender,
    plural,
    root: '',
    example_ar: exampleAr,
    example_en: exampleEn,
    tags: tags.split(',').map((t) => t.trim()),
  })),
}

export const PASHTO_STARTER_COUNT = ROWS.length
