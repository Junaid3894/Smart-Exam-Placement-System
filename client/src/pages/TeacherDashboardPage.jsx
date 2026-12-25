import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Upload, Eye, CheckCircle2, Globe, Pencil, X, FileUp, Users, FileCheck2, ClipboardList, Clock } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';
import WordExamCreator from '../components/WordExamCreator';

export default function TeacherDashboardPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('questions');

  const [categories, setCategories] = useState([]);
  const [topics, setTopics] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [totalQuestionCount, setTotalQuestionCount] = useState(0);
  const [topicCoverage, setTopicCoverage] = useState({ summary: null, topics: [] });
  const [showCoverage, setShowCoverage] = useState(false);
  const [exams, setExams] = useState([]);
  const [examStats, setExamStats] = useState({ totalExams: 0, studentsParticipated: 0, submissionsReceived: 0 });
  const [deleteTargetExam, setDeleteTargetExam] = useState(null);
  const [deletingExam, setDeletingExam] = useState(false);
  const [mockTests, setMockTests] = useState([]);
  const [students, setStudents] = useState([]);
  const [results, setResults] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const emptyQForm = {
    categoryId: '',
    topicId: '',
    companyId: '',
    questionText: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correctAnswer: 'A',
    explanation: '',
    difficulty: 'Easy',
    marks: 1,
    source: '',
    year: '',
    isPYQ: false,
    isPremium: false,
    status: 'Published',
  };

  const [qForm, setQForm] = useState(emptyQForm);
  const [editingQuestionId, setEditingQuestionId] = useState(null);

  const [examForm, setExamForm] = useState({
    title: '',
    description: '',
    duration: 20,
    passingMarks: 4,
    negativeMarking: false,
    negativeMarksPerQuestion: 0.25,
    startTime: new Date(Date.now() - 10 * 60 * 1000).toISOString().slice(0, 16),
    endTime: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 16),
    resultVisibility: 'Immediate',
    assignAllStudents: true,
    assignedStudentIds: [],
    status: 'Published',
    questionIds: [],
  });

  const [mockForm, setMockForm] = useState({
    title: '',
    description: '',
    companyId: '',
    duration: 15,
    passingMarks: 3,
    attemptLimit: 3,
    accessType: 'Free',
    negativeMarking: false,
    negativeMarksPerQuestion: 0.25,
    questionIds: [],
  });

  const [importJson, setImportJson] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [cRes, tRes, compRes, qRes, covRes, eRes, stRes, mRes, sRes, rRes, repRes] = await Promise.all([
        api.get('/categories'),
        api.get('/topics'),
        api.get('/companies'),
        api.get('/questions?limit=100'),
        api.get('/questions/topic-coverage'),
        api.get('/exams'),
        api.get('/exams/stats'),
        api.get('/mock-tests'),
        api.get('/users?role=Student&limit=100'),
        api.get('/results'),
        api.get('/questions/reports'),
      ]);
      setCategories(cRes.categories || []);
      setTopics(tRes.topics || []);
      setCompanies(compRes.companies || []);
      setQuestions(qRes.questions || []);
      setTotalQuestionCount(qRes.pagination?.total ?? (qRes.questions || []).length);
      setTopicCoverage(covRes || { summary: null, topics: [] });
      setExams(eRes.exams || []);
      setExamStats(stRes.stats || { totalExams: 0, studentsParticipated: 0, submissionsReceived: 0 });
      setMockTests(mRes.mockTests || []);
      setStudents(sRes.users || []);
      setResults(rRes.results || []);
      setReports(repRes.reports || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredTopics = topics.filter(
    (t) => String(t.categoryId?._id || t.categoryId) === qForm.categoryId
  );

  const startEditQuestion = (q) => {
    const getOpt = (id) => (q.options || []).find((o) => o.id === id)?.text || '';
    setEditingQuestionId(q._id);
    setQForm({
      categoryId: String(q.categoryId?._id || q.categoryId || ''),
      topicId: String(q.topicId?._id || q.topicId || ''),
      companyId: String(q.companyId?._id || q.companyId || ''),
      questionText: q.questionText || '',
      optA: getOpt('A'),
      optB: getOpt('B'),
      optC: getOpt('C'),
      optD: getOpt('D'),
      correctAnswer: q.correctAnswer || 'A',
      explanation: q.explanation || '',
      difficulty: q.difficulty || 'Easy',
      marks: q.marks || 1,
      source: q.source || '',
      year: q.year ? String(q.year) : '',
      isPYQ: Boolean(q.isPYQ),
      isPremium: Boolean(q.isPremium),
      status: q.status || 'Published',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditQuestion = () => {
    setEditingQuestionId(null);
    setQForm(emptyQForm);
  };

  const saveQuestion = async (e) => {
    e.preventDefault();
    const payload = {
      categoryId: qForm.categoryId,
      topicId: qForm.topicId,
      companyId: qForm.companyId || null,
      questionText: qForm.questionText,
      questionType: 'MCQ',
      options: [
        { id: 'A', text: qForm.optA },
        { id: 'B', text: qForm.optB },
        { id: 'C', text: qForm.optC },
        { id: 'D', text: qForm.optD },
      ],
      correctAnswer: qForm.correctAnswer,
      explanation: qForm.explanation,
      difficulty: qForm.difficulty,
      marks: Number(qForm.marks),
      source: qForm.source,
      year: qForm.year ? Number(qForm.year) : null,
      isPYQ: qForm.isPYQ,
      isPremium: qForm.isPremium,
      status: qForm.status,
    };

    try {
      if (editingQuestionId) {
        await api.put(`/questions/${editingQuestionId}`, payload);
        showToast('Question updated!', 'success');
      } else {
        await api.post('/questions', payload);
        showToast('Question added to bank!', 'success');
      }
      cancelEditQuestion();
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteQuestion = async (id) => {
    if (!confirm('Delete this question permanently?')) return;
    try {
      await api.delete(`/questions/${id}`);
      showToast('Question deleted', 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleExamQ = (qId) => {
    setExamForm((prev) => ({
      ...prev,
      questionIds: prev.questionIds.includes(qId)
        ? prev.questionIds.filter((id) => id !== qId)
        : [...prev.questionIds, qId],
    }));
  };

  const toggleAssignedStudent = (sid) => {
    setExamForm((prev) => ({
      ...prev,
      assignedStudentIds: prev.assignedStudentIds.includes(sid)
        ? prev.assignedStudentIds.filter((id) => id !== sid)
        : [...prev.assignedStudentIds, sid],
    }));
  };

  const toggleMockQ = (qId) => {
    setMockForm((prev) => ({
      ...prev,
      questionIds: prev.questionIds.includes(qId)
        ? prev.questionIds.filter((id) => id !== qId)
        : [...prev.questionIds, qId],
    }));
  };

  const createExam = async (e) => {
    e.preventDefault();
    try {
      await api.post('/exams', {
        ...examForm,
        duration: Number(examForm.duration),
        passingMarks: Number(examForm.passingMarks),
        negativeMarksPerQuestion: Number(examForm.negativeMarksPerQuestion),
        startTime: new Date(examForm.startTime).toISOString(),
        endTime: new Date(examForm.endTime).toISOString(),
      });
      showToast('Examination created!', 'success');
      setExamForm({ ...examForm, title: '', description: '', questionIds: [], assignedStudentIds: [] });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    if (!deleteTargetExam) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDeleteTargetExam(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTargetExam]);

  const confirmDeleteExam = async () => {
    if (!deleteTargetExam) return;
    setDeletingExam(true);
    try {
      const res = await api.delete(`/exams/${deleteTargetExam._id}`);
      showToast(res.message || 'Exam deleted successfully', 'success');
      setDeleteTargetExam(null);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeletingExam(false);
    }
  };

  const togglePublishExam = async (id) => {
    try {
      await api.post(`/exams/${id}/publish`);
      showToast('Exam publication status updated', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const createMockTest = async (e) => {
    e.preventDefault();
    try {
      await api.post('/mock-tests', {
        ...mockForm,
        companyId: mockForm.companyId || null,
        duration: Number(mockForm.duration),
        passingMarks: Number(mockForm.passingMarks),
        attemptLimit: Number(mockForm.attemptLimit),
        negativeMarksPerQuestion: Number(mockForm.negativeMarksPerQuestion),
      });
      showToast('Mock test created!', 'success');
      setMockForm({ ...mockForm, title: '', description: '', questionIds: [] });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteMockTest = async (id) => {
    if (!confirm('Delete this mock test?')) return;
    try {
      await api.delete(`/mock-tests/${id}`);
      showToast('Mock test deleted', 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const publishResult = async (id) => {
    try {
      await api.post(`/results/${id}/publish`);
      showToast('Result published to student!', 'success');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const resolveReport = async (id, status) => {
    try {
      await api.patch(`/questions/reports/${id}`, { status });
      showToast(`Report marked ${status}`, 'info');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleBulkImport = async () => {
    try {
      const parsed = JSON.parse(importJson);
      const res = await api.post('/questions/import', { questions: parsed });
      showToast(`Imported ${res.insertedCount} question(s) (${res.errorCount} skipped).`, 'success');
      setImportJson('');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleJsonFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportJson(text);
      showToast(`Loaded ${file.name} — click Import Questions Batch to confirm.`, 'info');
    } catch {
      showToast('Could not read file', 'error');
    }
  };

  if (loading) return <div className="empty-state">Loading Teacher Studio…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Teacher &amp; Content Studio</h1>
          <p className="page-subtitle">Manage question banks, schedule online exams, manage mock tests &amp; publish results.</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'word' ? 'active' : ''}`} onClick={() => setTab('word')}>
          <FileUp size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} /> Create from Word (.docx)
        </button>
        <button className={`tab-btn ${tab === 'questions' ? 'active' : ''}`} onClick={() => setTab('questions')}>
          Question Bank ({totalQuestionCount})
        </button>
        <button className={`tab-btn ${tab === 'exams' ? 'active' : ''}`} onClick={() => setTab('exams')}>
          Examinations ({exams.length})
        </button>
        <button className={`tab-btn ${tab === 'mocks' ? 'active' : ''}`} onClick={() => setTab('mocks')}>
          Mock Tests ({mockTests.length})
        </button>
        <button className={`tab-btn ${tab === 'results' ? 'active' : ''}`} onClick={() => setTab('results')}>
          Student Results ({results.length})
        </button>
        <button className={`tab-btn ${tab === 'reports' ? 'active' : ''}`} onClick={() => setTab('reports')}>
          Reported Questions ({reports.filter((r) => r.status === 'Open').length})
        </button>
      </div>

      {/* Teacher Dashboard Statistics Row (FR-EXM-01) */}
      <div className="grid grid-3">
        <div className="card kpi-card">
          <span className="kpi-label">Total Examinations <ClipboardList size={15} color="#4f46e5" /></span>
          <span className="kpi-value">{examStats.totalExams}</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Students Participated <Users size={15} color="#0f766e" /></span>
          <span className="kpi-value">{examStats.studentsParticipated}</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-label">Submissions Received <FileCheck2 size={15} color="#16a34a" /></span>
          <span className="kpi-value">{examStats.submissionsReceived}</span>
        </div>
      </div>

      {tab === 'word' && (
        <WordExamCreator
          onPublished={() => {
            loadAll();
            setTab('exams');
          }}
        />
      )}

      {tab === 'questions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* SRS v1.4 FR-173/FR-174/TC-029 Topic Coverage Banner */}
          {topicCoverage.summary && (
            <div className="card" style={{ borderLeft: `4px solid ${topicCoverage.summary.allMeetSrsV14 ? '#16a34a' : '#d97706'}` }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--primary)' }}>
                    SRS v1.4 Topic Coverage ({topicCoverage.summary.compliantTopics} / {topicCoverage.summary.totalTopics} topics compliant)
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>
                    {topicCoverage.summary.totalPublishedMCQs.toLocaleString()} published MCQs total · Minimum target: 50+ per topic (20 Easy, 20 Medium, 10 Hard)
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowCoverage((v) => !v)}
                >
                  {showCoverage ? 'Hide Topic Counts' : 'Inspect All Topic Counts'}
                </button>
              </div>
              {showCoverage && (
                <div className="table-wrap" style={{ marginTop: 14, maxHeight: 320, overflowY: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr><th>Category</th><th>Topic</th><th>Easy</th><th>Medium</th><th>Hard</th><th>Total</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {(topicCoverage.topics || []).map((t) => (
                        <tr key={t.topicId}>
                          <td>{t.categoryName}</td>
                          <td style={{ fontWeight: 600 }}>{t.topicName}</td>
                          <td className="mono">{t.Easy}</td>
                          <td className="mono">{t.Medium}</td>
                          <td className="mono">{t.Hard}</td>
                          <td className="mono" style={{ fontWeight: 700 }}>{t.total}</td>
                          <td>
                            <span className={`badge ${t.meetsSrsV14 ? 'badge-easy' : 'badge-medium'}`}>
                              {t.meetsSrsV14 ? 'Pass' : 'Below Min'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <form onSubmit={saveQuestion} className="card">
            <div className="section-heading">
              <span>{editingQuestionId ? 'Edit MCQ Question' : 'Add New MCQ Question'}</span>
              {editingQuestionId && (
                <button type="button" className="btn btn-outline btn-sm" onClick={cancelEditQuestion}>
                  <X size={14} /> Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-3">
              <div className="form-group">
                <label className="form-label">Category *</label>
                <select className="form-select" required value={qForm.categoryId} onChange={(e) => setQForm({ ...qForm, categoryId: e.target.value, topicId: '' })}>
                  <option value="">Select category</option>
                  {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Topic *</label>
                <select className="form-select" required value={qForm.topicId} onChange={(e) => setQForm({ ...qForm, topicId: e.target.value })}>
                  <option value="">Select topic</option>
                  {filteredTopics.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Company (optional)</label>
                <select className="form-select" value={qForm.companyId} onChange={(e) => setQForm({ ...qForm, companyId: e.target.value })}>
                  <option value="">General</option>
                  {companies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Question Text *</label>
              <textarea className="form-textarea" required value={qForm.questionText} onChange={(e) => setQForm({ ...qForm, questionText: e.target.value })} />
            </div>

            <div className="grid grid-2">
              <div className="form-group"><label className="form-label">Option A *</label><input className="form-input" required value={qForm.optA} onChange={(e) => setQForm({ ...qForm, optA: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Option B *</label><input className="form-input" required value={qForm.optB} onChange={(e) => setQForm({ ...qForm, optB: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Option C *</label><input className="form-input" required value={qForm.optC} onChange={(e) => setQForm({ ...qForm, optC: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Option D *</label><input className="form-input" required value={qForm.optD} onChange={(e) => setQForm({ ...qForm, optD: e.target.value })} /></div>
            </div>

            <div className="grid grid-4">
              <div className="form-group">
                <label className="form-label">Correct Option</label>
                <select className="form-select" value={qForm.correctAnswer} onChange={(e) => setQForm({ ...qForm, correctAnswer: e.target.value })}>
                  <option>A</option><option>B</option><option>C</option><option>D</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Difficulty</label>
                <select className="form-select" value={qForm.difficulty} onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value })}>
                  <option>Easy</option><option>Medium</option><option>Hard</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Marks</label>
                <input type="number" min={1} className="form-input" value={qForm.marks} onChange={(e) => setQForm({ ...qForm, marks: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-select" value={qForm.status} onChange={(e) => setQForm({ ...qForm, status: e.target.value })}>
                  <option>Published</option><option>Draft</option>
                </select>
              </div>
            </div>

            <div className="grid grid-3">
              <div className="form-group"><label className="form-label">Source (e.g., TCS NQT 2025)</label><input className="form-input" value={qForm.source} onChange={(e) => setQForm({ ...qForm, source: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">PYQ Year</label><input type="number" className="form-input" value={qForm.year} onChange={(e) => setQForm({ ...qForm, year: e.target.value })} placeholder="2025" /></div>
              <div className="form-group" style={{ justifyContent: 'flex-end', gap: 10 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.84rem' }}>
                  <input type="checkbox" checked={qForm.isPYQ} onChange={(e) => setQForm({ ...qForm, isPYQ: e.target.checked })} />
                  Previous-Year Question (PYQ)
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.84rem' }}>
                  <input type="checkbox" checked={qForm.isPremium} onChange={(e) => setQForm({ ...qForm, isPremium: e.target.checked })} />
                  Premium Only
                </label>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Explanation</label>
              <textarea className="form-textarea" value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} />
            </div>

            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> {editingQuestionId ? 'Update Question' : 'Save Question'}
            </button>
          </form>

          {/* Bulk JSON Import (FR-044) */}
          <div className="card">
            <div className="section-heading">
              <span><Upload size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />Bulk JSON Import</span>
              <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                Upload .json file
                <input type="file" accept=".json,application/json" onChange={handleJsonFileUpload} style={{ display: 'none' }} />
              </label>
            </div>
            <textarea
              className="form-textarea mono"
              placeholder='[{"categoryId":"...","topicId":"...","questionText":"...","options":[{"id":"A","text":"..."},{"id":"B","text":"..."}],"correctAnswer":"A","difficulty":"Easy"}]'
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
            />
            <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 10 }} onClick={handleBulkImport} disabled={!importJson.trim()}>
              Import Questions Batch
            </button>
          </div>

          <div className="card table-wrap">
            <h3 className="section-heading">Existing Questions</h3>
            <table className="data-table">
              <thead>
                <tr><th>Question</th><th>Category / Topic</th><th>Diff</th><th>Ans</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {questions.map((q) => (
                  <tr key={q._id}>
                    <td style={{ maxWidth: 340 }}>{q.questionText}</td>
                    <td style={{ fontSize: '0.8rem' }}>{q.categoryId?.name}<br /><span style={{ color: 'var(--text-subtle)' }}>{q.topicId?.name}</span></td>
                    <td><span className={`badge badge-${q.difficulty.toLowerCase()}`}>{q.difficulty}</span></td>
                    <td className="mono">{q.correctAnswer}</td>
                    <td><span className={`badge ${q.status === 'Published' ? 'badge-easy' : 'badge-neutral'}`}>{q.status}</span></td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn btn-ghost btn-sm" title="Edit" onClick={() => startEditQuestion(q)}><Pencil size={14} /></button>
                      <button className="btn btn-ghost btn-sm" title="Delete" onClick={() => deleteQuestion(q._id)}><Trash2 size={15} color="var(--hard)" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'exams' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <form onSubmit={createExam} className="card">
            <h3 className="section-heading">Schedule New Examination</h3>
            <div className="grid grid-2">
              <div className="form-group"><label className="form-label">Exam Title *</label><input className="form-input" required value={examForm.title} onChange={(e) => setExamForm({ ...examForm, title: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Result Visibility</label>
                <select className="form-select" value={examForm.resultVisibility} onChange={(e) => setExamForm({ ...examForm, resultVisibility: e.target.value })}>
                  <option value="Immediate">Immediate</option>
                  <option value="After Approval">After Approval</option>
                </select>
              </div>
              <div className="form-group"><label className="form-label">Start Time *</label><input type="datetime-local" className="form-input" required value={examForm.startTime} onChange={(e) => setExamForm({ ...examForm, startTime: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">End Time *</label><input type="datetime-local" className="form-input" required value={examForm.endTime} onChange={(e) => setExamForm({ ...examForm, endTime: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Duration (minutes)</label><input type="number" min={1} className="form-input" value={examForm.duration} onChange={(e) => setExamForm({ ...examForm, duration: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Passing Marks</label><input type="number" min={0} className="form-input" value={examForm.passingMarks} onChange={(e) => setExamForm({ ...examForm, passingMarks: e.target.value })} /></div>
            </div>
            <div className="grid grid-3" style={{ alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={examForm.negativeMarking}
                  onChange={(e) => setExamForm({ ...examForm, negativeMarking: e.target.checked })}
                />
                Enable Negative Marking
              </label>
              {examForm.negativeMarking && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Penalty per wrong answer</label>
                  <input type="number" step="0.25" min={0} className="form-input" value={examForm.negativeMarksPerQuestion} onChange={(e) => setExamForm({ ...examForm, negativeMarksPerQuestion: e.target.value })} />
                </div>
              )}
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={examForm.assignAllStudents}
                  onChange={(e) => setExamForm({ ...examForm, assignAllStudents: e.target.checked })}
                />
                Assign to all students
              </label>
            </div>
            {!examForm.assignAllStudents && (
              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="form-label">Assign Specific Students ({examForm.assignedStudentIds.length} selected)</label>
                <div style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 10, padding: 8 }}>
                  {students.map((st) => (
                    <label key={st.id} style={{ display: 'flex', gap: 8, padding: '4px 6px', fontSize: '0.84rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={examForm.assignedStudentIds.includes(st.id)} onChange={() => toggleAssignedStudent(st.id)} />
                      <span>{st.name} ({st.email})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="form-group" style={{ marginTop: 12 }}>
              <label className="form-label">Description</label>
              <input className="form-input" value={examForm.description} onChange={(e) => setExamForm({ ...examForm, description: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Select Questions ({examForm.questionIds.length} selected)</label>
              <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
                {questions.filter((q) => q.status === 'Published').map((q) => (
                  <label key={q._id} style={{ display: 'flex', gap: 8, padding: '5px 4px', fontSize: '0.84rem', cursor: 'pointer', borderBottom: '1px solid #f1f5f9' }}>
                    <input type="checkbox" checked={examForm.questionIds.includes(q._id)} onChange={() => toggleExamQ(q._id)} />
                    <span>[{q.difficulty}] {q.questionText}</span>
                  </label>
                ))}
              </div>
            </div>
            <button type="submit" className="btn btn-primary"><Plus size={15} /> Create Examination</button>
          </form>

          <div className="card">
            <div className="section-heading">
              <span>Assessment Library ({exams.length} total)</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setTab('word')}>
                <FileUp size={14} /> Import from Word (.docx)
              </button>
            </div>
            {exams.length === 0 ? (
              <div className="empty-state" style={{ padding: 32 }}>No examinations yet</div>
            ) : (
              <div className="grid grid-2">
                {exams.map((ex) => (
                  <div key={ex._id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12, border: '1px solid var(--border)' }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <span className={`badge ${ex.status === 'Published' ? 'badge-easy' : 'badge-neutral'}`}>
                          {ex.status === 'Published' ? 'Available' : ex.status}
                        </span>
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-subtle)' }}>
                          {ex.submissionCount || 0} submission{(ex.submissionCount || 0) === 1 ? '' : 's'}
                        </span>
                      </div>
                      <h4 style={{ margin: '0 0 4px', fontSize: '1.05rem', color: 'var(--primary)' }}>{ex.title}</h4>
                      <p style={{ margin: '0 0 10px', fontSize: '0.84rem', color: 'var(--text-subtle)' }}>
                        {ex.description || 'No description provided.'}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={13} /> {ex.duration} min
                        </span>
                        <span>{ex.questionCount} questions</span>
                        <span>{ex.totalMarks} marks</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <button className="btn btn-outline btn-sm" onClick={() => togglePublishExam(ex._id)}>
                        <Globe size={13} /> {ex.status === 'Published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        title="Delete examination"
                        aria-label={`Delete ${ex.title}`}
                        onClick={() => setDeleteTargetExam(ex)}
                      >
                        <Trash2 size={15} color="var(--hard)" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FR-EXM-04: Delete Exam Confirmation Modal (closes on Cancel, backdrop click, or Esc) */}
      {deleteTargetExam && (
        <div className="modal-backdrop" onClick={() => setDeleteTargetExam(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="del-exam-title">
            <h3 id="del-exam-title" style={{ marginTop: 0, color: '#991b1b' }}>Delete Examination?</h3>
            <p style={{ fontSize: '0.92rem', color: 'var(--text)', lineHeight: 1.6 }}>
              Are you sure you want to permanently delete <strong>{deleteTargetExam.title}</strong>?
            </p>
            <div className="alert alert-danger" style={{ marginBottom: 16 }}>
              <span>
                This will also remove <strong>{deleteTargetExam.submissionCount || 0}</strong> student submission(s) and their results. <strong>This action cannot be undone.</strong>
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={() => setDeleteTargetExam(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDeleteExam} disabled={deletingExam}>
                {deletingExam ? 'Deleting…' : 'Delete Exam'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'mocks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <form onSubmit={createMockTest} className="card">
            <h3 className="section-heading">Create Mock Test</h3>
            <div className="grid grid-3">
              <div className="form-group"><label className="form-label">Title *</label><input className="form-input" required value={mockForm.title} onChange={(e) => setMockForm({ ...mockForm, title: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Company (optional)</label>
                <select className="form-select" value={mockForm.companyId} onChange={(e) => setMockForm({ ...mockForm, companyId: e.target.value })}>
                  <option value="">General</option>
                  {companies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group"><label className="form-label">Access Type</label>
                <select className="form-select" value={mockForm.accessType} onChange={(e) => setMockForm({ ...mockForm, accessType: e.target.value })}>
                  <option>Free</option><option>Premium</option>
                </select>
              </div>
              <div className="form-group"><label className="form-label">Duration (min)</label><input type="number" min={1} className="form-input" value={mockForm.duration} onChange={(e) => setMockForm({ ...mockForm, duration: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Passing Marks</label><input type="number" min={0} className="form-input" value={mockForm.passingMarks} onChange={(e) => setMockForm({ ...mockForm, passingMarks: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Attempt Limit</label><input type="number" min={0} className="form-input" value={mockForm.attemptLimit} onChange={(e) => setMockForm({ ...mockForm, attemptLimit: e.target.value })} /></div>
            </div>
            <div className="grid grid-2" style={{ alignItems: 'center', marginBottom: 12 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={mockForm.negativeMarking}
                  onChange={(e) => setMockForm({ ...mockForm, negativeMarking: e.target.checked })}
                />
                Enable Negative Marking
              </label>
              {mockForm.negativeMarking && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Penalty per wrong answer</label>
                  <input type="number" step="0.25" min={0} className="form-input" value={mockForm.negativeMarksPerQuestion} onChange={(e) => setMockForm({ ...mockForm, negativeMarksPerQuestion: e.target.value })} />
                </div>
              )}
            </div>
            <div className="form-group"><label className="form-label">Description</label><input className="form-input" value={mockForm.description} onChange={(e) => setMockForm({ ...mockForm, description: e.target.value })} /></div>
            <div className="form-group">
              <label className="form-label">Select Questions ({mockForm.questionIds.length} selected)</label>
              <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
                {questions.filter((q) => q.status === 'Published').map((q) => (
                  <label key={q._id} style={{ display: 'flex', gap: 8, padding: '5px 4px', fontSize: '0.84rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={mockForm.questionIds.includes(q._id)} onChange={() => toggleMockQ(q._id)} />
                    <span>[{q.categoryId?.name} · {q.difficulty}] {q.questionText}</span>
                  </label>
                ))}
              </div>
            </div>
            <button type="submit" className="btn btn-primary"><Plus size={15} /> Publish Mock Test</button>
          </form>

          <div className="card table-wrap">
            <h3 className="section-heading">Existing Mock Tests</h3>
            <table className="data-table">
              <thead><tr><th>Title</th><th>Company</th><th>Duration</th><th>Qs / Marks</th><th>Access</th><th></th></tr></thead>
              <tbody>
                {mockTests.map((m) => (
                  <tr key={m._id}>
                    <td style={{ fontWeight: 600 }}>{m.title}</td>
                    <td>{m.company?.name || 'General'}</td>
                    <td>{m.duration} min</td>
                    <td className="mono">{m.questionCount} / {m.totalMarks}</td>
                    <td><span className={`badge ${m.accessType === 'Premium' ? 'badge-gold' : 'badge-easy'}`}>{m.accessType}</span></td>
                    <td>
                      <button className="btn btn-ghost btn-sm" onClick={() => deleteMockTest(m._id)}>
                        <Trash2 size={14} color="var(--hard)" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'results' && (
        <div className="card table-wrap">
          <h3 className="section-heading">Student Results</h3>
          {results.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>No student submissions yet.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr><th>Student</th><th>Assessment</th><th>Score</th><th>Status</th><th>Violations</th><th>Published</th><th>Action</th></tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r._id}>
                    <td>{r.studentId?.name}<br /><span style={{ fontSize: '0.76rem', color: 'var(--text-subtle)' }}>{r.studentId?.email}</span></td>
                    <td>{r.title}</td>
                    <td className="mono">{r.obtainedMarks}/{r.totalMarks} ({r.percentage}%)</td>
                    <td><span className={`badge ${r.resultStatus === 'Pass' ? 'badge-easy' : 'badge-hard'}`}>{r.resultStatus}</span></td>
                    <td>
                      {r.fullscreenExits > 0 ? (
                        <span className="badge badge-hard" title={r.autoSubmittedByViolation ? 'Auto-submitted due to violation limit' : 'Full-screen exits'}>
                          {r.fullscreenExits} exit{r.fullscreenExits === 1 ? '' : 's'}
                          {r.autoSubmittedByViolation ? ' (Auto)' : ''}
                        </span>
                      ) : (
                        <span className="badge badge-neutral">0</span>
                      )}
                    </td>
                    <td><span className={`badge ${r.isPublished ? 'badge-easy' : 'badge-medium'}`}>{r.isPublished ? 'Published' : 'Pending'}</span></td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      {!r.isPublished && (
                        <button className="btn btn-accent btn-sm" onClick={() => publishResult(r._id)}>
                          <CheckCircle2 size={13} /> Publish
                        </button>
                      )}
                      <Link to={`/results/${r._id}`} className="btn btn-outline btn-sm"><Eye size={13} /> View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="card table-wrap">
          <h3 className="section-heading">Reported / Incorrect Questions</h3>
          {reports.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>No reported questions.</div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Question</th><th>Reason</th><th>Reporter</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {reports.map((rep) => (
                  <tr key={rep._id}>
                    <td style={{ maxWidth: 260 }}>{rep.questionId?.questionText || 'Deleted'}</td>
                    <td>{rep.reason}</td>
                    <td style={{ fontSize: '0.8rem' }}>{rep.reportedBy?.name}</td>
                    <td><span className={`badge ${rep.status === 'Open' ? 'badge-hard' : 'badge-easy'}`}>{rep.status}</span></td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      {rep.status === 'Open' && (
                        <>
                          <button className="btn btn-accent btn-sm" onClick={() => resolveReport(rep._id, 'Resolved')}>Resolve</button>
                          <button className="btn btn-outline btn-sm" onClick={() => resolveReport(rep._id, 'Dismissed')}>Dismiss</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
