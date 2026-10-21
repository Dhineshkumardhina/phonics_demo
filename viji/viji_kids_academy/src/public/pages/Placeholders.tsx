import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Award, 
  Phone, 
  Mail, 
  MapPin, 
  MessageSquare, 
  ArrowRight, 
  CheckCircle2, 
  Send 
} from 'lucide-react';
import { getWhatsAppLink } from '../../services/phonicsService';
import { Button } from '../../components/ui/Button';

// ==========================================
// 1. ABOUT US PAGE
// ==========================================
export const About: React.FC = () => {
  return (
    <div className="bg-brand-light py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto">
          <span className="px-3.5 py-1.5 rounded-full bg-brand-orange/10 text-brand-orange font-bold text-xs uppercase tracking-wider">
            Our Story &amp; Mission
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-brand-navy mt-4 tracking-tight">
            About Viji Phonics Academy
          </h1>
          <div className="w-24 h-1.5 bg-brand-yellow mx-auto mt-4 rounded-full" />
          <p className="mt-4 text-base sm:text-lg text-slate-600 font-medium leading-relaxed">
            Empowering early childhood readers, passionate parents, and aspiring educators with certified Jolly Phonics and bilingual Tamil phonics education.
          </p>
        </div>

        {/* Founder & Methodology Grid */}
        <div className="grid md:grid-cols-2 gap-10 items-center">
          <div className="bg-white p-8 sm:p-10 rounded-3xl shadow-xl border border-slate-100 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 flex items-center justify-center text-brand-orange">
                <Award className="w-7 h-7 text-amber-600" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-brand-navy">Led by Trainer Viji</h2>
                <p className="text-xs sm:text-sm text-slate-500 font-semibold">Certified Jolly Phonics Trainer &amp; Founder</p>
              </div>
            </div>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-medium">
              With over 8 years of dedicated early childhood teaching experience, Viji has trained hundreds of young learners across India and abroad. Her methodology blends synthetic phonics, sensory sound actions, tactile flashcards, and positive reinforcement to make every child an independent reader.
            </p>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/60">
                <div className="text-2xl font-black text-amber-900">8+ Years</div>
                <div className="text-xs text-slate-600 font-medium mt-0.5">Teaching Experience</div>
              </div>
              <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/60">
                <div className="text-2xl font-black text-blue-900">100%</div>
                <div className="text-xs text-slate-600 font-medium mt-0.5">Certified Jolly Phonics</div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <h3 className="text-2xl sm:text-3xl font-black text-brand-navy">
              Our 5 Pillars of Literacy
            </h3>
            <p className="text-sm sm:text-base text-slate-600 font-medium leading-relaxed">
              We teach English reading not by memorization or guesswork, but through scientifically proven synthetic phonics:
            </p>
            <div className="space-y-3.5">
              {[
                { title: '42 Letter Sounds', desc: 'Learning letter sounds rather than alphabet names with tactile actions.' },
                { title: 'Letter Formation', desc: 'Developing correct pencil grip, tactile handwriting, and finger tracing.' },
                { title: 'Sound Blending', desc: 'Synthesizing consonant-vowel-consonant (CVC) sounds to read words effortlessly.' },
                { title: 'Segmenting & Spelling', desc: 'Identifying individual sounds in spoken words for accurate spelling.' },
                { title: 'Tricky Words & Fluency', desc: 'Mastering irregular words and developing progressive storybook reading confidence.' }
              ].map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 p-3.5 rounded-2xl bg-white border border-slate-100 shadow-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-extrabold text-brand-navy">{item.title}</h4>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="bg-brand-navy text-white p-8 sm:p-12 rounded-3xl text-center space-y-4">
          <h2 className="text-2xl sm:text-3xl font-black">Experience the Difference in Your Child’s Reading</h2>
          <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto font-medium">
            Book a complimentary 1-on-1 assessment and demo session with Viji ma’am today.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-4">
            <Link
              to="/phonics"
              className="px-6 py-3 bg-brand-orange hover:bg-orange-600 text-white font-extrabold rounded-xl shadow-md text-sm transition-all"
            >
              Explore Kids Phonics
            </Link>
            <a
              href={getWhatsAppLink('Hello Viji ma’am, I would like to know more about the phonics courses.')}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl shadow-md text-sm transition-all flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4" />
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. CONTACT US PAGE
// ==========================================
export const Contact: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await fetch('/api/phonics/demo-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentName: name,
          email,
          phone,
          childName: name,
          childAge: 'General Inquiry',
          courseInterest: 'General Inquiry',
          notes: message
        })
      });
      setSubmitted(true);
    } catch {
      // Fallback local acknowledgment
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-brand-light py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto">
          <span className="px-3.5 py-1.5 rounded-full bg-brand-orange/10 text-brand-orange font-bold text-xs uppercase tracking-wider">
            Get in Touch
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-brand-navy mt-4 tracking-tight">
            Contact Viji Phonics Academy
          </h1>
          <div className="w-24 h-1.5 bg-brand-yellow mx-auto mt-4 rounded-full" />
          <p className="mt-4 text-base sm:text-lg text-slate-600 font-medium">
            Have questions about class schedules, 1-on-1 sessions, or the Masterclass? We are here to help!
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-10">
          {/* Contact Cards */}
          <div className="space-y-6">
            <div className="bg-white p-7 rounded-3xl shadow-sm border border-slate-100 flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center text-brand-orange shrink-0">
                <Phone className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-brand-navy">Phone &amp; WhatsApp</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Direct line for student admissions &amp; inquiries</p>
                <a
                  href="tel:+918220853392"
                  className="text-sm font-bold text-brand-orange hover:underline block mt-1"
                >
                  +91 82208 53392
                </a>
              </div>
            </div>

            <div className="bg-white p-7 rounded-3xl shadow-sm border border-slate-100 flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center text-brand-blue shrink-0">
                <Mail className="w-6 h-6 text-brand-blue" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-brand-navy">Official Email</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Academic inquiries &amp; partnership correspondence</p>
                <a
                  href="mailto:admin@vijiskids.com"
                  className="text-sm font-bold text-brand-blue hover:underline block mt-1"
                >
                  admin@vijiskids.com / viji@vijikidsacademy.com
                </a>
              </div>
            </div>

            <div className="bg-white p-7 rounded-3xl shadow-sm border border-slate-100 flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <MapPin className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-brand-navy">Mode of Instruction</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Live Interactive 1-on-1 Classes Online Worldwide</p>
                <p className="text-sm font-bold text-slate-700 mt-1">Available across all timezones (IST, GST, SGT, BST, EST)</p>
              </div>
            </div>
          </div>

          {/* Inquiry Form */}
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-100">
            {submitted ? (
              <div className="p-8 text-center space-y-4">
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-brand-navy">Message Received!</h3>
                <p className="text-sm text-slate-600 font-medium">
                  Thank you for reaching out. Viji ma’am will connect with you via WhatsApp or phone shortly!
                </p>
                <Button onClick={() => setSubmitted(false)} variant="outline">
                  Send Another Message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h3 className="text-xl font-black text-brand-navy mb-2">Send Us a Message</h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Parent or Teacher's Name"
                    className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    WhatsApp / Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Message or Question
                  </label>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your child's age or course of interest..."
                    className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20 resize-none"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-brand-orange hover:bg-orange-600 text-white font-extrabold rounded-xl shadow-md text-sm cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 3. GALLERY PAGE
// ==========================================
export const Gallery: React.FC = () => {
  const highlights = [
    { title: 'Interactive Jolly Phonics Sound Cards', desc: 'Hands-on tactile sound identification during 1-on-1 online classes.' },
    { title: 'CVC Word Blending in Action', desc: 'Young learners blending consonants and vowels into independent reading.' },
    { title: 'Tamil Phonics Alphabet & Sound Worksheets', desc: 'Bilingual early reading: உயிர், மெய் and உயிர்மெய் எழுத்துகள் mastery.' },
    { title: 'Parent & Educator Masterclass Workshops', desc: '10-Day intensive Jolly Phonics teacher training certification sessions.' },
    { title: 'Reading Fluency & Progressive Stories', desc: 'Children transitioning from sound decodable readers to independent chapter books.' },
    { title: 'Celebration of Learning Milestones', desc: 'Every child honored with academy certification upon course completion.' },
  ];

  return (
    <div className="bg-brand-light py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto">
          <span className="px-3.5 py-1.5 rounded-full bg-brand-orange/10 text-brand-orange font-bold text-xs uppercase tracking-wider">
            Academy Highlights
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-brand-navy mt-4 tracking-tight">
            Learning Gallery
          </h1>
          <div className="w-24 h-1.5 bg-brand-yellow mx-auto mt-4 rounded-full" />
          <p className="mt-4 text-base sm:text-lg text-slate-600 font-medium">
            Glimpses into our joyful learning environment, interactive classroom exercises, and student achievements.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {highlights.map((h, i) => (
            <div key={i} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100/80 flex items-center justify-center text-amber-700 font-black text-lg">
                0{i + 1}
              </div>
              <h3 className="text-base font-extrabold text-brand-navy">{h.title}</h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">{h.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 4. BLOG PAGE
// ==========================================
export const Blog: React.FC = () => {
  const articles = [
    {
      title: 'How Synthetic Phonics Transforms Early Reading in 30 Days',
      date: 'March 2026',
      readTime: '5 min read',
      snippet: 'Discover why teaching letter sounds rather than letter names enables children to decode unknown words with confidence and eliminates guessing.'
    },
    {
      title: 'The 42 Letter Sounds vs. The 26 Alphabet Letters: Why Phonics First?',
      date: 'February 2026',
      readTime: '6 min read',
      snippet: 'English has 26 letters but 42 distinct sounds. Learn how synthetic phonics groups sounds logically so young children can read smoothly.'
    },
    {
      title: 'Bilingual Phonics: Integrating English & Tamil Sound Recognition',
      date: 'January 2026',
      readTime: '4 min read',
      snippet: 'How early phonetic sound association across languages strengthens auditory processing, pronunciation, and multilingual literacy in early childhood.'
    }
  ];

  return (
    <div className="bg-brand-light py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto">
          <span className="px-3.5 py-1.5 rounded-full bg-brand-orange/10 text-brand-orange font-bold text-xs uppercase tracking-wider">
            Phonics Education Articles
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-brand-navy mt-4 tracking-tight">
            Reading &amp; Phonics Insights
          </h1>
          <div className="w-24 h-1.5 bg-brand-yellow mx-auto mt-4 rounded-full" />
          <p className="mt-4 text-base sm:text-lg text-slate-600 font-medium">
            Helpful tips, pedagogical insights, and practical guides curated by Trainer Viji for parents and teachers.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {articles.map((art, idx) => (
            <div key={idx} className="bg-white p-7 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-2">
                  <span>{art.date}</span>
                  <span>•</span>
                  <span>{art.readTime}</span>
                </div>
                <h3 className="text-lg font-extrabold text-brand-navy leading-snug">{art.title}</h3>
                <p className="text-xs sm:text-sm text-slate-500 font-medium mt-3 leading-relaxed">{art.snippet}</p>
              </div>
              <Link
                to="/phonics"
                className="text-xs font-bold text-brand-orange hover:underline inline-flex items-center gap-1.5 pt-2"
              >
                <span>Read Full Article &amp; Tips</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 5. PROGRAMS & ADMISSIONS ALIASES
// ==========================================
export const Programs: React.FC = () => {
  const navigate = useNavigate();
  React.useEffect(() => {
    navigate('/phonics', { replace: true });
  }, [navigate]);
  return null;
};

export const Admissions: React.FC = () => {
  const navigate = useNavigate();
  React.useEffect(() => {
    navigate('/phonics', { replace: true });
  }, [navigate]);
  return null;
};
