import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  CheckCircle2, Clock, 
  ChevronDown, ChevronUp, MessageSquare, 
  ArrowRight, PlayCircle, HelpCircle
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import type { PhonicsCourse, PhonicsLevel, ClassTimingSlot } from '../../types/phonics.types';
import { PhonicsService, getWhatsAppLink } from '../../services/phonicsService';
import { CourseDetailsModal, FreeDemoModal, AdmissionModal } from '../components/PhonicsModals';

export const PhonicsPage: React.FC = () => {
  const [courses, setCourses] = useState<PhonicsCourse[]>(() => PhonicsService.getCourses());
  const [timings, setTimings] = useState<ClassTimingSlot[]>(() => PhonicsService.getTimings());

  // Modals state
  const [selectedCourseForDetails, setSelectedCourseForDetails] = useState<PhonicsCourse | null>(null);
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [demoLevel, setDemoLevel] = useState<PhonicsLevel>('LEVEL_1');
  const [isAdmissionModalOpen, setIsAdmissionModalOpen] = useState(false);
  const [admissionLevel, setAdmissionLevel] = useState<PhonicsLevel>('LEVEL_1');

  // Accordion FAQ state
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    const refresh = () => {
      PhonicsService.fetchCourses().then(data => setCourses(data));
      setTimings(PhonicsService.getTimings());
    };
    refresh();

    window.addEventListener('vka_courses_updated', refresh);
    window.addEventListener('vka_timings_updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('vka_courses_updated', refresh);
      window.removeEventListener('vka_timings_updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const fallbackLevel1 = PhonicsService.getCourses()[0];
  const fallbackLevel2 = PhonicsService.getCourses()[1];
  const fallbackGrammar = PhonicsService.getCourses().find(c => c.level === 'GRAMMAR') || PhonicsService.getCourses()[2];
  const fallbackTamil = PhonicsService.getCourses().find(c => c.level === 'TAMIL_PHONICS') || PhonicsService.getCourses()[3];

  const level1Raw = courses.find(c => c.level === 'LEVEL_1') || fallbackLevel1;
  const level2Raw = courses.find(c => c.level === 'LEVEL_2') || fallbackLevel2;
  const grammarCourseRaw = courses.find(c => c.level === 'GRAMMAR') || fallbackGrammar;
  const tamilCourseRaw = courses.find(c => c.level === 'TAMIL_PHONICS') || fallbackTamil;

  const level1: PhonicsCourse = {
    ...level1Raw,
    title: 'Basic Phonics',
    subtitle: level1Raw.subtitle || '42 Letter Sounds & Foundation Reading'
  };

  const level2: PhonicsCourse = {
    ...level2Raw,
    title: 'Advanced Phonics',
    subtitle: (level2Raw.subtitle && !level2Raw.subtitle.includes('Fluency')) ? level2Raw.subtitle : 'Alternative Sounds & Spelling Rules'
  };

  const grammarCourse: PhonicsCourse = {
    ...grammarCourseRaw,
    title: 'Advanced Grammar',
    subtitle: (grammarCourseRaw.subtitle && !grammarCourseRaw.subtitle.includes('Fluency')) ? grammarCourseRaw.subtitle : 'English Grammar, Vocabulary & Writing Mastery',
    targetAge: grammarCourseRaw.targetAge && grammarCourseRaw.targetAge !== 'Above 6 years' ? grammarCourseRaw.targetAge : '6 to 17 years',
    duration: grammarCourseRaw.duration && grammarCourseRaw.duration !== '5 to 6 months' ? grammarCourseRaw.duration : '8 to 10 months',
    topics: (grammarCourseRaw.topics && grammarCourseRaw.topics.length > 4) ? grammarCourseRaw.topics : fallbackGrammar.topics
  };

  const tamilCourse: PhonicsCourse = {
    ...tamilCourseRaw,
    title: 'Tamil Phonics for Kids',
    subtitle: 'Tamil Phonics Online Class (உயிர், மெய், உயிர்மெய் எழுத்துகள்)',
    targetAge: 'Kids (2 to 6+ yrs)',
    duration: '6 to 8 months',
    weeklySchedule: 'Weekly 2 classes',
    sessionDuration: '1 hour session',
    fee: '₹4,000 INR per month (8 sessions)',
    classFormat: 'One to one session',
    topics: [
      '1. உயிர்எழுத்துகள்',
      '2. மெய்எழுத்துகள்',
      '3. உயிர்மெய் எழுத்துகள்',
      '4. Letter and sound recognition',
      '5. Word reading and writing',
      '6. Revision and assessment'
    ]
  };

  const openDemoModalFor = (level: PhonicsLevel) => {
    setDemoLevel(level);
    setIsDemoModalOpen(true);
  };

  const openAdmissionModalFor = (level: PhonicsLevel) => {
    setAdmissionLevel(level);
    setIsAdmissionModalOpen(true);
  };

  const openRegistrationModalFor = openAdmissionModalFor;

  // Additional dynamically created kids courses from Admin Panel
  const standardKidsIds = new Set(['phonics-level-1', 'phonics-level-2', 'course-grammar-kids', 'course-tamil-phonics-kids']);

  const additionalKidsCourses = courses.filter(
    (c) =>
      c.audience !== 'ADULTS' &&
      !standardKidsIds.has(c.id) &&
      c.title !== 'Basic Phonics' &&
      c.title !== 'Advanced Phonics' &&
      c.title !== 'Advanced Grammar' &&
      c.title !== 'Tamil Phonics for Kids'
  );

  const scrollToCourses = () => {
    const el = document.getElementById('phonics-courses');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const faqs = [
    {
      q: 'What age group is Level 1 suitable for?',
      a: 'Level 1 (Basic Phonics) is designed for children aged 4.5 to 6 years who are starting their reading journey or struggling with basic word recognition.'
    },
    {
      q: 'What is included in Level 1?',
      a: 'Level 1 covers all 42 letter sounds, blending for reading, segmenting for spelling, tricky words, long and short vowel sounds, and storybook reading practice.'
    },
    {
      q: 'What age group is Level 2 suitable for?',
      a: 'Level 2 (Advanced Phonics) is suitable for children above 6 years who have already mastered basic letter sounds and want to advance their spelling and reading fluency.'
    },
    {
      q: 'Can my child join Level 2 directly?',
      a: 'Yes, if your child has already completed basic phonics or is familiar with all 42 letter sounds, they can enroll directly in Level 2 following a quick assessment during our free demo.'
    },
    {
      q: 'How many classes are conducted per week?',
      a: 'Classes are conducted 2 days a week to allow sufficient practice time between sessions without overwhelming the child.'
    },
    {
      q: 'How long is each session?',
      a: 'Each session is 1 hour long, structured with interactive exercises, stories, and phonics games.'
    },
    {
      q: 'Are classes one-to-one?',
      a: 'Yes, all sessions are 100% one-to-one personalized classes to ensure maximum individual attention and step-by-step guidance.'
    },
    {
      q: 'Which platform is used?',
      a: 'All online live classes are conducted over Zoom with screen sharing, digital whiteboard, and interactive phonics cards.'
    },
    {
      q: 'How much does the course cost?',
      a: 'Monthly fees start from ₹1,000 / mo for 1:5 Group Sessions, ₹1,500 / mo for 1:3 Small Groups, and ₹4,500 / mo for personalized One-to-One sessions.'
    },
    {
      q: 'Can I customize daytime timings?',
      a: 'Yes! For daytime slots outside the standard evening schedule, simply WhatsApp us to customize a time that fits your routine.'
    },
    {
      q: 'Is a free demo available?',
      a: 'Yes, a free live 1-on-1 demo session is available after confirming your regular preferred class schedule.'
    },
    {
      q: 'How can I apply for admission?',
      a: 'You can apply directly by clicking the "Admission Form" button on our page or by reaching out to us via WhatsApp.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-20">
      
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-brand-navy text-white pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="absolute inset-0 z-0 opacity-20 mix-blend-overlay">
          <img src="/images/phonics-kids-bg.webp" alt="Phonics Kids background" className="w-full h-full object-cover" loading="eager" decoding="async" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-5 sm:space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-brand-yellow font-bold text-xs sm:text-sm">
                <span>Interactive 1-on-1 Online Phonics Learning</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
                Phonics for <span className="text-brand-yellow">Kids</span>
              </h1>

              <p className="text-lg sm:text-2xl font-bold text-slate-200 leading-snug">
                Build Strong Reading, Writing &amp; Phonics Skills Through Personalized Learning
              </p>

              <p className="text-slate-300 text-sm sm:text-lg leading-relaxed max-w-2xl mx-auto lg:mx-0">
                Our tailored Phonics programs are thoughtfully crafted for children at different learning stages. Help your child transition effortlessly from identifying letter sounds to fluent storybook reading and confident spelling.
              </p>

              <div className="pt-2 sm:pt-4 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4">
                <Button
                  onClick={scrollToCourses}
                  className="w-full sm:w-auto px-6 sm:px-8 h-12 sm:h-14 rounded-full bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-extrabold text-base sm:text-lg shadow-xl hover:scale-105 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  Explore Courses <ArrowRight className="w-5 h-5" />
                </Button>
                <Button
                  onClick={() => openDemoModalFor('LEVEL_1')}
                  variant="outline"
                  className="w-full sm:w-auto px-6 sm:px-8 h-12 sm:h-14 rounded-full border-2 border-white/80 text-white hover:bg-white/10 font-extrabold text-base sm:text-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PlayCircle className="w-5 h-5 text-brand-yellow" /> Book Free Demo
                </Button>
              </div>

              {/* Quick stats / features banner */}
              <div className="pt-6 sm:pt-8 border-t border-white/10 grid grid-cols-3 gap-2 sm:gap-4 max-w-md mx-auto lg:mx-0 text-center">
                <div>
                  <p className="text-xl sm:text-3xl font-extrabold text-brand-yellow">100%</p>
                  <p className="text-[11px] sm:text-xs text-slate-300 font-medium">1-to-1 Live Classes</p>
                </div>
                <div>
                  <p className="text-xl sm:text-3xl font-extrabold text-brand-orange">42</p>
                  <p className="text-[11px] sm:text-xs text-slate-300 font-medium">Core Letter Sounds</p>
                </div>
                <div>
                  <p className="text-xl sm:text-3xl font-extrabold text-emerald-400">Zoom</p>
                  <p className="text-[11px] sm:text-xs text-slate-300 font-medium">Interactive Platform</p>
                </div>
              </div>
            </div>

            {/* Right Educational Visual Hero Card */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-md bg-white/10 backdrop-blur-xl p-6 sm:p-8 rounded-3xl border border-white/20 shadow-2xl space-y-6">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-brand-yellow flex items-center justify-center text-brand-navy font-black text-2xl shadow-md">
                    ABC
                  </div>
                  <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold rounded-full">
                    Enrollment Open
                  </span>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xl font-extrabold text-white">Why Early Phonics Matters</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Children who learn phonics early develop independent reading skills and spell with greater confidence.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    'Step-by-step sound blending',
                    'Interactive storybook reading',
                    'Spelling & segmenting mastery',
                    'Customizable class timings'
                  ].map((feat, idx) => (
                    <div key={idx} className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 text-xs font-medium text-slate-100">
                      <CheckCircle2 className="w-4 h-4 text-brand-yellow shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>

                <a
                  href={getWhatsAppLink('Hello, I would like to inquire about Phonics for Kids classes.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  <MessageSquare className="w-4 h-4" /> Instant WhatsApp Inquiry
                </a>
              </div>
            </div>

          </div>
        </div>
      </section>



      {/* 3. COURSE COMPARISON CARDS (LEVEL 1 & LEVEL 2) */}
      <section id="phonics-courses" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
            <span className="px-4 py-1.5 bg-brand-navy text-white font-bold text-xs uppercase tracking-wider rounded-full">
              Curriculum Programs
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-navy">
              Choose the Right Learning Program
            </h2>
            <p className="text-slate-600 text-base">
              Explore our structured courses tailored for reading foundations, advanced phonics, and complete English grammar.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            
            {/* LEVEL 1 CARD */}
            <div className="bg-white rounded-3xl p-5 sm:p-7 md:p-8 border-2 border-brand-yellow shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-brand-orange transition-all">
              <div className="absolute top-0 right-0 bg-brand-yellow text-brand-navy text-[10px] sm:text-xs font-black px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-bl-2xl uppercase tracking-wider">
                Most Popular
              </div>

              <div className="pt-2 sm:pt-0">
                <h3 className="text-xl sm:text-3xl font-extrabold text-brand-navy mt-1">{level1.title}</h3>
                <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">{level1.subtitle}</p>

                <div className="my-5 sm:my-6 p-3.5 sm:p-4 bg-brand-light rounded-2xl border border-brand-yellow/30">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-2 pb-2 border-b border-brand-yellow/20">
                    <div>
                      <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Monthly Fee Starts At</p>
                      <p className="text-xl sm:text-2xl font-black text-brand-navy">₹1,000 <span className="text-xs font-semibold text-slate-500">/ mo</span></p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Suitable Age</p>
                      <p className="text-xs sm:text-sm font-bold text-brand-orange">{level1.targetAge}</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px] text-slate-600 font-medium">
                    <div className="flex justify-between"><span>• One-to-One Session:</span> <strong className="text-slate-800">₹4,500 / mo</strong></div>
                    <div className="flex justify-between"><span>• 1:3 Small Group:</span> <strong className="text-slate-800">₹1,500 / mo</strong></div>
                    <div className="flex justify-between"><span>• 1:5 Group Session:</span> <strong className="text-slate-800">₹1,000 / mo</strong></div>
                  </div>
                </div>

                {/* Who Can Learn */}
                <div className="space-y-2 mb-5 sm:mb-6">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Who Can Learn?</p>
                  {level1.whoCanLearn.map((item, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-600">
                      <CheckCircle2 className="w-4 h-4 text-brand-orange shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                {/* Specs list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-100 mb-5 sm:mb-6 font-medium">
                  <div>⏱ Duration: <strong>{level1.duration}</strong></div>
                  <div>📅 Schedule: <strong>{level1.weeklySchedule}</strong></div>
                  <div>⌛ Session: <strong>{level1.sessionDuration}</strong></div>
                  <div>💻 Format: <strong>{level1.classFormat === 'One-to-one session' ? 'Zoom (1-on-1 & Group)' : (level1.classFormat || 'Zoom (1-on-1 & Group)')}</strong></div>
                </div>

                {/* Topics Covered */}
                <div className="space-y-2 mb-6">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Topics Covered ({level1.topics.length})</p>
                  <ul className="space-y-1.5">
                    {level1.topics.map((t, i) => (
                      <li key={i} className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-brand-yellow text-brand-navy text-[10px] font-bold flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* CTAs */}
              <div className="pt-5 sm:pt-6 border-t border-slate-100 space-y-2.5 sm:space-y-3">
                <div className="flex gap-2">
                  <Button
                    onClick={() => openDemoModalFor('LEVEL_1')}
                    className="flex-1 rounded-xl bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-sm cursor-pointer"
                  >
                    Book Free Demo
                  </Button>
                  <Button
                    onClick={() => openRegistrationModalFor('LEVEL_1')}
                    className="flex-1 rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-sm cursor-pointer"
                  >
                    Register
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedCourseForDetails(level1)}
                    className="flex-1 rounded-xl h-10 text-xs font-bold border-slate-200 cursor-pointer"
                  >
                    View Details
                  </Button>
                  <a
                    href={getWhatsAppLink('Hello, I am interested in Basic Phonics. Please share details.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-2 sm:px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Us
                  </a>
                </div>
              </div>
            </div>


            {/* LEVEL 2 CARD */}
            <div className="bg-white rounded-3xl p-5 sm:p-7 md:p-8 border-2 border-brand-blue shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-brand-navy transition-all">
              <div className="absolute top-0 right-0 bg-brand-blue text-white text-[10px] sm:text-xs font-black px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-bl-2xl uppercase tracking-wider">
                Advanced Skills
              </div>

              <div className="pt-2 sm:pt-0">
                <h3 className="text-xl sm:text-3xl font-extrabold text-brand-navy mt-1">{level2.title}</h3>
                <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">{level2.subtitle}</p>

                <div className="my-5 sm:my-6 p-3.5 sm:p-4 bg-brand-light rounded-2xl border border-brand-blue/30">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-2 pb-2 border-b border-brand-blue/20">
                    <div>
                      <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Monthly Fee Starts At</p>
                      <p className="text-xl sm:text-2xl font-black text-brand-navy">₹1,000 <span className="text-xs font-semibold text-slate-500">/ mo</span></p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Suitable Age</p>
                      <p className="text-xs sm:text-sm font-bold text-brand-blue">{level2.targetAge}</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px] text-slate-600 font-medium">
                    <div className="flex justify-between"><span>• One-to-One Session:</span> <strong className="text-slate-800">₹4,500 / mo</strong></div>
                    <div className="flex justify-between"><span>• 1:3 Small Group:</span> <strong className="text-slate-800">₹1,500 / mo</strong></div>
                    <div className="flex justify-between"><span>• 1:5 Group Session:</span> <strong className="text-slate-800">₹1,000 / mo</strong></div>
                  </div>
                </div>

                {/* Who Can Learn */}
                <div className="space-y-2 mb-5 sm:mb-6">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Who Can Learn?</p>
                  {level2.whoCanLearn.map((item, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-600">
                      <CheckCircle2 className="w-4 h-4 text-brand-blue shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                {/* Specs list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-100 mb-5 sm:mb-6 font-medium">
                  <div>⏱ Duration: <strong>{level2.duration}</strong></div>
                  <div>📅 Schedule: <strong>{level2.weeklySchedule}</strong></div>
                  <div>⌛ Session: <strong>{level2.sessionDuration}</strong></div>
                  <div>💻 Format: <strong>{level2.classFormat === 'One-to-one session' ? 'Zoom (1-on-1 & Group)' : (level2.classFormat || 'Zoom (1-on-1 & Group)')}</strong></div>
                </div>

                {/* Topics Covered */}
                <div className="space-y-2 mb-6">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Topics Covered ({level2.topics.length})</p>
                  <ul className="space-y-1.5">
                    {level2.topics.map((t, i) => (
                      <li key={i} className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-brand-blue text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* CTAs */}
              <div className="pt-5 sm:pt-6 border-t border-slate-100 space-y-2.5 sm:space-y-3">
                <div className="flex gap-2">
                  <Button
                    onClick={() => openDemoModalFor('LEVEL_2')}
                    className="flex-1 rounded-xl bg-brand-blue text-white hover:bg-brand-blue/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-sm cursor-pointer"
                  >
                    Book Free Demo
                  </Button>
                  <Button
                    onClick={() => openRegistrationModalFor('LEVEL_2')}
                    className="flex-1 rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-sm cursor-pointer"
                  >
                    Register
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedCourseForDetails(level2)}
                    className="flex-1 rounded-xl h-10 text-xs font-bold border-slate-200 cursor-pointer"
                  >
                    View Details
                  </Button>
                  <a
                    href={getWhatsAppLink('Hello, I am interested in Advanced Phonics. Please share details.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-2 sm:px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Us
                  </a>
                </div>
              </div>
            </div>

            {/* GRAMMAR FOR KIDS CARD */}
            <div className="bg-white rounded-3xl p-5 sm:p-7 md:p-8 border-2 border-emerald-500 shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-emerald-600 transition-all">
              <div className="absolute top-0 right-0 bg-emerald-600 text-white text-[10px] sm:text-xs font-black px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-bl-2xl uppercase tracking-wider">
                Grammar &amp; Writing
              </div>

              <div className="pt-2 sm:pt-0">
                <h3 className="text-xl sm:text-3xl font-extrabold text-brand-navy mt-1">{grammarCourse.title}</h3>
                <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">{grammarCourse.subtitle}</p>

                <div className="my-5 sm:my-6 p-3.5 sm:p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200/60">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-2 pb-2 border-b border-emerald-100">
                    <div>
                      <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Monthly Fee Starts At</p>
                      <p className="text-xl sm:text-2xl font-black text-brand-navy">₹1,000 <span className="text-xs font-semibold text-slate-500">/ mo</span></p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Suitable Age</p>
                      <p className="text-xs sm:text-sm font-bold text-emerald-700">{grammarCourse.targetAge}</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px] text-slate-600 font-medium">
                    <div className="flex justify-between"><span>• One-to-One Session:</span> <strong className="text-slate-800">₹4,500 / mo</strong></div>
                    <div className="flex justify-between"><span>• 1:3 Small Group:</span> <strong className="text-slate-800">₹1,500 / mo</strong></div>
                    <div className="flex justify-between"><span>• 1:5 Group Session:</span> <strong className="text-slate-800">₹1,000 / mo</strong></div>
                  </div>
                </div>

                {/* Who Can Join? */}
                <div className="space-y-2 mb-5 sm:mb-6">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Who Can Join?</p>
                  {grammarCourse.whoCanLearn.map((item, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-600">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                {/* Specs list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-100 mb-5 sm:mb-6 font-medium">
                  <div>⏱ Duration: <strong>{grammarCourse.duration}</strong></div>
                  <div>📅 Schedule: <strong>{grammarCourse.weeklySchedule}</strong></div>
                  <div>⌛ Session: <strong>{grammarCourse.sessionDuration}</strong></div>
                  <div>💻 Format: <strong>Zoom (1-on-1 &amp; Group)</strong></div>
                </div>

                {/* Topics Covered */}
                <div className="space-y-2 mb-6">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Topics Covered ({grammarCourse.topics.length})</p>
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {grammarCourse.topics.map((t, i) => (
                      <li key={i} className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>

              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-4 border-t border-slate-100">
                <div className="flex gap-2">
                  <Button
                    onClick={() => openDemoModalFor('GRAMMAR')}
                    className="flex-1 rounded-xl bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-md cursor-pointer"
                  >
                    Book Free Demo
                  </Button>
                  <Button
                    onClick={() => openRegistrationModalFor('GRAMMAR')}
                    className="flex-1 rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-sm cursor-pointer"
                  >
                    Register
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedCourseForDetails(grammarCourse)}
                    className="flex-1 rounded-xl h-10 text-xs font-bold border-slate-200 cursor-pointer"
                  >
                    View Details
                  </Button>
                  <a
                    href={getWhatsAppLink('Hello, I am interested in Advanced Grammar course. Please share details.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-2 sm:px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Us
                  </a>
                </div>
              </div>
            </div>

            {/* 4. TAMIL PHONICS FOR KIDS CARD */}
            <div className="bg-white rounded-3xl p-5 sm:p-7 md:p-8 border-2 border-amber-400 shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-amber-500 transition-all">
              <div className="absolute top-0 right-0 bg-amber-500 text-brand-navy text-[10px] sm:text-xs font-black px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-bl-2xl uppercase tracking-wider">
                1-on-1 Online Class
              </div>

              <div className="pt-2 sm:pt-0">
                <h3 className="text-xl sm:text-3xl font-extrabold text-brand-navy mt-1">{tamilCourse.title}</h3>
                <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">{tamilCourse.subtitle}</p>

                <div className="my-5 sm:my-6 p-3.5 sm:p-4 bg-amber-50/70 rounded-2xl border border-amber-200">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-2 pb-2 border-b border-amber-200/60">
                    <div>
                      <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Monthly Fee (8 Sessions)</p>
                      <p className="text-xl sm:text-2xl font-black text-brand-navy">₹4,000 <span className="text-xs font-semibold text-slate-500">/ mo</span></p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Suitable Age</p>
                      <p className="text-xs sm:text-sm font-bold text-amber-700">{tamilCourse.targetAge}</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px] text-slate-700 font-medium">
                    <div className="flex justify-between"><span>• Session Format:</span> <strong className="text-slate-800">One to one session</strong></div>
                    <div className="flex justify-between"><span>• Weekly Schedule:</span> <strong className="text-slate-800">Weekly 2 classes (1 hour session)</strong></div>
                    <div className="flex justify-between"><span>• Monthly Classes:</span> <strong className="text-slate-800">8 sessions per month</strong></div>
                  </div>
                </div>

                {/* Free Demo Notice Banner */}
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 mb-5 sm:mb-6 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-emerald-800 font-bold leading-relaxed">
                    Free demo available! Kindly confirm regular session timings so we can schedule your demo ☺️
                  </p>
                </div>

                {/* Who Can Learn */}
                <div className="space-y-2 mb-5 sm:mb-6">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Who Can Learn?</p>
                  {tamilCourse.whoCanLearn.map((item, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-600">
                      <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                {/* Specs list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-100 mb-5 sm:mb-6 font-medium">
                  <div>⏱ Duration: <strong>{tamilCourse.duration}</strong></div>
                  <div>📅 Schedule: <strong>{tamilCourse.weeklySchedule}</strong></div>
                  <div>⌛ Session: <strong>{tamilCourse.sessionDuration}</strong></div>
                  <div>💻 Format: <strong>One to one session (Zoom)</strong></div>
                </div>

                {/* Topics Covered */}
                <div className="space-y-2 mb-6">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Course Content ({tamilCourse.topics.length})</p>
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {tamilCourse.topics.map((t, i) => (
                      <li key={i} className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <span className="font-medium">{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-4 border-t border-slate-100">
                <div className="flex gap-2">
                  <Button
                    onClick={() => openDemoModalFor('TAMIL_PHONICS')}
                    className="flex-1 rounded-xl bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-md cursor-pointer"
                  >
                    Book Free Demo
                  </Button>
                  <Button
                    onClick={() => openRegistrationModalFor('TAMIL_PHONICS')}
                    className="flex-1 rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-sm cursor-pointer"
                  >
                    Register
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedCourseForDetails(tamilCourse)}
                    className="flex-1 rounded-xl h-10 text-xs font-bold border-slate-200 cursor-pointer"
                  >
                    View Details
                  </Button>
                  <a
                    href={getWhatsAppLink('Hello! I am interested in Tamil Phonics online class for kids. Kindly confirm regular session timings so that we can schedule a free demo ☺️')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-2 sm:px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Us
                  </a>
                </div>
              </div>
            </div>

            {/* Additional Dynamically Added Kids Courses from Admin Panel */}
            {additionalKidsCourses.map((course) => {
              const safeLevel: PhonicsLevel =
                course.level === 'LEVEL_1' || course.level === 'LEVEL_2' || course.level === 'GRAMMAR' || course.level === 'TAMIL_PHONICS'
                  ? course.level
                  : 'LEVEL_1';
              return (
                <div key={course.id} className="bg-white rounded-3xl p-5 sm:p-7 md:p-8 border-2 border-brand-blue shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-brand-navy transition-all">
                  <div className="absolute top-0 right-0 bg-brand-blue text-white text-[10px] sm:text-xs font-black px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-bl-2xl uppercase tracking-wider">
                    {course.badge || 'New Program'}
                  </div>

                  <div className="pt-2 sm:pt-0">
                    <h3 className="text-xl sm:text-3xl font-extrabold text-brand-navy mt-1">{course.title}</h3>
                    <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">{course.subtitle || course.description}</p>

                    <div className="my-5 sm:my-6 p-3.5 sm:p-4 bg-brand-light rounded-2xl border border-brand-blue/30">
                      <div className="flex flex-wrap justify-between items-center gap-2 mb-2 pb-2 border-b border-brand-blue/20">
                        <div>
                          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Course Fee</p>
                          <p className="text-xl sm:text-2xl font-black text-brand-navy">
                            {course.fee || (course.feeAmount ? `₹${course.feeAmount.toLocaleString('en-IN')}` : 'Enquire')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Suitable Age</p>
                          <p className="text-xs sm:text-sm font-bold text-brand-blue">{course.targetAge || 'Kids & Learners'}</p>
                        </div>
                      </div>
                      <div className="space-y-1 text-[11px] text-slate-600 font-medium">
                        <div className="flex justify-between"><span>• Session Duration:</span> <strong className="text-slate-800">{course.sessionDuration || '1 hour'}</strong></div>
                        <div className="flex justify-between"><span>• Schedule:</span> <strong className="text-slate-800">{course.weeklySchedule || 'Flexible slots'}</strong></div>
                        <div className="flex justify-between"><span>• Format:</span> <strong className="text-slate-800">{course.classFormat || 'Zoom (1-on-1 & Group)'}</strong></div>
                      </div>
                    </div>

                    {/* Who Can Learn */}
                    {course.whoCanLearn && course.whoCanLearn.length > 0 && (
                      <div className="space-y-2 mb-5 sm:mb-6">
                        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Who Can Learn?</p>
                        {course.whoCanLearn.map((item, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-600">
                            <CheckCircle2 className="w-4 h-4 text-brand-blue shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Specs list */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-100 mb-5 sm:mb-6 font-medium">
                      <div>⏱ Duration: <strong>{course.duration || 'Flexible'}</strong></div>
                      <div>📅 Schedule: <strong>{course.weeklySchedule || 'Weekly classes'}</strong></div>
                      <div>⌛ Session: <strong>{course.sessionDuration || '1 hour'}</strong></div>
                      <div>💻 Format: <strong>{course.platform || 'Zoom'}</strong></div>
                    </div>

                    {/* Topics Covered */}
                    {course.topics && course.topics.length > 0 && (
                      <div className="space-y-2 mb-6">
                        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Course Highlights ({course.topics.length})</p>
                        <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {course.topics.map((t, i) => (
                            <li key={i} className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
                              <span className="w-4 h-4 rounded-full bg-brand-yellow text-brand-navy text-[10px] font-bold flex items-center justify-center shrink-0">
                                {i + 1}
                              </span>
                              <span className="font-medium">{t}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2.5 pt-4 border-t border-slate-100">
                    <div className="flex gap-2">
                      <Button
                        onClick={() => openDemoModalFor(safeLevel)}
                        className="flex-1 rounded-xl bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-md cursor-pointer"
                      >
                        Book Free Demo
                      </Button>
                      <Button
                        onClick={() => openRegistrationModalFor(safeLevel)}
                        className="flex-1 rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 font-bold h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-sm cursor-pointer"
                      >
                        Register
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setSelectedCourseForDetails(course)}
                        className="flex-1 rounded-xl h-10 text-xs font-bold border-slate-200 cursor-pointer"
                      >
                        View Details
                      </Button>
                      <a
                        href={getWhatsAppLink(`Hello! I am interested in ${course.title}. Kindly share details & schedule.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 px-2 sm:px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Us
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}

          </div>
        </div>
      </section>

      {/* 4. LOOKING FOR ADULT COURSES? DEDICATED PLATFORM BANNER */}
      <section className="py-12 bg-slate-900 text-white relative overflow-hidden border-y border-slate-800">
        <div className="absolute top-0 right-1/4 w-80 h-80 bg-brand-yellow/10 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <span className="px-3.5 py-1 bg-brand-yellow text-brand-navy font-black text-xs uppercase tracking-wider rounded-full shadow-sm">
              For Parents, Teachers &amp; Tutors
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-white">
              Looking for Adult Phonics Teacher Training &amp; Educator Certifications?
            </h3>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              We provide certified 10-day phonics masterclasses and 8-day grammar training for educators, tutors, and parents in our dedicated Course for Adults platform.
            </p>
          </div>
          <Link
            to="/phonics-masterclass"
            className="inline-flex items-center gap-2 bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-xs sm:text-sm px-6 py-3.5 rounded-2xl shadow-lg transition-transform hover:scale-105 shrink-0"
          >
            <span>Explore Course for Adults</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>


      {/* 6. AVAILABLE CLASS TIMINGS */}
      <section className="py-14 sm:py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
            <span className="px-4 py-1.5 bg-brand-yellow/30 text-brand-navy font-bold text-xs uppercase tracking-wider rounded-full">
              Flexible Scheduling
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-navy mt-2">Available Class Timings</h2>
            <p className="text-slate-600 text-xs sm:text-sm mt-1">Select your convenient time slot for 1-on-1 sessions</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {[
              {
                id: 'MT',
                dayGroup: 'MONDAY - TUESDAY',
                title: 'MONDAY – TUESDAY',
                subtitle: 'Regular Evening Batches',
                clockColor: 'text-brand-orange',
              },
              {
                id: 'WT',
                dayGroup: 'WEDNESDAY - THURSDAY',
                title: 'WEDNESDAY – THURSDAY',
                subtitle: 'Regular Evening Batches',
                clockColor: 'text-brand-blue',
              },
              {
                id: 'FR',
                dayGroup: 'FRIDAY',
                title: 'FRIDAY',
                subtitle: 'Weekend Special Batches',
                clockColor: 'text-brand-yellow',
              },
            ].map((group) => {
              // Only slots where isAvailable === true should be viewed
              const activeSlots = timings.filter(
                (t) => t.dayGroup === group.dayGroup && t.isAvailable
              );

              return (
                <div
                  key={group.id}
                  className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-brand-navy text-white flex items-center justify-center font-bold text-sm shrink-0">
                        {group.id}
                      </div>
                      <div>
                        <h3 className="font-extrabold text-brand-navy text-base sm:text-lg">
                          {group.title}
                        </h3>
                        <p className="text-xs text-slate-500">{group.subtitle}</p>
                      </div>
                    </div>

                    <div className="space-y-2 pt-1">
                      {activeSlots.length > 0 ? (
                        activeSlots.map((slot) => (
                          <div
                            key={slot.id}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs sm:text-sm font-semibold text-slate-700"
                          >
                            <span className="flex items-center gap-2">
                              <Clock className={`w-4 h-4 ${group.clockColor} shrink-0`} /> {slot.slotTime}
                            </span>
                            <span className="text-[11px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/50">
                              Available
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 text-center text-xs text-slate-400 font-semibold">
                          No open slots in this batch currently.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-right">
                    <span className="text-[11px] text-slate-400 font-semibold">
                      {activeSlots.length} {activeSlots.length === 1 ? 'slot' : 'slots'} available
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Daytime slot banner */}
          <div className="mt-8 p-5 sm:p-6 bg-emerald-700 rounded-2xl sm:rounded-3xl text-white flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg text-center md:text-left">
            <div>
              <h4 className="text-lg sm:text-xl font-extrabold">Need a Custom Daytime Slot?</h4>
              <p className="text-xs sm:text-sm text-emerald-100 mt-1">
                For day time slot, please WhatsApp us and customize the timing according to your child's routine.
              </p>
            </div>
            <a
              href={getWhatsAppLink('Hello! I would like to customize a daytime slot for Phonics classes.')}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white text-emerald-800 font-extrabold text-sm hover:bg-emerald-50 transition-all shrink-0 flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-emerald-600" /> WhatsApp Us Now
            </a>
          </div>
        </div>
      </section>

      {/* 7. FREQUENTLY ASKED QUESTIONS (FAQ) */}
      <section className="py-14 sm:py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-2 sm:space-y-3 mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-navy">Frequently Asked Questions</h2>
            <p className="text-slate-500 text-xs sm:text-sm">Everything parents need to know about our Phonics programs</p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div 
                  key={index}
                  className="rounded-2xl border border-slate-200 overflow-hidden transition-all bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-3 sm:gap-4 font-bold text-brand-navy hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 sm:gap-3 text-sm sm:text-base">
                      <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-brand-orange shrink-0" />
                      {faq.q}
                    </span>
                    {isOpen ? <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" /> : <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />}
                  </button>
                  {isOpen && (
                    <div className="p-4 sm:p-5 pt-0 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/50">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* MODALS */}
      <CourseDetailsModal
        course={selectedCourseForDetails}
        isOpen={!!selectedCourseForDetails}
        onClose={() => setSelectedCourseForDetails(null)}
        onOpenDemo={openDemoModalFor}
        onOpenAdmission={openAdmissionModalFor}
      />

      <FreeDemoModal
        isOpen={isDemoModalOpen}
        initialLevel={demoLevel}
        timings={timings}
        onClose={() => setIsDemoModalOpen(false)}
      />

      <AdmissionModal
        isOpen={isAdmissionModalOpen}
        initialLevel={admissionLevel}
        timings={timings}
        onClose={() => setIsAdmissionModalOpen(false)}
      />

      {/* Floating WhatsApp Action */}
      <a
        href={getWhatsAppLink('Hello, I have a query regarding Phonics for Kids.')}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-5 right-4 sm:bottom-6 sm:right-6 z-40 p-3 sm:p-4 rounded-full bg-emerald-500 text-white shadow-2xl hover:bg-emerald-600 hover:scale-110 transition-all flex items-center justify-center group"
        title="Chat on WhatsApp"
      >
        <MessageSquare className="w-6 h-6 sm:w-7 sm:h-7" />
        <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-300 ease-in-out whitespace-nowrap text-xs font-bold ml-0 group-hover:ml-2">
          Chat on WhatsApp
        </span>
      </a>

    </div>
  );
};
