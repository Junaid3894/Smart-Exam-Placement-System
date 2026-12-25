const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Topic = require('../models/Topic');
const Company = require('../models/Company');
const Question = require('../models/Question');
const PreparationPack = require('../models/PreparationPack');
const MockTest = require('../models/MockTest');
const Examination = require('../models/Examination');
const PracticeAttempt = require('../models/PracticeAttempt');
const PracticeActivity = require('../models/PracticeActivity');
const Streak = require('../models/Streak');
const Result = require('../models/Result');
const { SubscriptionPlan, RewardTransaction, Notification } = require('../models/Extras');
const CodingProblem = require('../models/CodingProblem');
const CapgeminiMock = require('../models/CapgeminiMock');
const { getISTDateString, shiftDateString } = require('../utils/istTime');
const QUESTIONS_DATA = require('./questionsData');
const CODING_PROBLEMS_DATA = require('./codingProblemsData');
const { ensureQuestionBank } = require('./ensureQuestionBank');
const { buildCapgeminiMocksData } = require('./capgeminiMocksData');

const CATEGORIES_SPEC = [
  {
    name: 'Quantitative Aptitude',
    slug: 'quantitative-aptitude',
    type: 'Aptitude',
    section: 'Aptitude',
    icon: 'calculator',
    displayOrder: 1,
    description: 'Master numbers, arithmetic, algebra, and placement math.',
    supportedCompanies: ['TCS', 'Infosys', 'Wipro', 'Cognizant', 'Tech Mahindra', 'Accenture', 'Capgemini'],
    topics: [
      'Number System',
      'Arithmetic',
      'Time and Work',
      'Percentages',
      'Profit & Loss',
      'Probability',
      'Permutations & Combinations',
      'Time Speed & Distance',
      'Ratios & Proportions',
      'Data Interpretation',
    ],
  },
  {
    name: 'Logical Reasoning',
    slug: 'logical-reasoning',
    type: 'Reasoning',
    section: 'Aptitude',
    icon: 'boxes',
    displayOrder: 2,
    description: 'Sharpen analytical thinking with patterns, puzzles, and deductions.',
    supportedCompanies: ['TCS', 'Infosys', 'Wipro', 'Cognizant', 'Tech Mahindra', 'Accenture', 'Capgemini'],
    topics: [
      'Series and Patterns',
      'Coding and Decoding',
      'Blood Relations',
      'Syllogisms',
      'Seating Arrangement',
      'Direction Sense',
      'Clocks & Calendars',
      'Puzzles',
      'Data Sufficiency',
      'Analogies',
      'Statements & Conclusions',
    ],
  },
  {
    name: 'Verbal Ability',
    slug: 'verbal-ability',
    type: 'Verbal',
    section: 'Aptitude',
    icon: 'book-open',
    displayOrder: 3,
    description: 'Build strong grammar, vocabulary, and comprehension fluency.',
    supportedCompanies: ['TCS', 'Infosys', 'Wipro', 'Cognizant', 'Tech Mahindra', 'Accenture', 'Capgemini'],
    topics: [
      'Vocabulary',
      'Parts of Speech',
      'Verbs and Tenses',
      'Error Spotting',
      'Sentence Completion',
      'Reading Comprehension',
      'Para Jumbles',
    ],
  },
  {
    name: 'DSA',
    slug: 'dsa',
    type: 'Technical',
    section: 'Technical',
    icon: 'git-fork',
    displayOrder: 4,
    description: 'Core data structures, algorithms, and complexity analysis.',
    supportedCompanies: [],
    topics: [
      'Arrays',
      'Strings',
      'Linked List',
      'Stacks & Queues',
      'Trees',
      'Graphs',
      'Sorting & Searching',
      'Dynamic Programming',
      'Hashing',
      'Recursion',
      'Heaps',
      'Greedy Algorithms',
      'Bit Manipulation',
      'Tries',
      'Complexity Analysis',
    ],
  },
  {
    name: 'DBMS',
    slug: 'dbms',
    type: 'Technical',
    section: 'Technical',
    icon: 'database',
    displayOrder: 5,
    description: 'Relational databases, normalisation, SQL, indexing, and ACID.',
    supportedCompanies: [],
    topics: [
      'Database Fundamentals',
      'Database Design',
      'Normalisation',
      'SQL Queries',
      'Transactions & ACID',
      'Indexing',
      'Concurrency Control',
      'Joins & Views',
      'NoSQL Basics',
    ],
  },
  {
    name: 'AI',
    slug: 'ai',
    type: 'Technical',
    section: 'Technical',
    icon: 'sparkles',
    displayOrder: 6,
    description: 'Machine learning, deep learning, NLP, and Generative AI.',
    supportedCompanies: [],
    topics: [
      'Machine Learning',
      'Deep Learning',
      'Generative AI',
      'Model Evaluation',
      'Supervised Learning',
      'Unsupervised Learning',
      'Neural Networks',
      'NLP Basics',
      'Search Algorithms',
    ],
  },
];

const COMPANIES_SPEC = [
  {
    name: 'TCS',
    slug: 'tcs',
    accentColor: '#0F4C81',
    description: 'TCS NQT, Digital & Prime placement preparation packs covering aptitude and coding fundamentals.',
    website: 'https://www.tcs.com/careers',
    hiringPattern: 'Foundation (Numerical, Verbal, Reasoning) → Advanced Quant & Logic → Technical/Coding',
  },
  {
    name: 'Infosys',
    slug: 'infosys',
    accentColor: '#007CC3',
    description: 'Infosys Systems Engineer & Specialist Programmer aptitude, puzzles, and core CS questions.',
    website: 'https://www.infosys.com/careers',
    hiringPattern: 'Reasoning Ability → Technical Ability → Verbal → Pseudocode & Puzzle Solving',
  },
  {
    name: 'Wipro',
    slug: 'wipro',
    accentColor: '#341F97',
    description: 'Wipro NLTH preparation with curated quant, verbal, and data structures practice.',
    website: 'https://careers.wipro.com',
    hiringPattern: 'Aptitude (Quant, Logical, Verbal) → Written Communication → Technical MCQ & Coding',
  },
  {
    name: 'Cognizant',
    slug: 'cognizant',
    accentColor: '#0033A0',
    description: 'Cognizant GenC, GenC Elevate & GenC Next aptitude, SQL, and AI fundamentals.',
    website: 'https://careers.cognizant.com',
    hiringPattern: 'Quantitative → Logical → Verbal → Technical Skill Assessment',
  },
  {
    name: 'Accenture',
    slug: 'accenture',
    accentColor: '#A100FF',
    description: 'Accenture Cognitive & Technical assessment focusing on logic, pseudocode, DBMS & AI.',
    website: 'https://www.accenture.com/in-en/careers',
    hiringPattern: 'Cognitive Ability → Technical Assessment (CS, DBMS, Cloud, AI) → Coding',
  },
  {
    name: 'Capgemini',
    slug: 'capgemini',
    accentColor: '#0070AD',
    description: 'Capgemini Exceller preparation with English communication, pseudocode, and logic.',
    website: 'https://www.capgemini.com/careers',
    hiringPattern: 'Pseudocode → English Communication → Game-Based Aptitude → Behavioral',
  },
  {
    name: 'Tech Mahindra',
    slug: 'tech-mahindra',
    accentColor: '#D61F26',
    description: 'Tech Mahindra placement readiness covering aptitude, reasoning, and ML/AI evaluation.',
    website: 'https://careers.techmahindra.com',
    hiringPattern: 'Aptitude & English → Essay → Technical MCQ → Coding Round',
  },
];

async function seedDatabase({ closeConnection = false } = {}) {
  if (!process.env.SKIP_DB_CONNECT) {
    await connectDB();
  }

  console.log('[Seed] Checking and seeding Smart Online Exam & Placement Preparation System...');

  // 1. Users (idempotent upsert)
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const teacherHash = await bcrypt.hash('Teacher@123', 10);
  const studentHash = await bcrypt.hash('Student@123', 10);

  const upsertUser = async (data) => {
    let user = await User.findOne({ email: data.email });
    if (!user) {
      user = await User.create(data);
    }
    return user;
  };

  const admin = await upsertUser({
    name: 'Dr. Rajesh Kulkarni',
    email: 'admin@preppulse.edu',
    passwordHash: adminHash,
    role: 'Admin',
    profile: { college: 'National Institute of Computing', branch: 'Administration', graduationYear: 2026 },
  });

  const teacher = await upsertUser({
    name: 'Prof. Meera Deshmukh',
    email: 'teacher@preppulse.edu',
    passwordHash: teacherHash,
    role: 'Teacher',
    profile: { college: 'National Institute of Computing', branch: 'MCA Department', graduationYear: 2026 },
  });

  const student = await upsertUser({
    name: 'Aarav Sharma',
    email: 'student@preppulse.edu',
    passwordHash: studentHash,
    role: 'Student',
    rewardPoints: 340,
    profile: {
      college: 'National Institute of Computing',
      branch: 'MCA',
      graduationYear: 2027,
      bio: 'Final-year MCA student preparing for campus placements.',
    },
  });

  await upsertUser({
    name: 'Ananya Verma',
    email: 'ananya@preppulse.edu',
    passwordHash: studentHash,
    role: 'Student',
    rewardPoints: 520,
    profile: { college: 'National Institute of Computing', branch: 'MCA', graduationYear: 2027 },
  });

  await upsertUser({
    name: 'Rohan Nair',
    email: 'rohan@preppulse.edu',
    passwordHash: studentHash,
    role: 'Student',
    rewardPoints: 410,
    profile: { college: 'National Institute of Computing', branch: 'MCA', graduationYear: 2027 },
  });

  // 2. Categories & Topics
  const catMap = new Map();
  const topicMap = new Map();
  for (const spec of CATEGORIES_SPEC) {
    let cat = await Category.findOne({ slug: spec.slug });
    if (!cat) {
      cat = await Category.create({
        name: spec.name,
        slug: spec.slug,
        type: spec.type,
        section: spec.section,
        icon: spec.icon,
        description: spec.description,
        supportedCompanies: spec.supportedCompanies,
        displayOrder: spec.displayOrder,
      });
    }
    catMap.set(spec.name, cat);

    for (let i = 0; i < spec.topics.length; i++) {
      const tName = spec.topics[i];
      let topic = await Topic.findOne({ categoryId: cat._id, name: tName });
      if (!topic) {
        topic = await Topic.create({
          categoryId: cat._id,
          name: tName,
          displayOrder: i + 1,
        });
      }
      topicMap.set(`${spec.name}::${tName}`, topic);
    }
  }

  // 3. Companies
  const companyMap = new Map();
  for (const c of COMPANIES_SPEC) {
    let comp = await Company.findOne({ slug: c.slug });
    if (!comp) comp = await Company.create(c);
    companyMap.set(c.name, comp);
  }

  // 4. Questions (only seed if empty to keep idempotent)
  let seededQuestions = await Question.find().lean();
  if (seededQuestions.length === 0) {
    const docs = [];
    for (const q of QUESTIONS_DATA) {
      const cat = catMap.get(q.category);
      const topic = topicMap.get(`${q.category}::${q.topic}`);
      const company = q.company ? companyMap.get(q.company) : null;
      if (!cat || !topic) continue;
      docs.push({
        categoryId: cat._id,
        topicId: topic._id,
        companyId: company?._id || null,
        questionText: q.questionText,
        questionType: 'MCQ',
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        difficulty: q.difficulty,
        marks: q.difficulty === 'Hard' ? 2 : 1,
        negativeMarks: 0.25,
        source: q.source || '',
        year: q.year || null,
        isPYQ: Boolean(q.isPYQ),
        createdBy: teacher._id,
        status: 'Published',
      });
    }
    seededQuestions = await Question.insertMany(docs);
    console.log(`[Seed] Inserted ${seededQuestions.length} MCQs`);
  }

  // 5. Mock Tests
  const mockCount = await MockTest.countDocuments();
  let tcsMock = null;
  if (mockCount === 0 && seededQuestions.length > 0) {
    const quantCat = catMap.get('Quantitative Aptitude');
    const logicCat = catMap.get('Logical Reasoning');
    const verbalCat = catMap.get('Verbal Ability');
    const dsaCat = catMap.get('DSA');
    const dbmsCat = catMap.get('DBMS');
    const aiCat = catMap.get('AI');

    const byCat = (c) => seededQuestions.filter((q) => String(q.categoryId) === String(c._id)).map((q) => q._id);
    const quantQs = byCat(quantCat);
    const logicQs = byCat(logicCat);
    const verbalQs = byCat(verbalCat);
    const dsaQs = byCat(dsaCat);
    const dbmsQs = byCat(dbmsCat);
    const aiQs = byCat(aiCat);

    const sumMarks = (ids) =>
      ids.reduce((acc, id) => {
        const q = seededQuestions.find((item) => String(item._id) === String(id));
        return acc + (Number(q?.marks) || 1);
      }, 0);

    const tcsQIds = [...quantQs.slice(0, 5), ...logicQs.slice(0, 4), ...verbalQs.slice(0, 3)];
    const tcsTotalMarks = sumMarks(tcsQIds);
    tcsMock = await MockTest.create({
      title: 'TCS NQT Full Placement Mock',
      description: 'Simulated TCS NQT foundation assessment with Quant, Reasoning & Verbal sections.',
      companyId: companyMap.get('TCS')._id,
      duration: 25,
      totalMarks: tcsTotalMarks,
      passingMarks: Math.ceil(tcsTotalMarks * 0.4),
      negativeMarking: false,
      sections: [
        { name: 'Quantitative Aptitude', questionIds: quantQs.slice(0, 5) },
        { name: 'Logical Reasoning', questionIds: logicQs.slice(0, 4) },
        { name: 'Verbal Ability', questionIds: verbalQs.slice(0, 3) },
      ],
      questionIds: tcsQIds,
      attemptLimit: 5,
      accessType: 'Free',
      createdBy: teacher._id,
      status: 'Published',
    });

    const techQIds = [...dsaQs.slice(0, 5), ...dbmsQs.slice(0, 4), ...aiQs.slice(0, 3)];
    const techTotalMarks = sumMarks(techQIds);
    await MockTest.create({
      title: 'Technical CS Core Sprint (DSA + DBMS + AI)',
      description: 'Timed technical screening mock covering Data Structures, SQL/Normalisation, and AI.',
      companyId: companyMap.get('Infosys')._id,
      duration: 20,
      totalMarks: techTotalMarks,
      passingMarks: Math.ceil(techTotalMarks * 0.5),
      negativeMarking: true,
      negativeMarksPerQuestion: 0.25,
      sections: [
        { name: 'Data Structures & Algorithms', questionIds: dsaQs.slice(0, 5) },
        { name: 'DBMS', questionIds: dbmsQs.slice(0, 4) },
        { name: 'Artificial Intelligence', questionIds: aiQs.slice(0, 3) },
      ],
      questionIds: techQIds,
      attemptLimit: 3,
      accessType: 'Free',
      createdBy: teacher._id,
      status: 'Published',
    });

    const accentureQIds = [...quantQs.slice(2, 6), ...dsaQs.slice(0, 3), ...aiQs.slice(0, 4)];
    const accentureTotalMarks = sumMarks(accentureQIds);
    await MockTest.create({
      title: 'Accenture Cognitive & AI Premium Mock',
      description: 'High-difficulty mock simulating Accenture Technical + GenAI evaluation rounds.',
      companyId: companyMap.get('Accenture')._id,
      duration: 20,
      totalMarks: accentureTotalMarks,
      passingMarks: Math.ceil(accentureTotalMarks * 0.5),
      negativeMarking: true,
      negativeMarksPerQuestion: 0.25,
      sections: [
        { name: 'Cognitive Aptitude', questionIds: quantQs.slice(2, 6) },
        { name: 'DSA & AI', questionIds: [...dsaQs.slice(0, 3), ...aiQs.slice(0, 4)] },
      ],
      questionIds: accentureQIds,
      attemptLimit: 3,
      accessType: 'Premium',
      createdBy: teacher._id,
      status: 'Published',
    });

    const wiproQIds = [...quantQs.slice(0, 3), ...logicQs.slice(0, 3), ...verbalQs.slice(0, 2)];
    const wiproTotalMarks = sumMarks(wiproQIds);
    await MockTest.create({
      title: 'Wipro NLTH Quick Readiness Test',
      description: 'Compact 12-minute test focused on speed and accuracy.',
      companyId: companyMap.get('Wipro')._id,
      duration: 12,
      totalMarks: wiproTotalMarks,
      passingMarks: Math.ceil(wiproTotalMarks * 0.45),
      negativeMarking: false,
      questionIds: wiproQIds,
      attemptLimit: 5,
      accessType: 'Free',
      createdBy: teacher._id,
      status: 'Published',
    });
  }

  // 6. Preparation Packs
  const packCount = await PreparationPack.countDocuments();
  if (packCount === 0) {
    for (const [name, comp] of companyMap.entries()) {
      const compQIds = seededQuestions.filter((q) => String(q.companyId) === String(comp._id)).map((q) => q._id);
      await PreparationPack.create({
        companyId: comp._id,
        title: `${name} Complete Placement Pack`,
        description: `Curated ${name} previous-year questions, topic drills, and strategy guide.`,
        topics: ['Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability', 'DSA', 'DBMS'],
        questionIds: compQIds,
        mockTestIds: name === 'TCS' && tcsMock ? [tcsMock._id] : [],
        accessType: ['Accenture', 'Capgemini'].includes(name) ? 'Premium' : 'Free',
        status: 'Active',
      });
    }
  }

  // 7. Examinations (1 Live, 1 Upcoming, 1 Closed)
  const examCount = await Examination.countDocuments();
  if (examCount === 0 && seededQuestions.length >= 12) {
    const now = Date.now();
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;

    const liveQs = seededQuestions.slice(0, 10);
    await Examination.create({
      title: 'MCA Semester Placement Readiness Assessment',
      description: 'Live institutional online exam testing aptitude, reasoning, and technical fundamentals.',
      duration: 20,
      totalMarks: liveQs.reduce((s, q) => s + (q.marks || 1), 0),
      passingMarks: 5,
      negativeMarking: false,
      startTime: new Date(now - 2 * hour),
      endTime: new Date(now + 14 * day),
      questionIds: liveQs.map((q) => q._id),
      assignAllStudents: true,
      attemptLimit: 1,
      resultVisibility: 'Immediate',
      createdBy: teacher._id,
      status: 'Published',
    });

    const upcomingQs = seededQuestions.slice(10, 20);
    await Examination.create({
      title: 'CS Core & DBMS Proctored Internal Exam',
      description: 'Scheduled departmental examination. Opens in 2 days.',
      duration: 30,
      totalMarks: upcomingQs.reduce((s, q) => s + (q.marks || 1), 0),
      passingMarks: 6,
      negativeMarking: true,
      negativeMarksPerQuestion: 0.25,
      startTime: new Date(now + 2 * day),
      endTime: new Date(now + 4 * day),
      questionIds: upcomingQs.map((q) => q._id),
      assignAllStudents: true,
      attemptLimit: 1,
      resultVisibility: 'After Approval',
      createdBy: teacher._id,
      status: 'Published',
    });

    await Examination.create({
      title: 'Diagnostic Baseline Test (Archived)',
      description: 'Completed introductory baseline test.',
      duration: 15,
      totalMarks: 8,
      passingMarks: 4,
      startTime: new Date(now - 10 * day),
      endTime: new Date(now - 8 * day),
      questionIds: seededQuestions.slice(0, 8).map((q) => q._id),
      assignAllStudents: true,
      attemptLimit: 1,
      resultVisibility: 'Immediate',
      createdBy: teacher._id,
      status: 'Closed',
    });
  }

  // 9. Subscription Plans
  const planCount = await SubscriptionPlan.countDocuments();
  if (planCount === 0) {
    await SubscriptionPlan.insertMany([
      {
        name: 'Free Starter',
        slug: 'free-starter',
        price: 0,
        currency: 'INR',
        durationDays: 365,
        isPremium: false,
        badge: 'Current Default',
        features: [
          'All Aptitude & Technical topic practice',
          'Standard previous-year question bank',
          'Free company preparation packs',
          'Scheduled online examinations',
          'Daily streaks & activity calendar',
        ],
      },
      {
        name: 'Placement Pro Monthly',
        slug: 'placement-pro-monthly',
        price: 299,
        currency: 'INR',
        durationDays: 30,
        isPremium: true,
        badge: 'Popular',
        features: [
          'Everything in Free Starter',
          'Premium Accenture & Capgemini packs',
          'Exclusive AI & Prime mock tests',
          'Priority placement analytics insights',
          'Downloadable detailed PDF reports',
        ],
      },
      {
        name: 'Campus Annual Pass',
        slug: 'campus-annual-pass',
        price: 999,
        currency: 'INR',
        durationDays: 365,
        isPremium: true,
        badge: 'Best Value',
        features: [
          'Full 12-month Premium access',
          'All company packs & mock tests',
          'Unlimited mock test retakes',
          'Complete PYQ archive & solutions',
          'Dedicated placement readiness badge',
        ],
      },
    ]);
  }

  // 10. Rich demo practice history, streak heatmap & rewards for student@preppulse.edu
  const existingActivities = await PracticeActivity.countDocuments({ studentId: student._id });
  if (existingActivities === 0 && seededQuestions.length >= 20) {
    const todayStr = getISTDateString();

    // Seed last 40 days of varied practice (green practiced, yellow goal met) + current 4-day streak ending today!
    const dayOffsets = [
      { d: 0, count: 10, qualified: true },
      { d: 1, count: 11, qualified: true },
      { d: 2, count: 10, qualified: true },
      { d: 3, count: 12, qualified: true },
      { d: 5, count: 4, qualified: false },
      { d: 6, count: 7, qualified: false },
      { d: 8, count: 10, qualified: true },
      { d: 9, count: 5, qualified: false },
      { d: 11, count: 11, qualified: true },
      { d: 12, count: 10, qualified: true },
      { d: 14, count: 6, qualified: false },
      { d: 16, count: 3, qualified: false },
      { d: 19, count: 10, qualified: true },
      { d: 22, count: 5, qualified: false },
      { d: 25, count: 12, qualified: true },
      { d: 29, count: 8, qualified: false },
      { d: 34, count: 10, qualified: true },
      { d: 40, count: 6, qualified: false },
      { d: 46, count: 10, qualified: true },
      { d: 52, count: 4, qualified: false },
      { d: 58, count: 10, qualified: true },
      { d: 65, count: 7, qualified: false },
    ];

    for (const entry of dayOffsets) {
      const dateStr = shiftDateString(todayStr, -entry.d);
      const qSlice = seededQuestions.slice(0, Math.min(entry.count, seededQuestions.length)).map((q) => q._id);
      await PracticeActivity.create({
        studentId: student._id,
        date: dateStr,
        questionIds: qSlice,
        goalTarget: 10,
        testSubmitted: entry.d === 1,
        qualified: entry.qualified,
      });
    }

    await Streak.findOneAndUpdate(
      { studentId: student._id },
      {
        studentId: student._id,
        currentStreak: 4,
        longestStreak: 7,
        lastActiveDate: todayStr,
        dailyGoal: 10,
        milestonesAwarded: [7],
      },
      { upsert: true, new: true }
    );

    // Seed sample PracticeAttempts so category cards & analytics charts render meaningful numbers immediately
    const sampleAttempts = seededQuestions.slice(0, 22).map((q, idx) => ({
      studentId: student._id,
      questionId: q._id,
      categoryId: q.categoryId,
      topicId: q.topicId,
      companyId: q.companyId,
      difficulty: q.difficulty,
      selectedAnswer: idx % 4 === 3 ? 'D' : q.correctAnswer,
      isCorrect: idx % 4 !== 3,
      timeSpent: 18 + (idx % 5) * 9,
      attemptedAt: new Date(Date.now() - idx * 3600 * 1000 * 4),
    }));
    await PracticeAttempt.insertMany(sampleAttempts);

    // Seed reward transactions
    await RewardTransaction.insertMany([
      {
        studentId: student._id,
        points: 50,
        type: 'streak_milestone',
        description: 'Unlocked 7-day streak milestone!',
        referenceKey: 'milestone:7',
      },
      {
        studentId: student._id,
        points: 15,
        type: 'daily_activity',
        description: `Completed daily goal on ${todayStr}`,
        referenceKey: `daily_goal:${todayStr}`,
      },
      {
        studentId: student._id,
        points: 20,
        type: 'mock_complete',
        description: 'Completed mock test: TCS NQT Sample Sprint',
        referenceKey: 'seed_mock_1',
      },
    ]);

    // Welcome notification
    await Notification.create({
      userId: student._id,
      title: 'Welcome to PrepPulse!',
      message: 'Your 4-day practice streak is active. Keep solving daily to unlock the 30-day milestone.',
      type: 'streak',
    });
  }

  // 11. Coding Practice Problems (Section 4.8, idempotent by slug)
  for (const cp of CODING_PROBLEMS_DATA) {
    const exists = await CodingProblem.findOne({ slug: cp.slug });
    if (!exists) {
      const comp = cp.company ? companyMap.get(cp.company) : null;
      await CodingProblem.create({
        title: cp.title,
        slug: cp.slug,
        difficulty: cp.difficulty,
        companyId: comp?._id || null,
        topic: cp.topic,
        description: cp.description,
        constraints: cp.constraints,
        sampleInput: cp.sampleInput,
        sampleOutput: cp.sampleOutput,
        explanation: cp.explanation,
        functionName: cp.functionName,
        starterCode: cp.starterCode,
        testCases: cp.testCases,
        marks: cp.marks,
        createdBy: teacher._id,
        status: 'Published',
      });
    }
  }

  // 12. SRS v1.4 Question Bank Guarantee (FR-173–FR-176, TC-029: 50+ MCQs per topic, 20E/20M/10H)
  await ensureQuestionBank({ closeConnection: false });

  // 13. SRS v1.5 Capgemini Mock Exams 1, 2, 3 (FR-179–FR-186)
  const capMocks = buildCapgeminiMocksData();
  for (const cm of capMocks) {
    await CapgeminiMock.findOneAndUpdate(
      { mockNumber: cm.mockNumber },
      cm,
      { upsert: true, new: true }
    );
  }
  console.log(`[Seed] Upserted ${capMocks.length} Capgemini Exceller-style mock exams (174 min each).`);

  console.log('[Seed] Done! Demo credentials:');
  console.log('  Admin   : admin@preppulse.edu   / Admin@123');
  console.log('  Teacher : teacher@preppulse.edu / Teacher@123');
  console.log('  Student : student@preppulse.edu / Student@123');

  if (closeConnection) {
    await disconnectDB();
  }
}

if (require.main === module) {
  seedDatabase({ closeConnection: true }).catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
