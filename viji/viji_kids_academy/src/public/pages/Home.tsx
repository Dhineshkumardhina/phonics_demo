import React, { useEffect, useState, lazy, Suspense } from 'react';
import { HeroCarousel } from '../components/HeroCarousel';
import { CourseCard } from '../components/CourseCard';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { PhonicsService } from '../../services/phonicsService';
import type { PhonicsCourse } from '../../types/phonics.types';

// Lazy load below-the-fold heavy sections for instantaneous initial page paint
const HomeResourcesSection = lazy(() =>
  import('../components/HomeResourcesSection').then(m => ({ default: m.HomeResourcesSection }))
);
const PlatformOverview = lazy(() =>
  import('../components/PlatformOverview').then(m => ({ default: m.PlatformOverview }))
);

export const Home: React.FC = () => {
  const [courses, setCourses] = useState<PhonicsCourse[]>(() => PhonicsService.getCourses());

  useEffect(() => {
    const refresh = () => {
      PhonicsService.fetchCourses().then((data) => {
        if (data && data.length) setCourses(data);
      });
    };
    refresh();

    window.addEventListener('vka_courses_updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('vka_courses_updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const phonicsCourse = courses.find((c) => 
    c.id === 'phonics-level-1' || c.id === 'course-level-1' || (c as any).code === 'PHONICS-L1' || 
    c.title.trim().toLowerCase() === 'basic phonics'
  ) || courses.find(c => c.level === 'LEVEL_1');

  const tamilCourse = courses.find((c) => 
    c.id === 'course-tamil-phonics-kids' || (c as any).code?.includes('TAMIL') || 
    c.title.toLowerCase().includes('tamil')
  );

  const masterclassCourse = courses.find((c) => 
    c.id === 'course-adult-phonics' || (c as any).code === 'MASTERCLASS-01' || 
    (c.audience === 'ADULTS' && c.title.toLowerCase().includes('phonics'))
  );

  const mainCourseIds = new Set([
    phonicsCourse?.id,
    tamilCourse?.id,
    masterclassCourse?.id,
    'phonics-level-1',
    'course-level-1',
    'course-tamil-phonics-kids',
    'course-adult-phonics'
  ].filter(Boolean));

  const mainTitles = new Set([
    phonicsCourse?.title?.trim().toLowerCase(),
    tamilCourse?.title?.trim().toLowerCase(),
    masterclassCourse?.title?.trim().toLowerCase(),
  ].filter(Boolean));

  const otherCourses = courses.filter((c) => 
    !mainCourseIds.has(c.id) && 
    !mainTitles.has(c.title?.trim().toLowerCase())
  );

  return (
    <div className="bg-brand-light relative font-sans">
      
      {/* 1. Hero Section */}
      <HeroCarousel />

      {/* 2. Explore Our Courses Section */}
      <section className="py-12 sm:py-16 md:py-20 relative z-10 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10 sm:mb-14 max-w-3xl mx-auto">
            <span className="px-3.5 py-1.5 rounded-full bg-brand-orange/10 text-brand-orange font-bold text-xs uppercase tracking-wider">
              Enrolling Now
            </span>
            <motion.h2 
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-2xl sm:text-4xl md:text-5xl font-black text-brand-navy mt-3 tracking-tight"
            >
              Explore Our Courses
            </motion.h2>
            <div className="w-20 sm:w-24 h-1.5 bg-brand-yellow mx-auto mt-3 sm:mt-4 rounded-full"></div>
            <p className="mt-3 sm:mt-4 text-sm sm:text-lg text-slate-600 font-medium">
              Engaging, interactive, and structured programs tailored for young children and aspiring educators.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 max-w-7xl mx-auto items-stretch">
            {/* Primary Phonics Kids */}
            <CourseCard
              title={phonicsCourse?.title || "Phonics for Kids (Level 1 & 2)"}
              description={phonicsCourse?.subtitle || phonicsCourse?.description || "Interactive 1-on-1 sessions covering 42 letter sounds, tactile sound blending, pronunciation, and early reading fluency."}
              illustration="/images/phonics-kids-bg.webp"
              color="border-brand-blue"
              badge={phonicsCourse?.targetAge || "Ages 4.5 – 8+ Years"}
              highlights={
                phonicsCourse?.topics && phonicsCourse.topics.length > 0
                  ? phonicsCourse.topics.slice(0, 4)
                  : [
                      '42 Letter Sounds',
                      'Sound Blending (CVC)',
                      'Segmenting & Spelling',
                      'Storybook Reading'
                    ]
              }
              delay={0.1}
              link="/phonics"
            />

            {/* Tamil Phonics */}
            <CourseCard
              title={tamilCourse?.title || "Tamil Phonics for Kids"}
              description={tamilCourse?.subtitle || tamilCourse?.description || "Online 1-on-1 class covering உயிர், மெய் & உயிர்மெய் எழுத்துகள், sound recognition, and independent word reading & writing."}
              illustration="/images/phonics-kids-bg.webp"
              color="border-amber-400"
              badge={tamilCourse?.targetAge ? `1-on-1 • ${tamilCourse.targetAge}` : "1-on-1 • Ages 2–6+ Yrs"}
              highlights={
                tamilCourse?.topics && tamilCourse.topics.length > 0
                  ? [
                      tamilCourse.topics[0] || 'உயிர், மெய், உயிர்மெய்',
                      tamilCourse.topics[1] || 'Sound Recognition',
                      tamilCourse.weeklySchedule || 'Weekly 2 classes',
                      tamilCourse.fee || '₹4,000 / mo (8 sessions)'
                    ]
                  : [
                      'உயிர், மெய், உயிர்மெய்',
                      'Sound Recognition',
                      'Word Reading & Writing',
                      tamilCourse?.fee || '₹4,000 / mo (8 sessions)'
                    ]
              }
              delay={0.15}
              link="/phonics"
            />

            {/* Teacher Masterclass */}
            <CourseCard
              title={masterclassCourse?.title || "Phonics & Grammar Masterclass"}
              description={masterclassCourse?.subtitle || masterclassCourse?.description || "Specialized 10-day certification workshop for parents and tutors to master phonics teaching methodologies and 19 spelling rules."}
              illustration="/images/phonics-masterclass-bg.webp"
              color="border-brand-orange"
              badge={masterclassCourse?.targetAge || "Teacher Certification"}
              highlights={
                masterclassCourse?.topics && masterclassCourse.topics.length > 0
                  ? masterclassCourse.topics.slice(0, 4)
                  : [
                      'Teaching Methodology',
                      'Digraphs & Diphthongs',
                      '19 Spelling Rules',
                      'Jolly Phonics Toolkit'
                    ]
              }
              delay={0.2}
              link="/phonics-masterclass"
            />

            {/* Other Courses (Grammar, Adult Grammar, and custom admin courses) */}
            {otherCourses.map((c, idx) => (
              <CourseCard
                key={c.id}
                title={c.title}
                description={c.subtitle || c.description || 'Comprehensive interactive learning with structured curriculum.'}
                illustration={c.audience === 'ADULTS' ? '/images/phonics-masterclass-bg.webp' : '/images/phonics-kids-bg.webp'}
                color={c.audience === 'ADULTS' ? 'border-purple-500' : 'border-brand-blue'}
                badge={c.badge || c.targetAge || (c.audience === 'ADULTS' ? 'Adults & Educators' : 'Kids Program')}
                highlights={
                  c.topics && c.topics.length > 0
                    ? c.topics.slice(0, 4)
                    : ([c.duration, c.weeklySchedule, c.fee].filter(Boolean) as string[])
                }
                delay={0.25 + idx * 0.05}
                link={c.audience === 'ADULTS' ? "/phonics-masterclass" : "/phonics"}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 3. Learning Resources & Study Notes Section (Deferred load) */}
      <Suspense fallback={
        <div className="py-16 md:py-20 bg-slate-50 border-b border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-10">
              <div className="h-6 w-48 bg-slate-200/70 rounded-full mx-auto mb-3 animate-pulse" />
              <div className="h-10 w-72 sm:w-96 bg-slate-200/80 rounded-2xl mx-auto mb-4 animate-pulse" />
              <div className="h-4 w-64 bg-slate-200/60 rounded-full mx-auto animate-pulse" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm h-80 animate-pulse space-y-4">
                  <div className="h-6 w-24 bg-slate-100 rounded-full" />
                  <div className="h-6 w-4/5 bg-slate-200 rounded-xl" />
                  <div className="h-16 w-full bg-slate-100 rounded-xl" />
                  <div className="h-20 w-full bg-slate-50 rounded-2xl" />
                </div>
              ))}
            </div>
          </div>
        </div>
      }>
        <HomeResourcesSection />
      </Suspense>

      {/* 4. Parents' Feedback Section (Deferred load) */}
      <Suspense fallback={null}>
        <PlatformOverview />
      </Suspense>

      {/* 5. Final CTA Strip */}
      <div className="bg-brand-orange text-white py-12 md:py-14 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 md:gap-8 text-center md:text-left">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black mb-2 tracking-tight">Ready to start learning?</h2>
            <p className="text-base sm:text-lg opacity-90 font-medium">Empowering young readers and parents with structured phonics learning.</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto">
            <Link to="/phonics" className="w-full sm:w-auto">
              <button className="w-full sm:w-auto bg-white text-brand-orange hover:bg-brand-light font-bold text-base sm:text-lg px-8 py-3.5 rounded-full shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all text-center">
                Explore Curriculum
              </button>
            </Link>
            <Link to="/login" className="w-full sm:w-auto">
              <button className="w-full sm:w-auto bg-brand-navy text-white hover:bg-slate-900 font-bold text-base sm:text-lg px-6 py-3.5 rounded-full shadow-md transition-all text-center">
                Portal Login
              </button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
