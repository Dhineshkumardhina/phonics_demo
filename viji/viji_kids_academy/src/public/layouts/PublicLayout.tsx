import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Mail, Phone, MapPin, LogIn } from 'lucide-react';
import { motion, AnimatePresence, useScroll, useSpring } from 'framer-motion';
import { getWhatsAppLink } from '../../services/phonicsService';

export const PublicLayout: React.FC = () => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hoveredPath, setHoveredPath] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  // Smooth scroll progress indicator along the bottom edge of the navbar
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    restDelta: 0.001,
  });

  // Track scroll depth with state-change guard for zero redundant re-renders
  useEffect(() => {
    let lastScrolled = window.scrollY > 15;
    setIsScrolled(lastScrolled);

    const handleScroll = () => {
      const scrolled = window.scrollY > 15;
      if (scrolled !== lastScrolled) {
        lastScrolled = scrolled;
        setIsScrolled(scrolled);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Auto-close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  // Lock background scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Study Notes & Materials', path: '/products' },
    { name: 'Course for Kids', path: '/phonics' },
    { name: 'Course for Adults', path: '/phonics-masterclass' },
  ];

  const footerQuickLinks = [
    { name: 'Home', path: '/' },
    { name: 'Study Notes & Materials', path: '/products' },
    { name: 'Course for Kids', path: '/phonics' },
    { name: 'Course for Adults', path: '/phonics-masterclass' },
    { name: 'Portal Login', path: '/login' },
  ];

  return (
    <div className="min-h-screen flex flex-col font-sans bg-brand-light w-full">
      {/* Header */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${isScrolled
            ? 'bg-white/95 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.06)] border-b border-slate-200/80'
            : 'bg-white/90 backdrop-blur-md shadow-xs border-b border-slate-100'
          }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo area */}
            <div className="flex items-center">
              <Link to="/" className="flex items-center gap-2.5 sm:gap-3 group relative select-none">
                <motion.div
                  whileHover={{ scale: 1.05, rotate: -2 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  className="relative shrink-0 flex items-center justify-center"
                >
                  <span className="absolute -inset-1 rounded-full bg-brand-yellow/30 opacity-0 group-hover:opacity-100 blur-sm transition-opacity duration-300 -z-10" />
                  <div className="w-10 h-10 sm:w-12 sm:h-12 md:w-13 md:h-13 rounded-full overflow-hidden border-2 border-brand-orange/40 group-hover:border-brand-orange shadow-sm bg-white flex items-center justify-center p-0.5 transition-colors duration-300">
                    <img
                      src="/vka-logo.png"
                      alt="VIJIS KIDS ACADEMY Logo"
                      width="52"
                      height="52"
                      className="w-full h-full object-contain rounded-full transition-transform duration-300"
                    />
                  </div>
                </motion.div>
                <span className="text-sm sm:text-base md:text-lg font-extrabold text-brand-navy tracking-tight leading-tight transition-colors duration-200">
                  Vijis Kids{' '}
                  <span className="text-brand-orange group-hover:text-brand-yellow transition-colors duration-300">
                    Academy
                  </span>
                </span>
              </Link>
            </div>

            {/* Desktop Navigation with Smooth Floating Hover & Active Sliding Pill */}
            <nav
              className="hidden lg:flex items-center space-x-0.5 xl:space-x-1.5"
              onMouseLeave={() => setHoveredPath(null)}
            >
              {navLinks.map((link) => {
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.name}
                    to={link.path}
                    onMouseEnter={() => setHoveredPath(link.path)}
                    className="relative px-2.5 xl:px-4 py-2 rounded-full text-sm xl:text-base font-semibold transition-colors duration-200 select-none block"
                  >
                    {/* Hover Pill Background */}
                    {hoveredPath === link.path && (
                      <motion.span
                        layoutId="nav-hover-pill"
                        className="absolute inset-0 rounded-full bg-slate-100/90 -z-10"
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.94 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                      />
                    )}

                    {/* Active Sliding Accent Bar */}
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-indicator"
                        className="absolute bottom-0 left-3 right-3 xl:left-4 xl:right-4 h-[3px] bg-gradient-to-r from-brand-orange via-brand-yellow to-brand-orange rounded-full shadow-[0_2px_8px_rgba(247,140,107,0.55)]"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}

                    {/* Link Text */}
                    <motion.span
                      whileTap={{ scale: 0.96 }}
                      className={`inline-block text-[14px] xl:text-[15.5px] tracking-wide transition-all duration-200 ${isActive
                          ? 'text-brand-orange font-bold'
                          : 'text-slate-600 hover:text-brand-navy font-semibold'
                        }`}
                    >
                      {link.name}
                    </motion.span>
                  </Link>
                );
              })}
            </nav>

            {/* Desktop Actions */}
            <div className="hidden lg:flex items-center gap-3">
              <Link
                to="/login"
                className="group inline-flex items-center gap-2 px-4.5 py-2 rounded-xl text-sm font-bold text-white bg-brand-navy hover:bg-[#1a2f60] shadow-sm hover:shadow-md hover:shadow-brand-navy/25 transition-all duration-200 active:scale-[0.98] select-none cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-brand-yellow transition-transform duration-200 group-hover:translate-x-0.5" />
                <span>Login</span>
              </Link>
            </div>

            {/* Mobile menu button with Morphing Animated Hamburger */}
            <div className="lg:hidden flex items-center">
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="text-slate-700 hover:text-brand-orange focus:outline-none p-2.5 rounded-full hover:bg-slate-100/80 transition-colors cursor-pointer"
                aria-label="Toggle menu"
                aria-expanded={isMobileMenuOpen}
              >
                <div className="w-6 h-5 flex flex-col justify-between items-center relative">
                  <span
                    className={`h-0.5 w-6 bg-current rounded-full transform transition-all duration-300 origin-left ${isMobileMenuOpen ? 'rotate-45 translate-x-1 -translate-y-0.5' : ''
                      }`}
                  />
                  <span
                    className={`h-0.5 w-6 bg-current rounded-full transition-all duration-200 ${isMobileMenuOpen ? 'opacity-0 translate-x-2' : 'opacity-100'
                      }`}
                  />
                  <span
                    className={`h-0.5 w-6 bg-current rounded-full transform transition-all duration-300 origin-left ${isMobileMenuOpen ? '-rotate-45 translate-x-1 translate-y-0.5' : ''
                      }`}
                  />
                </div>
              </motion.button>
            </div>
          </div>
        </div>

        {/* Scroll Progress Bar at Bottom of Navbar */}
        <motion.div
          className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-brand-orange via-brand-yellow to-brand-blue origin-left z-50 pointer-events-none opacity-85 will-change-transform transform-gpu"
          style={{ scaleX }}
        />

        {/* Mobile Navigation Dropdown with AnimatePresence */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              key="mobile-nav"
              initial={{ opacity: 0, height: 0, y: -6 }}
              animate={{ opacity: 1, height: 'auto', y: 0 }}
              exit={{ opacity: 0, height: 0, y: -6 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="lg:hidden max-h-[calc(100vh-4rem)] overflow-y-auto overscroll-contain border-t border-slate-100/90 bg-white/98 backdrop-blur-xl shadow-xl"
            >
              <motion.div
                className="px-4 pt-3 pb-6 space-y-2"
                initial="closed"
                animate="open"
                variants={{
                  open: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
                  closed: { transition: { staggerChildren: 0.03, staggerDirection: -1 } },
                }}
              >
                {navLinks.map((link) => {
                  const isActive = location.pathname === link.path;
                  return (
                    <motion.div
                      key={link.name}
                      variants={{
                        open: { opacity: 1, x: 0 },
                        closed: { opacity: 0, x: -10 },
                      }}
                    >
                      <Link
                        to={link.path}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-4 py-3 rounded-2xl text-base font-bold transition-all duration-200 active:scale-[0.98] ${isActive
                            ? 'bg-brand-orange/10 text-brand-orange border-l-4 border-brand-orange pl-3.5 shadow-xs'
                            : 'text-slate-700 hover:bg-slate-50 hover:text-brand-orange'
                          }`}
                      >
                        <span>{link.name}</span>
                        {isActive && (
                          <span className="w-2 h-2 rounded-full bg-brand-orange shadow-xs" />
                        )}
                      </Link>
                    </motion.div>
                  );
                })}
                <motion.div
                  variants={{
                    open: { opacity: 1, y: 0 },
                    closed: { opacity: 0, y: 8 },
                  }}
                  className="pt-2 px-1"
                >
                  <Link
                    to="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2.5 w-full py-3 px-5 rounded-xl text-base font-bold text-white bg-brand-navy hover:bg-[#1a2f60] shadow-xs hover:shadow-md transition-all duration-200 active:scale-[0.98] select-none cursor-pointer"
                  >
                    <LogIn className="w-5 h-5 text-brand-yellow" />
                    <span>Login</span>
                  </Link>
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile backdrop */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            key="mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-brand-navy/30 backdrop-blur-xs z-30 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-grow">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-brand-navy text-white pt-12 sm:pt-16 pb-8 border-t-[8px] sm:border-t-[10px] border-brand-yellow rounded-t-[2rem] sm:rounded-t-[3rem] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-12 mb-10 sm:mb-12">

            {/* Brand Info */}
            <div className="sm:col-span-2 lg:col-span-1 space-y-4 sm:space-y-6">
              <Link to="/" className="flex items-center gap-3">
                <div className="bg-white p-2 sm:p-2.5 rounded-2xl shadow-md">
                  <img src="/vka-logo.png" alt="VIJIS KIDS ACADEMY Logo" className="h-12 sm:h-14 w-auto object-contain" />
                </div>
                <span className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  Vijis Kids <span className="text-brand-yellow">Academy</span>
                </span>
              </Link>
              <p className="text-slate-300 text-sm leading-relaxed">
                A fun and interactive online learning platform dedicated to helping every child build confidence in phonics through engaging lessons.
              </p>
              <div className="space-y-3">
                <div className="flex gap-4">
                  {/* Facebook */}
                  <a
                    href="https://www.facebook.com/share/19qjGDqrtq/"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-brand-yellow hover:text-brand-navy transition-colors text-white"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
                  </a>

                  {/* YouTube */}
                  <a
                    href="https://youtube.com/@vijiskidsacademy?si=Z6MjlCCdqq5GogOE"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="YouTube"
                    className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-brand-yellow hover:text-brand-navy transition-colors text-white"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                    </svg>
                  </a>

                  {/* Instagram */}
                  <a
                    href="https://www.instagram.com/vijis_kids_academy?xtok=NzdoczY0bmd2azdl"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-brand-yellow hover:text-brand-navy transition-colors text-white"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>
                  </a>
                </div>

                {/* Powered By Text */}
                <p className="text-xs text-slate-400">
                  powered by{' '}
                  <a
                    href="https://xerovadigitalsolutions.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand-yellow hover:text-white underline font-semibold transition-colors"
                  >
                    xerovadigitalsolutions
                  </a>
                </p>
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="text-base sm:text-xl font-bold mb-4 sm:mb-6 text-brand-yellow">Quick Links</h3>
              <ul className="space-y-3 sm:space-y-4">
                {footerQuickLinks.map((link) => (
                  <li key={link.name}>
                    <Link to={link.path} className="text-slate-300 hover:text-white hover:translate-x-2 transition-all inline-block text-sm">
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Courses */}
            <div>
              <h3 className="text-base sm:text-xl font-bold mb-4 sm:mb-6 text-brand-green">Our Courses</h3>
              <ul className="space-y-3 sm:space-y-4 text-sm">
                <li><Link to="/products" className="text-brand-yellow font-bold hover:text-white transition-colors">Documents &amp; Study Notes</Link></li>
                <li><Link to="/phonics" className="text-brand-orange font-bold hover:text-white transition-colors">Course for Kids</Link></li>
                <li><Link to="/phonics-masterclass" className="text-brand-yellow font-bold hover:text-white transition-colors">Course for Adults (Tutors &amp; Parents)</Link></li>
                <li><Link to="/phonics" className="text-slate-300 hover:text-white transition-colors">Basic Phonics</Link></li>
                <li><Link to="/phonics" className="text-slate-300 hover:text-white transition-colors">Advanced Phonics</Link></li>
                <li><Link to="/phonics" className="text-slate-300 hover:text-white transition-colors">Advanced Grammar</Link></li>
                <li><Link to="/phonics-masterclass#masterclass-details" className="text-slate-300 hover:text-white transition-colors">Grammar for Adults</Link></li>
              </ul>
            </div>

            {/* Contact Info */}
            <div className="sm:col-span-2 lg:col-span-1">
              <h3 className="text-base sm:text-xl font-bold mb-4 sm:mb-6 text-brand-orange">Contact Us</h3>
              <ul className="space-y-3 sm:space-y-4 text-sm">
                <li className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 shrink-0 mt-0.5" />
                  <span className="text-slate-300">75B, Gandhi Nagar, Tindivanam, Tamil Nadu, India</span>
                </li>
                <li className="flex items-center gap-3">
                  <Phone className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 shrink-0" />
                  <a href={getWhatsAppLink("Hello! I would like to inquire about Vijis Kids Academy.")} target="_blank" rel="noopener noreferrer" className="text-slate-300 hover:text-brand-yellow transition-colors">
                    +91 82208 53392
                  </a>
                </li>
                <li className="flex items-center gap-3">
                  <Mail className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 shrink-0" />
                  <a href="mailto:vijiskidsacademy@gmail.com" className="text-slate-300 hover:text-brand-yellow transition-colors break-all">vijiskidsacademy@gmail.com</a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 sm:pt-8 border-t border-white/10 text-center flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <p className="text-slate-400 text-xs sm:text-sm">
                &copy; {new Date().getFullYear()} Vijis Kids Academy. All rights reserved.
              </p>
              <p className="text-slate-400 text-xs">
                powered by{' '}
                <a
                  href="https://xerovadigitalsolutions.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-yellow hover:text-white underline font-semibold transition-colors"
                >
                  xerovadigitalsolutions
                </a>
              </p>
            </div>
            <div className="flex gap-4 sm:gap-6 text-xs sm:text-sm text-slate-400">
              <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-white transition-colors">Terms of Service</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

