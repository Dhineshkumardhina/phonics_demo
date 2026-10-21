import { prisma } from '../src/db';
import { CourseLevel, CourseStatus, LessonType, Role, TeacherStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

async function seedLMS() {
  console.log('Seeding official LMS courses, modules, and lessons into PostgreSQL...');

  // Ensure default teacher exists
  const passwordHash = await bcrypt.hash('teacher123', 10);
  const teacherUser = await prisma.user.upsert({
    where: { email: 'teacher@vijiskids.com' },
    update: {},
    create: {
      email: 'teacher@vijiskids.com',
      passwordHash,
      name: 'Ms. Sarah Johnson',
      role: Role.TEACHER,
      phone: '8220853392',
      teacher: {
        create: {
          specialization: 'Senior Phonics Trainer & Curriculum Lead',
          status: TeacherStatus.ACTIVE,
        },
      },
    },
    include: { teacher: true },
  });

  const teacher = teacherUser.teacher || (await prisma.teacher.findUnique({ where: { userId: teacherUser.id } }))!;

  // 1. COURSE 1: Basic Phonics
  const course1 = await prisma.course.upsert({
    where: { code: 'PHONICS-L1' },
    update: {
      title: 'Basic Phonics',
      subtitle: '42 Letter Sounds & Foundation Reading',
      targetAge: '4.5 – 6 years',
      duration: '6 to 7 months',
      weeklySchedule: '2 days a week (1 hr session)',
      classFormat: 'Zoom (1-on-1 & Group)',
      fee: 1000.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      isPublished: true,
      teacherId: teacher.id,
      topics: [
        'Learning 42 letter sounds',
        'Blending (Reading)',
        'Identifying sounds in words (Segmenting)',
        'Tricky Words',
        'Long & Short Vowel Sounds',
        'Storybook reading practice',
      ],
      features: [
        'One-to-One Classes',
        'Online Learning',
        'Zoom Sessions',
        'Personalized Attention',
        'Flexible Timing',
        'Reading Practice',
      ],
    },
    create: {
      code: 'PHONICS-L1',
      title: 'Basic Phonics',
      slug: 'basic-phonics',
      subtitle: '42 Letter Sounds & Foundation Reading',
      description: 'Master all 42 primary phonics sounds through multisensory actions, songs, stories, and guided blending exercises.',
      targetAge: '4.5 – 6 years',
      duration: '6 to 7 months',
      weeklySchedule: '2 days a week (1 hr session)',
      classFormat: 'Zoom (1-on-1 & Group)',
      fee: 4000.0,
      currency: 'INR',
      level: CourseLevel.BEGINNER,
      status: CourseStatus.PUBLISHED,
      isPublished: true,
      teacherId: teacher.id,
      topics: [
        'Learning 42 letter sounds',
        'Blending (Reading)',
        'Identifying sounds in words (Segmenting)',
        'Tricky Words',
        'Long & Short Vowel Sounds',
        'Storybook reading practice',
      ],
      features: [
        'One-to-One Classes',
        'Online Learning',
        'Zoom Sessions',
        'Personalized Attention',
        'Flexible Timing',
        'Reading Practice',
      ],
    },
  });

  // Module 1: Group 1 Sounds (s, a, t, i, p, n)
  const mod1 = await prisma.courseModule.upsert({
    where: { id: 'mod-l1-grp1' },
    update: { courseId: course1.id },
    create: {
      id: 'mod-l1-grp1',
      courseId: course1.id,
      title: 'Module 1: Group 1 Sounds (s, a, t, i, p, n)',
      description: 'The primary six sounds establishing the bedrock of English phonics decoding.',
      orderIndex: 1,
      isPublished: true,
    },
  });

  // Lessons for Module 1 featuring all 6 lesson types:
  // Lesson 1: VIDEO
  await prisma.lesson.upsert({
    where: { id: 'les-l1-s-video' },
    update: { moduleId: mod1.id },
    create: {
      id: 'les-l1-s-video',
      moduleId: mod1.id,
      title: 'Sound /s/ - The Snake in the Grass',
      type: LessonType.VIDEO,
      videoUrl: 'https://www.youtube.com/watch?v=1Qpn2UBl6XA',
      content: 'Learn how to pronounce the /s/ sound with our multisensory snake hand motion story.',
      durationMinutes: 15,
      orderIndex: 1,
      isFreePreview: true,
      isPublished: true,
    },
  });

  // Lesson 2: PDF
  await prisma.lesson.upsert({
    where: { id: 'les-l1-s-worksheet' },
    update: { moduleId: mod1.id },
    create: {
      id: 'les-l1-s-worksheet',
      moduleId: mod1.id,
      title: 'Handwriting & Sound Formation Worksheet: /s/',
      type: LessonType.PDF,
      documentUrl: 'https://raw.githubusercontent.com/mozilla/pdf.js/master/examples/learning/helloworld.pdf',
      allowDownload: true,
      content: 'Print this worksheet for your child to trace the letter "s" and color the snake pictures.',
      durationMinutes: 20,
      orderIndex: 2,
      isFreePreview: false,
      isPublished: true,
    },
  });

  // Lesson 3: DOCUMENT
  await prisma.lesson.upsert({
    where: { id: 'les-l1-blending-doc' },
    update: { moduleId: mod1.id },
    create: {
      id: 'les-l1-blending-doc',
      moduleId: mod1.id,
      title: 'Blending Guide: Words with s, a, t (sat, at, as)',
      type: LessonType.DOCUMENT,
      documentUrl: 'https://example.com/documents/group1-blending-guide.docx',
      allowDownload: true,
      content: 'A comprehensive reading guide showing finger tapping techniques for segmenting.',
      durationMinutes: 15,
      orderIndex: 3,
      isPublished: true,
    },
  });

  // Lesson 4: TEXT
  await prisma.lesson.upsert({
    where: { id: 'les-l1-parent-notes' },
    update: { moduleId: mod1.id },
    create: {
      id: 'les-l1-parent-notes',
      moduleId: mod1.id,
      title: 'Parent Guide: Common Pronunciation Pitfalls',
      type: LessonType.TEXT,
      content: 'Avoid saying "suh" instead of pure /s/. Keep the vocal cords unvoiced. Practice blowing continuous air through the teeth.',
      durationMinutes: 10,
      orderIndex: 4,
      isPublished: true,
    },
  });

  // Lesson 5: QUIZ
  await prisma.lesson.upsert({
    where: { id: 'les-l1-grp1-quiz' },
    update: { moduleId: mod1.id },
    create: {
      id: 'les-l1-grp1-quiz',
      moduleId: mod1.id,
      title: 'Sound Checkpoint: Which Word Starts with /s/?',
      type: LessonType.QUIZ,
      quizData: {
        questions: [
          {
            id: 'q1',
            question: 'Which of the following begins with the /s/ sound?',
            options: ['Sun', 'Cat', 'Ball', 'Dog'],
            correctAnswer: 'Sun',
          },
          {
            id: 'q2',
            question: 'Blend these sounds together: /s/ + /a/ + /t/',
            options: ['sat', 'cat', 'mat', 'pat'],
            correctAnswer: 'sat',
          },
        ],
      },
      durationMinutes: 10,
      orderIndex: 5,
      isPublished: true,
    },
  });

  // Lesson 6: ASSIGNMENT
  await prisma.lesson.upsert({
    where: { id: 'les-l1-grp1-assign' },
    update: { moduleId: mod1.id },
    create: {
      id: 'les-l1-grp1-assign',
      moduleId: mod1.id,
      title: 'Voice Recording Submission: Read 5 Words aloud',
      type: LessonType.ASSIGNMENT,
      content: 'Record an audio note reading the words: sat, pin, tap, sit, ant. Submit your recording for teacher feedback.',
      durationMinutes: 25,
      orderIndex: 6,
      isPublished: true,
    },
  });

  // 2. COURSE 2: Level 2 – Advanced Phonics
  const course2 = await prisma.course.upsert({
    where: { code: 'PHONICS-L2' },
    update: {
      title: 'Level 2 – Advanced Phonics',
      subtitle: 'Spelling Rules, Alternative Sounds & Fluency',
      targetAge: 'Above 6 years',
      duration: '5 to 6 months',
      weeklySchedule: '2 days a week (1 hr session)',
      classFormat: 'Zoom (1-on-1 & Group)',
      fee: 4000.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      isPublished: true,
      teacherId: teacher.id,
      topics: [
        'Level 1 – 42 sounds rapid revision',
        'Spelling rules for reading & writing (+15 rules)',
        'Alternative vowel sounds and rules (ai/ay/a-e)',
        'Storybook fluency & expression',
      ],
      features: [
        'One-to-One Classes',
        'Online Learning',
        'Zoom Sessions',
        'Personalized Attention',
        'Spelling Mastery',
      ],
    },
    create: {
      code: 'PHONICS-L2',
      title: 'Level 2 – Advanced Phonics',
      slug: 'level-2-advanced-phonics',
      subtitle: 'Spelling Rules, Alternative Sounds & Fluency',
      description: 'Bridge from simple phonics to full reading comprehension with advanced spelling rules, digraphs, and dipthongs.',
      targetAge: 'Above 6 years',
      duration: '5 to 6 months',
      weeklySchedule: '2 days a week (1 hr session)',
      classFormat: 'Zoom (1-on-1 & Group)',
      fee: 4000.0,
      currency: 'INR',
      level: CourseLevel.INTERMEDIATE,
      status: CourseStatus.PUBLISHED,
      isPublished: true,
      teacherId: teacher.id,
      topics: [
        'Level 1 – 42 sounds rapid revision',
        'Spelling rules for reading & writing (+15 rules)',
        'Alternative vowel sounds and rules (ai/ay/a-e)',
        'Storybook fluency & expression',
      ],
      features: [
        'One-to-One Classes',
        'Online Learning',
        'Zoom Sessions',
        'Personalized Attention',
        'Spelling Mastery',
      ],
    },
  });

  const mod2 = await prisma.courseModule.upsert({
    where: { id: 'mod-l2-rules' },
    update: { courseId: course2.id },
    create: {
      id: 'mod-l2-rules',
      courseId: course2.id,
      title: 'Module 1: Magic "e" & Split Digraphs',
      description: 'Understanding how the silent "e" makes the vowel say its name.',
      orderIndex: 1,
      isPublished: true,
    },
  });

  await prisma.lesson.upsert({
    where: { id: 'les-l2-magice-video' },
    update: { moduleId: mod2.id },
    create: {
      id: 'les-l2-magice-video',
      moduleId: mod2.id,
      title: 'The Magic "e" Rule Explained',
      type: LessonType.VIDEO,
      videoUrl: 'https://www.youtube.com/watch?v=bZhl6YcrxZQ',
      content: 'Watch how "hop" transforms into "hope", and "cap" into "cape".',
      durationMinutes: 18,
      orderIndex: 1,
      isFreePreview: true,
      isPublished: true,
    },
  });

  // 3. COURSE 3: Masterclass for Teachers & Parents
  const course3 = await prisma.course.upsert({
    where: { code: 'PHONICS-MC' },
    update: {
      title: 'Phonics Teacher Training (Basic to Advanced)',
      subtitle: 'Phonics Masterclass for Parents & Tutors',
      targetAge: 'Parents, Tutors & Educators',
      duration: '10 Days',
      weeklySchedule: '7:00 PM – 8:00 PM IST (Daily)',
      classFormat: 'Live Interactive Masterclass (Zoom)',
      fee: 5500.0,
      currency: 'INR',
      status: CourseStatus.PUBLISHED,
      isPublished: true,
      teacherId: teacher.id,
      topics: [
        'Complete 42 Phonics Sounds with Actions & Songs',
        'Blending & Segmenting Teaching Techniques',
        'Tricky Words & Spelling Rules (+15 Rules)',
        'Classroom Management & 1-on-1 Tutoring Strategies',
        'Lesson Planning & Diagnostic Assessment',
      ],
      features: [
        'Live Zoom Workshops',
        'Digital Certificate of Completion',
        'Lifetime Material Access',
        'Take-home Flashcards & Printables',
      ],
    },
    create: {
      code: 'PHONICS-MC',
      title: 'Phonics Teacher Training (Basic to Advanced)',
      slug: 'phonics-masterclass-teacher-training',
      subtitle: 'Phonics Masterclass for Parents & Tutors',
      description: 'Comprehensive 10-day certification workshop covering beginner to advanced phonics pedagogy for parents and prospective tutors.',
      targetAge: 'Parents, Tutors & Educators',
      duration: '10 Days',
      weeklySchedule: '7:00 PM – 8:00 PM IST (Daily)',
      classFormat: 'Live Interactive Masterclass (Zoom)',
      fee: 5500.0,
      currency: 'INR',
      level: CourseLevel.MASTERCLASS,
      status: CourseStatus.PUBLISHED,
      isPublished: true,
      teacherId: teacher.id,
      topics: [
        'Complete 42 Phonics Sounds with Actions & Songs',
        'Blending & Segmenting Teaching Techniques',
        'Tricky Words & Spelling Rules (+15 Rules)',
        'Classroom Management & 1-on-1 Tutoring Strategies',
        'Lesson Planning & Diagnostic Assessment',
      ],
      features: [
        'Live Zoom Workshops',
        'Digital Certificate of Completion',
        'Lifetime Material Access',
        'Take-home Flashcards & Printables',
      ],
    },
  });

  console.log(`Database seeded with 3 courses:`);
  console.log(`- ${course1.title} (${course1.code})`);
  console.log(`- ${course2.title} (${course2.code})`);
  console.log(`- ${course3.title} (${course3.code})`);
}

seedLMS()
  .then(() => {
    console.log('LMS Seed completed successfully.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('LMS Seed failed:', err);
    process.exit(1);
  });
