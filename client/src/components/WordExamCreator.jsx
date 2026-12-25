import { useState, useRef } from 'react';
import mammoth from 'mammoth';
import {
  FileUp,
  Download,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Trash2,
  Save,
  X,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from './Toast';
import { parseQuestionsFromText, validateParsedQuestions } from '../utils/docxQuestionParser';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function WordExamCreator({ onPublished }) {
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileError, setFileError] = useState('');
  const [parsing, setParsing] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    duration: 10,
    marksPerQuestion: 1,
    negativeMarking: 0,
    resultVisibility: 'Immediate',
  });

  const [questions, setQuestions] = useState([]);
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [editingIdx, setEditingIdx] = useState(null);
  const [editDraft, setEditDraft] = useState(null);

  const applyValidation = (nextQuestions) => {
    const { errors: e, warnings: w } = validateParsedQuestions(nextQuestions);
    setQuestions(nextQuestions);
    setErrors(e);
    setWarnings(w);
  };

  const handleFile = async (file) => {
    setFileError('');
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.docx')) {
      setFileError(
        lower.endsWith('.doc')
          ? 'Legacy .doc files are not supported. Please save your document in .docx format and upload again.'
          : 'Invalid file type. Please upload a Microsoft Word (.docx) file following Appendix A.'
      );
      return;
    }

    setParsing(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      const parsed = parseQuestionsFromText(result.value);

      if (parsed.questions.length === 0) {
        setFileError('No questions could be extracted. Make sure questions are numbered manually (Q1., Q2., ...) with options A)–D) and Answer:.');
        setQuestions([]);
        setErrors([]);
        setWarnings([]);
        return;
      }

      const baseTitle = file.name.replace(/\.docx$/i, '').replace(/[_-]+/g, ' ').trim();
      setFileName(file.name);
      // FR-EXC-04: Auto-fill title, duration = # of questions, 1 mark/q, 0 negative marking
      setForm((prev) => ({
        ...prev,
        title: baseTitle || 'Untitled Exam',
        duration: parsed.questions.length,
        marksPerQuestion: 1,
        negativeMarking: 0,
      }));
      setQuestions(parsed.questions);
      setErrors(parsed.errors);
      setWarnings(parsed.warnings);
      setEditingIdx(null);
      setEditDraft(null);
      showToast(`Parsed ${parsed.questions.length} question(s) from ${file.name}`, 'success');
    } catch (err) {
      setFileError(`Could not read .docx file: ${err.message}`);
    } finally {
      setParsing(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  };

  const startEdit = (idx) => {
    const q = questions[idx];
    setEditingIdx(idx);
    setEditDraft({
      ...q,
      options: [...(q.options || ['', '', '', ''])],
    });
  };

  const saveEdit = () => {
    if (editingIdx === null || !editDraft) return;
    const next = [...questions];
    next[editingIdx] = { ...editDraft };
    applyValidation(next);
    setEditingIdx(null);
    setEditDraft(null);
  };

  const deleteQuestion = (idx) => {
    const next = questions.filter((_, i) => i !== idx);
    applyValidation(next);
    if (editingIdx === idx) {
      setEditingIdx(null);
      setEditDraft(null);
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (errors.length > 0 || questions.length === 0) return;
    setPublishing(true);
    try {
      const res = await api.post('/exams/from-questions', {
        title: form.title.trim(),
        description: form.description.trim(),
        duration: Number(form.duration),
        marksPerQuestion: Number(form.marksPerQuestion),
        negativeMarking: Number(form.negativeMarking),
        resultVisibility: form.resultVisibility,
        questions: questions.map((q) => ({
          questionText: q.questionText,
          options: q.options.slice(0, 4),
          correctAnswer: q.correctAnswer,
          explanation: q.explanation || '',
        })),
      });
      showToast(res.message || 'Exam published successfully!', 'success');
      setFileName('');
      setQuestions([]);
      setErrors([]);
      setWarnings([]);
      setForm({
        title: '',
        description: '',
        duration: 10,
        marksPerQuestion: 1,
        negativeMarking: 0,
        resultVisibility: 'Immediate',
      });
      if (onPublished) onPublished(res.exam);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPublishing(false);
    }
  };

  const canPublish = questions.length > 0 && errors.length === 0 && Boolean(form.title.trim()) && !publishing;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="section-heading" style={{ flexWrap: 'wrap', gap: 10 }}>
          <span>Create Exam from Word (.docx) File</span>
          <a
            href="/api/exams/template.docx"
            download="ExamFlow-Sample-Template.docx"
            className="btn btn-outline btn-sm"
          >
            <Download size={14} /> Download Sample .docx Template
          </a>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${dragActive ? '#4f46e5' : '#cbd5e1'}`,
            background: dragActive ? '#eef2ff' : '#f8fafc',
            borderRadius: 16,
            padding: '32px 20px',
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
          />
          <FileUp size={32} color="#4f46e5" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 700, fontSize: '0.98rem', color: 'var(--primary)' }}>
            {parsing
              ? 'Extracting questions from Word file…'
              : fileName
                ? `Loaded: ${fileName} (click or drop another .docx to replace)`
                : 'Drag & drop your .docx file here, or click to browse'}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-subtle)', marginTop: 4 }}>
            Supports Q1./1./1), options A)/A./(A), Answer:/Ans:/Correct Answer:, and optional multi-line Explanation:
          </div>
        </div>

        {fileError && (
          <div className="alert alert-danger" style={{ marginTop: 12 }}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{fileError}</span>
          </div>
        )}
      </div>

      {questions.length > 0 && (
        <>
          {/* Summary Banner (FR-EXC-05, FR-EXC-07, FR-EXC-08) */}
          <div className="grid grid-3">
            <div className="card kpi-card" style={{ borderLeft: '4px solid #4f46e5' }}>
              <span className="kpi-label">Questions Extracted <CheckCircle2 size={15} color="#4f46e5" /></span>
              <span className="kpi-value">{questions.length}</span>
            </div>
            <div className="card kpi-card" style={{ borderLeft: `4px solid ${errors.length ? '#dc2626' : '#16a34a'}` }}>
              <span className="kpi-label">Blocking Errors <AlertCircle size={15} color={errors.length ? '#dc2626' : '#16a34a'} /></span>
              <span className="kpi-value" style={{ color: errors.length ? '#dc2626' : '#16a34a' }}>
                {errors.length}
              </span>
            </div>
            <div className="card kpi-card" style={{ borderLeft: `4px solid ${warnings.length ? '#d97706' : '#16a34a'}` }}>
              <span className="kpi-label">Warnings <AlertTriangle size={15} color={warnings.length ? '#d97706' : '#16a34a'} /></span>
              <span className="kpi-value" style={{ color: warnings.length ? '#b45309' : '#16a34a' }}>
                {warnings.length}
              </span>
            </div>
          </div>

          {errors.length > 0 && (
            <div className="alert alert-danger" style={{ flexDirection: 'column', gap: 4 }}>
              <strong>Fix these errors before publishing:</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.84rem' }}>
                {errors.map((err, i) => (
                  <li key={i}>{err.message}</li>
                ))}
              </ul>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="alert alert-warning" style={{ flexDirection: 'column', gap: 4 }}>
              <strong>Warnings (do not block publishing):</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.84rem' }}>
                {warnings.map((w, i) => (
                  <li key={i}>{w.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Auto-filled Exam Settings Form (FR-EXC-04, FR-EXC-11, FR-EXC-12) */}
          <form onSubmit={handlePublish} className="card">
            <h3 className="section-heading">Exam Settings</h3>
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Exam Title *</label>
                <input
                  className="form-input"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Result Visibility</label>
                <select
                  className="form-select"
                  value={form.resultVisibility}
                  onChange={(e) => setForm({ ...form, resultVisibility: e.target.value })}
                >
                  <option value="Immediate">Immediate</option>
                  <option value="After Approval">After Approval</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Duration (minutes)</label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  className="form-input"
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                />
              </div>
              <div className="grid grid-2">
                <div className="form-group">
                  <label className="form-label">Marks / Question</label>
                  <input
                    type="number"
                    min={0.25}
                    step="0.25"
                    className="form-input"
                    value={form.marksPerQuestion}
                    onChange={(e) => setForm({ ...form, marksPerQuestion: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Negative Marking</label>
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    className="form-input"
                    value={form.negativeMarking}
                    onChange={(e) => setForm({ ...form, negativeMarking: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description (optional)</label>
              <input
                className="form-input"
                placeholder="Short description shown on Student & Teacher Dashboards"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-subtle)' }}>
                Total Marks: <strong>{(questions.length * Number(form.marksPerQuestion || 1)).toFixed(2)}</strong>
              </span>
              <button type="submit" className="btn btn-primary" disabled={!canPublish}>
                <Upload size={15} /> {publishing ? 'Publishing…' : 'Publish Exam'}
              </button>
            </div>
          </form>

          {/* Editable Preview of Extracted Questions (FR-EXC-06, FR-EXC-09) */}
          <div className="card">
            <h3 className="section-heading">Extracted Questions Preview ({questions.length})</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {questions.map((q, idx) => {
                const isEditing = editingIdx === idx;
                return (
                  <div
                    key={q.tempId || idx}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 14,
                      padding: 16,
                      background: isEditing ? '#f8fafc' : '#fff',
                    }}
                  >
                    {isEditing ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>Editing Question {idx + 1}</strong>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingIdx(null)}>
                            <X size={15} /> Cancel
                          </button>
                        </div>
                        <textarea
                          className="form-textarea"
                          value={editDraft.questionText}
                          onChange={(e) => setEditDraft({ ...editDraft, questionText: e.target.value })}
                        />
                        <div className="grid grid-2">
                          {LETTERS.map((letter, oIdx) => (
                            <div key={letter} className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label">Option {letter}</label>
                              <input
                                className="form-input"
                                value={editDraft.options[oIdx] || ''}
                                onChange={(e) => {
                                  const nextOpts = [...editDraft.options];
                                  nextOpts[oIdx] = e.target.value;
                                  setEditDraft({ ...editDraft, options: nextOpts });
                                }}
                              />
                            </div>
                          ))}
                        </div>
                        <div className="grid grid-2">
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Correct Answer</label>
                            <select
                              className="form-select"
                              value={editDraft.correctAnswer}
                              onChange={(e) => setEditDraft({ ...editDraft, correctAnswer: e.target.value })}
                            >
                              {LETTERS.map((l) => (
                                <option key={l} value={l}>Option {l}</option>
                              ))}
                            </select>
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Explanation (optional)</label>
                            <input
                              className="form-input"
                              value={editDraft.explanation}
                              onChange={(e) => setEditDraft({ ...editDraft, explanation: e.target.value })}
                            />
                          </div>
                        </div>
                        <div>
                          <button type="button" className="btn btn-accent btn-sm" onClick={saveEdit}>
                            <Save size={14} /> Save Question
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.96rem', marginBottom: 10 }}>
                            Q{idx + 1}. {q.questionText}
                          </div>
                          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                            <button type="button" className="btn btn-ghost btn-sm" title="Edit question" onClick={() => startEdit(idx)}>
                              <Pencil size={14} />
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" title="Delete question" onClick={() => deleteQuestion(idx)}>
                              <Trash2 size={14} color="var(--hard)" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-2" style={{ gap: 8, marginBottom: 10 }}>
                          {(q.options || []).map((opt, oIdx) => {
                            const letter = LETTERS[oIdx];
                            const isCorrect = String(q.correctAnswer).toUpperCase() === letter;
                            return (
                              <div
                                key={`${idx}-${oIdx}`}
                                style={{
                                  padding: '8px 12px',
                                  borderRadius: 10,
                                  border: `1px solid ${isCorrect ? '#16a34a' : 'var(--border)'}`,
                                  background: isCorrect ? '#dcfce7' : '#fff',
                                  color: isCorrect ? '#14532d' : 'var(--text)',
                                  fontSize: '0.86rem',
                                  fontWeight: isCorrect ? 700 : 400,
                                }}
                              >
                                <strong>{letter || '?'})</strong> {opt || <em>(empty)</em>}
                              </div>
                            );
                          })}
                        </div>

                        <div style={{ fontSize: '0.82rem', color: 'var(--text-subtle)' }}>
                          <strong>Explanation:</strong>{' '}
                          {q.explanation ? q.explanation : <em>No explanation provided.</em>}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
