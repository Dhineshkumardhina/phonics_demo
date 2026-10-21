import React, { useState, useEffect } from 'react';
import { useParent } from '../context/ParentContext';
import { ParentService } from '../../services/parentService';
import type { DetailedChildCourse } from '../../services/parentService';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Video,
  FileText,
  HelpCircle,
  Clock,
  Phone,
  Layers,
  ChevronDown,
  ChevronUp,
  AlertCircle
} from 'lucide-react';

export const ParentCourses: React.FC = () => {
  const { activeChild, loading: parentLoading } = useParent();
  const [courses, setCourses] = useState<DetailedChildCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fetchCourses = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await ParentService.getChildCourses(activeChild.id);
        if (isMounted) {
          setCourses(res);
          // By default expand first module of each course
          const initialExpanded: Record<string, boolean> = {};
          res.forEach((course) => {
            course.modules.forEach((mod, idx) => {
              if (idx === 0) initialExpanded[mod.id] = true;
            });
          });
          setExpandedModules(initialExpanded);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Error fetching child courses:', err);
          setError(err?.response?.data?.message || 'Failed to load course details');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchCourses();
    return () => {
      isMounted = false;
    };
  }, [activeChild?.id]);

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId]
    }));
  };

  if (parentLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
        <p className="mt-3 text-sm font-bold text-slate-500">Loading course curriculum...</p>
      </div>
    );
  }

  if (!activeChild) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center max-w-lg mx-auto mt-12 shadow-xs">
        <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mx-auto mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">No Child Selected</h3>
        <p className="text-sm text-slate-500 mt-2">
          Please select or register a student under your parent profile to view course progress.
        </p>
      </div>
    );
  }

  if (loading && courses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
        <p className="mt-3 text-sm font-bold text-slate-500">Loading course curriculum...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-brand-orange bg-amber-50 px-2.5 py-0.5 rounded-full">
            Curriculum Breakdown
          </span>
          <h2 className="text-xl md:text-2xl font-black text-slate-800 mt-1">
            {activeChild?.name}'s Enrolled Courses
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Review completed phonics lessons, upcoming drills, and syllabus progress.
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 px-4 py-2 rounded-xl text-right">
          <p className="text-xs font-bold text-slate-500">Total Courses</p>
          <p className="text-xl font-black text-brand-navy">{courses.length}</p>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {courses.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center shadow-xs">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No Enrolled Courses Found</h3>
          <p className="text-xs text-slate-400 mt-1">
            {activeChild?.name} is not currently enrolled in any courses.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden"
            >
              {/* Course Header Banner */}
              <div className="p-6 border-b border-slate-100 bg-slate-50">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-brand-navy text-brand-yellow px-2.5 py-0.5 rounded-md">
                        {course.code}
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        Level: {course.level}
                      </span>
                    </div>
                    <h3 className="text-lg md:text-xl font-black text-slate-800">{course.title}</h3>
                    {course.description && (
                      <p className="text-xs text-slate-500 mt-1 max-w-2xl line-clamp-2">{course.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-6 shrink-0 bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Tutor</p>
                      <p className="text-xs font-black text-slate-800">{course.tutorName}</p>
                      {course.tutorPhone && (
                        <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-emerald-500" /> {course.tutorPhone}
                        </p>
                      )}
                    </div>

                    <div className="border-l border-slate-200 pl-4 text-right">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Completion</p>
                      <p className="text-base font-black text-brand-orange">{course.progressPercentage}%</p>
                      <p className="text-[10px] text-slate-500">
                        {course.completedLessons}/{course.totalLessons} Lessons
                      </p>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-200 rounded-full h-2 mt-4 overflow-hidden">
                  <div
                    className="bg-brand-orange h-2 rounded-full transition-all duration-500"
                    style={{ width: `${course.progressPercentage}%` }}
                  ></div>
                </div>
              </div>

              {/* Modules & Lessons Section */}
              <div className="p-6 space-y-4">
                <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-brand-orange" /> Course Curriculum ({course.modules.length} Modules)
                </h4>

                <div className="space-y-3">
                  {course.modules.map((mod, modIdx) => {
                    const isExpanded = !!expandedModules[mod.id];
                    const completedInMod = mod.lessons.filter((l) => l.isCompleted).length;

                    return (
                      <div
                        key={mod.id}
                        className="border border-slate-200/80 rounded-xl overflow-hidden bg-slate-50/40"
                      >
                        <button
                          onClick={() => toggleModule(mod.id)}
                          className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-100/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-lg bg-brand-yellow/30 text-brand-navy font-black text-xs flex items-center justify-center">
                              {modIdx + 1}
                            </span>
                            <div>
                              <p className="text-sm font-bold text-slate-800">{mod.title}</p>
                              <p className="text-[11px] text-slate-500">
                                {completedInMod} of {mod.lessons.length} lessons completed
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {completedInMod === mod.lessons.length && mod.lessons.length > 0 && (
                              <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                                Completed
                              </span>
                            )}
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-slate-400" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="px-4 pb-3 pt-1 border-t border-slate-100 bg-white divide-y divide-slate-100 text-xs">
                            {mod.lessons.length === 0 ? (
                              <p className="text-xs text-slate-400 py-2 italic">No lessons in this module.</p>
                            ) : (
                              mod.lessons.map((lesson) => (
                                <div
                                  key={lesson.id}
                                  className="py-2.5 flex items-center justify-between gap-3"
                                >
                                  <div className="flex items-center gap-3">
                                    {lesson.isCompleted ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                    ) : (
                                      <Circle className="w-4 h-4 text-slate-300 shrink-0" />
                                    )}

                                    <div>
                                      <p
                                        className={`font-semibold ${
                                          lesson.isCompleted ? 'text-slate-800' : 'text-slate-600'
                                        }`}
                                      >
                                        {lesson.title}
                                      </p>
                                      {lesson.completedAt && (
                                        <p className="text-[10px] text-emerald-600">
                                          Completed on {new Date(lesson.completedAt).toLocaleDateString()}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 text-slate-400 shrink-0">
                                    {lesson.type === 'VIDEO' && <Video className="w-3.5 h-3.5 text-blue-500" />}
                                    {lesson.type === 'PDF' && <FileText className="w-3.5 h-3.5 text-red-500" />}
                                    {lesson.type === 'QUIZ' && <HelpCircle className="w-3.5 h-3.5 text-purple-500" />}
                                    {lesson.durationMinutes && (
                                      <span className="text-[11px] font-medium flex items-center gap-1">
                                        <Clock className="w-3 h-3" /> {lesson.durationMinutes}m
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
