/**
 * Ensures EVERY topic in EVERY active category meets SRS v1.4 FR-173–FR-176 & TC-029:
 * - At least 50 published MCQs per topic
 * - At least 20 Easy, 20 Medium, and 10 Hard per topic
 * - 4 distinct options, 1 valid correct answer, non-empty explanation
 * - Zero duplicate questionText within a topic
 *
 * Fully idempotent: inspects existing MongoDB counts and inserts ONLY missing MCQs.
 * Run directly via: npm run seed:bank (or node src/seed/ensureQuestionBank.js)
 */
const { connectDB, disconnectDB } = require('../config/db');
const Category = require('../models/Category');
const Topic = require('../models/Topic');
const Company = require('../models/Company');
const Question = require('../models/Question');
const User = require('../models/User');
const { buildQuant, buildReasoning, buildVerbal } = require('./bankGeneratorsAptitude');
const { buildDSA, buildDBMS, buildAI } = require('./bankGeneratorsTech');

const REQUIRED_COUNTS = { Easy: 20, Medium: 20, Hard: 10 };

function normalize(text) {
  return String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function getAllGeneratedBanks() {
  return {
    'Quantitative Aptitude': buildQuant(),
    'Logical Reasoning': buildReasoning(),
    'Verbal Ability': buildVerbal(),
    DSA: buildDSA(),
    DBMS: buildDBMS(),
    AI: buildAI(),
  };
}

async function ensureQuestionBank({ closeConnection = false } = {}) {
  if (closeConnection) await connectDB();

  const banks = getAllGeneratedBanks();
  const [categories, topics, companies, teacher] = await Promise.all([
    Category.find({ isActive: true }).lean(),
    Topic.find({ isActive: true }).lean(),
    Company.find().lean(),
    User.findOne({ role: { $in: ['Teacher', 'Admin'] } }).lean(),
  ]);

  const compMap = new Map(companies.map((c) => [c.name, c._id]));
  const catMap = new Map(categories.map((c) => [c.name, c]));

  const existing = await Question.find({ questionType: 'MCQ' })
    .select('topicId difficulty status questionText')
    .lean();

  const existingTextsByTopic = new Map();
  const publishedCountsByTopic = new Map();
  for (const q of existing) {
    const tid = String(q.topicId);
    if (!existingTextsByTopic.has(tid)) existingTextsByTopic.set(tid, new Set());
    existingTextsByTopic.get(tid).add(normalize(q.questionText));

    if (q.status === 'Published') {
      if (!publishedCountsByTopic.has(tid)) publishedCountsByTopic.set(tid, { Easy: 0, Medium: 0, Hard: 0 });
      const b = publishedCountsByTopic.get(tid);
      if (b[q.difficulty] !== undefined) b[q.difficulty] += 1;
    }
  }

  const toInsert = [];
  for (const topic of topics) {
    const cat = categories.find((c) => String(c._id) === String(topic.categoryId));
    if (!cat) continue;
    const bankForCat = banks[cat.name];
    const generated = bankForCat?.[topic.name] || [];
    if (generated.length === 0) {
      console.warn(`[Bank] No generator found for ${cat.name} :: ${topic.name}`);
      continue;
    }

    const tid = String(topic._id);
    if (!existingTextsByTopic.has(tid)) existingTextsByTopic.set(tid, new Set());
    if (!publishedCountsByTopic.has(tid)) publishedCountsByTopic.set(tid, { Easy: 0, Medium: 0, Hard: 0 });

    const seenTexts = existingTextsByTopic.get(tid);
    const counts = publishedCountsByTopic.get(tid);

    for (const q of generated) {
      const need = REQUIRED_COUNTS[q.difficulty] || 0;
      if (counts[q.difficulty] >= need) continue;

      const key = normalize(q.questionText);
      if (seenTexts.has(key)) continue;

      seenTexts.add(key);
      counts[q.difficulty] += 1;
      toInsert.push({
        categoryId: cat._id,
        topicId: topic._id,
        companyId: q.company ? compMap.get(q.company) || null : null,
        questionText: q.questionText,
        questionType: 'MCQ',
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        difficulty: q.difficulty,
        marks: q.difficulty === 'Hard' ? 2 : 1,
        negativeMarks: 0.25,
        source: q.source || `${cat.name} Bank`,
        year: q.year || null,
        isPYQ: Boolean(q.isPYQ),
        createdBy: teacher?._id || null,
        status: 'Published',
      });
    }
  }

  // Insert in chunks of 500 for smooth Atlas writes
  let insertedTotal = 0;
  for (let i = 0; i < toInsert.length; i += 500) {
    const batch = toInsert.slice(i, i + 500);
    await Question.insertMany(batch, { ordered: false });
    insertedTotal += batch.length;
  }

  const totalPublished = await Question.countDocuments({ status: 'Published', questionType: 'MCQ' });
  console.log(`[Bank] Inserted ${insertedTotal} new MCQs. Total published MCQs in DB: ${totalPublished}`);

  // Verify TC-029 compliance across all active topics
  const finalCounts = await Question.aggregate([
    { $match: { status: 'Published', questionType: 'MCQ' } },
    { $group: { _id: { topicId: '$topicId', difficulty: '$difficulty' }, count: { $sum: 1 } } },
  ]);
  const map = new Map();
  for (const r of finalCounts) {
    const tid = String(r._id.topicId);
    if (!map.has(tid)) map.set(tid, { Easy: 0, Medium: 0, Hard: 0, total: 0 });
    const b = map.get(tid);
    b[r._id.difficulty] = r.count;
    b.total += r.count;
  }

  const activeTopics = topics.filter((t) => catMap.size && categories.some((c) => String(c._id) === String(t.categoryId)));
  const failing = activeTopics.filter((t) => {
    const b = map.get(String(t._id)) || { Easy: 0, Medium: 0, Hard: 0, total: 0 };
    return !(b.total >= 50 && b.Easy >= 20 && b.Medium >= 20 && b.Hard >= 10);
  });

  console.log(`[Bank] Topics meeting SRS v1.4 (50+ with 20E/20M/10H): ${activeTopics.length - failing.length} / ${activeTopics.length}`);
  if (failing.length > 0) {
    console.warn('[Bank] Incomplete topics:', failing.map((t) => `${t.name} (${JSON.stringify(map.get(String(t._id)) || {})})`));
  }

  if (closeConnection) await disconnectDB();
  return { insertedTotal, totalPublished, totalTopics: activeTopics.length, failingCount: failing.length };
}

if (require.main === module) {
  ensureQuestionBank({ closeConnection: true }).catch((err) => {
    console.error('[Bank] Failed:', err);
    process.exit(1);
  });
}

module.exports = { ensureQuestionBank, getAllGeneratedBanks, normalize };
