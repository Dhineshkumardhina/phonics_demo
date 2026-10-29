import React, { useState, useEffect } from 'react';
import { X, CheckCircle, MessageSquare, BookOpen } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import type { PhonicsCourse, PhonicsLevel, ClassTimingSlot } from '../../types/phonics.types';
import { PhonicsService, getWhatsAppLink } from '../../services/phonicsService';

export interface ProgramInfo {
  level: PhonicsLevel;
  name: string;
  badge: string;
  age: string;
  duration: string;
  fee: string;
  schedule: string;
  format: string;
  tagline: string;
}

export const PROGRAM_INFO_MAP: Record<PhonicsLevel, ProgramInfo> = {
  LEVEL_1: {
    level: 'LEVEL_1',
    name: 'Basic Phonics',
    badge: 'Level 1 Foundation',
    age: '4.5 to 6 years',
    duration: '5 to 6 months',
    fee: 'From ₹1,000 / mo',
    schedule: 'Weekly 2 classes (1 hr/session)',
    format: 'Zoom (1-on-1 & Small Group)',
    tagline: '42 Letter Sounds, Sound Blending & Foundation Reading'
  },
  LEVEL_2: {
    level: 'LEVEL_2',
    name: 'Advanced Phonics',
    badge: 'Level 2 Fluency',
    age: 'Above 6 years',
    duration: '5 to 6 months',
    fee: 'From ₹1,000 / mo',
    schedule: 'Weekly 2 classes (1 hr/session)',
    format: 'Zoom (1-on-1 & Small Group)',
    tagline: 'Alternative Sounds, Spelling Rules & Advanced Fluency'
  },
  GRAMMAR: {
    level: 'GRAMMAR',
    name: 'Advanced Grammar',
    badge: 'Grammar & Writing',
    age: '6 to 17 years',
    duration: '8 to 10 months',
    fee: 'From ₹1,000 / mo',
    schedule: 'Weekly 2 classes (1 hr/session)',
    format: 'Zoom (1-on-1 & Small Group)',
    tagline: 'English Grammar, Vocabulary & Composition Mastery'
  },
  TAMIL_PHONICS: {
    level: 'TAMIL_PHONICS',
    name: 'Tamil Phonics for Kids',
    badge: '1-on-1 Online Class',
    age: '2 to 6+ years',
    duration: '6 to 8 months',
    fee: '₹4,000 / mo (8 sessions)',
    schedule: 'Weekly 2 classes (1 hr/session)',
    format: 'One-to-One Session (Zoom)',
    tagline: 'உயிர், மெய், உயிர்மெய் எழுத்துகள் & Word Reading'
  },
  ADULT_PHONICS: {
    level: 'ADULT_PHONICS',
    name: 'Adult Phonics Certification',
    badge: 'Teacher Training',
    age: 'Adults & Educators',
    duration: '10 Days Intensive',
    fee: '₹5,500 One-time',
    schedule: 'Online Interactive Sessions',
    format: 'Live Video Training',
    tagline: 'Phonics Teaching Methodology & Jolly Phonics Toolkit'
  },
  ADULT_GRAMMAR: {
    level: 'ADULT_GRAMMAR',
    name: 'Adult Grammar Certification',
    badge: 'Educator Masterclass',
    age: 'Adults & Educators',
    duration: '10 Days Intensive',
    fee: '₹5,500 One-time',
    schedule: 'Online Interactive Sessions',
    format: 'Live Video Training',
    tagline: 'Grammar Pedagogy, 19 Spelling Rules & Language Mastery'
  }
};

export const COURSE_SCHEDULE_OPTIONS = [
  { label: 'Monday & Tuesday (4:00 – 5:00 PM IST)', day: 'MONDAY - TUESDAY', time: '4 – 5 PM IST' },
  { label: 'Monday & Tuesday (5:00 – 6:00 PM IST)', day: 'MONDAY - TUESDAY', time: '5 – 6 PM IST' },
  { label: 'Wednesday & Thursday (4:00 – 5:00 PM IST)', day: 'WEDNESDAY - THURSDAY', time: '4 – 5 PM IST' },
  { label: 'Wednesday & Thursday (5:00 – 6:00 PM IST)', day: 'WEDNESDAY - THURSDAY', time: '5 – 6 PM IST' },
  { label: 'Friday Evening (5:00 – 6:00 PM IST)', day: 'FRIDAY', time: '5 – 6 PM IST' },
  { label: 'Flexible Timing (Discuss on WhatsApp)', day: 'CUSTOM DAYTIME', time: 'Flexible' },
];

// COURSE DETAILS MODAL
interface CourseDetailsModalProps {
  course: PhonicsCourse | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenDemo: (courseLevel: PhonicsLevel) => void;
  onOpenAdmission: (courseLevel: PhonicsLevel) => void;
}

export const CourseDetailsModal: React.FC<CourseDetailsModalProps> = ({
  course,
  isOpen,
  onClose,
  onOpenDemo,
  onOpenAdmission
}) => {
  if (!isOpen || !course) return null;

  const whatsappMsg = course.level === 'GRAMMAR'
    ? 'Hello, I am interested in Advanced Grammar course. I would like to know more about the course and available timings.'
    : course.level === 'LEVEL_1'
    ? 'Hello, I am interested in Basic Phonics. I would like to know more about the course and available timings.'
    : 'Hello, I am interested in Advanced Phonics. I would like to know more about the course and available timings.';

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 transition-all duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in duration-200">
        
        {/* Header */}
        <div className="sticky top-0 bg-white px-6 py-5 border-b border-slate-100 flex items-center justify-between z-10">
          <div>
            <span className="inline-block px-3 py-1 bg-brand-yellow/20 text-brand-navy font-bold text-xs rounded-full mb-1">
              {course.level === 'GRAMMAR' ? 'ADVANCED GRAMMAR' : course.level === 'LEVEL_1' ? 'BASIC PHONICS' : course.level === 'ADULT_PHONICS' ? 'PHONICS MASTERCLASS (ADULTS)' : course.level === 'ADULT_GRAMMAR' ? 'GRAMMAR FOR ADULTS' : course.level === 'TAMIL_PHONICS' ? 'TAMIL PHONICS' : 'ADVANCED PHONICS'}
            </span>
            <h2 className="text-2xl font-extrabold text-brand-navy">{course.title}</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Overview */}
          <div className="bg-brand-light p-4 rounded-2xl border border-brand-yellow/30">
            <h3 className="font-bold text-brand-navy text-lg mb-2 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-brand-orange" /> Course Overview
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Designed specifically for young learners to build strong reading, writing, and phonemic awareness through engaging one-to-one online instruction on Zoom.
            </p>
          </div>

          {/* Key Quick Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs text-slate-500 font-medium">Age Group</p>
              <p className="text-sm font-bold text-brand-navy mt-0.5">{course.targetAge}</p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs text-slate-500 font-medium">Duration</p>
              <p className="text-sm font-bold text-brand-navy mt-0.5">{course.duration}</p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs text-slate-500 font-medium">Schedule</p>
              <p className="text-sm font-bold text-brand-navy mt-0.5">{course.weeklySchedule}</p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs text-slate-500 font-medium">{course.audience === 'ADULTS' ? 'Course Fee' : 'Monthly Fee'}</p>
              <p className="text-sm font-bold text-brand-orange mt-0.5">{course.fee}</p>
            </div>
          </div>

          {/* Batch Pricing Breakdown */}
          {course.level === 'TAMIL_PHONICS' && (
            <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-brand-navy uppercase tracking-wider">Format &amp; Fee Structure</span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">Free Demo Available</span>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-amber-200/80 shadow-xs flex justify-between items-center">
                <div>
                  <p className="text-xs font-bold text-slate-700">• One-to-One Online Session</p>
                  <p className="text-[11px] text-slate-500">Weekly 2 classes (1 hour session) • 6 to 8 months</p>
                </div>
                <div className="text-right">
                  <p className="text-base font-black text-brand-navy">₹4,000 <span className="text-xs font-normal text-slate-500">/ mo</span></p>
                  <p className="text-[10px] text-emerald-600 font-bold">8 sessions per month</p>
                </div>
              </div>
            </div>
          )}

          {(course.level === 'LEVEL_1' || course.level === 'LEVEL_2' || course.level === 'GRAMMAR') && (
            <div className="bg-brand-light/60 p-4 rounded-2xl border border-brand-yellow/30">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold text-brand-navy uppercase tracking-wider">Session Options & Fees</span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Starts at ₹1,000 / mo</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <span className="text-xs font-semibold text-slate-600">• One-to-One Session</span>
                  <span className="text-sm font-extrabold text-brand-navy mt-1">₹4,500 <span className="text-xs font-normal text-slate-500">/ mo</span></span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <span className="text-xs font-semibold text-slate-600">• 1:3 Small Group</span>
                  <span className="text-sm font-extrabold text-brand-navy mt-1">₹1,500 <span className="text-xs font-normal text-slate-500">/ mo</span></span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <span className="text-xs font-semibold text-slate-600">• 1:5 Group Session</span>
                  <span className="text-sm font-extrabold text-brand-navy mt-1">₹1,000 <span className="text-xs font-normal text-slate-500">/ mo</span></span>
                </div>
              </div>
            </div>
          )}

          {/* Who Can Learn */}
          <div>
            <h4 className="font-bold text-slate-900 mb-2 text-base">Who Can Learn?</h4>
            <ul className="space-y-2">
              {course.whoCanLearn.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-600">
                  <CheckCircle className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Format & Platform */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200">
              <h5 className="font-bold text-slate-800 text-sm">Class Format</h5>
              <p className="text-sm text-slate-600 mt-1">{course.classFormat} (Personalized Attention)</p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200">
              <h5 className="font-bold text-slate-800 text-sm">Platform</h5>
              <p className="text-sm text-slate-600 mt-1">{course.platform} (Live Interactive Online)</p>
            </div>
          </div>

          {/* Topics Covered */}
          <div>
            <h4 className="font-bold text-slate-900 mb-3 text-base flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-brand-blue" /> Topics Covered
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {course.topics.map((topic, i) => (
                <div key={i} className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl text-sm font-medium text-slate-700 border border-slate-100">
                  <span className="w-6 h-6 rounded-full bg-brand-yellow/30 text-brand-navy font-bold text-xs flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span>{topic}</span>
                </div>
              ))}
            </div>
          </div>

          {/* CTAs */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5 sm:gap-3">
            <Button
              onClick={() => { onClose(); onOpenDemo(course.level); }}
              className="w-full sm:flex-1 rounded-xl bg-brand-yellow text-brand-navy hover:bg-brand-yellow/90 font-bold h-12 text-sm shadow-sm"
            >
              Book Free Demo ({course.title})
            </Button>
            <Button
              onClick={() => { onClose(); onOpenAdmission(course.level); }}
              className="w-full sm:flex-1 rounded-xl bg-brand-navy text-white hover:bg-slate-800 font-bold h-12 text-sm shadow-md"
            >
              Register for {course.title}
            </Button>
            <a
              href={getWhatsAppLink(whatsappMsg)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-500 text-white font-bold hover:bg-emerald-600 transition-colors flex items-center justify-center gap-2 shrink-0 h-12"
            >
              <MessageSquare className="w-5 h-5" /> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};


// FREE DEMO MODAL
interface FreeDemoModalProps {
  isOpen: boolean;
  initialLevel?: PhonicsLevel;
  timings: ClassTimingSlot[];
  onClose: () => void;
}

export const FreeDemoModal: React.FC<FreeDemoModalProps> = ({
  isOpen,
  initialLevel = 'LEVEL_1',
  timings: _timings,
  onClose
}) => {
  const [selectedLevel, setSelectedLevel] = useState<PhonicsLevel>(initialLevel);
  const [parentName, setParentName] = useState('');
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedScheduleIndex, setSelectedScheduleIndex] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen && initialLevel) {
      setSelectedLevel(initialLevel);
    }
  }, [isOpen, initialLevel]);

  const resetAndClose = () => {
    setIsSubmitted(false);
    setParentName('');
    setChildName('');
    setChildAge('');
    setPhone('');
    setSelectedScheduleIndex(0);
    setErrors({});
    onClose();
  };

  if (!isOpen) return null;

  const currentProgram = PROGRAM_INFO_MAP[selectedLevel] || PROGRAM_INFO_MAP.LEVEL_1;
  const currentSchedule = COURSE_SCHEDULE_OPTIONS[selectedScheduleIndex] || COURSE_SCHEDULE_OPTIONS[0];

  const validateForm = () => {
    const errs: Record<string, string> = {};
    if (!childName.trim() || childName.trim().length < 2) {
      errs.childName = "Child's name is required";
    }
    if (!childAge.trim()) {
      errs.childAge = "Age is required (e.g. 5 yrs)";
    }
    if (!parentName.trim() || parentName.trim().length < 2) {
      errs.parentName = "Parent's name is required";
    }
    if (!phone.trim() || !/^\+?[0-9\s-]{8,15}$/.test(phone.trim())) {
      errs.phone = "Valid WhatsApp number is required";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    PhonicsService.addDemoRequest({
      parentName: parentName.trim(),
      childName: childName.trim(),
      childAge: childAge.trim(),
      phone: phone.trim(),
      email: '',
      courseLevel: selectedLevel,
      preferredDay: currentSchedule.day,
      preferredTime: currentSchedule.time,
      message: ''
    });

    setIsSubmitted(true);
  };

  const demoWhatsAppMsg = `Hello! I have booked a free demo for ${childName || 'my child'} for ${currentProgram.name} on ${currentSchedule.label}. Kindly confirm the demo timing ☺️.`;

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 transition-all duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) resetAndClose(); }}
    >
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in duration-200 my-auto max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block px-2 py-0.5 bg-emerald-50 text-emerald-800 font-bold text-[10px] rounded-md uppercase tracking-wider border border-emerald-200/60">
                100% Free Demo
              </span>
              <span className="text-xs text-slate-400 font-medium">• 1-on-1 on Zoom</span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
              Book Free Demo — {currentProgram.name}
            </h3>
          </div>
          <button 
            onClick={resetAndClose}
            className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isSubmitted ? (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
            
            {/* Quick Course Selector Tag */}
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
              <span className="text-slate-600 font-medium">
                {currentProgram.name} ({currentProgram.age})
              </span>
              <select
                value={selectedLevel}
                onChange={e => setSelectedLevel(e.target.value as PhonicsLevel)}
                className="text-xs font-bold text-brand-navy hover:text-brand-orange bg-transparent border-0 cursor-pointer focus:outline-none"
              >
                {Object.values(PROGRAM_INFO_MAP).map(prog => (
                  <option key={prog.level} value={prog.level}>
                    Switch to {prog.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Child Details */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Input
                  label="Child's Full Name *"
                  placeholder="Enter child's full name"
                  value={childName}
                  onChange={e => setChildName(e.target.value)}
                  error={errors.childName}
                />
              </div>
              <div>
                <Input
                  label="Age *"
                  placeholder="e.g. 5 yrs"
                  value={childAge}
                  onChange={e => setChildAge(e.target.value)}
                  error={errors.childAge}
                />
              </div>
            </div>

            {/* Parent Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Parent's Name *"
                placeholder="Enter parent's full name"
                value={parentName}
                onChange={e => setParentName(e.target.value)}
                error={errors.parentName}
              />
              <Input
                label="WhatsApp Number *"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                error={errors.phone}
              />
            </div>

            {/* Preferred Batch Timing */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Preferred Demo Timing (IST)
              </label>
              <select
                value={selectedScheduleIndex}
                onChange={e => setSelectedScheduleIndex(Number(e.target.value))}
                className="w-full h-11 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/40 cursor-pointer"
              >
                {COURSE_SCHEDULE_OPTIONS.map((slot, idx) => (
                  <option key={idx} value={idx}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Submit Action */}
            <div className="pt-2 space-y-2">
              <Button
                type="submit"
                className="w-full h-11 rounded-xl bg-brand-yellow text-brand-navy hover:bg-amber-400 font-extrabold text-sm shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                Book Free Demo Session &rarr;
              </Button>
              <p className="text-[11px] text-slate-400 text-center font-medium">
                ✓ 30-min live 1-on-1 session on Zoom • Zero commitment
              </p>
            </div>
          </form>
        ) : (
          <div className="p-7 text-center space-y-4">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-100 shadow-xs">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div>
              <span className="inline-block px-2.5 py-0.5 bg-emerald-100 text-emerald-800 font-bold text-[11px] rounded-full mb-1.5">
                Demo Booked
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Demo Request Confirmed!
              </h3>
              <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                Thank you, <strong>{parentName}</strong>! Your demo request for <strong>{childName}</strong> is confirmed.
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-700 space-y-1.5 max-w-xs mx-auto text-left">
              <div className="flex justify-between py-0.5 border-b border-slate-200/50">
                <span className="text-slate-500">Course</span>
                <span className="font-bold text-brand-navy">{currentProgram.name}</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-slate-200/50">
                <span className="text-slate-500">Slot</span>
                <span className="font-bold text-slate-800">{currentSchedule.time}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-slate-500">WhatsApp</span>
                <span className="font-bold text-emerald-700">{phone}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Our coordinator will share your Zoom demo link directly on WhatsApp.
            </p>

            <div className="pt-1 flex gap-2.5">
              <a
                href={getWhatsAppLink(demoWhatsAppMsg)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Support
              </a>
              <Button
                type="button"
                onClick={resetAndClose}
                variant="outline"
                className="h-10 rounded-xl font-bold text-xs px-5 border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                Done
              </Button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};


// ADMISSION FORM MODAL
interface AdmissionModalProps {
  isOpen: boolean;
  initialLevel?: PhonicsLevel;
  timings: ClassTimingSlot[];
  onClose: () => void;
}

export const AdmissionModal: React.FC<AdmissionModalProps> = ({
  isOpen,
  initialLevel = 'LEVEL_1',
  timings: _timings,
  onClose
}) => {
  const [selectedLevel, setSelectedLevel] = useState<PhonicsLevel>(initialLevel);
  const [parentName, setParentName] = useState('');
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedScheduleIndex, setSelectedScheduleIndex] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen && initialLevel) {
      setSelectedLevel(initialLevel);
    }
  }, [isOpen, initialLevel]);

  const resetAndClose = () => {
    setIsSubmitted(false);
    setParentName('');
    setChildName('');
    setChildAge('');
    setPhone('');
    setSelectedScheduleIndex(0);
    setErrors({});
    onClose();
  };

  if (!isOpen) return null;

  const currentProgram = PROGRAM_INFO_MAP[selectedLevel] || PROGRAM_INFO_MAP.LEVEL_1;
  const currentSchedule = COURSE_SCHEDULE_OPTIONS[selectedScheduleIndex] || COURSE_SCHEDULE_OPTIONS[0];

  const validateForm = () => {
    const errs: Record<string, string> = {};
    if (!childName.trim() || childName.trim().length < 2) {
      errs.childName = "Child's name is required";
    }
    if (!childAge.trim()) {
      errs.childAge = "Age is required (e.g. 5 yrs)";
    }
    if (!parentName.trim() || parentName.trim().length < 2) {
      errs.parentName = "Parent's name is required";
    }
    if (!phone.trim() || !/^\+?[0-9\s-]{8,15}$/.test(phone.trim())) {
      errs.phone = "Valid WhatsApp number is required";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    PhonicsService.addAdmissionRequest({
      parentName: parentName.trim(),
      childName: childName.trim(),
      childAge: childAge.trim(),
      phone: phone.trim(),
      email: '',
      courseLevel: selectedLevel,
      preferredDay: currentSchedule.day,
      preferredTime: currentSchedule.time,
      message: ''
    });

    setIsSubmitted(true);
  };

  const admissionWhatsAppMsg = `Hello! I have registered ${childName || 'my child'} for ${currentProgram.name}. Preferred schedule: ${currentSchedule.label}. Contact: ${phone}.`;

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 transition-all duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) resetAndClose(); }}
    >
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in duration-200 my-auto max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block px-2 py-0.5 bg-amber-50 text-amber-800 font-bold text-[10px] rounded-md uppercase tracking-wider border border-amber-200/60">
                Course Admission
              </span>
              <span className="text-xs text-slate-400 font-medium">• Live Online</span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
              {currentProgram.name}
            </h3>
          </div>
          <button 
            onClick={resetAndClose}
            className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isSubmitted ? (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
            
            {/* Simple Course Info & Switcher Bar */}
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
              <span className="text-slate-600 font-medium">
                Age {currentProgram.age} • <strong className="text-brand-orange">{currentProgram.fee}</strong>
              </span>
              <select
                value={selectedLevel}
                onChange={e => setSelectedLevel(e.target.value as PhonicsLevel)}
                className="text-xs font-bold text-brand-navy hover:text-brand-orange bg-transparent border-0 cursor-pointer focus:outline-none"
              >
                {Object.values(PROGRAM_INFO_MAP).map(prog => (
                  <option key={prog.level} value={prog.level}>
                    Switch to {prog.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Child Details */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Input
                  label="Child's Full Name *"
                  placeholder="Enter child's full name"
                  value={childName}
                  onChange={e => setChildName(e.target.value)}
                  error={errors.childName}
                />
              </div>
              <div>
                <Input
                  label="Age *"
                  placeholder="e.g. 5 yrs"
                  value={childAge}
                  onChange={e => setChildAge(e.target.value)}
                  error={errors.childAge}
                />
              </div>
            </div>

            {/* Parent Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Parent's Name *"
                placeholder="Enter parent's full name"
                value={parentName}
                onChange={e => setParentName(e.target.value)}
                error={errors.parentName}
              />
              <Input
                label="WhatsApp Number *"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                error={errors.phone}
              />
            </div>

            {/* Preferred Batch Timing (Single neat dropdown) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Preferred Class Timing (IST)
              </label>
              <select
                value={selectedScheduleIndex}
                onChange={e => setSelectedScheduleIndex(Number(e.target.value))}
                className="w-full h-11 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/40 cursor-pointer"
              >
                {COURSE_SCHEDULE_OPTIONS.map((slot, idx) => (
                  <option key={idx} value={idx}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Submit Action */}
            <div className="pt-2 space-y-2">
              <Button
                type="submit"
                className="w-full h-11 rounded-xl bg-brand-navy hover:bg-slate-800 text-white font-bold text-sm shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                Confirm Course Registration &rarr;
              </Button>
              <p className="text-[11px] text-slate-400 text-center font-medium">
                ✓ Free trial session included • No advance payment needed
              </p>
            </div>
          </form>
        ) : (
          <div className="p-7 text-center space-y-4">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-100 shadow-xs">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div>
              <span className="inline-block px-2.5 py-0.5 bg-emerald-100 text-emerald-800 font-bold text-[11px] rounded-full mb-1.5">
                Registration Confirmed
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Thank You, {parentName}!
              </h3>
              <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                Your admission request for <strong>{childName}</strong> in <strong>{currentProgram.name}</strong> is recorded.
              </p>
            </div>

            {/* Clean summary */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-700 space-y-1.5 max-w-xs mx-auto text-left">
              <div className="flex justify-between py-0.5 border-b border-slate-200/50">
                <span className="text-slate-500">Program</span>
                <span className="font-bold text-brand-navy">{currentProgram.name}</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-slate-200/50">
                <span className="text-slate-500">Schedule</span>
                <span className="font-bold text-slate-800">{currentSchedule.time}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-slate-500">WhatsApp</span>
                <span className="font-bold text-emerald-700">{phone}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Our coordinator will reach out on WhatsApp to confirm your child's batch.
            </p>

            <div className="pt-1 flex gap-2.5">
              <a
                href={getWhatsAppLink(admissionWhatsAppMsg)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Support
              </a>
              <Button
                type="button"
                onClick={resetAndClose}
                variant="outline"
                className="h-10 rounded-xl font-bold text-xs px-5 border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                Done
              </Button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
