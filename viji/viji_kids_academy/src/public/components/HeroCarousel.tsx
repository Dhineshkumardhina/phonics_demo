import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Link } from 'react-router-dom';

const slides = [
  {
    id: 1,
    image: '/images/phonics-kids-bg.webp',
    title: 'Master Phonics & Early Reading',
    subtitle: 'Fun and interactive 1-on-1 lessons designed to help every child learn letter sounds and read with confidence.',
    bgColor: 'bg-brand-blue/10',
  },
  {
    id: 2,
    image: '/images/grammar-kids-bg.webp',
    title: 'Fun English & Grammar for Kids',
    subtitle: 'Discover the joy of reading, sentence building, and vocabulary through engaging storybooks and grammar games.',
    bgColor: 'bg-brand-yellow/10',
  },
  {
    id: 3,
    image: '/images/phonics-masterclass-bg.webp',
    title: 'Phonics & Grammar Masterclass',
    subtitle: 'Comprehensive 10-day certification training for parents and tutors to become certified phonics educators.',
    bgColor: 'bg-brand-green/10',
  }
];

export const HeroCarousel: React.FC = () => {
  const [current, setCurrent] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchEndX, setTouchEndX] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
    }, 5500);
    return () => clearInterval(timer);
  }, [isPaused]);

  const prevSlide = () => {
    setCurrent((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  };

  const nextSlide = () => {
    setCurrent((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchEndX(null);
    setTouchStartX(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEndX(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStartX === null || touchEndX === null) return;
    const diff = touchStartX - touchEndX;
    if (diff > 45) {
      nextSlide();
    } else if (diff < -45) {
      prevSlide();
    }
  };

  return (
    <div 
      className="relative w-full min-h-[480px] sm:min-h-[540px] md:h-[620px] overflow-hidden bg-brand-light rounded-b-[2rem] md:rounded-b-[3.5rem] shadow-sm select-none touch-pan-y"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={current}
          initial={{ opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 gpu-layer"
        >
          {/* Background Image with Overlay */}
          <div className="absolute inset-0">
            <img 
              src={slides[current].image} 
              alt={slides[current].title} 
              className="w-full h-full object-cover"
              loading={current === 0 ? "eager" : "lazy"}
              decoding="async"
              // @ts-expect-error fetchpriority standard
              fetchpriority={current === 0 ? "high" : "auto"}
            />
            <div className={`absolute inset-0 ${slides[current].bgColor} backdrop-blur-[2px] bg-white/40`}></div>
          </div>
          
          {/* Content */}
          <div className="relative z-10 h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-center items-start pt-6 pb-14 sm:py-10 md:py-0">
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-xl bg-white/92 backdrop-blur-md p-5 sm:p-7 md:p-8 rounded-[1.5rem] sm:rounded-[1.75rem] shadow-xl border-2 sm:border-[3px] border-white text-left"
            >
              <span className="inline-block px-3 py-1 rounded-full bg-brand-orange/10 text-brand-orange font-bold text-xs uppercase tracking-wider mb-2.5">
                Vijis Kids Academy
              </span>
              <h1 className="text-xl sm:text-3xl md:text-4xl font-black text-brand-navy leading-tight tracking-tight mb-2 sm:mb-3">
                {slides[current].title}
              </h1>
              <p className="text-xs sm:text-base md:text-lg text-slate-700 mb-4 sm:mb-6 font-medium leading-relaxed">
                {slides[current].subtitle}
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                <Link to="/phonics" className="w-full sm:w-auto">
                  <Button className="w-full sm:w-auto bg-brand-orange text-white hover:bg-brand-orange/90 rounded-full px-5 py-2.5 sm:px-6 sm:py-3 h-auto text-sm sm:text-base font-bold shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all">
                    Find a Course
                  </Button>
                </Link>
                <Link to="/phonics-masterclass" className="w-full sm:w-auto">
                  <Button variant="outline" className="w-full sm:w-auto border-2 border-brand-navy text-brand-navy hover:bg-brand-navy hover:text-white rounded-full px-4 py-2.5 sm:px-5 sm:py-3 h-auto text-xs sm:text-base font-bold transition-all">
                    Masterclass
                  </Button>
                </Link>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Controls */}
      <div className="absolute bottom-6 right-4 sm:right-8 z-20 hidden sm:flex gap-3">
        <button 
          onClick={prevSlide}
          className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-white text-brand-navy flex items-center justify-center shadow-lg hover:bg-brand-yellow hover:text-white transition-colors"
          aria-label="Previous slide"
        >
          <ChevronLeft className="w-6 h-6 md:w-8 md:h-8" />
        </button>
        <button 
          onClick={nextSlide}
          className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-white text-brand-navy flex items-center justify-center shadow-lg hover:bg-brand-yellow hover:text-white transition-colors"
          aria-label="Next slide"
        >
          <ChevronRight className="w-6 h-6 md:w-8 md:h-8" />
        </button>
      </div>

      {/* Dots */}
      <div className="absolute bottom-5 sm:bottom-8 left-1/2 -translate-x-1/2 z-20 flex gap-2 sm:gap-3 items-center">
        {slides.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setCurrent(idx)}
            className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
              current === idx ? 'bg-brand-orange w-8 shadow-sm' : 'bg-brand-navy/35 hover:bg-brand-navy/50 w-2.5'
            }`}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>
    </div>
  );
};
