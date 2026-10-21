import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Link } from 'react-router-dom';

interface CourseCardProps {
  title: string;
  description: string;
  illustration: string;
  color: string;
  badge?: string;
  highlights?: string[];
  delay?: number;
  link?: string;
}

export const CourseCard: React.FC<CourseCardProps> = ({ 
  title, 
  description, 
  illustration, 
  color, 
  badge, 
  highlights = [], 
  delay = 0, 
  link = "/phonics" 
}) => {
  const getButtonClasses = (c: string) => {
    if (c.includes('brand-blue')) return 'bg-brand-blue text-white hover:bg-[#0c7496] shadow-brand-blue/20';
    if (c.includes('amber')) return 'bg-amber-500 text-slate-950 hover:bg-amber-600 shadow-amber-500/20';
    if (c.includes('brand-orange')) return 'bg-brand-orange text-white hover:bg-[#e07151] shadow-brand-orange/20';
    if (c.includes('purple')) return 'bg-purple-600 text-white hover:bg-purple-700 shadow-purple-600/20';
    return 'bg-brand-navy text-white hover:bg-slate-900 shadow-brand-navy/20';
  };

  const getBlobBg = (c: string) => {
    if (c.includes('brand-blue')) return 'bg-brand-blue';
    if (c.includes('amber')) return 'bg-amber-400';
    if (c.includes('brand-orange')) return 'bg-brand-orange';
    if (c.includes('purple')) return 'bg-purple-500';
    return 'bg-brand-yellow';
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px" }}
      transition={{ duration: 0.4, delay }}
      whileHover={{ y: -6 }}
      className={`bg-white rounded-[2rem] p-5 sm:p-7 md:p-8 shadow-xl border-4 ${color} transition-all relative overflow-hidden group flex flex-col justify-between h-full`}
    >
      {/* Decorative Blob */}
      <div className={`absolute -right-12 -top-12 w-40 h-40 rounded-full opacity-10 transition-transform group-hover:scale-150 ${getBlobBg(color)}`}></div>
      
      <div className="flex flex-col flex-grow">
        {/* Illustration */}
        <div className="h-44 sm:h-48 w-full flex items-center justify-center mb-5 sm:mb-6 overflow-hidden rounded-2xl bg-slate-100 relative">
          <img 
            src={illustration} 
            alt={title} 
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
          />
          {badge && (
            <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm text-brand-navy font-extrabold text-xs px-3.5 py-1.5 rounded-full shadow-md border border-slate-100">
              {badge}
            </span>
          )}
        </div>

        {/* Title with min-height for uniform alignment */}
        <div className="min-h-[2.5rem] sm:min-h-[3.5rem] flex items-center">
          <h3 className="text-xl sm:text-2xl font-bold text-brand-navy leading-tight">{title}</h3>
        </div>

        <p className="text-slate-600 mb-6 font-medium leading-relaxed text-sm sm:text-base flex-grow">
          {description}
        </p>

        {/* Foundation Modules / Key Highlights */}
        {highlights.length > 0 && (
          <div className="mb-6 pt-4 border-t border-slate-100 space-y-2">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Foundation Highlights:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {highlights.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 p-2 rounded-xl border border-slate-100">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="pt-2">
        <Link to={link} className="block">
          <Button className={`w-full rounded-full py-4 sm:py-5 font-bold text-sm sm:text-base shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 border-none cursor-pointer ${getButtonClasses(color)}`}>
            Learn More <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </Button>
        </Link>
      </div>
    </motion.div>
  );
};
