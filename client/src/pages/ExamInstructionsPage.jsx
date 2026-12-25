import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Info } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';
import { enterFullscreen, exitFullscreen, MAX_FULLSCREEN_EXITS, REQUIRE_FULLSCREEN } from '../utils/fullscreen';

/**
 * ExamFlow Instructions Page (SRS Section 3.5, 4.1.2, Fig 4.2 & 4.3).
 * Displays the 5 Question Palette symbols, navigation & answering rules,
 * red italic review evaluation note, scrollable body, and fixed bottom Start button.
 */
function PaletteSymbol({ variant, number }) {
  if (variant === 'not_visited') {
    return (
      <span className="ef-sym ef-sym-not-visited" aria-hidden="true">
        {number}
      </span>
    );
  }
  if (variant === 'not_answered') {
    return (
      <span className="ef-sym ef-sym-not-answered" aria-hidden="true">
        {number}
      </span>
    );
  }
  if (variant === 'answered') {
    return (
      <span className="ef-sym ef-sym-answered" aria-hidden="true">
        {number}
      </span>
    );
  }
  if (variant === 'marked') {
    return (
      <span className="ef-sym ef-sym-marked" aria-hidden="true">
        {number}
      </span>
    );
  }
  return (
    <span className="ef-sym ef-sym-answered-marked" aria-hidden="true">
      {number}
      <span className="ef-sym-badge" />
    </span>
  );
}

export default function ExamInstructionsPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [exam, setExam] = useState(null);
  const [starting, setStarting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/exams/${examId}`)
      .then((res) => setExam(res.exam))
      .catch((err) => {
        showToast(err.message || 'This exam is no longer available.', 'error');
        navigate('/exams', { replace: true });
      })
      .finally(() => setLoading(false));
  }, [examId, navigate, showToast]);

  const handleStart = async () => {
    setStarting(true);
    // FR-FS-02, FR-FS-03: Request full-screen synchronously inside the click handler before any await!
    enterFullscreen();
    try {
      const res = await api.post(`/exams/${examId}/start`);
      navigate(`/attempt/exam/${res.attempt._id}`, { replace: true });
    } catch (err) {
      exitFullscreen();
      showToast(err.message, 'error');
      setStarting(false);
    }
  };

  if (loading) return <div className="empty-state">Loading instructions…</div>;
  if (!exam) return null;

  return (
    <div className="ef-instructions-shell">
      <div className="ef-instructions-scroll">
        <div className="ef-instructions-inner">
          <div className="ef-instructions-title">
            <Info size={20} color="#334155" />
            <span>Instructions</span>
          </div>

          <p style={{ textAlign: 'center', fontSize: '0.88rem', color: '#475569', marginTop: -8, marginBottom: 16 }}>
            <strong>{exam.title}</strong> · {exam.duration} min · {exam.questionCount} questions · {exam.totalMarks} marks
            {exam.negativeMarking ? ` · Negative marking: -${exam.negativeMarksPerQuestion}` : ' · No negative marking'}
          </p>

          {REQUIRE_FULLSCREEN && (
            <div className="alert alert-warning" style={{ marginBottom: 16, fontSize: '0.86rem' }}>
              <span>
                <strong>Full-Screen Mode:</strong> This exam runs in full-screen mode. Leaving full screen is recorded, and the exam will be submitted automatically after <strong>{MAX_FULLSCREEN_EXITS}</strong> warning(s).
              </span>
            </div>
          )}

          <h2 className="ef-sec-heading">General Instructions:</h2>
          <ol className="ef-list">
            <li>
              The Question Palette displayed on the right side of screen will show the status of each question using one of the following symbols:
              <ul className="ef-symbol-list">
                <li>
                  <PaletteSymbol variant="not_visited" number={1} />
                  <span>You have not visited the question yet.</span>
                </li>
                <li>
                  <PaletteSymbol variant="not_answered" number={3} />
                  <span>You have not answered the question.</span>
                </li>
                <li>
                  <PaletteSymbol variant="answered" number={5} />
                  <span>You have answered the question.</span>
                </li>
                <li>
                  <PaletteSymbol variant="marked" number={7} />
                  <span>You have NOT answered the question, but have marked the question for review.</span>
                </li>
                <li>
                  <PaletteSymbol variant="answered_marked" number={9} />
                  <span>You have answered the question, but marked it for review.</span>
                </li>
              </ul>
            </li>
            <li>
              The Marked for Review status for a question simply indicates that you would like to look at that question again.{' '}
              <span className="ef-red-italic">
                If a question is answered and Marked for Review, your answer for that question will be considered in the evaluation.
              </span>
            </li>
          </ol>

          <h2 className="ef-sec-heading">Navigating to a Question:</h2>
          <ol className="ef-list" start={3}>
            <li>
              To answer a question, do the following:
              <ol type="a" className="ef-sublist">
                <li>Click on the question number in the Question Palette to go to that numbered question directly.</li>
                <li>Click on <strong>Save &amp; Next</strong> to save your answer for the current question and then go to the next question.</li>
                <li>Click on <strong>Mark for Review &amp; Next</strong> to save your answer for the current question, mark it for review, and then go to the next question.</li>
                <li>
                  <strong>Caution:</strong> Note that your answer for the current question will <strong>not</strong> be saved, if you navigate to another question directly by clicking on its question number.
                </li>
              </ol>
            </li>
            <li>
              You can view all the questions by clicking on the <strong>Question Paper</strong> button. Note that the options for multiple choice type questions will not be shown.
            </li>
          </ol>

          <h2 className="ef-sec-heading">Answering a Question:</h2>
          <ol className="ef-list" start={5}>
            <li>
              Procedure for answering a multiple choice type question:
              <ol type="a" className="ef-sublist">
                <li>To select your answer, click on the button of one of the options.</li>
                <li>To deselect your chosen answer, click on the button of the chosen option again or click on the <strong>Clear Response</strong> button.</li>
                <li>To change your chosen answer, click on the button of another option.</li>
                <li>To save your answer, you MUST click on the <strong>Save &amp; Next</strong> button.</li>
                <li>To mark the question for review, click on the <strong>Mark for Review &amp; Next</strong> button.</li>
                <li>
                  If an answer is selected for a question that is &apos;Marked for Review&apos;, that answer will be considered in the evaluation even if it is not marked as &apos;Save &amp; Next&apos;, at the time of final submission.
                </li>
              </ol>
            </li>
            <li>
              To change your answer to a question that has already been answered, first select that question for answering and then follow the procedure for answering that type of question.
            </li>
            <li>
              Note that questions for which option has been chosen and answers are saved or marked for review will be considered for evaluation. Unanswered questions carry zero marks.
            </li>
          </ol>
        </div>
      </div>

      {/* Fixed full-width dark blue Start button (FR-INS-06) */}
      <div className="ef-instructions-footer">
        <button
          type="button"
          className="ef-start-btn"
          onClick={handleStart}
          disabled={starting}
        >
          {starting ? 'Starting Examination…' : 'Start'}
        </button>
      </div>
    </div>
  );
}
