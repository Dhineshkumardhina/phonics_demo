import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, BookOpen, Clock, Calendar, 
  ChevronDown, ChevronUp, MessageSquare, Award, 
  ArrowRight, HelpCircle, X
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import type { 
  MasterclassInfo, ParticipantType, PhonicsCourse 
} from '../../types/phonics.types';
import { PhonicsService, getWhatsAppLink } from '../../services/phonicsService';
import { CourseDetailsModal } from '../components/PhonicsModals';

export const PhonicsMasterclassPage: React.FC = () => {
  const [info, setInfo] = useState<MasterclassInfo>(PhonicsService.getMasterclassInfo());
  const [grammarInfo, setGrammarInfo] = useState<MasterclassInfo>(PhonicsService.getGrammarAdultsInfo());
  const [courses, setCourses] = useState<PhonicsCourse[]>(() => PhonicsService.getCourses());
  const [selectedCourseForDetails, setSelectedCourseForDetails] = useState<PhonicsCourse | null>(null);
  const [selectedProgram, setSelectedProgram] = useState<'PHONICS' | 'GRAMMAR'>('PHONICS');
  
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Registration Modal State
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [participantType, setParticipantType] = useState<ParticipantType>('Teacher');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const refresh = () => {
      setInfo(PhonicsService.getMasterclassInfo());
      setGrammarInfo(PhonicsService.getGrammarAdultsInfo());
      PhonicsService.fetchCourses().then(data => {
        if (data && data.length) setCourses(data);
      });
    };
    refresh();

    window.addEventListener('vka_courses_updated', refresh);
    window.addEventListener('vka_masterclass_updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('vka_courses_updated', refresh);
      window.removeEventListener('vka_masterclass_updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const [selectedCustomCourse, setSelectedCustomCourse] = useState<PhonicsCourse | null>(null);

  // 1. Gather all adult courses
  const allAdultCourses = courses.filter(c =>
    c.audience === 'ADULTS' ||
    c.level === 'ADULT_PHONICS' ||
    c.level === 'ADULT_GRAMMAR' ||
    (c.level as string) === 'MASTERCLASS' ||
    c.targetAge?.toLowerCase().includes('adult')
  );

  // 2. Select Adult Phonics course (Featured Card 1)
  const adultPhonics = 
    allAdultCourses.find(c => c.id === 'course-adult-phonics' || (c as any).code === 'MASTERCLASS-01' || (c as any).code === 'PHON-MC') ||
    allAdultCourses.find(c => c.title.toLowerCase().includes('phonics teacher training')) ||
    allAdultCourses.find(c => c.level === 'ADULT_PHONICS') ||
    allAdultCourses[0];

  // 3. Select Adult Grammar course (Featured Card 2)
  const adultGrammar =
    allAdultCourses.find(c => (c.id === 'course-adult-grammar' || (c as any).code === 'GRAMMAR-ADULTS' || (c as any).code === 'GRAM-ADULT') && c.id !== adultPhonics?.id) ||
    allAdultCourses.find(c => c.title.toLowerCase().includes('grammar for adults') && c.id !== adultPhonics?.id) ||
    allAdultCourses.find(c => (c.level === 'ADULT_GRAMMAR' || c.title.toLowerCase().includes('grammar')) && c.id !== adultPhonics?.id) ||
    allAdultCourses.find(c => c.id !== adultPhonics?.id);

  const phonicsFeeDisplay = adultPhonics?.fee || (info.totalFee ? `₹${info.totalFee.toLocaleString('en-IN')} INR` : '₹5,500 INR');
  const grammarFeeDisplay = adultGrammar?.fee || (grammarInfo.totalFee ? `₹${grammarInfo.totalFee.toLocaleString('en-IN')} INR` : '₹5,500 INR');
  const phonicsFeeRaw = adultPhonics?.feeAmount || info.totalFee || 5500;
  const grammarFeeRaw = adultGrammar?.feeAmount || grammarInfo.totalFee || 5500;

  // 4. Gather any additional adult courses (Custom/New from Admin Panel) with strict deduplication
  const displayedCardIds = new Set([adultPhonics?.id, adultGrammar?.id].filter(Boolean));
  const displayedTitles = new Set([
    adultPhonics?.title?.trim().toLowerCase(), 
    adultGrammar?.title?.trim().toLowerCase()
  ].filter(Boolean));

  const additionalAdultCourses: PhonicsCourse[] = [];
  const seenAdditionalKeys = new Set<string>();

  for (const c of allAdultCourses) {
    const titleKey = c.title?.trim().toLowerCase();
    if (displayedCardIds.has(c.id) || (titleKey && displayedTitles.has(titleKey))) {
      continue;
    }
    if (seenAdditionalKeys.has(c.id) || (titleKey && seenAdditionalKeys.has(titleKey))) {
      continue;
    }
    seenAdditionalKeys.add(c.id);
    if (titleKey) seenAdditionalKeys.add(titleKey);
    additionalAdultCourses.push(c);
  }

  const openRegisterModal = (prog: 'PHONICS' | 'GRAMMAR' = 'PHONICS', customCourse?: PhonicsCourse) => {
    setSelectedProgram(prog);
    setSelectedCustomCourse(customCourse || null);
    setIsRegisterModalOpen(true);
  };

  const scrollToDetails = () => {
    const el = document.getElementById('masterclass-details');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const validateForm = () => {
    const errs: Record<string, string> = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      errs.fullName = 'Full name is required (at least 2 characters)';
    }
    if (!phone.trim() || !/^\+?[0-9\s-]{8,15}$/.test(phone.trim())) {
      errs.phone = 'Valid WhatsApp / Mobile number is required';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Valid email address is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setTimeout(() => {
      PhonicsService.addMasterclassRegistration({
        fullName,
        phone,
        email,
        participantType,
        courseTitle: selectedCustomCourse
          ? selectedCustomCourse.title
          : (selectedProgram === 'GRAMMAR' ? 'Grammar for Adults (8-Day Session)' : 'Phonics Masterclass for Parents & Tutors (10-Day Session)'),
        totalFee: selectedCustomCourse
          ? (selectedCustomCourse.feeAmount || 5500)
          : (selectedProgram === 'GRAMMAR' ? grammarFeeRaw : phonicsFeeRaw)
      });
      setIsSubmitting(false);
      setIsSuccess(true);
    }, 600);
  };

  const resetModal = () => {
    setIsRegisterModalOpen(false);
    setIsSuccess(false);
    setSelectedCustomCourse(null);
    setFullName('');
    setPhone('');
    setEmail('');
    setErrors({});
  };

  const masterclassWhatsAppMsg = `Hello! I am interested in the Phonics Masterclass for Parents & Tutors. I would like to know more about the 10-day training, timings, and registration.`;

  const faqs = [
    {
      q: 'Who can join the Phonics Masterclass?',
      a: 'Parents, teachers, tutors, home tutors, aspiring phonics teachers, and anyone interested in helping children build strong reading foundations.'
    },
    {
      q: 'How many days is the training?',
      a: 'The training consists of 10 days of live interactive training sessions.'
    },
    {
      q: 'How long is each session?',
      a: 'Each live session is 1 hour long (7:00 PM to 8:00 PM IST).'
    },
    {
      q: 'What is the timing?',
      a: 'Sessions take place live online from 7:00 PM to 8:00 PM IST.'
    },
    {
      q: 'Is it a group session?',
      a: 'Yes, the workshop is conducted as an interactive live group session with Q&A and practical teaching exercises.'
    },
    {
      q: 'Are course materials included?',
      a: 'Yes, all materials, soft copies, Jolly Phonics pupil/workbooks, flashcards, 100+ document PDFs, and live recordings are included.'
    },
    {
      q: 'What will I learn?',
      a: 'The training covers phonics awareness, teaching 42 sounds, letter formation, blending, segmenting, digraphs, diphthongs, long & short vowels, tricky words, and 19 advanced spelling rules.'
    },
    {
      q: 'How much does the masterclass cost?',
      a: `The total fee is ${phonicsFeeDisplay}.`
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-24 relative">
      
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-brand-navy text-white pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="absolute inset-0 z-0 opacity-20 mix-blend-overlay">
          <img src="/images/phonics-masterclass-bg.webp" alt="Phonics Masterclass background" className="w-full h-full object-cover" loading="eager" decoding="async" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center px-4 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-brand-yellow font-bold text-xs sm:text-sm shadow-sm">
                <span>10-Day Live Certified Educator Workshop</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
                Phonics Masterclass for <span className="text-brand-yellow">Parents &amp; Tutors</span>
              </h1>

              <div className="space-y-3 max-w-2xl mx-auto lg:mx-0">
                <p className="text-lg sm:text-xl font-bold text-slate-100 leading-snug">
                  This is where confident teaching begins. If you are a parent, teacher, or tutor who wants to help children read and spell English easily, this workshop is designed for you.
                </p>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                  In this 10-day live training, you will learn the complete phonics system in a simple, practical, and step-by-step way. The sessions are interactive, easy to understand, and focused on real classroom and home teaching methods.
                </p>
              </div>

              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4 w-full sm:w-auto">
                <Button
                  onClick={() => setIsRegisterModalOpen(true)}
                  className="w-full sm:w-auto px-6 sm:px-8 h-12 sm:h-14 rounded-full bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-extrabold text-base sm:text-lg shadow-xl hover:scale-105 transition-all flex items-center justify-center gap-2"
                >
                  Join Phonics Masterclass <ArrowRight className="w-5 h-5" />
                </Button>
                <Button
                  onClick={scrollToDetails}
                  variant="outline"
                  className="w-full sm:w-auto px-6 sm:px-8 h-12 sm:h-14 rounded-full border-2 border-white/80 text-white hover:bg-white/10 font-extrabold text-base sm:text-lg transition-all flex items-center justify-center gap-2"
                >
                  <BookOpen className="w-5 h-5 text-brand-yellow" /> View Course Details
                </Button>
              </div>

              {/* Quick Specs Pill Row */}
              <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-center lg:justify-start gap-3 sm:gap-4 text-xs font-semibold text-slate-200">
                <div className="flex items-center gap-1.5"><Calendar className="w-4 h-4 text-brand-yellow" /> Phonics ({adultPhonics?.duration || '10 Days'}) &amp; Grammar ({adultGrammar?.duration || '8 Days'})</div>
                <div className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-brand-orange" /> {adultPhonics?.weeklySchedule || '7:00 PM – 8:00 PM IST'} (Phonics)</div>
                <div className="flex items-center gap-1.5"><Award className="w-4 h-4 text-emerald-400" /> {phonicsFeeDisplay} (Group Sessions)</div>
              </div>
            </div>

            {/* Right Hero Summary Card */}
            <div className="lg:col-span-5 flex justify-center w-full">
              <div className="relative w-full max-w-md bg-white rounded-3xl p-5 sm:p-7 md:p-8 text-slate-900 shadow-2xl border border-slate-100 space-y-5 sm:space-y-6">
                
                <div className="bg-brand-navy text-white p-4 rounded-2xl flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-brand-yellow tracking-wider">Live Certification</span>
                    <h3 className="text-base font-extrabold">Teacher Training Workshop</h3>
                  </div>
                  <span className="px-3 py-1 bg-brand-yellow text-brand-navy text-xs font-extrabold rounded-full">
                    Group Session
                  </span>
                </div>

                {/* Key Course Specs Table */}
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500 font-medium">Duration</span>
                    <span className="font-extrabold text-slate-900">{adultPhonics?.duration || `${info.duration} Live Training`}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500 font-medium">Session Duration</span>
                    <span className="font-extrabold text-slate-900">{adultPhonics?.sessionDuration || info.sessionDuration}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500 font-medium">Timing</span>
                    <span className="font-extrabold text-brand-navy">{adultPhonics?.weeklySchedule || info.timing}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500 font-medium">Materials</span>
                    <span className="font-extrabold text-emerald-600">All Materials Included</span>
                  </div>
                </div>

                {/* Pricing Banner */}
                <div className="p-4 bg-brand-light rounded-2xl border border-brand-yellow/50 text-center">
                  <p className="text-xs text-slate-500 font-semibold">Course Fee</p>
                  <p className="text-3xl font-black text-brand-navy mt-0.5">{phonicsFeeDisplay}</p>
                </div>

                <Button
                  onClick={() => setIsRegisterModalOpen(true)}
                  className="w-full h-12 rounded-xl bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-extrabold text-base shadow-md"
                >
                  Register Now
                </Button>

                <a
                  href={getWhatsAppLink(masterclassWhatsAppMsg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageSquare className="w-4 h-4" /> Enquire on WhatsApp
                </a>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. COURSES FOR ADULTS & EDUCATOR CERTIFICATIONS */}
      <section id="masterclass-details" className="py-20 bg-slate-900 text-white relative overflow-hidden">
        {/* Ambient background glows */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-brand-yellow/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
            <span className="px-4 py-1.5 bg-brand-yellow text-brand-navy font-black text-xs uppercase tracking-wider rounded-full shadow-sm">
              For Parents, Teachers &amp; Tutors
            </span>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white mt-4 tracking-tight">
              Courses for Adults &amp; Educator Certifications
            </h2>
            <p className="text-slate-300 text-xs sm:text-base mt-3 leading-relaxed">
              Empowering parents and aspiring educators with structured teaching methodologies, digital certification, classroom lesson plans, and practical phonics mastery.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* ADULT COURSE 1: PHONICS TEACHER TRAINING */}
            <div className="bg-slate-800/90 rounded-3xl p-5 sm:p-7 md:p-8 border-2 border-purple-500/50 hover:border-purple-400 transition-all shadow-2xl flex flex-col justify-between group">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="px-3.5 py-1 bg-purple-500/20 text-purple-300 border border-purple-400/40 text-[11px] sm:text-xs font-black rounded-full uppercase tracking-wider">
                    🎓 10 Days Certified Workshop
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-300 bg-white/10 px-3 py-1 rounded-full">
                    Live Video Training
                  </span>
                </div>

                <h3 className="text-xl sm:text-3xl font-extrabold text-white mt-1">
                  {adultPhonics?.title || 'Teachers & Parents Phonics Masterclass'}
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-purple-200 mt-1">
                  {adultPhonics?.subtitle || 'Professional Certification in Synthetic Phonics Teaching'}
                </p>

                {/* Price & Specs Banner */}
                <div className="my-5 sm:my-6 p-3.5 sm:p-4 bg-slate-900/80 rounded-2xl border border-purple-500/30 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <p className="text-[11px] sm:text-xs text-slate-400 font-medium">One-Time Course Fee</p>
                    <p className="text-xl sm:text-3xl font-black text-brand-yellow">
                      {phonicsFeeDisplay}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[11px] sm:text-xs text-slate-400 font-medium">Target Audience</p>
                    <p className="text-xs sm:text-sm font-bold text-purple-300">{adultPhonics?.targetAge || 'Parents, Teachers & Tutors'}</p>
                  </div>
                </div>

                {/* Who Can Join */}
                <div className="space-y-2 mb-5 sm:mb-6">
                  <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Who Can Join?</p>
                  <div className="space-y-1.5 text-xs sm:text-sm text-slate-300">
                    {adultPhonics?.whoCanLearn && adultPhonics.whoCanLearn.length > 0 ? (
                      adultPhonics.whoCanLearn.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </div>
                      ))
                    ) : (
                      <>
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                          <span>Parents wanting to guide their child's early reading &amp; spelling journey</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                          <span>Aspiring phonics teachers seeking structured training &amp; classroom lesson plans</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                          <span>Tuition teachers, preschool educators &amp; tutors wanting to launch their own phonics batch</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Schedule & Format specs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-900/60 p-3 rounded-2xl border border-slate-700/60 mb-5 sm:mb-6 font-medium text-slate-300">
                  <div>⏱ Duration: <strong className="text-white">{adultPhonics?.duration || '10 Days Live Training'}</strong></div>
                  <div>📅 Schedule: <strong className="text-white">{adultPhonics?.weeklySchedule || 'Daily (7:00 PM – 8:00 PM IST)'}</strong></div>
                  <div>⌛ Session: <strong className="text-white">{adultPhonics?.sessionDuration || '1 hour live session'}</strong></div>
                  <div>💻 Format: <strong className="text-white">{adultPhonics?.classFormat || 'Group Session (Zoom)'}</strong></div>
                </div>

                {/* Key Highlights */}
                <div className="space-y-2 mb-6">
                  <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Key Highlights</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <span>Complete 42 Jolly Phonics Sounds</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <span>Blending &amp; Segmenting Techniques</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <span>15+ Advanced Spelling Rules</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <span>Certification &amp; Lesson Plans</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-5 sm:pt-6 border-t border-slate-700/70">
                <div className="flex gap-2">
                  <Button
                    onClick={() => openRegisterModal('PHONICS')}
                    className="flex-1 rounded-xl bg-purple-500 text-white hover:bg-purple-600 font-black h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
                  >
                    Register for Phonics
                  </Button>
                  <a
                    href="#masterclass-syllabus"
                    className="flex-1 rounded-xl h-11 sm:h-12 text-xs font-bold border border-slate-600 text-white hover:bg-white/10 px-2 sm:px-4 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    View Syllabus
                  </a>
                </div>
                <div className="flex gap-2">
                  <a
                    href={getWhatsAppLink(`Hello! I am interested in the Teachers & Parents Phonics Masterclass (${adultPhonics?.duration || '10-Day Session'}, ${adultPhonics?.weeklySchedule || '7:00 PM – 8:00 PM IST'}, ${phonicsFeeDisplay}). Please share details.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-2 sm:px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Us
                  </a>
                </div>
              </div>
            </div>

            {/* ADULT COURSE 2: GRAMMAR FOR ADULTS */}
            <div className="bg-slate-800/90 rounded-3xl p-5 sm:p-7 md:p-8 border-2 border-emerald-500/50 hover:border-emerald-400 transition-all shadow-2xl flex flex-col justify-between group">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="px-3.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[11px] sm:text-xs font-black rounded-full uppercase tracking-wider">
                    📘 8 Days Intensive Masterclass
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-300 bg-white/10 px-3 py-1 rounded-full">
                    Educator Masterclass
                  </span>
                </div>

                <h3 className="text-xl sm:text-3xl font-extrabold text-white mt-1">
                  {adultGrammar?.title || 'Grammar for Adults (Tutors & Parents)'}
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-emerald-200 mt-1">
                  {adultGrammar?.subtitle || 'English Grammar, Syntax & Teaching Methodology for Adults'}
                </p>

                {/* Price & Specs Banner */}
                <div className="my-5 sm:my-6 p-3.5 sm:p-4 bg-slate-900/80 rounded-2xl border border-emerald-500/30 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <p className="text-[11px] sm:text-xs text-slate-400 font-medium">One-Time Course Fee</p>
                    <p className="text-xl sm:text-3xl font-black text-brand-yellow">
                      {grammarFeeDisplay}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[11px] sm:text-xs text-slate-400 font-medium">Target Audience</p>
                    <p className="text-xs sm:text-sm font-bold text-emerald-300">{adultGrammar?.targetAge || 'Parents, Teachers & Adults'}</p>
                  </div>
                </div>

                {/* Who Can Join */}
                <div className="space-y-2 mb-5 sm:mb-6">
                  <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Who Can Join?</p>
                  <div className="space-y-1.5 text-xs sm:text-sm text-slate-300">
                    {adultGrammar?.whoCanLearn && adultGrammar.whoCanLearn.length > 0 ? (
                      adultGrammar.whoCanLearn.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </div>
                      ))
                    ) : (
                      <>
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>Parents wanting to master grammar rules to coach their children</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>Tutors seeking 19+ advanced spelling rules &amp; structured curriculum</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>Educators aiming to teach grammar with high conceptual clarity</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Schedule & Format specs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-900/60 p-3 rounded-2xl border border-slate-700/60 mb-5 sm:mb-6 font-medium text-slate-300">
                  <div>⏱ Duration: <strong className="text-white">{adultGrammar?.duration || '8 Days Live Training'}</strong></div>
                  <div>📅 Schedule: <strong className="text-white">{adultGrammar?.weeklySchedule || 'Daily (7:00 PM – 8:30 PM IST)'}</strong></div>
                  <div>⌛ Session: <strong className="text-white">{adultGrammar?.sessionDuration || '1 hour 30 mins session'}</strong></div>
                  <div>💻 Format: <strong className="text-white">{adultGrammar?.classFormat || 'Group Session (Zoom)'}</strong></div>
                </div>

                {/* Key Highlights */}
                <div className="space-y-2 mb-6">
                  <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Key Highlights</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <span>All 8 Parts of Speech &amp; Sentence Parsing</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <span>Tenses, Modals &amp; Active/Passive Voice</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <span>19+ Advanced Spelling &amp; Suffix Rules</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <span>Digital Worksheets &amp; Certificate Included</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-5 sm:pt-6 border-t border-slate-700/70">
                <div className="flex gap-2">
                  <Button
                    onClick={() => openRegisterModal('GRAMMAR')}
                    className="flex-1 rounded-xl bg-emerald-500 text-white hover:bg-emerald-600 font-black h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
                  >
                    Register for Grammar
                  </Button>
                  <a
                    href="#masterclass-syllabus"
                    className="flex-1 rounded-xl h-11 sm:h-12 text-xs font-bold border border-slate-600 text-white hover:bg-white/10 px-2 sm:px-4 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    View Syllabus
                  </a>
                </div>
                <div className="flex gap-2">
                  <a
                    href={getWhatsAppLink(`Hello! I am interested in Grammar for Adults (${adultGrammar?.duration || '8-Day Session'}, ${adultGrammar?.weeklySchedule || '7:00 PM – 8:30 PM IST'}, ${grammarFeeDisplay}). Please share details.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-2 sm:px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Us
                  </a>
                </div>
              </div>
            </div>

            {/* Additional Dynamically Added Adult Courses from Admin Panel */}
            {additionalAdultCourses.map((course) => (
              <div key={course.id} className="bg-slate-800/90 rounded-3xl p-5 sm:p-7 md:p-8 border-2 border-purple-500/50 hover:border-purple-400 transition-all shadow-2xl flex flex-col justify-between group">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <span className="px-3.5 py-1 bg-purple-500/20 text-purple-300 border border-purple-400/40 text-[11px] sm:text-xs font-black rounded-full uppercase tracking-wider">
                      {course.badge || '🎓 Certified Workshop'}
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold text-slate-300 bg-white/10 px-3 py-1 rounded-full">
                      {course.platform || 'Live Zoom'}
                    </span>
                  </div>

                  <h3 className="text-xl sm:text-3xl font-extrabold text-white mt-1">
                    {course.title}
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-purple-200 mt-1">
                    {course.subtitle || course.description}
                  </p>

                  <div className="my-5 sm:my-6 p-3.5 sm:p-4 bg-slate-900/80 rounded-2xl border border-purple-500/30 flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <p className="text-[11px] sm:text-xs text-slate-400 font-medium">Course Fee</p>
                      <p className="text-xl sm:text-3xl font-black text-brand-yellow">
                        {course.fee || (course.feeAmount ? `₹${course.feeAmount.toLocaleString('en-IN')}` : 'Enquire')}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] sm:text-xs text-slate-400 font-medium">Target Audience</p>
                      <p className="text-xs sm:text-sm font-bold text-purple-300">{course.targetAge || 'Adults & Educators'}</p>
                    </div>
                  </div>

                  {course.whoCanLearn && course.whoCanLearn.length > 0 && (
                    <div className="space-y-2 mb-5 sm:mb-6">
                      <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Who Can Join?</p>
                      <div className="space-y-1.5 text-xs sm:text-sm text-slate-300">
                        {course.whoCanLearn.map((item, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-900/60 p-3 rounded-2xl border border-slate-700/60 mb-5 sm:mb-6 font-medium text-slate-300">
                    <div>⏱ Duration: <strong className="text-white">{course.duration || 'Intensive'}</strong></div>
                    <div>📅 Schedule: <strong className="text-white">{course.weeklySchedule || 'Live Sessions'}</strong></div>
                    <div>⌛ Session: <strong className="text-white">{course.sessionDuration || '1 hour'}</strong></div>
                    <div>💻 Format: <strong className="text-white">{course.classFormat || 'Zoom'}</strong></div>
                  </div>

                  {course.topics && course.topics.length > 0 && (
                    <div className="space-y-2 mb-6">
                      <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Key Highlights</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
                        {course.topics.map((t, i) => (
                          <div key={i} className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                            <span>{t}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-5 sm:pt-6 border-t border-slate-700/70">
                  <div className="flex gap-2">
                    <Button
                      onClick={() => openRegisterModal('PHONICS', course)}
                      className="flex-1 rounded-xl bg-purple-500 text-white hover:bg-purple-600 font-black h-11 sm:h-12 text-xs sm:text-sm px-2 sm:px-4 shadow-lg transition-transform hover:scale-[1.02] cursor-pointer"
                    >
                      Register
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setSelectedCourseForDetails(course)}
                      className="flex-1 rounded-xl h-11 sm:h-12 text-xs font-bold border-slate-600 text-white hover:bg-white/10 px-2 sm:px-4 cursor-pointer"
                    >
                      View Details
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    <a
                      href={getWhatsAppLink(`Hello! I am interested in ${course.title}. Please share registration details.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2 px-2 sm:px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Us
                    </a>
                  </div>
                </div>
              </div>
            ))}

          </div>
        </div>
      </section>

      {/* 3. WHO IS THIS MASTERCLASS FOR? */}
      <section className="py-16 bg-white border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-5 space-y-4">
              <span className="px-4 py-1.5 bg-brand-light text-brand-navy font-bold text-xs uppercase tracking-wider rounded-full border border-brand-yellow/40">
                Target Audience
              </span>
              <h2 className="text-3xl font-extrabold text-brand-navy">Who Is This Masterclass For?</h2>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed font-medium">
                This program is perfect for parents, teachers, home tutors, and anyone passionate about helping children build strong reading foundations.
              </p>
              <div className="pt-2">
                <Button
                  onClick={() => setIsRegisterModalOpen(true)}
                  className="rounded-xl px-6 h-12 bg-brand-navy text-white hover:bg-brand-navy/90 font-bold text-sm"
                >
                  Register For Masterclass
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { title: 'Parents', desc: 'Desiring to guide their child’s early reading & spelling journey at home.' },
                { title: 'Teachers', desc: 'School educators seeking structured phonics strategies for classroom teaching.' },
                { title: 'Home Tutors', desc: 'Tutors wanting to expand their service offering and lesson efficiency.' },
                { title: 'Phonics Tutors', desc: 'Existing tutors seeking advanced spelling rules & structured curriculum.' },
                { title: 'Aspiring Phonics Teachers', desc: 'Individuals looking to launch their own phonics coaching business.' },
                { title: 'Reading Passionates', desc: 'Anyone passionate about helping children build strong reading foundations.' }
              ].map((who, i) => (
                <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-brand-orange shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-extrabold text-brand-navy text-sm">{who.title}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{who.desc}</p>
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>
      </section>

      {/* 4. FREQUENTLY ASKED QUESTIONS */}
      <section className="py-20 bg-slate-50 border-b border-slate-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-3 mb-12">
            <h2 className="text-3xl font-extrabold text-brand-navy">Frequently Asked Questions</h2>
            <p className="text-slate-500 text-sm">Common inquiries about the Phonics Masterclass</p>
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
                    className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-3 sm:gap-4 font-bold text-brand-navy hover:bg-slate-50 transition-colors"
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

      {/* 5. BOTTOM ENROLL NOW CTA SECTION */}
      <section className="py-14 sm:py-16 bg-brand-navy text-white text-center">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6">
          <h2 className="text-2xl sm:text-4xl font-extrabold">Ready to Start Your Phonics Teaching Journey?</h2>
          <p className="text-slate-300 text-xs sm:text-base max-w-2xl mx-auto">
            Join the Phonics Masterclass for Parents &amp; Tutors and build the knowledge and confidence to teach phonics effectively. Total fee: <strong>{phonicsFeeDisplay}</strong>.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 pt-2">
            <Button
              onClick={() => setIsRegisterModalOpen(true)}
              className="w-full sm:w-auto px-6 sm:px-8 h-12 sm:h-14 rounded-full bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-extrabold text-base sm:text-lg shadow-xl"
            >
              Enroll Now
            </Button>
            <a
              href={getWhatsAppLink(masterclassWhatsAppMsg)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-6 sm:px-8 h-12 sm:h-14 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 transition-colors"
            >
              <MessageSquare className="w-5 h-5" /> Enquire on WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* REGISTRATION MODAL */}
      {isRegisterModalOpen && (
        <div 
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 transition-all duration-300"
          onClick={(e) => { if (e.target === e.currentTarget) resetModal(); }}
        >
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in duration-200 my-auto max-h-[92vh] flex flex-col">
            
            {/* Header */}
            <div className="bg-brand-navy text-white p-6 relative shrink-0">
              <button 
                onClick={resetModal}
                className="absolute top-5 right-5 text-white/70 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
              <span className="px-3 py-1 bg-brand-yellow text-brand-navy font-bold text-xs rounded-full uppercase tracking-wider">
                Official Registration
              </span>
              <h3 className="text-2xl font-extrabold mt-2">Join Phonics Masterclass</h3>
              <p className="text-slate-300 text-xs mt-1">10-Day Live Training for Parents, Teachers &amp; Tutors</p>
            </div>

            {!isSuccess ? (
              <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                
                {/* Program Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Selected Program *</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedProgram('PHONICS')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selectedProgram === 'PHONICS'
                          ? 'border-brand-navy bg-brand-navy text-white shadow-sm'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-extrabold text-xs">Phonics Teacher Training</p>
                      <p className={`text-[11px] mt-0.5 ${selectedProgram === 'PHONICS' ? 'text-brand-yellow font-semibold' : 'text-slate-500'}`}>
                        {adultPhonics?.duration || '10 Days'} • {adultPhonics?.sessionDuration || '1 Hour'} ({phonicsFeeDisplay})
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedProgram('GRAMMAR')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selectedProgram === 'GRAMMAR'
                          ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-extrabold text-xs">Grammar for Adults</p>
                      <p className={`text-[11px] mt-0.5 ${selectedProgram === 'GRAMMAR' ? 'text-emerald-200 font-semibold' : 'text-slate-500'}`}>
                        {adultGrammar?.duration || '8 Days'} • {adultGrammar?.sessionDuration || '1h 30m'} ({grammarFeeDisplay})
                      </p>
                    </button>
                  </div>
                </div>

                {/* Course Summary */}
                <div className="p-3 bg-brand-light rounded-xl border border-brand-yellow/50 text-xs font-semibold text-slate-800 flex justify-between items-center">
                  <span>Program: <strong>{selectedCustomCourse ? selectedCustomCourse.title : (selectedProgram === 'GRAMMAR' ? 'Grammar for Adults (8 Days)' : 'Phonics Masterclass (10 Days)')}</strong></span>
                  <span className="text-brand-navy font-bold">Fee: {selectedCustomCourse ? (selectedCustomCourse.fee || `₹${selectedCustomCourse.feeAmount?.toLocaleString('en-IN') || 5500} INR`) : (selectedProgram === 'GRAMMAR' ? grammarFeeDisplay : phonicsFeeDisplay)}</span>
                </div>

                {/* Participant Type */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">I am a: *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['Parent', 'Teacher', 'Tutor', 'Other'] as ParticipantType[]).map(type => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setParticipantType(type)}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-all text-center ${
                          participantType === type
                            ? 'bg-brand-navy text-white border-brand-navy shadow-sm'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Form Inputs */}
                <Input
                  label="Full Name *"
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  error={errors.fullName}
                />

                <Input
                  label="WhatsApp / Mobile Number *"
                  placeholder="Enter phone number"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  error={errors.phone}
                />

                <Input
                  label="Email Address *"
                  type="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  error={errors.email}
                />

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
                  <p className="font-bold text-slate-800">Fee Summary:</p>
                  <p>Total Fee: <strong>{selectedCustomCourse ? (selectedCustomCourse.fee || `₹${selectedCustomCourse.feeAmount?.toLocaleString('en-IN') || 5500} INR`) : (selectedProgram === 'GRAMMAR' ? grammarFeeDisplay : phonicsFeeDisplay)}</strong></p>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-12 rounded-xl bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-extrabold text-base shadow-md flex items-center justify-center gap-2"
                >
                  {isSubmitting ? 'Processing...' : 'Register for Masterclass'}
                </Button>
              </form>
            ) : (
              <div className="p-8 text-center space-y-5">
                <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-600 animate-bounce">
                  <CheckCircle2 className="w-10 h-10" />
                </div>

                <div>
                  <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-full mb-2">
                    Masterclass Enrolled
                  </span>
                  <h3 className="text-2xl font-extrabold text-brand-navy">Registration Successful!</h3>
                  <p className="text-slate-600 text-sm max-w-md mx-auto mt-1.5 leading-relaxed">
                    Thank you, <strong>{fullName}</strong>! Your registration for the <strong>Phonics Masterclass for Parents &amp; Tutors</strong> has been confirmed.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs text-slate-700 space-y-1.5 max-w-sm mx-auto text-left">
                  <div className="flex justify-between items-center py-0.5 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Training Program</span>
                    <span className="font-bold text-brand-navy">10 Days Phonics Masterclass</span>
                  </div>
                  <div className="flex justify-between items-center py-0.5 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Session Timings</span>
                    <span className="font-bold text-slate-800">7:00 PM – 8:00 PM IST</span>
                  </div>
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-slate-500 font-medium">WhatsApp Contact</span>
                    <span className="font-bold text-emerald-700">{phone}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Our masterclass coordinator will connect with you on WhatsApp with your training schedule and orientation kit.
                </p>

                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <a
                    href={getWhatsAppLink(`Hello! I have registered for the Phonics Masterclass. Name: ${fullName}, Phone: ${phone}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors flex items-center justify-center gap-2 h-11 text-xs shadow-sm cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" /> WhatsApp Support
                  </a>
                  <Button
                    onClick={resetModal}
                    variant="outline"
                    className="rounded-xl h-11 font-bold px-6 text-xs border-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    Done
                  </Button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* STICKY BOTTOM MOBILE CTA BAR */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 flex gap-2 shadow-2xl">
        <Button
          onClick={() => setIsRegisterModalOpen(true)}
          className="flex-1 h-12 rounded-xl bg-brand-yellow text-brand-navy font-black text-sm shadow-md"
        >
          Enroll Now ({phonicsFeeDisplay})
        </Button>
        <a
          href={getWhatsAppLink(masterclassWhatsAppMsg)}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 h-12 rounded-xl bg-emerald-500 text-white font-bold text-sm flex items-center justify-center shrink-0"
        >
          <MessageSquare className="w-5 h-5" />
        </a>
      </div>

      {/* Floating Desktop WhatsApp Action */}
      <a
        href={getWhatsAppLink(masterclassWhatsAppMsg)}
        target="_blank"
        rel="noopener noreferrer"
        className="hidden sm:flex fixed bottom-6 right-6 z-40 p-4 rounded-full bg-emerald-500 text-white shadow-2xl hover:bg-emerald-600 hover:scale-110 transition-all items-center justify-center group"
        title="Enquire on WhatsApp"
      >
        <MessageSquare className="w-7 h-7" />
        <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-300 ease-in-out whitespace-nowrap text-xs font-bold ml-0 group-hover:ml-2">
          Enquire on WhatsApp
        </span>
      </a>

      {/* Course Details Modal */}
      {selectedCourseForDetails && (
        <CourseDetailsModal
          course={selectedCourseForDetails}
          isOpen={true}
          onClose={() => setSelectedCourseForDetails(null)}
          onOpenDemo={() => {
            setSelectedCourseForDetails(null);
            openRegisterModal('PHONICS');
          }}
          onOpenAdmission={(level) => {
            setSelectedCourseForDetails(null);
            openRegisterModal(level === 'GRAMMAR' ? 'GRAMMAR' : 'PHONICS');
          }}
        />
      )}

    </div>
  );
};
