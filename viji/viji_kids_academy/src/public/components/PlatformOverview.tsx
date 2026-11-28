import React from 'react';
import { BookOpen, ClipboardList, GraduationCap } from 'lucide-react';

export const PlatformOverview: React.FC = () => (
  <section className="bg-white py-16 sm:py-20">
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className="mx-auto mb-10 max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-orange">Platform Overview</p>
        <h2 className="mt-2 text-3xl font-black tracking-tight text-brand-navy sm:text-4xl">
          Learning and administration in one place
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          Explore sample learning materials, course information, and role-based portal workflows.
        </p>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {[
          { icon: BookOpen, title: 'Learning Materials', text: 'Browse learning resources and course materials.' },
          { icon: GraduationCap, title: 'Learner Portals', text: 'Explore learner, parent, and educator portal layouts.' },
          { icon: ClipboardList, title: 'Administration', text: 'Review tools for managing courses, users, and activity.' },
        ].map(({ icon: Icon, title, text }) => (
          <article key={title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <Icon className="h-7 w-7 text-brand-orange" aria-hidden="true" />
            <h3 className="mt-4 text-lg font-extrabold text-brand-navy">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
          </article>
        ))}
      </div>
    </div>
  </section>
);
