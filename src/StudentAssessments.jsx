
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

export default function StudentAssessments() {

  const [assessments, setAssessments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(0);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const [remaining, setRemaining] = useState(0);
  const [saveStatus, setSaveStatus] = useState({});

  const answersRef = useRef({});
  const savedRef = useRef({});
  const attemptRef = useRef(null);
  const deadlineRef = useRef(0);
  const offsetRef = useRef(0);
  const timersRef = useRef({});
  const queueRef = useRef(Promise.resolve());
  const submittingRef = useRef(false);
  const expiryHandledRef = useRef(false);

  // ==========================================
  // LOAD ASSESSMENTS
  // ==========================================

  async function loadAssessments() {

    setLoading(true);
    setError("");

    try {

      const { data, error } = await supabase.rpc(
        "get_student_assessments"
      );

      if (error) throw error;

      setAssessments(data || []);

    } catch (err) {

      setError(err.message);

    } finally {

      setLoading(false);

    }

  }

  useEffect(() => {

    loadAssessments();

    return () => {

      Object.values(timersRef.current).forEach(
        clearTimeout
      );

    };

  }, []);

  // ==========================================
  // FORMAT DATE AND TIME
  // ==========================================

  function formatDate(value) {

    if (!value) return "Not specified";

    return new Date(value).toLocaleString("en-ZA", {
      timeZone: "Africa/Johannesburg",
      dateStyle: "medium",
      timeStyle: "short"
    });

  }

  function formatTime(seconds) {

    const hours = Math.floor(seconds / 3600);

    const minutes = Math.floor(
      (seconds % 3600) / 60
    );

    const secs = seconds % 60;

    return [
      hours,
      minutes,
      secs
    ].map(
      value => String(value).padStart(2, "0")
    ).join(":");

  }

  // ==========================================
  // ASSESSMENT STATUS
  // ==========================================

  function statusLabel(status) {

    const labels = {

      available: "Available",
      upcoming: "Upcoming",
      closed: "Closed",
      in_progress: "In Progress",
      awaiting_results: "Awaiting Marking",
      completed: "Completed"

    };

    return labels[status] || status;

  }

  function statusColour(status) {

    const colours = {

      available: "#15803d",
      upcoming: "#2563eb",
      closed: "#dc2626",
      in_progress: "#b45309",
      awaiting_results: "#7c3aed",
      completed: "#15803d"

    };

    return colours[status] || "#64748b";

  }

  // ==========================================
  // START OR RESUME ASSESSMENT
  // ==========================================

  async function startAssessment() {

    if (!selected || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const { data, error } = await supabase.rpc(
        "start_student_assessment",
        {
          p_assessment_id: selected.assessment_id
        }
      );

      if (error) throw error;

      const activeAttempt = Array.isArray(data)
        ? data[0]
        : data;

      if (!activeAttempt) {

        throw new Error(
          "Unable to start assessment."
        );

      }

      attemptRef.current = activeAttempt.attempt_id;

      if (
        activeAttempt.attempt_status === "expired"
      ) {

        await submitAssessment(true);
        return;

      }

      const {
        data: questionData,
        error: questionError
      } = await supabase.rpc(
        "get_student_assessment_questions",
        {
          p_attempt_id: activeAttempt.attempt_id
        }
      );

      if (questionError) throw questionError;

      if (!questionData?.length) {

        throw new Error(
          "No assessment questions were found."
        );

      }

      const existingAnswers = {};
      const existingStatuses = {};

      questionData.forEach(question => {

        existingAnswers[question.question_id] =
          question.saved_answer || "";

        if (question.saved_answer) {

          existingStatuses[question.question_id] =
            "saved";

        }

      });

      answersRef.current = {
        ...existingAnswers
      };

      savedRef.current = {
        ...existingAnswers
      };

      deadlineRef.current = new Date(
        questionData[0].expires_at
      ).getTime();

      offsetRef.current = new Date(
        questionData[0].server_time
      ).getTime() - Date.now();

      expiryHandledRef.current = false;

      setAnswers(existingAnswers);
      setSaveStatus(existingStatuses);
      setQuestions(questionData);
      setCurrentQuestion(0);

      setRemaining(

        Math.max(
          0,
          Math.ceil(
            (
              deadlineRef.current -
              (Date.now() + offsetRef.current)
            ) / 1000
          )
        )

      );

      setAttempt(activeAttempt);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }

  // ==========================================
  // SAVE ANSWER TO DATABASE
  // ==========================================

  function saveAnswer(questionId, value) {

    const attemptId = attemptRef.current;

    if (!attemptId) {
      return Promise.resolve(false);
    }

    setSaveStatus(previous => ({
      ...previous,
      [questionId]: "saving"
    }));

    const operation = queueRef.current.then(
      async () => {

        try {

          const { error } = await supabase.rpc(
            "save_student_assessment_answer",
            {
              p_attempt_id: attemptId,
              p_question_id: questionId,
              p_student_answer: value
            }
          );

          if (error) throw error;

          savedRef.current[questionId] = value;

          setSaveStatus(previous => ({

            ...previous,

            [questionId]:

              answersRef.current[questionId] === value

                ? "saved"
                : "unsaved"

          }));

          return true;

        } catch (err) {

          setSaveStatus(previous => ({
            ...previous,
            [questionId]: "error"
          }));

          return false;

        }

      }
    );

    queueRef.current = operation.catch(
      () => false
    );

    return operation;

  }

  // ==========================================
  // HANDLE STUDENT ANSWERS
  // ==========================================

  function updateAnswer(question, value) {

    if (
      submittingRef.current ||
      remaining <= 0
    ) return;

    const questionId = question.question_id;

    answersRef.current = {

      ...answersRef.current,

      [questionId]: value

    };

    setAnswers({
      ...answersRef.current
    });

    setSaveStatus(previous => ({
      ...previous,
      [questionId]: "unsaved"
    }));

    clearTimeout(
      timersRef.current[questionId]
    );

    if (question.question_type === "written") {

      timersRef.current[questionId] =
        setTimeout(() => {

          saveAnswer(
            questionId,
            answersRef.current[questionId]
          );

        }, 800);

    } else {

      saveAnswer(questionId, value);

    }

  }

  // ==========================================
  // SAVE ALL OUTSTANDING ANSWERS
  // ==========================================

  async function flushAnswers() {

    Object.values(timersRef.current).forEach(
      clearTimeout
    );

    timersRef.current = {};

    await queueRef.current;

    const unsaved = Object.entries(
      answersRef.current
    ).filter(([id, value]) =>

      savedRef.current[id] !== value

    );

    const results = await Promise.all(

      unsaved.map(([id, value]) =>
        saveAnswer(id, value)
      )

    );

    return results.every(Boolean);

  }

  // ==========================================
  // SUBMIT ASSESSMENT
  // ==========================================

  async function submitAssessment(
    automatic = false
  ) {

    if (submittingRef.current) return;

    const attemptId = attemptRef.current;

    if (!attemptId) return;

    if (!automatic) {

      const confirmed = window.confirm(

        "Are you sure you want to submit? " +
        "You will not be able to change your answers."

      );

      if (!confirmed) return;

    }

    submittingRef.current = true;

    setSubmitting(true);
    setError("");

    try {

      if (!automatic) {

        const saved = await flushAnswers();

        if (!saved) {

          throw new Error(

            "Some answers could not be saved. " +
            "Check your internet connection and try again."

          );

        }

      } else {

        Object.values(timersRef.current).forEach(
          clearTimeout
        );

        timersRef.current = {};

        await queueRef.current;

      }

      const { error } = await supabase.rpc(

        "submit_student_assessment",

        {
          p_attempt_id: attemptId
        }

      );

      if (error) throw error;

      setAttempt(null);
      setSelected(null);
      setQuestions([]);
      setAnswers({});
      setSaveStatus({});

      answersRef.current = {};
      savedRef.current = {};
      attemptRef.current = null;

      setMessage(

        automatic

          ? "Time expired. Your saved answers have been submitted."

          : "Assessment submitted successfully. Your results will be available once released by the administrator."

      );

      await loadAssessments();

    } catch (err) {

      setError(err.message);

    } finally {

      submittingRef.current = false;
      setSubmitting(false);

    }

  }

  // ==========================================
  // COUNTDOWN TIMER
  // ==========================================

  useEffect(() => {

    if (!attempt) return;

    function updateTimer() {

      const seconds = Math.max(

        0,

        Math.ceil(

          (
            deadlineRef.current -
            (Date.now() + offsetRef.current)
          ) / 1000

        )

      );

      setRemaining(seconds);

      if (
        seconds === 0 &&
        !expiryHandledRef.current &&
        !submittingRef.current
      ) {

        expiryHandledRef.current = true;

        submitAssessment(true);

      }

    }

    updateTimer();

    const interval = setInterval(
      updateTimer,
      1000
    );

    return () => clearInterval(interval);

  }, [attempt]);

  // ==========================================
  // WARN BEFORE LEAVING ASSESSMENT
  // ==========================================

  useEffect(() => {

    if (!attempt) return;

    function beforeUnload(event) {

      event.preventDefault();
      event.returnValue = "";

    }

    window.addEventListener(
      "beforeunload",
      beforeUnload
    );

    return () => {

      window.removeEventListener(
        "beforeunload",
        beforeUnload
      );

    };

  }, [attempt]);

  // ==========================================
  // SAVE AND EXIT
  // ==========================================

  async function saveAndExit() {

    if (submittingRef.current) return;

    const confirmed = window.confirm(

      "Your assessment timer will continue running " +
      "even after you leave. Do you want to continue?"

    );

    if (!confirmed) return;

    submittingRef.current = true;
    setBusy(true);
    setError("");

    try {

      if (remaining > 0) {

        const saved = await flushAnswers();

        if (!saved) {

          throw new Error(
            "Unable to save all answers. Please retry."
          );

        }

      }

      setAttempt(null);
      setSelected(null);
      setQuestions([]);
      attemptRef.current = null;

      await loadAssessments();

    } catch (err) {

      setError(err.message);

    } finally {

      submittingRef.current = false;
      setBusy(false);

    }

  }

  // ==========================================
  // ASSESSMENT STATISTICS
  // ==========================================

  const available = assessments.filter(
    item => item.availability === "available"
  ).length;

  const inProgress = assessments.filter(
    item => item.availability === "in_progress"
  ).length;

  const completed = assessments.filter(

    item => [
      "completed",
      "awaiting_results"
    ].includes(item.availability)

  ).length;

  const filteredAssessments = assessments.filter(

    item => filter === "all" ||
      item.availability === filter

  );

  const answeredCount = questions.filter(

    question =>

      (answers[question.question_id] || "")
        .trim() !== ""

  ).length;

  const progress = questions.length

    ? Math.round(
        answeredCount / questions.length * 100
      )

    : 0;

  const question = questions[currentQuestion];

  const disabled =
    submitting || busy || remaining <= 0;

  // ==========================================
  // ACTIVE ASSESSMENT INTERFACE
  // ==========================================

  if (attempt && question) {

    const questionId = question.question_id;

    const currentSaveStatus =
      saveStatus[questionId];

    return (

      <div>

        <div
          className="card"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 10,
            borderTop: "4px solid #1e40af"
          }}
        >

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 15
          }}>

            <div>

              <p style={{
                color: "#64748b",
                fontSize: 13
              }}>
                SMARTLEARN ASSESSMENT
              </p>

              <h2>
                {selected?.assessment_title}
              </h2>

              <p>
                Question {currentQuestion + 1}
                {" "}of {questions.length}
              </p>

            </div>

            <div style={{
              background:
                remaining <= 300
                  ? "#fee2e2"
                  : "#eff6ff",
              color:
                remaining <= 300
                  ? "#dc2626"
                  : "#1e40af",
              padding: "12px 22px",
              borderRadius: 12,
              textAlign: "center"
            }}>

              <small>TIME REMAINING</small>

              <h2 style={{
                margin: "5px 0",
                fontVariantNumeric: "tabular-nums"
              }}>

                {formatTime(remaining)}

              </h2>

            </div>

          </div>

          <div className="progress-track">

            <div
              className="progress-fill"
              style={{
                width: `${progress}%`,
                background: "#16a34a"
              }}
            />

          </div>

          <p style={{
            fontSize: 13,
            color: "#64748b"
          }}>

            {answeredCount} of {questions.length}
            {" "}questions answered

          </p>

        </div>

        {error && (

          <div className="card" style={{
            color: "#dc2626",
            background: "#fef2f2"
          }}>

            {error}

          </div>

        )}

        {remaining <= 300 && remaining > 0 && (

          <div className="card" style={{
            background: "#fff7ed",
            color: "#b45309"
          }}>

            ⚠️ Less than five minutes remaining.
            Ensure your answers are saved.

          </div>

        )}

        {remaining === 0 && (

          <div className="card" style={{
            background: "#fef2f2",
            color: "#dc2626"
          }}>

            Time has expired. No further answers
            can be entered.

            <button
              className="btn btn-danger"
              disabled={submitting}
              onClick={() => submitAssessment(true)}
            >

              {submitting
                ? "Submitting..."
                : "Submit Saved Answers"}

            </button>

          </div>

        )}

        <div className="card">

          <h3>Question Navigation</h3>

          <div style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8
          }}>

            {questions.map((item, index) => {

              const hasAnswer =

                (answers[item.question_id] || "")
                  .trim() !== "";

              const isCurrent =
                index === currentQuestion;

              return (

                <button
                  key={item.question_id}
                  disabled={submitting}
                  onClick={() =>
                    setCurrentQuestion(index)
                  }
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    cursor: "pointer",
                    fontWeight: 600,
                    background: isCurrent
                      ? "#1e40af"
                      : hasAnswer
                        ? "#dcfce7"
                        : "#f1f5f9",
                    color: isCurrent
                      ? "#ffffff"
                      : hasAnswer
                        ? "#15803d"
                        : "#475569"
                  }}
                >

                  {index + 1}

                </button>

              );

            })}

          </div>

          <p style={{
            fontSize: 12,
            color: "#64748b",
            marginTop: 15
          }}>

            Green: Answered |
            Blue: Current |
            Grey: Unanswered

          </p>

        </div>

        <div className="card">

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 10
          }}>

            <h3>
              Question {question.question_number}
            </h3>

            <strong style={{
              color: "#1e40af"
            }}>

              {question.marks} Marks

            </strong>

          </div>

          <p style={{
            color: "#64748b",
            textTransform: "capitalize",
            fontSize: 13
          }}>

            {question.question_type.replaceAll(
              "_", " "
            )}

          </p>

          <div style={{
            fontSize: 17,
            lineHeight: 1.8,
            whiteSpace: "pre-wrap",
            margin: "20px 0"
          }}>

            {question.question_text}

          </div>

          {question.question_type === "written"

            ? (

              <textarea
                className="form-control"
                rows={12}
                maxLength={30000}
                disabled={disabled}
                placeholder="Type your answer here..."
                value={answers[questionId] || ""}
                onChange={event =>
                  updateAnswer(
                    question,
                    event.target.value
                  )
                }
                style={{
                  resize: "vertical",
                  lineHeight: 1.7
                }}
              />

            )

            : (

              <div style={{
                display: "grid",
                gap: 12
              }}>

                {(question.options || []).map(
                  (option, index) => (

                    <label
                      key={index}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: 16,
                        borderRadius: 10,
                        cursor: disabled
                          ? "default"
                          : "pointer",
                        border:

                          answers[questionId] === option

                            ? "2px solid #2563eb"

                            : "1px solid #e2e8f0",

                        background:

                          answers[questionId] === option

                            ? "#eff6ff"

                            : "#ffffff"
                      }}
                    >

                      <input
                        type="radio"
                        name={questionId}
                        disabled={disabled}
                        checked={
                          answers[questionId] === option
                        }
                        onChange={() =>
                          updateAnswer(question, option)
                        }
                      />

                      {option}

                    </label>

                  )
                )}

                <button
                  className="btn btn-secondary"
                  disabled={disabled}
                  onClick={() =>
                    updateAnswer(question, "")
                  }
                >

                  Clear Answer

                </button>

              </div>

            )}

          <div style={{
            marginTop: 15,
            fontSize: 13
          }}>

            {currentSaveStatus === "saved" && (

              <span style={{ color: "#15803d" }}>
                ✓ Answer saved
              </span>

            )}

            {currentSaveStatus === "saving" && (

              <span style={{ color: "#2563eb" }}>
                Saving answer...
              </span>

            )}

            {currentSaveStatus === "unsaved" && (

              <span style={{ color: "#b45309" }}>
                Unsaved changes
              </span>

            )}

            {currentSaveStatus === "error" && (

              <span style={{ color: "#dc2626" }}>
                Save failed. Check your connection.
              </span>

            )}

          </div>

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
            marginTop: 20
          }}>

            <button
              className="btn btn-secondary"
              disabled={
                currentQuestion === 0 ||
                submitting
              }
              onClick={() =>
                setCurrentQuestion(previous =>
                  previous - 1
                )
              }
            >

              ← Previous

            </button>

            <button
              className="btn btn-secondary"
              disabled={disabled}
              onClick={() =>
                saveAnswer(
                  questionId,
                  answersRef.current[questionId] || ""
                )
              }
            >

              Save Answer

            </button>

            <button
              className="btn btn-primary"
              disabled={
                currentQuestion ===
                  questions.length - 1 ||
                submitting
              }
              onClick={() =>
                setCurrentQuestion(previous =>
                  previous + 1
                )
              }
            >

              Next →

            </button>

          </div>

        </div>

        <div className="card">

          <h3>Finish Assessment</h3>

          <p>

            You have answered {answeredCount} out of
            {" "}{questions.length} questions.

          </p>

          {answeredCount < questions.length && (

            <p style={{ color: "#b45309" }}>

              {questions.length - answeredCount}
              {" "}questions remain unanswered.

            </p>

          )}

          <div style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12
          }}>

            <button
              className="btn btn-secondary"
              disabled={submitting || busy}
              onClick={saveAndExit}
            >

              Save & Exit

            </button>

            <button
              className="btn btn-success"
              disabled={submitting || busy}
              onClick={() =>
                submitAssessment(remaining === 0)
              }
            >

              {submitting
                ? "Submitting..."
                : "Submit Assessment"}

            </button>

          </div>

        </div>

      </div>

    );

  }

  // ==========================================
  // ASSESSMENT INSTRUCTIONS PAGE
  // ==========================================

  if (selected) {

    return (

      <div>

        <button
          className="btn btn-secondary"
          disabled={busy || submitting}
          onClick={() => {

            setSelected(null);
            setError("");

          }}
        >

          ← Back to Assessments

        </button>

        <div className="card" style={{
          marginTop: 20
        }}>

          <p style={{ color: "#64748b" }}>

            MODULE {selected.module_number}

          </p>

          <h2>
            {selected.assessment_title}
          </h2>

          <p>{selected.module_title}</p>

          <div className="dashboard-grid">

            {[
              [
                "Total Questions",
                selected.total_questions
              ],
              [
                "Total Marks",
                selected.total_marks
              ],
              [
                "Duration",
                `${selected.duration_minutes} Minutes`
              ],
              [
                "Pass Mark",
                `${selected.pass_percentage}%`
              ]
            ].map(([label, value]) => (

              <div
                className="stat-card"
                key={label}
              >

                <p>{label}</p>
                <h2>{value}</h2>

              </div>

            ))}

          </div>

          <h3>Assessment Instructions</h3>

          <p style={{
            whiteSpace: "pre-wrap",
            lineHeight: 1.8
          }}>

            {selected.instructions ||
              "Read each question carefully and answer independently."}

          </p>

          <div className="instruction-box">

            <strong>Important Rules</strong>

            <ol style={{
              lineHeight: 2,
              paddingLeft: 22
            }}>

              <li>
                Complete the assessment independently.
              </li>

              <li>
                The timer starts when you begin.
              </li>

              <li>
                The timer continues if you leave
                or refresh the page.
              </li>

              <li>
                Ensure answers are successfully saved.
              </li>

              <li>
                No answers can be changed after
                submission or expiry.
              </li>

              <li>
                Results will be available after
                administrator release.
              </li>

            </ol>

          </div>

          <p>

            <strong>Opening:</strong>
            {" "}{formatDate(selected.opening_date)}

          </p>

          <p>

            <strong>Closing:</strong>
            {" "}{formatDate(selected.closing_date)}

          </p>

          {error && (

            <p style={{ color: "#dc2626" }}>
              {error}
            </p>

          )}

          <button
            className="btn btn-primary"
            disabled={busy || submitting}
            onClick={startAssessment}
            style={{ marginTop: 15 }}
          >

            {busy

              ? "Please wait..."

              : selected.availability === "in_progress"

                ? "Resume Assessment"

                : "Start Assessment"

            }

          </button>

        </div>

      </div>

    );

  }

  // ==========================================
  // STUDENT ASSESSMENT DASHBOARD
  // ==========================================

  return (

    <div>

      <div className="welcome-banner">

        <h1>My Assessments</h1>

        <p>

          Complete your assessments and track
          your academic performance.

        </p>

      </div>

      {message && (

        <div className="card" style={{
          background: "#dcfce7",
          color: "#15803d"
        }}>

          ✓ {message}

        </div>

      )}

      {error && (

        <div className="card" style={{
          background: "#fee2e2",
          color: "#dc2626"
        }}>

          {error}

        </div>

      )}

      <div className="dashboard-grid">

        {[
          [
            "📝",
            "Total Assessments",
            assessments.length
          ],
          [
            "📚",
            "Available",
            available
          ],
          [
            "⏳",
            "In Progress",
            inProgress
          ],
          [
            "✅",
            "Submitted",
            completed
          ]
        ].map(([icon, label, value]) => (

          <div
            className="stat-card"
            key={label}
          >

            <div className="stat-icon">
              {icon}
            </div>

            <p>{label}</p>

            <h2>{value}</h2>

          </div>

        ))}

      </div>

      <div className="card">

        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12
        }}>

          <h3>Assessment Register</h3>

          <button
            className="btn btn-secondary"
            onClick={loadAssessments}
            disabled={loading}
          >

            Refresh

          </button>

        </div>

        <select
          className="form-control"
          value={filter}
          onChange={event =>
            setFilter(event.target.value)
          }
        >

          <option value="all">
            All Assessments
          </option>

          <option value="available">
            Available
          </option>

          <option value="in_progress">
            In Progress
          </option>

          <option value="upcoming">
            Upcoming
          </option>

          <option value="awaiting_results">
            Awaiting Marking
          </option>

          <option value="completed">
            Completed
          </option>

          <option value="closed">
            Closed
          </option>

        </select>

      </div>

      {loading ? (

        <div className="card">

          Loading assessments...

        </div>

      ) : filteredAssessments.length === 0 ? (

        <div className="card" style={{
          textAlign: "center",
          padding: 40
        }}>

          <h2>📝</h2>

          <h3>No assessments available</h3>

          <p>

            Published assessments matching your
            selected filter will appear here.

          </p>

        </div>

      ) : (

        <div className="module-grid">

          {filteredAssessments.map(item => (

            <div
              className="module-card"
              key={item.assessment_id}
            >

              <div className="module-header">

                MODULE {item.module_number}

              </div>

              <div className="module-body">

                <span style={{
                  color: statusColour(
                    item.availability
                  ),
                  fontWeight: 600,
                  fontSize: 13
                }}>

                  ● {statusLabel(item.availability)}

                </span>

                <h3>{item.assessment_title}</h3>

                <p>{item.module_title}</p>

                <hr />

                <p>
                  📝 Questions: {item.total_questions}
                </p>

                <p>
                  📊 Total Marks: {item.total_marks}
                </p>

                <p>
                  ⏱️ Duration: {item.duration_minutes}
                  {" "}minutes
                </p>

                <p>
                  🎯 Pass Mark: {item.pass_percentage}%
                </p>

                <p style={{ fontSize: 13 }}>

                  Closing: {formatDate(
                    item.closing_date
                  )}

                </p>

                {[
                  "available",
                  "in_progress"
                ].includes(item.availability)

                  ? (

                    <button
                      className="btn btn-primary"
                      style={{ width: "100%" }}
                      onClick={() => {

                        setSelected(item);
                        setError("");
                        setMessage("");

                      }}
                    >

                      {item.availability === "in_progress"

                        ? "Resume Assessment"

                        : "View Assessment"

                      }

                    </button>

                  )

                  : (

                    <button
                      className="btn btn-secondary"
                      disabled
                      style={{ width: "100%" }}
                    >

                      {statusLabel(item.availability)}

                    </button>

                  )}

              </div>

            </div>

          ))}

        </div>

      )}

    </div>

  );

}
