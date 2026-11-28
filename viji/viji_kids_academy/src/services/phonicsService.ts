import type { 
  PhonicsCourse, PhonicsLevel, ClassTimingSlot, DemoRequest, AdmissionRequest, ApplicationStatus,
  MasterclassModule, MasterclassInfo, MasterclassRegistration, MasterclassRegistrationStatus,
  AdvancedTopic, TeachingMethodItem, TakeAwayMaterial 
} from '../types/phonics.types';
import { getMemoryToken } from '../api/client';
import { isDemoMode } from '../demoConfig';

export const INITIAL_COURSES: PhonicsCourse[] = [
  {
    id: 'phonics-level-1',
    level: 'LEVEL_1',
    title: 'Basic Phonics',
    subtitle: '42 Letter Sounds & Foundation Reading',
    targetAge: '4.5 – 6 years',
    whoCanLearn: [
      'Basic phonics starts from 4.5 years to 6 years.',
      'Child who is struggling to read or write the basic words.'
    ],
    duration: '6 to 7 months',
    weeklySchedule: '2 days a week',
    sessionDuration: '1 hour session',
    fee: 'From ₹1,000 / mo',
    feeAmount: 1000,
    platform: 'Zoom',
    classFormat: '1-on-1 (₹4,500/mo) & Small Group 1:3 (₹1,500/mo) / 1:5 (₹1,000/mo)',
    topics: [
      'Learning 42 letter sounds',
      'Blending (Reading)',
      'Identifying the sounds in words (Segmenting)',
      'Tricky Words',
      'Long Vowels & Short Vowels Sounds',
      'Story book reading practice'
    ],
    features: [
      'One-to-One Classes',
      'Online Learning',
      'Zoom Sessions',
      'Personalized Attention',
      'Flexible Timing',
      'Reading Practice',
      'Phonics-Based Learning'
    ],
    audience: 'KIDS'
  },
  {
    id: 'phonics-level-2',
    level: 'LEVEL_2',
    title: 'Advanced Phonics',
    subtitle: 'Alternative Sounds & Spelling Rules',
    targetAge: 'Above 6 years',
    whoCanLearn: [
      'Advanced phonics starts from above 6 years.',
      'Child who completed basic phonics.'
    ],
    duration: '5 to 6 months',
    weeklySchedule: '2 days a week',
    sessionDuration: '1 hour session',
    fee: 'From ₹1,000 / mo',
    feeAmount: 1000,
    platform: 'Zoom',
    classFormat: '1-on-1 (₹4,500/mo) & Small Group 1:3 (₹1,500/mo) / 1:5 (₹1,000/mo)',
    topics: [
      'Level 1 – 42 sounds revision only',
      'Spelling rules for reading & writing +15 rules',
      'Alternative sounds and rules',
      'Story book reading practice'
    ],
    features: [
      'One-to-One Classes',
      'Online Learning',
      'Zoom Sessions',
      'Personalized Attention',
      'Flexible Timing',
      'Reading Practice',
      'Phonics-Based Learning'
    ],
    audience: 'KIDS'
  },
  {
    id: 'course-grammar-kids',
    level: 'GRAMMAR',
    title: 'Advanced Grammar',
    subtitle: 'English Grammar, Vocabulary & Writing Mastery',
    targetAge: '6 to 17 years',
    whoCanLearn: [
      'Children Aged 6 to 17 Years',
      'Children New to English Grammar',
      'Children Looking to Improve English Skills',
      'Kids Preparing for School Exams'
    ],
    duration: '8 to 10 months',
    weeklySchedule: '2 days a week',
    sessionDuration: '1 hour session',
    fee: 'From ₹1,000 INR per month',
    feeAmount: 1000,
    platform: 'Zoom',
    classFormat: '1-on-1 (₹4,500/mo) & Small Group 1:3 (₹1,500/mo) / 1:5 (₹1,000/mo)',
    topics: [
      'Noun',
      'Pronoun',
      'Adjective',
      'Verbs',
      'Prepositions',
      'Articles',
      'Adverbs',
      'Punctuations',
      'Basic Sentence Structure',
      'Tenses',
      'Vocabulary Expansion',
      'Writing Skills and much more'
    ],
    features: [
      'Improved Writing Skills',
      'Enhanced Speaking Ability',
      'Boosted Academic Performance',
      'Improved Cognitive Skills',
      'Confidence Boosting',
      'Individual attention in small group',
      'One-to-one & Group (1:3 & 1:5)'
    ],
    audience: 'KIDS'
  },
  {
    id: 'course-tamil-phonics-kids',
    level: 'TAMIL_PHONICS',
    title: 'Tamil Phonics for Kids',
    subtitle: 'Tamil Phonics Online Class for Kids (உயிர், மெய், உயிர்மெய் எழுத்துகள்)',
    targetAge: 'Kids (Ages 2 to 6+ yrs)',
    whoCanLearn: [
      'Children who want to learn Tamil reading & writing from basic fundamentals',
      'Kids starting with Tamil letter and sound recognition',
      'Learners who want to read & write words independently'
    ],
    duration: '6 to 8 months',
    weeklySchedule: 'Weekly 2 classes',
    sessionDuration: '1 hour session',
    fee: '₹4,000 INR per month (8 sessions)',
    feeAmount: 4000,
    platform: 'Zoom',
    classFormat: 'One to one session',
    topics: [
      '1. உயிர்எழுத்துகள்',
      '2. மெய்எழுத்துகள்',
      '3. உயிர்மெய் எழுத்துகள்',
      '4. Letter and sound recognition',
      '5. Word reading and writing',
      '6. Revision and assessment'
    ],
    features: [
      'One to One Session',
      'Free Demo Available',
      'Weekly 2 Classes (1 Hour Session)',
      '8 Sessions Per Month (₹4,000 INR/mo)',
      'Letter and Sound Recognition',
      'Word Reading and Writing Practice',
      'Personalized Assessment & Revisions'
    ],
    audience: 'KIDS'
  },
  {
    id: 'course-adult-phonics',
    code: 'MASTERCLASS-01',
    level: 'ADULT_PHONICS',
    title: 'Phonics Teacher Training (Adults)',
    subtitle: 'Phonics Masterclass for Parents & Tutors',
    targetAge: 'Adults (Parents, Teachers & Tutors)',
    whoCanLearn: [
      'Parents wanting to guide their child’s early reading & spelling journey at home',
      'School educators seeking structured phonics strategies for classroom teaching',
      'Home tutors & aspiring phonics teachers looking to launch coaching sessions'
    ],
    duration: '10 Days',
    weeklySchedule: 'Daily (7:00 PM – 8:00 PM IST)',
    sessionDuration: '1 hour session',
    fee: '₹5,500 INR',
    feeAmount: 5500,
    platform: 'Zoom',
    classFormat: 'Group session',
    topics: [
      'Complete 42 Jolly Phonics letter sounds & actions',
      'Multi-sensory blending & segmenting techniques',
      'Alternative vowel spellings (digraphs & diphthongs)',
      '19+ Advanced spelling rules with reference charts',
      'Classroom lesson plans & takeaway materials',
      'Official Certificate of Completion & Soft Copies'
    ],
    features: [
      'Live Certified Training',
      'All Materials & Soft Copies Included',
      '10 Days Interactive Workshop',
      'Classroom Lesson Plans Provided',
      'Teacher Certificate Provided'
    ],
    audience: 'ADULTS'
  },
  {
    id: 'course-adult-grammar',
    code: 'GRAMMAR-ADULTS',
    level: 'ADULT_GRAMMAR',
    title: 'Grammar for Adults (Tutors & Parents)',
    subtitle: 'English Grammar, Syntax & Teaching Methodology for Adults',
    targetAge: 'Adults (Parents, Teachers & Tutors)',
    whoCanLearn: [
      'Parents wanting to master grammar concepts to guide their children',
      'Tutors seeking advanced spelling rules & structured curriculum',
      'Teachers and adults looking for structured grammar pedagogy'
    ],
    duration: '8 Days',
    weeklySchedule: 'Daily (7:00 PM – 8:30 PM IST)',
    sessionDuration: '1 hour 30 mins session',
    fee: '₹5,500 INR',
    feeAmount: 5500,
    platform: 'Zoom',
    classFormat: 'Group session only',
    topics: [
      'Comprehensive Parts of Speech & syntax',
      'Tenses, Verb Conjugations & Sentence Structures',
      'Active & passive voice, clauses, and punctuation',
      'Structured adult grammar teaching methodology',
      'Writing skills, vocabulary & pedagogy techniques',
      'Digital study materials, worksheets & certificate'
    ],
    features: [
      '8 Days Live Sessions',
      'All Digital Worksheets Included',
      'Group Session Only',
      'Interactive Q&A Support',
      'Verified Certificate of Completion'
    ],
    audience: 'ADULTS'
  }
];

export const INITIAL_TIMINGS: ClassTimingSlot[] = [
  { id: 'mt-1', dayGroup: 'MONDAY - TUESDAY', slotTime: '4 – 5 PM IST', isAvailable: true },
  { id: 'mt-2', dayGroup: 'MONDAY - TUESDAY', slotTime: '5 – 6 PM IST', isAvailable: true },
  { id: 'mt-3', dayGroup: 'MONDAY - TUESDAY', slotTime: '6 – 7 PM IST', isAvailable: true },
  { id: 'mt-4', dayGroup: 'MONDAY - TUESDAY', slotTime: '7 – 8 PM IST', isAvailable: true },
  { id: 'wt-1', dayGroup: 'WEDNESDAY - THURSDAY', slotTime: '4 – 5 PM IST', isAvailable: true },
  { id: 'wt-2', dayGroup: 'WEDNESDAY - THURSDAY', slotTime: '5 – 6 PM IST', isAvailable: true },
  { id: 'wt-3', dayGroup: 'WEDNESDAY - THURSDAY', slotTime: '6 – 7 PM IST', isAvailable: true },
  { id: 'wt-4', dayGroup: 'WEDNESDAY - THURSDAY', slotTime: '7 – 8 PM IST', isAvailable: true },
  { id: 'f-1', dayGroup: 'FRIDAY', slotTime: '4 – 5 PM IST', isAvailable: true },
  { id: 'f-2', dayGroup: 'FRIDAY', slotTime: '5 – 6 PM IST', isAvailable: true },
  { id: 'f-3', dayGroup: 'FRIDAY', slotTime: '6 – 7 PM IST', isAvailable: true },
  { id: 'f-4', dayGroup: 'FRIDAY', slotTime: '7 – 8 PM IST', isAvailable: true },
];

export const INITIAL_MASTERCLASS_INFO: MasterclassInfo = {
  title: 'Phonics Teacher Training (Basic to Advanced)',
  subtitle: 'Phonics Masterclass for Parents & Tutors',
  duration: '10 Days',
  sessionDuration: '1 hour session',
  timing: '7:00 PM – 8:00 PM IST',
  format: 'Group session',
  materials: 'All materials included',
  baseFee: 5000,
  gstPercentage: 10,
  totalFee: 5500
};

export const INITIAL_GRAMMAR_ADULTS_INFO: MasterclassInfo = {
  title: 'Grammar for Adults (Tutors & Parents)',
  subtitle: 'English Grammar & Writing Skills Training for Adults',
  duration: '8 Days',
  sessionDuration: '1 hour 30 mins session',
  timing: '7:00 PM – 8:30 PM IST',
  format: 'Group session only',
  materials: 'All materials included',
  baseFee: 5000,
  gstPercentage: 10,
  totalFee: 5500
};

export const INITIAL_MASTERCLASS_MODULES: MasterclassModule[] = [
  { id: 'mod-1', moduleNumber: 1, title: 'Phonics Awareness Program', description: 'Comprehensive introduction to phonemic awareness and sound-symbol relationships.', isActive: true },
  { id: 'mod-2', moduleNumber: 2, title: 'Teach 42 Sounds', description: 'Step-by-step methodology for teaching all 42 letter sounds clearly and accurately.', isActive: true },
  { id: 'mod-3', moduleNumber: 3, title: 'Letter Formation', description: 'Multi-sensory techniques for correct pencil grip and letter formation.', isActive: true },
  { id: 'mod-4', moduleNumber: 4, title: 'Blending', description: 'Strategies for teaching children how to synthesize sounds into words smoothly.', isActive: true },
  { id: 'mod-5', moduleNumber: 5, title: 'Segmenting', description: 'Sound breakdown exercises to empower children in spelling and word analysis.', isActive: true },
  { id: 'mod-6', moduleNumber: 6, title: 'What is Digraph & Diphthong and its Difference?', description: 'In-depth breakdown of consonant/vowel digraphs vs diphthongs and practical teaching examples.', isActive: true },
  { id: 'mod-7', moduleNumber: 7, title: 'Long Vowel & Short Vowel', description: 'Mastering long vs short vowel sounds, silent e rules, and vowel teams.', isActive: true },
  { id: 'mod-8', moduleNumber: 8, title: 'Tricky Words', description: 'Effective methods to identify and memorize non-decodable sight words.', isActive: true }
];

export const INITIAL_ADVANCED_TOPICS: AdvancedTopic[] = [
  { id: 'adv-1', topicNumber: 1, title: 'Alternatives', description: 'Alternative spellings for vowel sounds (e.g. ai, ay, a-e).', isActive: true },
  { id: 'adv-2', topicNumber: 2, title: 'Spelling Rules', description: 'Essential +15 spelling rules for reading and writing accuracy.', isActive: true },
  { id: 'adv-3', topicNumber: 3, title: 'Floss Rule', description: 'Rules for doubling f, l, s, z at the end of short vowel single-syllable words.', isActive: true },
  { id: 'adv-4', topicNumber: 4, title: 'Rabbit Rule', description: 'Syllable division and consonant doubling in two-syllable short vowel words.', isActive: true },
  { id: 'adv-5', topicNumber: 5, title: 'Magic e / Silent e Rule', description: 'How silent e makes the preceding vowel say its name.', isActive: true },
  { id: 'adv-6', topicNumber: 6, title: 'One + one + one doubling rule', description: '1+1+1 rule for suffix addition to CVC words.', isActive: true },
  { id: 'adv-7', topicNumber: 7, title: 'CK Rule', description: 'When to use -ck after short vowel sounds.', isActive: true },
  { id: 'adv-8', topicNumber: 8, title: 'Shul Rule', description: 'Rules governing -tial vs -cial, -tion vs -sion endings.', isActive: true },
  { id: 'adv-9', topicNumber: 9, title: 'Soft c / Hard c Rule', description: 'Determining soft c /s/ before e, i, y versus hard c /k/.', isActive: true },
  { id: 'adv-10', topicNumber: 10, title: 'Soft g / Hard g Rule', description: 'Determining soft g /j/ before e, i, y versus hard g /g/.', isActive: true },
  { id: 'adv-11', topicNumber: 11, title: 'W Rule', description: 'Influence of w on following vowels (e.g. wa, wo, wor, squ).', isActive: true },
  { id: 'adv-12', topicNumber: 12, title: 'Y Rule', description: 'Changing y to i when adding suffixes.', isActive: true },
  { id: 'adv-13', topicNumber: 13, title: 'What are Jailed Words?', description: 'Understanding irregular high-frequency sight words.', isActive: true },
  { id: 'adv-14', topicNumber: 14, title: 'Advance Phonics Concept', description: 'Higher-level phonological patterns and orthographic mapping.', isActive: true },
  { id: 'adv-15', topicNumber: 15, title: 'Schwa Sounds', description: 'Identifying unaccented neutral vowel sounds /ə/ in multisyllabic words.', isActive: true },
  { id: 'adv-16', topicNumber: 16, title: 'Rhotic & Non-Rhotic Accent', description: 'Understanding r-controlled vowel pronunciations across dialects.', isActive: true },
  { id: 'adv-17', topicNumber: 17, title: 'Stories of 42 sounds', description: 'Mnemonic storytelling methods to help children memorize letter sounds.', isActive: true },
  { id: 'adv-18', topicNumber: 18, title: 'Strategies for reading & writing', description: 'Practical diagnostic techniques for classroom and home teaching.', isActive: true },
  { id: 'adv-19', topicNumber: 19, title: 'And much more…', description: 'Interactive Q&A sessions and lesson planning templates.', isActive: true }
];

export const INITIAL_TEACHING_METHODS: TeachingMethodItem[] = [
  {
    id: 'method-1',
    methodNumber: 1,
    title: 'SOUND',
    subtitle: 'Auditory Recognition',
    description: 'Learn phonics sounds clearly with correct articulation and phonemic isolation.',
    isActive: true
  },
  {
    id: 'method-2',
    methodNumber: 2,
    title: 'ACTION',
    subtitle: 'Kinesthetic Memory',
    description: 'Use physical gestures and body actions to reinforce sound recall for active learners.',
    isActive: true
  },
  {
    id: 'method-3',
    methodNumber: 3,
    title: 'STORIES & SONGS FOR SOUNDS',
    subtitle: 'Multisensory Engagement',
    description: 'Use captivating stories, rhymes, and songs to make phonics learning engaging and memorable.',
    isActive: true
  }
];

export const INITIAL_TAKEAWAY_MATERIALS: TakeAwayMaterial[] = [
  {
    id: 'mat-1',
    title: 'E-Certificate of Participation / Course Completion',
    category: 'CERTIFICATE',
    quantityHighlight: '1',
    description: 'Official downloadable certificate of completion for parents and educators.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-2',
    title: '100+ Document PDF',
    category: 'PDF',
    quantityHighlight: '100+',
    description: 'Comprehensive PDF repository of lesson plans, worksheets, and teaching guides.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-3',
    title: 'Jolly Phonics Pupil Books (3)',
    category: 'BOOK',
    quantityHighlight: '3',
    description: 'Pupil Books 1, 2, and 3 soft-copy materials for structured child practice.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-4',
    title: 'Jolly Phonics Workbook (7)',
    category: 'WORKBOOK',
    quantityHighlight: '7',
    description: 'Complete set of 7 workbooks covering letter sounds, letter formation, and blending.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-5',
    title: 'Jolly Phonics Activity Books (7)',
    category: 'ACTIVITY',
    quantityHighlight: '7',
    description: 'Set of 7 interactive activity books packed with puzzles, coloring, and sound games.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-6',
    title: 'Finger Phonics Book',
    category: 'BOOK',
    quantityHighlight: '1',
    description: 'Tactile finger tracing guide for early letter formation.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-7',
    title: 'Flash Card & Picture Flash Card PDF',
    category: 'FLASHCARD',
    quantityHighlight: 'Full Set',
    description: 'High-resolution printable letter and picture flashcards for classroom games.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-8',
    title: 'Alternative Document PDF',
    category: 'PDF',
    quantityHighlight: 'Complete',
    description: 'Detailed chart reference for alternative vowel spellings and digraph rules.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-9',
    title: 'Games & Activity PDF',
    category: 'GAME',
    quantityHighlight: '50+',
    description: 'Fun phonics board games, bingo cards, and multisensory learning activities.',
    isPublicPreview: true,
    isActive: true
  },
  {
    id: 'mat-10',
    title: 'Live Recording',
    category: 'RECORDING',
    quantityHighlight: '10 Days',
    description: 'Access to full session live video recordings for revision and self-paced study.',
    isPublicPreview: true,
    isActive: true
  }
];

const LOCAL_DEMOS_KEY = 'vka_phonics_demos';
const LOCAL_ADMISSIONS_KEY = 'vka_phonics_admissions';
const LOCAL_TIMINGS_KEY = 'vka_phonics_timings';
const LOCAL_COURSES_KEY = 'vka_phonics_courses';
const LOCAL_MC_INFO_KEY = 'vka_mc_info';
const LOCAL_MC_MODULES_KEY = 'vka_mc_modules';
const LOCAL_MC_ADVANCED_KEY = 'vka_mc_advanced';
const LOCAL_MC_METHODS_KEY = 'vka_mc_methods';
const LOCAL_MC_MATERIALS_KEY = 'vka_mc_materials';
const LOCAL_MC_REGISTRATIONS_KEY = 'vka_mc_registrations';

// Auto-purge any stale dummy/sample/test records from browser storage
if (typeof window !== 'undefined') {
  try {
    [LOCAL_DEMOS_KEY, LOCAL_ADMISSIONS_KEY, LOCAL_MC_REGISTRATIONS_KEY].forEach((k) => {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          const list = JSON.parse(raw);
          if (Array.isArray(list)) {
            const cleaned = list.filter((item: any) => {
              const name = (item.parentName || item.fullName || item.childName || '').toLowerCase();
              const id = (item.id || '').toLowerCase();
              return (
                !id.startsWith('dummy-') &&
                !id.startsWith('sample-') &&
                !name.includes('dummy') &&
                !name.includes('sample') &&
                !name.includes('test') &&
                !name.includes('priya') &&
                !name.includes('rahul') &&
                !name.includes('aarav')
              );
            });
            localStorage.setItem(k, JSON.stringify(cleaned));
          }
        } catch {
          localStorage.removeItem(k);
        }
      }
    });

    // Reset any cached analytics or resource data from sessionStorage
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith('vka_admin_analytics_cache_') || k === 'vka_admin_resources_cache') {
        sessionStorage.removeItem(k);
      }
    });
  } catch {}
}

export const WHATSAPP_PHONE_NUMBER =
  import.meta.env.MODE === 'demo' || import.meta.env.VITE_DEMO_MODE === 'true'
    ? ''
    : '918220853392';

export const getWhatsAppLink = (message: string) => {
  if (isDemoMode) {
    return 'mailto:demo@example.com?subject=Demo%20inquiry';
  }
  return `https://wa.me/${WHATSAPP_PHONE_NUMBER}?text=${encodeURIComponent(message)}`;
};

export class PhonicsService {
  static async fetchCourses(): Promise<PhonicsCourse[]> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const res = await fetch('/api/courses', { signal: controller.signal });
      clearTimeout(timeoutId);
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const localCourses = this.getCourses();
        const mappedRemote: PhonicsCourse[] = json.data.map((c: any) => {
          const isAdult = c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'MASTERCLASS' || c.code?.includes('MASTERCLASS') || c.code?.includes('ADULT') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR';
          const isAdultGrammar = isAdult && (c.title?.toLowerCase().includes('grammar') || c.code?.includes('GRAMMAR') || c.level === 'ADULT_GRAMMAR');
          const isAdultPhonics = isAdult && !isAdultGrammar;

          const isLevel2 = !isAdult && (c.code === 'PHONICS-L2' || c.code === 'PHON-L2' || (c.level === 'INTERMEDIATE' && !c.code?.includes('GRAMMAR-KIDS')) || c.level === 'LEVEL_2');

          const level: PhonicsLevel = isAdultGrammar
            ? 'ADULT_GRAMMAR'
            : isAdultPhonics
            ? 'ADULT_PHONICS'
            : isLevel2
            ? 'LEVEL_2'
            : (c.code?.includes('GRAMMAR') || c.title?.toLowerCase().includes('grammar') || c.level === 'GRAMMAR')
            ? 'GRAMMAR'
            : (c.level === 'TAMIL_PHONICS' || c.code?.includes('TAMIL') || c.title?.toLowerCase().includes('tamil'))
            ? 'TAMIL_PHONICS'
            : 'LEVEL_1';

          // Preserve title directly, only defaulting if empty
          const title = c.title || (level === 'LEVEL_1' ? 'Basic Phonics' : level === 'LEVEL_2' ? 'Advanced Phonics' : level === 'GRAMMAR' ? 'Advanced Grammar' : level === 'TAMIL_PHONICS' ? 'Tamil Phonics for Kids' : 'Phonics Course');
          const subtitle = c.subtitle || c.description || (isAdult ? 'Adult Phonics & Pedagogy Training' : 'Structured phonics learning program');
          const topics = Array.isArray(c.topics) && c.topics.length > 0 
            ? c.topics 
            : typeof c.topics === 'string' && c.topics.trim() 
              ? c.topics.split(',').map((t: string) => t.trim()).filter(Boolean) 
              : (level === 'GRAMMAR' ? [
                  'Noun', 'Pronoun', 'Adjective', 'Verbs', 'Prepositions', 'Articles', 'Adverbs', 'Punctuations', 'Basic Sentence Structure', 'Tenses', 'Vocabulary Expansion', 'Writing Skills and much more'
                ] : [
                  'Learning 42 letter sounds', 'Blending (Reading)', 'Identifying sounds in words', 'Tricky Words'
                ]);

          const rawFeeNum = typeof c.feeAmount === 'number' && c.feeAmount > 0
            ? c.feeAmount
            : typeof c.fee === 'number' && c.fee > 0
            ? c.fee
            : Number(String(c.fee || '').replace(/[^0-9]/g, '')) || (isAdult ? 5500 : (level === 'TAMIL_PHONICS' ? 4000 : 1000));

          const feeStr = (c.fee && typeof c.fee === 'string' && c.fee.includes('₹'))
            ? c.fee
            : (isAdult ? `₹${rawFeeNum.toLocaleString('en-IN')} INR` : `From ₹${rawFeeNum.toLocaleString('en-IN')} / mo`);

          return {
            id: c.id,
            code: c.code,
            level,
            title,
            subtitle,
            targetAge: c.targetAge || (isAdult ? 'Adults (Parents, Teachers & Tutors)' : (level === 'GRAMMAR' ? '6 to 17 years' : '4.5 – 6 years')),
            whoCanLearn: Array.isArray(c.whoCanLearn) && c.whoCanLearn.length > 0
              ? c.whoCanLearn
              : isAdult
                ? [
                    'Parents desiring to guide their child’s early reading & spelling journey at home',
                    'School educators seeking structured phonics strategies for classroom teaching',
                    'Home tutors & aspiring phonics teachers looking to launch coaching sessions'
                  ]
                : [
                    c.targetAge ? `Target age: ${c.targetAge}` : 'Child learning to read.',
                    'Personalized attention tailored to student reading level.'
                  ],
            duration: c.duration || (isAdult ? (isAdultGrammar ? '8 Days' : '10 Days') : (level === 'GRAMMAR' ? '8 to 10 months' : '6 to 7 months')),
            weeklySchedule: c.weeklySchedule || (isAdult ? (isAdultGrammar ? 'Daily 7:00 PM – 8:30 PM IST' : 'Daily 7:00 PM – 8:00 PM IST') : '2 days a week'),
            sessionDuration: c.sessionDuration || (isAdult ? (isAdultGrammar ? '1 hour 30 mins session' : '1 hour session') : '1 hour session'),
            fee: feeStr,
            feeAmount: rawFeeNum,
            platform: 'Zoom',
            classFormat: c.classFormat === 'One-to-one session' ? 'Zoom (1-on-1 & Group)' : (c.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)')),
            topics,
            features: Array.isArray(c.features) && c.features.length > 0 ? c.features : [
              'Live Interactive Training',
              'All Materials Included',
              'Certificate Provided'
            ],
            audience: isAdult ? 'ADULTS' : 'KIDS'
          };
        });

        // Merge remote courses with local courses, preserving any local edits made by admin
        const matchedLocalIds = new Set<string>();
        const finalMerged: PhonicsCourse[] = mappedRemote.map(remoteCourse => {
          const matchedLocal = localCourses.find(lc => 
            lc.id === remoteCourse.id ||
            ((remoteCourse as any).code && (remoteCourse as any).code === (lc as any).code) ||
            (lc.id === 'phonics-level-1' && (remoteCourse.id === 'course-level-1' || (remoteCourse as any).code === 'PHONICS-L1')) ||
            (lc.id === 'course-level-1' && (remoteCourse.id === 'phonics-level-1' || (remoteCourse as any).code === 'PHONICS-L1')) ||
            (lc.id === 'phonics-level-2' && (remoteCourse.id === 'course-level-2' || (remoteCourse as any).code === 'PHONICS-L2')) ||
            (lc.id === 'course-level-2' && (remoteCourse.id === 'phonics-level-2' || (remoteCourse as any).code === 'PHONICS-L2')) ||
            (lc.id === 'course-grammar-kids' && (remoteCourse as any).code === 'GRAMMAR-KIDS') ||
            (lc.id === 'course-adult-phonics' && ((remoteCourse as any).code === 'MASTERCLASS-01' || (remoteCourse as any).code === 'PHON-MC')) ||
            ((lc as any).code === 'MASTERCLASS-01' && (remoteCourse.id === 'course-adult-phonics' || (remoteCourse as any).code === 'PHON-MC')) ||
            (lc.id === 'course-adult-grammar' && ((remoteCourse as any).code === 'GRAMMAR-ADULTS' || (remoteCourse as any).code === 'GRAM-ADULT')) ||
            ((lc as any).code === 'GRAMMAR-ADULTS' && (remoteCourse.id === 'course-adult-grammar' || (remoteCourse as any).code === 'GRAM-ADULT')) ||
                        lc.title.trim().toLowerCase() === remoteCourse.title.trim().toLowerCase()
          );

          if (matchedLocal) {
            matchedLocalIds.add(matchedLocal.id);
            const localUpdatedAt = Number((matchedLocal as any)._updatedAt) || 0;
            // Remote courses from server take precedence unless local was edited in the last 10 seconds
            if (localUpdatedAt && (Date.now() - localUpdatedAt < 10000)) {
              return {
                ...remoteCourse,
                ...matchedLocal,
                id: remoteCourse.id || matchedLocal.id,
              };
            }
          }

          // Sync masterclass cached info with authoritative remote course fee
          const isBaselinePhonics = remoteCourse.id === 'course-adult-phonics' || (remoteCourse as any).code === 'MASTERCLASS-01' || (remoteCourse as any).code === 'PHON-MC';
          const isBaselineGrammar = remoteCourse.id === 'course-adult-grammar' || (remoteCourse as any).code === 'GRAMMAR-ADULTS' || (remoteCourse as any).code === 'GRAM-ADULT';

          if (isBaselinePhonics) {
            const mc = this.getMasterclassInfo();
            if (remoteCourse.feeAmount && mc.totalFee !== remoteCourse.feeAmount) {
              mc.totalFee = remoteCourse.feeAmount;
              mc.title = remoteCourse.title || mc.title;
              this.updateMasterclassInfo(mc);
            }
          } else if (isBaselineGrammar) {
            const g = this.getGrammarAdultsInfo();
            if (remoteCourse.feeAmount && g.totalFee !== remoteCourse.feeAmount) {
              g.totalFee = remoteCourse.feeAmount;
              g.title = remoteCourse.title || g.title;
              this.updateGrammarAdultsInfo(g);
            }
          }

          return remoteCourse;
        });

        // Add any local courses not found in remote and not already matched
        const existingRemoteIds = new Set(finalMerged.map(c => c.id));
        const existingRemoteTitles = new Set(finalMerged.map(c => c.title.trim().toLowerCase()));

        for (const lc of localCourses) {
          const t = lc.title.trim().toLowerCase();
          if (
            !matchedLocalIds.has(lc.id) &&
            !existingRemoteIds.has(lc.id) &&
            !existingRemoteTitles.has(t)
          ) {
            finalMerged.push(lc);
            existingRemoteIds.add(lc.id);
            existingRemoteTitles.add(t);
          }
        }

        // Final deduplication safety pass
        const seenFinalIds = new Set<string>();
        const seenFinalTitles = new Set<string>();
        const deduplicatedMerged: PhonicsCourse[] = [];
        for (const c of finalMerged) {
          const t = c.title.trim().toLowerCase();
          if (seenFinalIds.has(c.id) || (t && seenFinalTitles.has(t))) continue;
          seenFinalIds.add(c.id);
          if (t) seenFinalTitles.add(t);
          deduplicatedMerged.push(c);
        }

        localStorage.setItem(LOCAL_COURSES_KEY, JSON.stringify(deduplicatedMerged));
        return deduplicatedMerged;
      }
    } catch {
      // Fast fallback to instant cached courses
    }
    return this.getCourses();
  }

  static getCourses(): PhonicsCourse[] {
    const data = localStorage.getItem(LOCAL_COURSES_KEY);
    if (!data) {
      localStorage.setItem(LOCAL_COURSES_KEY, JSON.stringify(INITIAL_COURSES));
      return INITIAL_COURSES;
    }
    try {
      let parsed: PhonicsCourse[] = JSON.parse(data);

      // Clean any existing duplicates by ID or Title in stored data
      const seenStoredIds = new Set<string>();
      const seenStoredTitles = new Set<string>();
      let cleanParsed: PhonicsCourse[] = [];
      let hadDuplicates = false;
      for (const c of parsed) {
        const t = c.title?.trim().toLowerCase() || '';
        if (seenStoredIds.has(c.id) || (t && seenStoredTitles.has(t))) {
          hadDuplicates = true;
          continue;
        }
        seenStoredIds.add(c.id);
        if (t) seenStoredTitles.add(t);
        cleanParsed.push(c);
      }
      parsed = cleanParsed;

      // Ensure adult and tamil phonics courses are always included in the courses list
      const adultPhonics = INITIAL_COURSES.find(c => c.id === 'course-adult-phonics')!;
      const adultGrammar = INITIAL_COURSES.find(c => c.id === 'course-adult-grammar')!;
      const tamilPhonics = INITIAL_COURSES.find(c => c.id === 'course-tamil-phonics-kids')!;

      const hasAdultPhonics = parsed.some(c => 
        c.id === 'course-adult-phonics' || 
        (c as any).code === 'MASTERCLASS-01'
      );
      const hasAdultGrammar = parsed.some(c => 
        c.id === 'course-adult-grammar' || 
        (c as any).code === 'GRAMMAR-ADULTS'
      );
      const hasTamilPhonics = parsed.some(c => 
        c.id === 'course-tamil-phonics-kids' || 
        c.level === 'TAMIL_PHONICS' ||
        c.title.toLowerCase().includes('tamil')
      );

      let updated = hadDuplicates;
      if (!hasTamilPhonics && tamilPhonics) {
        parsed.push(tamilPhonics);
        updated = true;
      }
      if (!hasAdultPhonics && adultPhonics) {
        parsed.push(adultPhonics);
        updated = true;
      }
      if (!hasAdultGrammar && adultGrammar) {
        parsed.push(adultGrammar);
        updated = true;
      }

      parsed = parsed.map(c => {
        const isAdult = c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR';
        return {
          ...c,
          audience: isAdult ? 'ADULTS' : 'KIDS',
          classFormat: c.classFormat === 'One-to-one session' ? 'Zoom (1-on-1 & Group)' : (c.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)'))
        };
      });

      if (updated) {
        localStorage.setItem(LOCAL_COURSES_KEY, JSON.stringify(parsed));
      }
      return parsed;
    } catch {
      return INITIAL_COURSES;
    }
  }

  static updateCourse(course: PhonicsCourse): void {
    const courses = this.getCourses();
    const courseWithMeta = { ...course, _updatedAt: Date.now() };
    const courseCode = ((course as any).code || '').trim().toUpperCase();

    const index = courses.findIndex(c => {
      const cCode = ((c as any).code || '').trim().toUpperCase();
      if (c.id === course.id) return true;
      if (courseCode && cCode && cCode === courseCode) return true;
      if (c.id === 'phonics-level-1' && (course.id === 'course-level-1' || courseCode === 'PHONICS-L1')) return true;
      if (c.id === 'course-level-1' && (course.id === 'phonics-level-1' || courseCode === 'PHONICS-L1')) return true;
      if (c.id === 'phonics-level-2' && (course.id === 'course-level-2' || courseCode === 'PHONICS-L2')) return true;
      if (c.id === 'course-level-2' && (course.id === 'phonics-level-2' || courseCode === 'PHONICS-L2')) return true;
      if (c.id === 'course-grammar-kids' && courseCode === 'GRAMMAR-KIDS') return true;
      if (c.id === 'course-adult-phonics' && (courseCode === 'MASTERCLASS-01' || courseCode === 'PHON-MC')) return true;
      if (cCode === 'MASTERCLASS-01' && (course.id === 'course-adult-phonics' || courseCode === 'PHON-MC')) return true;
      if (c.id === 'course-adult-grammar' && (courseCode === 'GRAMMAR-ADULTS' || courseCode === 'GRAM-ADULT')) return true;
      if (cCode === 'GRAMMAR-ADULTS' && (course.id === 'course-adult-grammar' || courseCode === 'GRAM-ADULT')) return true;
      if (c.title && course.title && c.title.trim().toLowerCase() === course.title.trim().toLowerCase()) return true;
      return false;
    });

    if (index !== -1) {
      courses[index] = { ...courses[index], ...courseWithMeta };
    } else {
      courses.push(courseWithMeta);
    }
    localStorage.setItem(LOCAL_COURSES_KEY, JSON.stringify(courses));

    // Also sync Masterclass info IF AND ONLY IF the baseline masterclass/grammar course is edited
    const isBaselinePhonics = course.id === 'course-adult-phonics' || courseCode === 'MASTERCLASS-01' || courseCode === 'PHON-MC';
    const isBaselineGrammar = course.id === 'course-adult-grammar' || courseCode === 'GRAMMAR-ADULTS' || courseCode === 'GRAM-ADULT';

    if (isBaselinePhonics) {
      const mc = this.getMasterclassInfo();
      mc.title = course.title;
      mc.duration = course.duration || mc.duration;
      mc.totalFee = course.feeAmount || mc.totalFee;
      mc.sessionDuration = course.sessionDuration || mc.sessionDuration;
      mc.timing = course.weeklySchedule || mc.timing;
      this.updateMasterclassInfo(mc);
    } else if (isBaselineGrammar) {
      const g = this.getGrammarAdultsInfo();
      g.title = course.title;
      g.duration = course.duration || g.duration;
      g.totalFee = course.feeAmount || g.totalFee;
      g.sessionDuration = course.sessionDuration || g.sessionDuration;
      g.timing = course.weeklySchedule || g.timing;
      this.updateGrammarAdultsInfo(g);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('vka_courses_updated', { detail: courseWithMeta }));
      window.dispatchEvent(new CustomEvent('vka_masterclass_updated', { detail: courseWithMeta }));
    }
  }

  static deleteCourse(courseId: string): void {
    const courses = this.getCourses().filter(c => 
      c.id !== courseId && 
      (c as any).code !== courseId && 
      c.title.trim().toLowerCase() !== courseId.trim().toLowerCase()
    );
    localStorage.setItem(LOCAL_COURSES_KEY, JSON.stringify(courses));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('vka_courses_updated', { detail: { id: courseId, deleted: true } }));
    }
  }

  static getTimings(): ClassTimingSlot[] {
    const data = localStorage.getItem(LOCAL_TIMINGS_KEY);
    return data ? JSON.parse(data) : INITIAL_TIMINGS;
  }

  static toggleTimingAvailability(id: string): void {
    const timings = this.getTimings();
    const slot = timings.find(t => t.id === id);
    if (slot) {
      slot.isAvailable = !slot.isAvailable;
      localStorage.setItem(LOCAL_TIMINGS_KEY, JSON.stringify(timings));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('vka_timings_updated'));
      }
    }
  }

  static setTimingAvailability(id: string, isAvailable: boolean): void {
    const timings = this.getTimings();
    const slot = timings.find(t => t.id === id);
    if (slot) {
      slot.isAvailable = isAvailable;
      localStorage.setItem(LOCAL_TIMINGS_KEY, JSON.stringify(timings));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('vka_timings_updated'));
      }
    }
  }

  // Token helper
  private static getAuthHeaders(): Record<string, string> {
    const token = getMemoryToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  }

  // --- ASYNC BACKEND API METHODS ---

  static async fetchDemoRequests(): Promise<DemoRequest[]> {
    try {
      const res = await fetch('/api/phonics/demo-requests', {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          localStorage.setItem(LOCAL_DEMOS_KEY, JSON.stringify(json.data));
          return json.data;
        }
      }
    } catch {
      console.warn('Failed to fetch demo requests from API, falling back to cache');
    }
    return this.getDemoRequests();
  }

  static async fetchAdmissionRequests(): Promise<AdmissionRequest[]> {
    try {
      const res = await fetch('/api/phonics/admission-requests', {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          localStorage.setItem(LOCAL_ADMISSIONS_KEY, JSON.stringify(json.data));
          return json.data;
        }
      }
    } catch {
      console.warn('Failed to fetch admission requests from API, falling back to cache');
    }
    return this.getAdmissionRequests();
  }

  static async fetchMasterclassRegistrations(): Promise<MasterclassRegistration[]> {
    try {
      const res = await fetch('/api/phonics-masterclass/registrations', {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          localStorage.setItem(LOCAL_MC_REGISTRATIONS_KEY, JSON.stringify(json.data));
          return json.data;
        }
      }
    } catch {
      console.warn('Failed to fetch masterclass registrations from API, falling back to cache');
    }
    return this.getMasterclassRegistrations();
  }

  static async fetchDashboardSummary() {
    try {
      const res = await fetch('/api/dashboard/summary', {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) return json.data;
      }
    } catch {
      console.warn('Failed to fetch dashboard summary');
    }
    return null;
  }

  static async refreshAllData(): Promise<void> {
    await Promise.allSettled([
      this.fetchDemoRequests(),
      this.fetchAdmissionRequests(),
      this.fetchMasterclassRegistrations(),
      this.fetchCourses()
    ]);
  }

  // --- SYNC GETTERS (FAST CACHE RETURN) ---

  static getDemoRequests(): DemoRequest[] {
    const data = localStorage.getItem(LOCAL_DEMOS_KEY);
    if (!data) return [];
    try {
      const parsed: DemoRequest[] = JSON.parse(data);
      return parsed.filter(d => {
        const name = (d.parentName || d.childName || '').toLowerCase();
        const id = (d.id || '').toLowerCase();
        return !id.startsWith('dummy-') && !id.startsWith('sample-') && !name.includes('dummy') && !name.includes('sample') && !name.includes('test');
      });
    } catch {
      return [];
    }
  }

  static addDemoRequest(req: Omit<DemoRequest, 'id' | 'status' | 'createdAt'>): DemoRequest {
    const demos = this.getDemoRequests();
    const newDemo: DemoRequest = {
      ...req,
      id: 'demo-' + Date.now(),
      status: 'NEW',
      createdAt: new Date().toISOString()
    };
    demos.unshift(newDemo);
    localStorage.setItem(LOCAL_DEMOS_KEY, JSON.stringify(demos));

    fetch('/api/phonics/demo-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req)
    }).then(res => res.json()).then(resData => {
      if (resData.success && resData.data) {
        const updatedDemos = this.getDemoRequests().map(d => d.id === newDemo.id ? resData.data : d);
        localStorage.setItem(LOCAL_DEMOS_KEY, JSON.stringify(updatedDemos));
      }
    }).catch(err => console.error('Error posting demo to API:', err));

    return newDemo;
  }

  static updateDemoStatus(id: string, status: ApplicationStatus, notes?: string): void {
    const demos = this.getDemoRequests();
    const item = demos.find(d => d.id === id);
    if (item) {
      item.status = status;
      if (notes !== undefined) item.notes = notes;
      localStorage.setItem(LOCAL_DEMOS_KEY, JSON.stringify(demos));
    }

    fetch(`/api/phonics/demo-requests/${id}`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ status, notes })
    }).catch(err => console.error('Error updating demo status on server:', err));
  }

  static async deleteDemoRequest(id: string): Promise<void> {
    const demos = this.getDemoRequests().filter(d => d.id !== id);
    localStorage.setItem(LOCAL_DEMOS_KEY, JSON.stringify(demos));
    try {
      await fetch(`/api/phonics/demo-requests/${id}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders()
      });
    } catch (err) {
      console.error('Error deleting demo request on server:', err);
    }
  }

  static getAdmissionRequests(): AdmissionRequest[] {
    const data = localStorage.getItem(LOCAL_ADMISSIONS_KEY);
    if (!data) return [];
    try {
      const parsed: AdmissionRequest[] = JSON.parse(data);
      return parsed.filter(a => {
        const name = (a.parentName || a.childName || '').toLowerCase();
        const id = (a.id || '').toLowerCase();
        return !id.startsWith('dummy-') && !id.startsWith('sample-') && !name.includes('dummy') && !name.includes('sample') && !name.includes('test');
      });
    } catch {
      return [];
    }
  }

  static addAdmissionRequest(req: Omit<AdmissionRequest, 'id' | 'status' | 'createdAt'>): AdmissionRequest {
    const admissions = this.getAdmissionRequests();
    const newAdmission: AdmissionRequest = {
      ...req,
      id: 'adm-' + Date.now(),
      status: 'NEW',
      createdAt: new Date().toISOString()
    };
    admissions.unshift(newAdmission);
    localStorage.setItem(LOCAL_ADMISSIONS_KEY, JSON.stringify(admissions));

    fetch('/api/phonics/admission-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req)
    }).then(res => res.json()).then(resData => {
      if (resData.success && resData.data) {
        const updatedAdmissions = this.getAdmissionRequests().map(a => a.id === newAdmission.id ? resData.data : a);
        localStorage.setItem(LOCAL_ADMISSIONS_KEY, JSON.stringify(updatedAdmissions));
      }
    }).catch(err => console.error('Error posting admission to API:', err));

    return newAdmission;
  }

  static updateAdmissionStatus(id: string, status: ApplicationStatus, notes?: string): void {
    const admissions = this.getAdmissionRequests();
    const item = admissions.find(a => a.id === id);
    if (item) {
      item.status = status;
      if (notes !== undefined) item.notes = notes;
      localStorage.setItem(LOCAL_ADMISSIONS_KEY, JSON.stringify(admissions));
    }

    fetch(`/api/phonics/admission-requests/${id}`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ status, notes })
    }).catch(err => console.error('Error updating admission status on server:', err));
  }

  static async deleteAdmissionRequest(id: string): Promise<void> {
    const admissions = this.getAdmissionRequests().filter(a => a.id !== id);
    localStorage.setItem(LOCAL_ADMISSIONS_KEY, JSON.stringify(admissions));
    try {
      await fetch(`/api/phonics/admission-requests/${id}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders()
      });
    } catch (err) {
      console.error('Error deleting admission request on server:', err);
    }
  }

  // --- MASTERCLASS METHODS ---
  static getMasterclassInfo(): MasterclassInfo {
    const data = localStorage.getItem(LOCAL_MC_INFO_KEY) || localStorage.getItem('vka_masterclass_info');
    if (!data) return INITIAL_MASTERCLASS_INFO;
    try {
      const parsed: MasterclassInfo = JSON.parse(data);
      let updated = false;
      if (parsed.duration === '6 Days') {
        parsed.duration = '10 Days';
        updated = true;
      }
      if (parsed.sessionDuration === '1 hour 20 mins session' || parsed.sessionDuration === '1 hour 20 mins') {
        parsed.sessionDuration = '1 hour session';
        updated = true;
      }
      if (parsed.timing?.includes('8:30')) {
        parsed.timing = '7:00 PM – 8:00 PM IST';
        updated = true;
      }
      if (updated) {
        this.updateMasterclassInfo(parsed);
      }
      return parsed;
    } catch {
      return INITIAL_MASTERCLASS_INFO;
    }
  }

  static updateMasterclassInfo(info: MasterclassInfo): void {
    localStorage.setItem(LOCAL_MC_INFO_KEY, JSON.stringify(info));
    localStorage.setItem('vka_masterclass_info', JSON.stringify(info));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('vka_masterclass_updated', { detail: info }));
      window.dispatchEvent(new CustomEvent('vka_courses_updated', { detail: info }));
    }
  }

  static getGrammarAdultsInfo(): MasterclassInfo {
    const data = localStorage.getItem('viji_grammar_adults_info') || localStorage.getItem('vka_grammar_adults_info');
    return data ? JSON.parse(data) : INITIAL_GRAMMAR_ADULTS_INFO;
  }

  static updateGrammarAdultsInfo(info: MasterclassInfo): void {
    localStorage.setItem('viji_grammar_adults_info', JSON.stringify(info));
    localStorage.setItem('vka_grammar_adults_info', JSON.stringify(info));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('vka_masterclass_updated', { detail: info }));
      window.dispatchEvent(new CustomEvent('vka_courses_updated', { detail: info }));
    }
  }

  static getMasterclassModules(): MasterclassModule[] {
    const data = localStorage.getItem(LOCAL_MC_MODULES_KEY);
    return data ? JSON.parse(data) : INITIAL_MASTERCLASS_MODULES;
  }

  static saveMasterclassModules(modules: MasterclassModule[]): void {
    localStorage.setItem(LOCAL_MC_MODULES_KEY, JSON.stringify(modules));
  }

  static getAdvancedTopics(): AdvancedTopic[] {
    const data = localStorage.getItem(LOCAL_MC_ADVANCED_KEY);
    return data ? JSON.parse(data) : INITIAL_ADVANCED_TOPICS;
  }

  static saveAdvancedTopics(topics: AdvancedTopic[]): void {
    localStorage.setItem(LOCAL_MC_ADVANCED_KEY, JSON.stringify(topics));
  }

  static getTeachingMethods(): TeachingMethodItem[] {
    const data = localStorage.getItem(LOCAL_MC_METHODS_KEY);
    return data ? JSON.parse(data) : INITIAL_TEACHING_METHODS;
  }

  static saveTeachingMethods(methods: TeachingMethodItem[]): void {
    localStorage.setItem(LOCAL_MC_METHODS_KEY, JSON.stringify(methods));
  }

  static getTakeawayMaterials(): TakeAwayMaterial[] {
    const data = localStorage.getItem(LOCAL_MC_MATERIALS_KEY);
    return data ? JSON.parse(data) : INITIAL_TAKEAWAY_MATERIALS;
  }

  static saveTakeawayMaterials(materials: TakeAwayMaterial[]): void {
    localStorage.setItem(LOCAL_MC_MATERIALS_KEY, JSON.stringify(materials));
  }

  static getMasterclassRegistrations(): MasterclassRegistration[] {
    const data = localStorage.getItem(LOCAL_MC_REGISTRATIONS_KEY);
    if (!data) return [];
    try {
      const parsed: MasterclassRegistration[] = JSON.parse(data);
      return parsed.filter(m => {
        const name = (m.fullName || '').toLowerCase();
        const id = (m.id || '').toLowerCase();
        return !id.startsWith('dummy-') && !id.startsWith('sample-') && !name.includes('dummy') && !name.includes('sample') && !name.includes('test');
      });
    } catch {
      return [];
    }
  }

  static addMasterclassRegistration(req: Omit<MasterclassRegistration, 'id' | 'status' | 'createdAt'>): MasterclassRegistration {
    const regs = this.getMasterclassRegistrations();
    const newReg: MasterclassRegistration = {
      ...req,
      id: 'mc-reg-' + Date.now(),
      status: 'NEW',
      createdAt: new Date().toISOString()
    };
    regs.unshift(newReg);
    localStorage.setItem(LOCAL_MC_REGISTRATIONS_KEY, JSON.stringify(regs));

    fetch('/api/phonics-masterclass/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req)
    }).then(res => res.json()).then(resData => {
      if (resData.success && resData.data) {
        const updatedRegs = this.getMasterclassRegistrations().map(r => r.id === newReg.id ? resData.data : r);
        localStorage.setItem(LOCAL_MC_REGISTRATIONS_KEY, JSON.stringify(updatedRegs));
      }
    }).catch(err => console.error('Error posting masterclass registration to API:', err));

    return newReg;
  }

  static updateMasterclassRegistrationStatus(id: string, status: MasterclassRegistrationStatus, notes?: string): void {
    const regs = this.getMasterclassRegistrations();
    const item = regs.find(r => r.id === id);
    if (item) {
      item.status = status;
      if (notes !== undefined) item.notes = notes;
      localStorage.setItem(LOCAL_MC_REGISTRATIONS_KEY, JSON.stringify(regs));
    }

    fetch(`/api/phonics-masterclass/registrations/${id}`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ status, notes })
    }).catch(err => console.error('Error updating masterclass registration on server:', err));
  }

  static async deleteMasterclassRegistration(id: string): Promise<void> {
    const regs = this.getMasterclassRegistrations().filter(r => r.id !== id);
    localStorage.setItem(LOCAL_MC_REGISTRATIONS_KEY, JSON.stringify(regs));
    try {
      await fetch(`/api/phonics-masterclass/registrations/${id}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders()
      });
    } catch (err) {
      console.error('Error deleting masterclass registration on server:', err);
    }
  }



  // Deprecated wipe method: preserved for signature compatibility but made non-destructive
  static clearAllRequestsData(): void {
    // Intentionally no-op to prevent accidental deletion of production leads
    console.info('clearAllRequestsData called: preserved to prevent data loss');
  }
}
