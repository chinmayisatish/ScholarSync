import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AcademicEvent,
  AnnouncementItem,
  AttendanceRecord,
  AuditLogItem,
  CertificateRecord,
  ContactMessage,
  EventCategory,
  NotificationItem,
  RegistrationRecord,
  StudyTask,
  UserProfile,
} from '../src/types.ts';
import { persistStateToSupabase } from './supabaseDb.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

export interface DatabaseState {
  version: number;
  users: StoredUser[];
  categories: EventCategory[];
  events: AcademicEvent[];
  registrations: RegistrationRecord[];
  attendance: AttendanceRecord[];
  certificates: CertificateRecord[];
  savedEvents: Array<{ id: string; userId: string; eventId: string; createdAt: string }>;
  studyTasks: StudyTask[];
  notifications: NotificationItem[];
  announcements: AnnouncementItem[];
  auditLogs: AuditLogItem[];
  contactMessages: ContactMessage[];
}

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const READ_DATA_DIR = path.resolve(process.cwd(), 'data');
const READ_DATA_FILE = path.join(READ_DATA_DIR, 'store.json');
const DATA_DIR = IS_VERCEL ? '/tmp/scholarsync-data' : READ_DATA_DIR;
const DATA_FILE = path.join(DATA_DIR, 'store.json');

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function generateCode(prefix: string): string {
  const part = crypto.randomBytes(3).toString('hex').toUpperCase();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${part}-${num}`;
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ph, passwordSalt: _ps, ...safe } = user;
  return safe;
}

function addDays(base: Date, days: number, hour = 10, minute = 0): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function createInitialState(): DatabaseState {
  const now = new Date();
  const isoNow = now.toISOString();

  // Randomize demo credentials securely so no static plaintext admin password is ever exposed in source.
  const demoStudentPw = hashPassword(crypto.randomBytes(16).toString('hex'));
  const demoAdminPw = hashPassword(crypto.randomBytes(16).toString('hex'));

  const users: StoredUser[] = [
    {
      id: 'usr_student_demo',
      fullName: 'Chinmayi Satish',
      email: 'chinmayi.demo@scholarsync.edu',
      studentId: '1SS22CS041',
      collegeName: 'Heritage Institute of Technology',
      department: 'Computer Science',
      semester: 6,
      phone: '+91 98450 11220',
      role: 'student',
      accountStatus: 'active',
      emailVerified: true,
      notificationPrefs: {
        eventReminders: true,
        announcements: true,
        certificates: true,
        waitlistUpdates: true,
      },
      createdAt: addDays(now, -65, 9),
      updatedAt: isoNow,
      passwordHash: demoStudentPw.hash,
      passwordSalt: demoStudentPw.salt,
    },
    {
      id: 'usr_student_aarav',
      fullName: 'Aarav Nair',
      email: 'aarav.nair@scholarsync.edu',
      studentId: '1SS22EC018',
      collegeName: 'Heritage Institute of Technology',
      department: 'Electronics',
      semester: 6,
      phone: '+91 98450 22331',
      role: 'student',
      accountStatus: 'active',
      emailVerified: true,
      notificationPrefs: {
        eventReminders: true,
        announcements: true,
        certificates: true,
        waitlistUpdates: true,
      },
      createdAt: addDays(now, -52, 11),
      updatedAt: isoNow,
      passwordHash: demoStudentPw.hash,
      passwordSalt: demoStudentPw.salt,
    },
    {
      id: 'usr_student_meera',
      fullName: 'Meera Iyer',
      email: 'meera.iyer@scholarsync.edu',
      studentId: '1SS23IS009',
      collegeName: 'Heritage Institute of Technology',
      department: 'Information Science',
      semester: 4,
      phone: '+91 98450 33442',
      role: 'student',
      accountStatus: 'active',
      emailVerified: true,
      notificationPrefs: {
        eventReminders: true,
        announcements: true,
        certificates: true,
        waitlistUpdates: true,
      },
      createdAt: addDays(now, -44, 14),
      updatedAt: isoNow,
      passwordHash: demoStudentPw.hash,
      passwordSalt: demoStudentPw.salt,
    },
    {
      id: 'usr_student_rohan',
      fullName: 'Rohan Verma',
      email: 'rohan.verma@scholarsync.edu',
      studentId: '1SS21ME062',
      collegeName: 'Heritage Institute of Technology',
      department: 'Mechanical',
      semester: 8,
      phone: '+91 98450 44553',
      role: 'student',
      accountStatus: 'active',
      emailVerified: true,
      notificationPrefs: {
        eventReminders: true,
        announcements: false,
        certificates: true,
        waitlistUpdates: true,
      },
      createdAt: addDays(now, -38, 10),
      updatedAt: isoNow,
      passwordHash: demoStudentPw.hash,
      passwordSalt: demoStudentPw.salt,
    },
    {
      id: 'usr_student_ananya',
      fullName: 'Ananya Rao',
      email: 'ananya.rao@scholarsync.edu',
      studentId: '1SS23DS015',
      collegeName: 'Heritage Institute of Technology',
      department: 'Data Science',
      semester: 4,
      phone: '+91 98450 55664',
      role: 'student',
      accountStatus: 'active',
      emailVerified: true,
      notificationPrefs: {
        eventReminders: true,
        announcements: true,
        certificates: true,
        waitlistUpdates: true,
      },
      createdAt: addDays(now, -30, 16),
      updatedAt: isoNow,
      passwordHash: demoStudentPw.hash,
      passwordSalt: demoStudentPw.salt,
    },
    {
      id: 'usr_admin_demo',
      fullName: 'Dr. Kavita Menon',
      email: 'dean.events@scholarsync.edu',
      studentId: 'FAC-2019-004',
      collegeName: 'Heritage Institute of Technology',
      department: 'Student Affairs',
      semester: 0,
      phone: '+91 80 2345 6700',
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
      notificationPrefs: {
        eventReminders: true,
        announcements: true,
        certificates: true,
        waitlistUpdates: true,
      },
      createdAt: addDays(now, -180, 9),
      updatedAt: isoNow,
      passwordHash: demoAdminPw.hash,
      passwordSalt: demoAdminPw.salt,
    },
  ];

  const categories: EventCategory[] = [
    {
      id: 'cat_workshop',
      name: 'Workshop',
      slug: 'workshop',
      description: 'Hands-on labs and guided technical skill-building sessions.',
      icon: 'Layers',
    },
    {
      id: 'cat_hackathon',
      name: 'Hackathon',
      slug: 'hackathon',
      description: 'Collaborative sprints solving real-world engineering challenges.',
      icon: 'Code2',
    },
    {
      id: 'cat_seminar',
      name: 'Seminar',
      slug: 'seminar',
      description: 'Guest talks, faculty panels, and campus keynote sessions.',
      icon: 'BookOpen',
    },
    {
      id: 'cat_coding',
      name: 'Coding Challenge',
      slug: 'coding-challenge',
      description: 'Timed algorithmic rounds and competitive programming contests.',
      icon: 'Terminal',
    },
    {
      id: 'cat_study',
      name: 'Cultural & Club',
      slug: 'cultural-club',
      description: 'Student club showcases, campus fests, open mics, and community meetups.',
      icon: 'Users',
    },
    {
      id: 'cat_career',
      name: 'Career & Placement',
      slug: 'career-placement',
      description: 'Interview clinics, resume reviews, and industry mentorship.',
      icon: 'Briefcase',
    },
  ];

  const events: AcademicEvent[] = [
    {
      id: 'evt_intro_ai',
      title: 'Introduction to Artificial Intelligence',
      slug: 'introduction-to-artificial-intelligence',
      categoryId: 'cat_workshop',
      department: 'Computer Science',
      organizer: 'AI Research Society',
      description:
        'Explore the foundations of artificial intelligence, real-world machine intelligence workflows, and hands-on model evaluation using Python notebooks. Designed for undergraduates seeking practical conceptual clarity.',
      objectives: [
        'Understand search, supervised learning, and neural network fundamentals',
        'Build and evaluate a classification pipeline on a clean academic dataset',
        'Discuss fairness, bias auditing, and responsible AI deployment in campus research',
      ],
      speakers: [
        { name: 'Dr. Arvind Subramanian', role: 'Associate Professor, AI Systems', organization: 'Heritage Institute of Technology' },
        { name: 'Neha Kulkarni', role: 'Applied ML Engineer', organization: 'Deccan Research Labs' },
      ],
      agenda: [
        { time: '10:00 AM', title: 'Opening Keynote & Foundations of AI', speaker: 'Dr. Arvind Subramanian' },
        { time: '11:00 AM', title: 'Hands-On Lab: Classification Workflows', speaker: 'Neha Kulkarni' },
        { time: '12:15 PM', title: 'Evaluation Metrics & Ethics Roundtable' },
        { time: '12:50 PM', title: 'Q&A and Attendance Verification' },
      ],
      coverImageUrl: '/src/assets/images/event_ai_workshop_1797241658159.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, 4, 10, 0),
      endAt: addDays(now, 4, 13, 0),
      registrationDeadline: addDays(now, 3, 23, 59),
      venue: 'Main Auditorium',
      eventMode: 'offline',
      capacity: 140,
      eligibility: 'Open to all undergraduate and postgraduate students (laptop recommended).',
      isPaid: false,
      priceInr: 0,
      status: 'published',
      waitlistEnabled: true,
      certificateEnabled: true,
      cancellationPolicy: 'Free cancellation up to 24 hours before the session begins.',
      featured: true,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -20, 10),
      updatedAt: addDays(now, -5, 11),
    },
    {
      id: 'evt_codesprint',
      title: 'CodeSprint 2026: Campus Hackathon',
      slug: 'codesprint-2026-campus-hackathon',
      categoryId: 'cat_hackathon',
      department: 'Computer Science',
      organizer: 'Developer Student Chapter',
      description:
        'A full-day collaborative engineering sprint where multidisciplinary teams prototype solutions for academic accessibility, civic sustainability, and smart campus operations.',
      objectives: [
        'Form cross-department teams of 2 to 4 members',
        'Ship a working prototype and technical pitch deck in 8 hours',
        'Receive structured rubric feedback from faculty and alumni mentors',
      ],
      speakers: [
        { name: 'Siddharth Joshi', role: 'Engineering Lead', organization: 'CloudBridge Systems' },
        { name: 'Prof. Rekha Desai', role: 'Faculty Coordinator', organization: 'Dept. of CSE' },
      ],
      agenda: [
        { time: '09:00 AM', title: 'Check-In & Problem Statement Reveal' },
        { time: '09:45 AM', title: 'Hacking Sprint I & Architecture Check' },
        { time: '02:00 PM', title: 'Mentor Clinic & Midpoint Reviews', speaker: 'Siddharth Joshi' },
        { time: '04:30 PM', title: 'Final Demos & Jury Deliberation' },
      ],
      coverImageUrl: '/src/assets/images/event_hackathon_sprint_1797241658135.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, 8, 9, 0),
      endAt: addDays(now, 8, 17, 30),
      registrationDeadline: addDays(now, 6, 20, 0),
      venue: 'Computer Lab B & Innovation Studio',
      eventMode: 'offline',
      capacity: 100,
      eligibility: 'Semesters 2–8 across all engineering departments.',
      isPaid: true,
      priceInr: 150,
      status: 'published',
      waitlistEnabled: true,
      certificateEnabled: true,
      cancellationPolicy: 'Cancellations accepted up to 48 hours prior to kick-off.',
      featured: true,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -18, 9),
      updatedAt: addDays(now, -4, 15),
    },
    {
      id: 'evt_research_seminar',
      title: 'Research Paper Writing Seminar',
      slug: 'research-paper-writing-seminar',
      categoryId: 'cat_seminar',
      department: 'Student Affairs',
      organizer: 'Centre for Scholarly Publishing',
      description:
        'A rigorous seminar guiding final-year and postgraduate scholars through literature synthesis, IEEE/ACM formatting, peer review etiquette, and citation integrity.',
      objectives: [
        'Structure a compelling problem statement and methodology section',
        'Avoid common statistical and citation errors in peer review',
        'Select reputable indexed conferences and journals for submission',
      ],
      speakers: [
        { name: 'Dr. Madhuri Shenoy', role: 'Dean of Research', organization: 'Heritage Institute of Technology' },
      ],
      agenda: [
        { time: '02:00 PM', title: 'Anatomy of a Publishable Paper', speaker: 'Dr. Madhuri Shenoy' },
        { time: '03:00 PM', title: 'Peer Review Case Studies & LaTeX Tips' },
        { time: '03:45 PM', title: 'Open Q&A and Manuscript Checklists' },
      ],
      coverImageUrl: '/src/assets/images/event_research_seminar_1797241657051.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, 11, 14, 0),
      endAt: addDays(now, 11, 16, 30),
      registrationDeadline: addDays(now, 10, 18, 0),
      venue: 'Heritage Seminar Hall',
      eventMode: 'hybrid',
      meetingLink: 'https://meet.scholarsync.edu/research-seminar-2026',
      capacity: 90,
      eligibility: 'Open to all students and faculty researchers.',
      isPaid: false,
      priceInr: 0,
      status: 'published',
      waitlistEnabled: true,
      certificateEnabled: true,
      cancellationPolicy: 'Cancel anytime before event start to release your seat.',
      featured: true,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -16, 11),
      updatedAt: addDays(now, -3, 12),
    },
    {
      id: 'evt_web_masterclass',
      title: 'Web Development Masterclass',
      slug: 'web-development-masterclass',
      categoryId: 'cat_workshop',
      department: 'Information Science',
      organizer: 'Full-Stack Guild',
      description:
        'A practical workshop covering semantic HTML, modern TypeScript component architecture, REST API integration, accessibility checks, and deployment readiness.',
      objectives: [
        'Build an accessible multi-view React and TypeScript interface',
        'Consume REST APIs with loading, error, and empty states',
        'Audit responsive layouts across mobile and desktop viewports',
      ],
      speakers: [
        { name: 'Priya Venkatesh', role: 'Staff Frontend Architect', organization: 'Verve Digital' },
      ],
      agenda: [
        { time: '02:00 PM', title: 'Design Systems & Accessible Components', speaker: 'Priya Venkatesh' },
        { time: '03:15 PM', title: 'Hands-On REST API Integration Lab' },
        { time: '04:30 PM', title: 'Performance Profiling & Deployment Q&A' },
      ],
      coverImageUrl: '/src/assets/images/event_web_masterclass_1797241659235.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, 14, 14, 0),
      endAt: addDays(now, 14, 17, 0),
      registrationDeadline: addDays(now, 13, 20, 0),
      venue: 'Software Studio 204',
      eventMode: 'offline',
      capacity: 60,
      eligibility: 'Basic familiarity with HTML, CSS, and JavaScript.',
      isPaid: false,
      priceInr: 0,
      status: 'published',
      waitlistEnabled: true,
      certificateEnabled: true,
      cancellationPolicy: 'Free cancellation up to 12 hours prior to the session.',
      featured: false,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -14, 12),
      updatedAt: addDays(now, -2, 16),
    },
    {
      id: 'evt_dsa_challenge',
      title: 'Data Structures Coding Challenge',
      slug: 'data-structures-coding-challenge',
      categoryId: 'cat_coding',
      department: 'Computer Science',
      organizer: 'Algorithmic Society',
      description:
        'Test your problem-solving speed across graphs, dynamic programming, and greedy strategies in a moderated two-hour academic contest with post-round editorial walkthroughs.',
      objectives: [
        'Solve 5 curated algorithmic problems of progressive difficulty',
        'Analyze time and space trade-offs during the live editorial review',
      ],
      speakers: [
        { name: 'Vikramaditya Rao', role: 'Competitive Programming Mentor', organization: 'Algorithmic Society' },
      ],
      agenda: [
        { time: '10:30 AM', title: 'Contest Briefing & Environment Setup' },
        { time: '10:45 AM', title: 'Timed Problem-Solving Round' },
        { time: '12:45 PM', title: 'Editorial Walkthrough & Solutions', speaker: 'Vikramaditya Rao' },
      ],
      coverImageUrl: '/src/assets/images/event_dsa_challenge_1797243718779.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, 18, 10, 30),
      endAt: addDays(now, 18, 13, 30),
      registrationDeadline: addDays(now, 17, 23, 59),
      venue: 'Online Contest Portal',
      eventMode: 'online',
      meetingLink: 'https://contest.scholarsync.edu/dsa-round-4',
      capacity: 150,
      eligibility: 'Open to all undergraduate engineering students.',
      isPaid: false,
      priceInr: 0,
      status: 'published',
      waitlistEnabled: true,
      certificateEnabled: true,
      cancellationPolicy: 'Free cancellation before the round begins.',
      featured: false,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -12, 10),
      updatedAt: addDays(now, -2, 10),
    },
    {
      id: 'evt_ml_study',
      title: 'Annual Student Club & Cultural Showcase',
      slug: 'annual-student-club-cultural-showcase',
      categoryId: 'cat_study',
      department: 'Student Affairs',
      organizer: 'Student Council & Cultural Committee',
      description:
        'An evening showcase bringing together music, theatre, photography, robotics, and literature clubs with live performances, booth demos, and student sign-ups.',
      objectives: [
        'Explore active student clubs and volunteer leadership openings for the term',
        'Connect with peers across departments through live performances and demos',
      ],
      speakers: [
        { name: 'Ananya Rao', role: 'Student Council President', organization: 'Campus Student Union' },
      ],
      agenda: [
        { time: '03:00 PM', title: 'Club Booth Fair & Interactive Demos' },
        { time: '03:45 PM', title: 'Stage Performances & Open Mic Showcase' },
        { time: '04:40 PM', title: 'New Member Welcome & Networking' },
      ],
      coverImageUrl: '/src/assets/images/event_cultural_showcase_1797243719255.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, 21, 15, 0),
      endAt: addDays(now, 21, 17, 0),
      registrationDeadline: addDays(now, 20, 22, 0),
      venue: 'Campus Amphitheatre',
      eventMode: 'offline',
      capacity: 40,
      eligibility: 'Open to all students across all years and departments.',
      isPaid: false,
      priceInr: 0,
      status: 'published',
      waitlistEnabled: true,
      certificateEnabled: false,
      cancellationPolicy: 'Cancel anytime before the event begins.',
      featured: false,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -10, 14),
      updatedAt: addDays(now, -1, 11),
    },
    {
      id: 'evt_cyber_workshop',
      title: 'Cybersecurity Awareness Workshop',
      slug: 'cybersecurity-awareness-workshop',
      categoryId: 'cat_workshop',
      department: 'Information Science',
      organizer: 'Campus InfoSec Forum',
      description:
        'Learn practical threat modeling, OWASP Top 10 defensive engineering, phishing detection, and secure authentication patterns for student web projects.',
      objectives: [
        'Identify injection, XSS, and broken access control flaws in sample apps',
        'Configure hardened password hashing and session management policies',
      ],
      speakers: [
        { name: 'Karan Malhotra', role: 'Security Architect', organization: 'Sentinel Trust India' },
      ],
      agenda: [
        { time: '09:30 AM', title: 'Campus & Application Threat Landscape' },
        { time: '10:30 AM', title: 'OWASP Top 10 Secure Coding Lab' },
        { time: '12:00 PM', title: 'Security Checklist Review' },
      ],
      coverImageUrl: '/src/assets/images/event_cybersecurity_workshop_1797243719551.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, 25, 9, 30),
      endAt: addDays(now, 25, 12, 30),
      registrationDeadline: addDays(now, 24, 21, 0),
      venue: 'Cyber Defence Lab 102',
      eventMode: 'offline',
      capacity: 2, // Intentionally tiny capacity so waitlist & overbooking flows are easy to preview!
      eligibility: 'Open to all students building software projects.',
      isPaid: false,
      priceInr: 0,
      status: 'published',
      waitlistEnabled: true,
      certificateEnabled: true,
      cancellationPolicy: 'Cancel at least 12 hours before start so waitlisted peers can attend.',
      featured: false,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -9, 10),
      updatedAt: addDays(now, -1, 9),
    },
    {
      id: 'evt_placement_training',
      title: 'Career Guidance & Placement Training',
      slug: 'career-guidance-placement-training',
      categoryId: 'cat_career',
      department: 'Student Affairs',
      organizer: 'Training & Placement Cell',
      description:
        'Structured preparation for campus recruitment seasons covering resume clinics, behavioral interviews, system design basics, and mock group discussions.',
      objectives: [
        'Refine your technical resume for ATS clarity and project impact',
        'Practice STAR-method behavioral storytelling with placement mentors',
      ],
      speakers: [
        { name: 'Deepa Sundaram', role: 'Director, Training & Placement', organization: 'Heritage Institute of Technology' },
      ],
      agenda: [
        { time: '11:00 AM', title: 'Resume Architecture & Portfolio Review' },
        { time: '12:15 PM', title: 'Mock Technical & HR Interview Drills' },
      ],
      coverImageUrl: '/src/assets/images/event_career_placement_1797243721158.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, -12, 11, 0),
      endAt: addDays(now, -12, 13, 30),
      registrationDeadline: addDays(now, -13, 20, 0),
      venue: 'Placement Seminar Hall',
      eventMode: 'offline',
      capacity: 120,
      eligibility: 'Open to Semesters 6–8 students.',
      isPaid: false,
      priceInr: 0,
      status: 'completed',
      waitlistEnabled: false,
      certificateEnabled: true,
      cancellationPolicy: 'Completed event.',
      featured: false,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -45, 9),
      updatedAt: addDays(now, -11, 16),
    },
    {
      id: 'evt_python_bootcamp',
      title: 'Python Programming Bootcamp',
      slug: 'python-programming-bootcamp',
      categoryId: 'cat_workshop',
      department: 'Computer Science',
      organizer: 'Open Source Club',
      description:
        'Intensive bootcamp covering idiomatic Python, virtual environments, data handling with CSV/JSON, and clean testing practices.',
      objectives: [
        'Write modular, typed Python scripts with automated unit tests',
        'Build a campus event check-in CLI utility',
      ],
      speakers: [
        { name: 'Prof. Mahesh Bhat', role: 'Assistant Professor', organization: 'Dept. of CSE' },
      ],
      agenda: [
        { time: '09:30 AM', title: 'Core Idioms & Data Structures' },
        { time: '11:30 AM', title: 'Mini-Project Lab' },
      ],
      coverImageUrl: '/src/assets/images/event_python_bootcamp_1797243720219.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, -22, 9, 30),
      endAt: addDays(now, -22, 13, 0),
      registrationDeadline: addDays(now, -23, 23, 59),
      venue: 'Main Computer Lab 1',
      eventMode: 'offline',
      capacity: 80,
      eligibility: 'Open to all first- and second-year students.',
      isPaid: false,
      priceInr: 0,
      status: 'completed',
      waitlistEnabled: false,
      certificateEnabled: true,
      cancellationPolicy: 'Completed event.',
      featured: false,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -55, 9),
      updatedAt: addDays(now, -21, 17),
    },
    {
      id: 'evt_cloud_draft',
      title: 'Cloud Computing Architecture Workshop',
      slug: 'cloud-computing-architecture-workshop',
      categoryId: 'cat_workshop',
      department: 'Electronics',
      organizer: 'Cloud Engineering Forum',
      description:
        'Draft workshop syllabus covering containerization, serverless APIs, observability, and cost-aware student project deployment.',
      objectives: [
        'Containerize a Node.js and React application safely',
        'Compare managed relational and serverless deployment models',
      ],
      speakers: [
        { name: 'Harish Krishnan', role: 'Principal Cloud Engineer', organization: 'Strata Systems' },
      ],
      agenda: [
        { time: '10:00 AM', title: 'Containers & Cloud Deployment Fundamentals' },
      ],
      coverImageUrl: '/src/assets/images/event_cloud_architecture_1797243720388.jpg',
      coverVariant: 'photo',
      startAt: addDays(now, 32, 10, 0),
      endAt: addDays(now, 32, 13, 0),
      registrationDeadline: addDays(now, 30, 23, 59),
      venue: 'Innovation Block Auditorium',
      eventMode: 'hybrid',
      meetingLink: 'https://meet.scholarsync.edu/cloud-workshop-draft',
      capacity: 110,
      eligibility: 'Open to Semesters 4–8 students.',
      isPaid: false,
      priceInr: 0,
      status: 'draft',
      waitlistEnabled: true,
      certificateEnabled: true,
      cancellationPolicy: 'Free cancellation up to 24 hours before event start.',
      featured: false,
      isDemoData: true,
      createdBy: 'usr_admin_demo',
      createdAt: addDays(now, -3, 14),
      updatedAt: addDays(now, -1, 14),
    },
  ];

  const registrations: RegistrationRecord[] = [
    {
      id: 'reg_cs_ai',
      eventId: 'evt_intro_ai',
      userId: 'usr_student_demo',
      registrationCode: 'SS-AI26-1041',
      status: 'confirmed',
      registeredAt: addDays(now, -6, 10, 15),
    },
    {
      id: 'reg_cs_web',
      eventId: 'evt_web_masterclass',
      userId: 'usr_student_demo',
      registrationCode: 'SS-WEB26-2084',
      status: 'confirmed',
      registeredAt: addDays(now, -4, 14, 20),
    },
    {
      id: 'reg_cs_research',
      eventId: 'evt_research_seminar',
      userId: 'usr_student_demo',
      registrationCode: 'SS-RES26-3092',
      status: 'confirmed',
      registeredAt: addDays(now, -3, 11, 5),
    },
    {
      id: 'reg_cs_python',
      eventId: 'evt_python_bootcamp',
      userId: 'usr_student_demo',
      registrationCode: 'SS-PY26-8812',
      status: 'completed',
      registeredAt: addDays(now, -30, 9, 0),
    },
    {
      id: 'reg_cs_placement',
      eventId: 'evt_placement_training',
      userId: 'usr_student_demo',
      registrationCode: 'SS-PLC26-7745',
      status: 'completed',
      registeredAt: addDays(now, -20, 16, 40),
    },
    {
      id: 'reg_aarav_ai',
      eventId: 'evt_intro_ai',
      userId: 'usr_student_aarav',
      registrationCode: 'SS-AI26-1042',
      status: 'confirmed',
      registeredAt: addDays(now, -5, 13, 10),
    },
    {
      id: 'reg_meera_ai',
      eventId: 'evt_intro_ai',
      userId: 'usr_student_meera',
      registrationCode: 'SS-AI26-1043',
      status: 'confirmed',
      registeredAt: addDays(now, -5, 15, 30),
    },
    {
      id: 'reg_rohan_python',
      eventId: 'evt_python_bootcamp',
      userId: 'usr_student_rohan',
      registrationCode: 'SS-PY26-8819',
      status: 'completed',
      registeredAt: addDays(now, -29, 10, 0),
    },
    {
      id: 'reg_ananya_cyber_1',
      eventId: 'evt_cyber_workshop',
      userId: 'usr_student_ananya',
      registrationCode: 'SS-CYB26-4401',
      status: 'confirmed',
      registeredAt: addDays(now, -3, 12, 0),
    },
    {
      id: 'reg_meera_cyber_2',
      eventId: 'evt_cyber_workshop',
      userId: 'usr_student_meera',
      registrationCode: 'SS-CYB26-4402',
      status: 'confirmed',
      registeredAt: addDays(now, -2, 16, 0),
    },
    {
      id: 'reg_aarav_code',
      eventId: 'evt_codesprint',
      userId: 'usr_student_aarav',
      registrationCode: 'SS-CS26-5501',
      status: 'confirmed',
      registeredAt: addDays(now, -4, 9, 45),
    },
  ];

  const attendance: AttendanceRecord[] = [
    {
      id: 'att_cs_python',
      registrationId: 'reg_cs_python',
      eventId: 'evt_python_bootcamp',
      checkedInAt: addDays(now, -22, 9, 25),
      checkedInBy: 'usr_admin_demo',
      checkedInByName: 'Dr. Kavita Menon',
      attendanceStatus: 'present',
    },
    {
      id: 'att_rohan_python',
      registrationId: 'reg_rohan_python',
      eventId: 'evt_python_bootcamp',
      checkedInAt: addDays(now, -22, 9, 38),
      checkedInBy: 'usr_admin_demo',
      checkedInByName: 'Dr. Kavita Menon',
      attendanceStatus: 'present',
    },
    {
      id: 'att_cs_placement',
      registrationId: 'reg_cs_placement',
      eventId: 'evt_placement_training',
      checkedInAt: addDays(now, -12, 10, 52),
      checkedInBy: 'usr_admin_demo',
      checkedInByName: 'Dr. Kavita Menon',
      attendanceStatus: 'present',
    },
  ];

  const certificates: CertificateRecord[] = [
    {
      id: 'cert_cs_python',
      registrationId: 'reg_cs_python',
      eventId: 'evt_python_bootcamp',
      userId: 'usr_student_demo',
      certificateCode: 'CERT-SS-2026-PY01',
      studentName: 'Chinmayi Satish',
      studentId: '1SS22CS041',
      eventTitle: 'Python Programming Bootcamp',
      organizer: 'Open Source Club',
      completionDate: addDays(now, -22, 13, 0),
      issuedAt: addDays(now, -21, 15, 0),
      issuedBy: 'usr_admin_demo',
      issuedByName: 'Dr. Kavita Menon',
      status: 'issued',
    },
    {
      id: 'cert_rohan_python',
      registrationId: 'reg_rohan_python',
      eventId: 'evt_python_bootcamp',
      userId: 'usr_student_rohan',
      certificateCode: 'CERT-SS-2026-PY02',
      studentName: 'Rohan Verma',
      studentId: '1SS21ME062',
      eventTitle: 'Python Programming Bootcamp',
      organizer: 'Open Source Club',
      completionDate: addDays(now, -22, 13, 0),
      issuedAt: addDays(now, -21, 15, 10),
      issuedBy: 'usr_admin_demo',
      issuedByName: 'Dr. Kavita Menon',
      status: 'issued',
    },
  ];

  const savedEvents = [
    { id: 'sav_1', userId: 'usr_student_demo', eventId: 'evt_codesprint', createdAt: addDays(now, -3, 18) },
    { id: 'sav_2', userId: 'usr_student_demo', eventId: 'evt_dsa_challenge', createdAt: addDays(now, -2, 10) },
  ];

  const studyTasks: StudyTask[] = [
    {
      id: 'tsk_1',
      userId: 'usr_student_demo',
      eventId: 'evt_intro_ai',
      eventTitle: 'Introduction to Artificial Intelligence',
      title: 'Prepare for AI Workshop',
      description: 'Review linear algebra basics and set up Python virtual environment.',
      deadline: addDays(now, 3, 20, 0),
      priority: 'high',
      status: 'completed',
      createdAt: addDays(now, -5, 9),
      updatedAt: addDays(now, -1, 18),
    },
    {
      id: 'tsk_2',
      userId: 'usr_student_demo',
      eventId: 'evt_dsa_challenge',
      eventTitle: 'Data Structures Coding Challenge',
      title: 'Complete DSA Practice Set',
      description: 'Solve 5 graph traversal and shortest-path problems.',
      deadline: addDays(now, 5, 22, 0),
      priority: 'medium',
      status: 'completed',
      createdAt: addDays(now, -4, 11),
      updatedAt: addDays(now, -1, 12),
    },
    {
      id: 'tsk_3',
      userId: 'usr_student_demo',
      eventId: 'evt_research_seminar',
      eventTitle: 'Research Paper Writing Seminar',
      title: 'Draft Literature Survey Outline',
      description: 'Collect 8 peer-reviewed references for the semester capstone.',
      deadline: addDays(now, 9, 18, 0),
      priority: 'low',
      status: 'completed',
      createdAt: addDays(now, -3, 14),
      updatedAt: addDays(now, -1, 15),
    },
    {
      id: 'tsk_4',
      userId: 'usr_student_demo',
      eventId: 'evt_web_masterclass',
      eventTitle: 'Web Development Masterclass',
      title: 'Verify TypeScript Starter Repo',
      description: 'Ensure Node LTS and VS Code extensions are installed ahead of lab.',
      deadline: addDays(now, 12, 19, 0),
      priority: 'medium',
      status: 'pending',
      createdAt: addDays(now, -2, 16),
      updatedAt: addDays(now, -2, 16),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'ntf_1',
      userId: 'usr_student_demo',
      title: 'Registration Confirmed',
      message: 'Your digital pass (SS-AI26-1041) for Introduction to Artificial Intelligence is ready.',
      type: 'registration',
      isRead: false,
      link: '/student/registrations/reg_cs_ai/pass',
      createdAt: addDays(now, -6, 10, 16),
    },
    {
      id: 'ntf_2',
      userId: 'usr_student_demo',
      title: 'Certificate Issued',
      message: 'Your completion certificate for Python Programming Bootcamp is now available to download.',
      type: 'certificate',
      isRead: false,
      link: '/student/certificates',
      createdAt: addDays(now, -21, 15, 2),
    },
    {
      id: 'ntf_3',
      userId: 'usr_student_demo',
      title: 'Upcoming Session Reminder',
      message: 'Introduction to Artificial Intelligence starts in 4 days at Main Auditorium. Please keep your QR pass ready.',
      type: 'reminder',
      isRead: false,
      link: '/student/events/evt_intro_ai',
      createdAt: addDays(now, -1, 9, 0),
    },
    {
      id: 'ntf_4',
      userId: 'usr_student_demo',
      title: 'Spring Campus Event Calendar Published',
      message: 'New student workshops, hackathons, club showcases, and career sessions are now open for registration.',
      type: 'announcement',
      isRead: true,
      link: '/student/calendar',
      createdAt: addDays(now, -7, 12, 0),
    },
  ];

  const announcements: AnnouncementItem[] = [
    {
      id: 'ann_1',
      title: 'Spring Term Student Events Now Open',
      content: 'Students across all departments can now register for workshops, hackathons, seminars, and cultural club showcases using their ScholarSync digital passes.',
      targetType: 'all',
      targetLabel: 'All Students',
      createdBy: 'usr_admin_demo',
      createdByName: 'Dr. Kavita Menon',
      createdAt: addDays(now, -7, 12, 0),
    },
    {
      id: 'ann_2',
      title: 'Laptop Requirement: AI Workshop',
      content: 'Registered participants for Introduction to Artificial Intelligence are encouraged to bring a charged laptop with Python 3.11+ installed.',
      targetType: 'event',
      targetId: 'evt_intro_ai',
      targetLabel: 'Introduction to Artificial Intelligence',
      createdBy: 'usr_admin_demo',
      createdByName: 'Dr. Kavita Menon',
      createdAt: addDays(now, -2, 10, 30),
    },
  ];

  const auditLogs: AuditLogItem[] = [
    {
      id: 'aud_1',
      actorId: 'usr_admin_demo',
      actorName: 'Dr. Kavita Menon',
      action: 'certificate.issued',
      entityType: 'certificate',
      entityId: 'cert_cs_python',
      summary: 'Issued certificate CERT-SS-2026-PY01 to Chinmayi Satish for Python Programming Bootcamp.',
      createdAt: addDays(now, -21, 15, 0),
    },
    {
      id: 'aud_2',
      actorId: 'usr_admin_demo',
      actorName: 'Dr. Kavita Menon',
      action: 'attendance.checked_in',
      entityType: 'attendance',
      entityId: 'att_cs_placement',
      summary: 'Checked in SS-PLC26-7745 for Career Guidance & Placement Training.',
      createdAt: addDays(now, -12, 10, 52),
    },
    {
      id: 'aud_3',
      actorId: 'usr_admin_demo',
      actorName: 'Dr. Kavita Menon',
      action: 'event.published',
      entityType: 'event',
      entityId: 'evt_intro_ai',
      summary: 'Published event "Introduction to Artificial Intelligence" (capacity 140).',
      createdAt: addDays(now, -5, 11, 0),
    },
    {
      id: 'aud_4',
      actorId: 'usr_admin_demo',
      actorName: 'Dr. Kavita Menon',
      action: 'announcement.created',
      entityType: 'announcement',
      entityId: 'ann_2',
      summary: 'Posted announcement "Laptop Requirement: AI Workshop".',
      createdAt: addDays(now, -2, 10, 30),
    },
  ];

  return {
    version: 1,
    users,
    categories,
    events,
    registrations,
    attendance,
    certificates,
    savedEvents,
    studyTasks,
    notifications,
    announcements,
    auditLogs,
    contactMessages: [],
  };
}

let cachedState: DatabaseState | null = null;

export function loadStore(): DatabaseState {
  if (cachedState) return cachedState;
  for (const candidateFile of [DATA_FILE, READ_DATA_FILE]) {
    try {
      if (fs.existsSync(candidateFile)) {
        const raw = fs.readFileSync(candidateFile, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.events) && Array.isArray(parsed.users)) {
          cachedState = parsed;
          if (candidateFile !== DATA_FILE) {
            saveStore(cachedState);
          }
          return cachedState;
        }
      }
    } catch (err) {
      console.error(`[ScholarSync Store] Failed to read store file (${candidateFile}):`, err);
    }
  }
  cachedState = createInitialState();
  saveStore(cachedState);
  return cachedState;
}

function writeLocalStoreFile(state: DatabaseState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.error('[ScholarSync Store] Failed to persist store file:', err);
  }
}

export function setStateFromExternal(state: DatabaseState): void {
  cachedState = state;
  writeLocalStoreFile(state);
}

export function saveStore(state: DatabaseState): void {
  cachedState = state;
  writeLocalStoreFile(state);
  persistStateToSupabase(state);
}

export function enrichEvent(
  event: AcademicEvent,
  state: DatabaseState,
  includeProtectedMeetingLink: boolean,
): AcademicEvent {
  const category = state.categories.find((c) => c.id === event.categoryId);
  const confirmedCount = state.registrations.filter(
    (r) => r.eventId === event.id && (r.status === 'confirmed' || r.status === 'completed'),
  ).length;
  const waitlistCount = state.registrations.filter(
    (r) => r.eventId === event.id && r.status === 'waitlisted',
  ).length;
  const remainingSeats = Math.max(0, event.capacity - confirmedCount);

  return {
    ...event,
    categoryName: category?.name ?? 'Student Event',
    registeredCount: confirmedCount,
    waitlistCount,
    remainingSeats,
    hasProtectedMeetingLink: Boolean(event.meetingLink),
    meetingLink: includeProtectedMeetingLink ? event.meetingLink : undefined,
  };
}

export function appendAuditLog(
  state: DatabaseState,
  actor: StoredUser,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
): void {
  state.auditLogs.unshift({
    id: generateId('aud'),
    actorId: actor.id,
    actorName: actor.fullName,
    action,
    entityType,
    entityId,
    summary,
    createdAt: new Date().toISOString(),
  });
  if (state.auditLogs.length > 300) {
    state.auditLogs = state.auditLogs.slice(0, 300);
  }
}

export function pushNotification(
  state: DatabaseState,
  userId: string,
  title: string,
  message: string,
  type: NotificationItem['type'],
  link?: string,
): void {
  state.notifications.unshift({
    id: generateId('ntf'),
    userId,
    title,
    message,
    type,
    isRead: false,
    link,
    createdAt: new Date().toISOString(),
  });
}
