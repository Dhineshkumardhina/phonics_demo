import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Star, Quote, LayoutGrid, MessageSquareQuote } from 'lucide-react';

export interface TestimonialItem {
  id: number;
  name: string;
  role: string;
  rating: number;
  feedback: string;
}

const testimonials: TestimonialItem[] = [
  {
    id: 1,
    name: "Sharmila Mani",
    role: "Phonics Training Participant",
    rating: 5,
    feedback: "Your classes were really useful and interesting. You explained each and every topic clearly with good examples. I have learned many things in a clear way. Overall, it was an engaging and effective class. Thank you so much ma’am."
  },
  {
    id: 2,
    name: "Gayatri Mahapatra",
    role: "Phonics Educator",
    rating: 5,
    feedback: "You are an amazing phonics teacher. I like your way to pronouncing word “Directly”. You explain sounds so clearly. Your professional and passion for teaching is truly admirable. I appreciate your exceptional teaching and dedication. Thank you for your consistent effort and guidance in phonics education."
  },
  {
    id: 3,
    name: "Kavitha",
    role: "Phonics Student",
    rating: 5,
    feedback: "Before I joined your session I only know about the phonic sounds, but after you taught us all the details… The way you taught us its amazing I clearly understood everything… Thank you so much ma’am."
  },
  {
    id: 4,
    name: "Ramani",
    role: "Course Participant",
    rating: 5,
    feedback: "I would like to sincerely thank you for your wonderful teaching and guidance throughout the phonics course at viji kids academic. I am very happy that I joined this course. Your way of teaching was very clear, patient, and easy to understand, which helped me learn a lot in these few days.\n\nThe classes were very informative and engaging. The take away materials you provided are also very useful and will definitely help me practice and apply what I have learned.\n\nThank you once again for your great support, encouragement, and dedication. I truly appreciate the effort you put into teaching us. I am grateful for this learning experience."
  },
  {
    id: 5,
    name: "Abarna",
    role: "Teacher & Educator",
    rating: 5,
    feedback: "Thank you so much viji ma’am for the insightful session on phonics. The topic is really vast, and you explained every rule with proper examples and even the exceptions, which clearly showed your deep knowledge and experience in the subject.\n\nYour way of teaching made the concepts very clear and easy to understand. The examples you shared helped us to connect well. The session was very informative and engaging, and it has definitely improved my understanding of phonics teaching.\n\nThank you once again for such a wonderful and well-structed session. I truly appreciate the effort you put into explaining the concepts so patiently and clearly. Looking forward to learning more from you in the future."
  },
  {
    id: 6,
    name: "Sharanya",
    role: "Early Childhood Educator",
    rating: 5,
    feedback: "The phonics training was extremely insightful and well conducted. Your explanations were clear, practical, and easy to apply in the classroom. The sessions were engaging, structured, and full of useful strategies for teaching young learners. Thank you for sharing your expertise and making the learning experience both enjoyable and valuable."
  },
  {
    id: 7,
    name: "Pramoda Guru",
    role: "Course Participant",
    rating: 5,
    feedback: "Hello madam ji,\nThank you very much. I felt very good after joining this course, and the reference that you have given is very useful. For that, I thank you very much from my heart. Because of your generosity and your kindness, all this is becoming possible.\n\nAnd alone with that, in your course I have learned many new, very beautiful things which are bringing even more strength, even more beauty and clarity to my confidence. And I will continue this, and as I progress, I will keep sharing my feedback with you.\n\nYour course is very meaningful; many more people will also benefit greatly from it. Thank you, madam ji."
  },
  {
    id: 8,
    name: "Rasheeda",
    role: "Phonics Student",
    rating: 5,
    feedback: "Hi ma’am your just like a magnet there is some invisible force of attraction… your teaching quality is ultimate the power of knowledge you are sharing to us is a blessing I want to stick to you ma’am you’re a true guru. You are a blessing to me ma’am."
  },
  {
    id: 9,
    name: "Vrushali",
    role: "Adult Phonics Learner",
    rating: 5,
    feedback: "I took this phonics course for myself and it helped me a lot. We covered all the topic. I went from guessing words to decoding them confidently. My pronunciation, spelling, and reading speed all improved. As an adult learner, this course helped me a lot more than I expected. Once again, I need to say this to your mam you are an amazing teacher. Thank you, Sivambiga mam."
  },
  {
    id: 10,
    name: "Kiruba",
    role: "Phonics Student",
    rating: 5,
    feedback: "We really enjoyed the class its full of knowledge and you covered most of the things and I really appreciate your way of teaching. Genuinely you are great and proud to be your student you also cleared the doubts very well. Thank you for everything. Looking forward to learn many more things from you."
  },
  {
    id: 11,
    name: "Bashini",
    role: "Parent & Teacher",
    rating: 5,
    feedback: "Dear Ma’am,\nI am really satisfied with your sessions. In the beginning, I was not much aware of phonics, but now I have a better understanding and some idea on how to teach phonics to my kids. This is because of your support. Thank you so much. The way you handle the classes and clear our doubts is really good. You also shared many notes and worksheets, which are very useful for everyone. Thank you so much."
  },
  {
    id: 12,
    name: "Sindhu",
    role: "Course Participant",
    rating: 5,
    feedback: "Hi mam,\nThank you so much for this wonderful session.\nYou taught all the concepts with so much patience. One thing I truly observed is that you never focused on the timeline to complete the class. Even if the session extended to 2 hours, you never postponed anything-you made sure all our doubts were clarified then and there.\n\nNo matter how many questions I asked, you explained everything patiently, and I am really impressed by this quality of yours.\n\nThe recorded sessions are also very helpful for revising and clearing any doubts later.\nThank you once again mam, take care."
  },
  {
    id: 13,
    name: "Keerthi Y N",
    role: "Workshop Attendee",
    rating: 5,
    feedback: "Dear Sivambiga ma’am,\nWhat an incredible workshop! You explained so much in such a short time, and everything was so clear and practical. I really appreciate how approachable you were and how patiently you addresses all my doubts.\n\nI’ve learned a lot, and I’m genuinely looking forward to attending more of your workshops in the future. Thank you for such an insightful session!"
  },
  {
    id: 14,
    name: "Amala Jayakumar",
    role: "Educator & Parent",
    rating: 5,
    feedback: "Dear Ma’am…\nI would like to express my sincere gratitude for the insightful and engaging phonics workshop. The session was highly informative and provided valuable strategies to enhance early reading and pronunciation skills.\n\nYour clear explanations and interactive approach made the learning experience both effective and enjoyable. The techniques shared will certainly help in improving student literacy development.\n\nThank you once again for your time and dedication."
  },
  {
    id: 15,
    name: "Dhatchayani Arvind",
    role: "Parent",
    rating: 5,
    feedback: "Thank you for teaching phonics so beautifully and in such depth. Your way of explaining concepts is very clear and effective. I truly appreciate your effort-this knowledge is not only helping my child, but also helping me guide them better at home. I’m really grateful for your support and dedication."
  },
  {
    id: 16,
    name: "Diwyalakshmi",
    role: "Phonics Student",
    rating: 5,
    feedback: "We really enjoyed the class its full of knowledge and you covered most of the things and I really appreciate your way of teaching. Genuinely you are great and proud to be your student you also cleared the doubts very well. Thank you for everything. Looking forward to learn many more things from you."
  },
  {
    id: 17,
    name: "Dr. Neena. k. Francis",
    role: "Doctor & Workshop Participant",
    rating: 5,
    feedback: "Thank you for the wonderful workshop.\nAttending this workshop at vijis kids academy was truly a transformative experience.\n\nEvery concept was explained with remarkable clarity, and I now feel confident that I have a strong understanding of all the areas covered. The session was only insightful but also highly engaging and practical.\n\nWhat stood out the most was the dedication, structure and genuine effort to ensure every participant gained value. It is rare to find a workshop that is both this effective and genuinely worth the investment – but this one absolutely exceeded my expectations.\n\nI wholeheartedly recommend this to anyone seeking real learning and meaningful growth."
  },
  {
    id: 18,
    name: "Durga Lakshmanan",
    role: "Teacher Trainee",
    rating: 5,
    feedback: "Respected mam,\nThis is not just for academic excellence. Because the trainers clearly explained how a teacher should teach students. They taught us with the mindset that we are learning in order to teach others, not just to learn and keep it to ourselves. They explained everything in a very detailed and practical way. Which was really helpful.\n\nAlso, I was very happy that the classes were conducted in such depth and clarity. Thank you."
  },
  {
    id: 19,
    name: "Kalpana M",
    role: "School Educator",
    rating: 5,
    feedback: "Thank you so much for the wonderful phonics class. During the classes, I learned many valuable concepts and strategies regarding phonics that will be very useful in my classroom teaching. The sessions were interactive, informative, and easy to understand. I especially appreciated the practical activities, pronunciation techniques, blending and segmenting methods, and the creative teaching approaches shared during the training. Thank you, mam, …"
  },
  {
    id: 20,
    name: "Divya Lakshmi",
    role: "Course Participant",
    rating: 5,
    feedback: "Hi ma’am, Presented the knowledge in depth and gained good experience from you. You taught us, very patiently with smiling face impressed me.\n\nFrom the day beginning, till end of the course, without using a single a Tamil word, you taught us. In same way, I watched in Instagram, while taking in Tamil, you never used a English word… The person who is so confident in their careers, only can teach beautifully like this…\n\nI am so happy to have a mam, like you… my only desire mam, you may extend the class for more than a week… in future also I need your guidance and support. Thank you, mam."
  },
  {
    id: 21,
    name: "Deeksha Jeyashree",
    role: "Teacher Trainee",
    rating: 5,
    feedback: "Hi Viji mam, I attended phonics teacher training in your academy. It was very useful. You explained each and every concept very clearly. Whenever we ask doubts, you always explained very patiently no matter how many times we ask. I gained more knowledge in phonics, order in which I should teach kids and I am sure that I can help my students with the knowledge I have gained from your class. Thank you, mam."
  }
];

export const Testimonials: React.FC = () => {
  const [current, setCurrent] = useState(0);
  const [viewMode, setViewMode] = useState<'CAROUSEL' | 'GRID'>('CAROUSEL');
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchEndX, setTouchEndX] = useState<number | null>(null);

  const next = () => setCurrent((prev) => (prev === testimonials.length - 1 ? 0 : prev + 1));
  const prev = () => setCurrent((prev) => (prev === 0 ? testimonials.length - 1 : prev - 1));

  // Autoplay feature when on carousel view
  useEffect(() => {
    if (!isAutoPlaying || viewMode !== 'CAROUSEL') return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev === testimonials.length - 1 ? 0 : prev + 1));
    }, 7000);
    return () => clearInterval(interval);
  }, [isAutoPlaying, viewMode]);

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
    if (diff > 40) next();
    else if (diff < -40) prev();
  };

  const currentItem = testimonials[current];

  return (
    <section 
      id="feedback" 
      className="py-20 md:py-24 bg-gradient-to-b from-brand-light via-white to-amber-50/40 relative overflow-hidden select-none"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-yellow/20 border border-brand-yellow/40 text-brand-navy font-bold text-xs uppercase tracking-wider mb-3">
            <Star className="w-3.5 h-3.5 text-brand-orange fill-brand-orange" />
            <span>Phonics Feedback &amp; Reviews</span>
          </div>

          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl sm:text-4xl md:text-5xl font-black text-brand-navy tracking-tight"
          >
            What Our Students &amp; Teachers Say
          </motion.h2>

          <div className="w-20 h-1.5 bg-brand-orange mx-auto mt-4 rounded-full"></div>

          <p className="mt-3 text-sm sm:text-base text-slate-600 font-medium max-w-2xl mx-auto">
            Real feedback from parents, educators, and adult learners who experienced our interactive phonics classes and workshops.
          </p>

          {/* Controls: Switch between spotlight slider and all 21 reviews grid */}
          <div className="flex items-center justify-center gap-2 mt-6">
            <button
              onClick={() => setViewMode('CAROUSEL')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'CAROUSEL'
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <MessageSquareQuote className="w-3.5 h-3.5" />
              <span>Spotlight Carousel</span>
            </button>
            <button
              onClick={() => setViewMode('GRID')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'GRID'
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>View All ({testimonials.length})</span>
            </button>
          </div>
        </div>

        {/* MODE 1: SPOTLIGHT CAROUSEL */}
        {viewMode === 'CAROUSEL' && (
          <div 
            className="relative bg-white rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-10 md:p-14 shadow-xl border-4 border-white gpu-layer touch-pan-y"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onMouseEnter={() => setIsAutoPlaying(false)}
            onMouseLeave={() => setIsAutoPlaying(true)}
          >
            <Quote className="absolute top-6 left-6 md:top-8 md:left-8 w-10 h-10 md:w-16 md:h-16 text-brand-yellow/20 pointer-events-none" />
            
            {/* Feedback Counter Pill */}
            <div className="absolute top-6 right-6 md:top-8 md:right-8 bg-slate-100/90 border border-slate-200 px-3 py-1 rounded-full text-[11px] font-black text-slate-600">
              {current + 1} / {testimonials.length}
            </div>

            <div className="min-h-[260px] md:min-h-[280px] flex items-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full text-center"
                >
                  {/* Star Rating */}
                  <div className="flex justify-center gap-1 mb-5 sm:mb-6">
                    {[...Array(currentItem.rating)].map((_, i) => (
                      <Star key={i} className="w-5 h-5 sm:w-6 sm:h-6 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  
                  {/* Testimonial Quote */}
                  <div className="max-w-3xl mx-auto mb-7 sm:mb-9 max-h-[300px] overflow-y-auto px-2">
                    <p className="text-base sm:text-xl md:text-2xl font-medium text-slate-800 leading-relaxed whitespace-pre-line text-center">
                      “{currentItem.feedback}”
                    </p>
                  </div>
                  
                  {/* Student / Author Details */}
                  <div className="flex flex-col items-center">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-4 border-brand-yellow shadow-md mb-2.5 flex items-center justify-center bg-brand-navy font-black text-white text-lg sm:text-xl">
                      {currentItem.name.charAt(0)}
                    </div>
                    <h4 className="text-lg sm:text-xl font-black text-brand-navy">{currentItem.name}</h4>
                    <p className="text-xs sm:text-sm text-slate-500 font-semibold mt-0.5">
                      {currentItem.role}
                    </p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Desktop Navigation Arrows */}
            <button 
              onClick={prev}
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 bg-white border-2 border-slate-100 rounded-full flex items-center justify-center text-brand-navy hover:text-brand-orange hover:scale-105 active:scale-95 transition-all shadow-md hidden md:flex cursor-pointer"
              aria-label="Previous feedback"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            
            <button 
              onClick={next}
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-12 sm:h-12 bg-white border-2 border-slate-100 rounded-full flex items-center justify-center text-brand-navy hover:text-brand-orange hover:scale-105 active:scale-95 transition-all shadow-md hidden md:flex cursor-pointer"
              aria-label="Next feedback"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        )}

        {/* Carousel indicator controls & Quick Jump */}
        {viewMode === 'CAROUSEL' && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
            <div className="flex items-center gap-2">
              <button 
                onClick={prev} 
                className="w-10 h-10 bg-white border border-slate-200 rounded-full flex items-center justify-center text-brand-navy shadow-xs active:scale-90 transition-transform cursor-pointer hover:bg-slate-50" 
                aria-label="Previous testimonial"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button 
                onClick={next} 
                className="w-10 h-10 bg-white border border-slate-200 rounded-full flex items-center justify-center text-brand-navy shadow-xs active:scale-90 transition-transform cursor-pointer hover:bg-slate-50" 
                aria-label="Next testimonial"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <span className="text-xs font-bold text-slate-500 ml-1">
                Showing {current + 1} of {testimonials.length} reviews
              </span>
            </div>

            {/* Scrollable Indicator dots */}
            <div className="flex gap-1.5 flex-wrap justify-center max-w-md">
              {testimonials.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrent(i)}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    current === i ? 'bg-brand-orange w-6' : 'bg-slate-300 hover:bg-slate-400 w-2'
                  }`}
                  aria-label={`Go to feedback ${i + 1}`}
                />
              ))}
            </div>
          </div>
        )}

        {/* MODE 2: EXPANSIVE GRID OF ALL 21 TESTIMONIALS */}
        {viewMode === 'GRID' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {testimonials.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: (idx % 6) * 0.05 }}
                className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="flex gap-0.5">
                      {[...Array(item.rating)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      Verified
                    </span>
                  </div>

                  <p className="text-slate-700 text-xs sm:text-sm leading-relaxed whitespace-pre-line mb-6">
                    “{item.feedback}”
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-brand-navy text-brand-yellow font-black text-sm flex items-center justify-center shrink-0">
                    {item.name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="font-extrabold text-brand-navy text-sm">{item.name}</h4>
                    <p className="text-[11px] font-semibold text-slate-400">{item.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </section>
  );
};
