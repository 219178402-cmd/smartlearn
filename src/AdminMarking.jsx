
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

export default function AdminMarking() {

  const [submissions, setSubmissions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [drafts, setDrafts] = useState({});

  const [loading, setLoading] = useState(true);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");


  // ==========================================
  // LOAD STUDENT SUBMISSIONS
  // ==========================================

  async function loadSubmissions() {

    setLoading(true);
    setError("");

    try {

      const { data, error } = await supabase.rpc(
        "get_admin_assessment_submissions"
      );

      if (error) throw error;

      setSubmissions(data || []);

      return data || [];

    } catch (err) {

      setError(err.message);
      return null;

    } finally {

      setLoading(false);

    }

  }

  useEffect(() => {

    loadSubmissions();

  }, []);


  // ==========================================
  // FORMAT DATE
  // ==========================================

  function formatDate(value) {

    if (!value) return "Not available";

    return new Date(value).toLocaleString("en-ZA", {
      timeZone: "Africa/Johannesburg",
      dateStyle: "medium",
      timeStyle: "short"
    });

  }


  // ==========================================
  // ASSESSMENT STATUS
  // ==========================================

  function getStatus(item) {

    if (item.released) {
      return "Released";
    }

    if (item.attempt_status === "marked") {
      return "Ready for Release";
    }

    return "Awaiting Marking";

  }

  function getStatusColour(item) {

    if (item.released) {
      return "#15803d";
    }

    if (item.attempt_status === "marked") {
      return "#2563eb";
    }

    return "#b45309";

  }


  // ==========================================
  // LOAD INDIVIDUAL MARKING SHEET
  // ==========================================

  async function openMarkingSheet(
    submission,
    clearMessage = true
  ) {

    setSelected(submission);
    setQuestions([]);
    setDrafts({});
    setSheetLoading(true);
    setError("");

    if (clearMessage) {
      setMessage("");
    }

    try {

      const { data, error } = await supabase.rpc(
        "get_admin_assessment_marking_sheet",
        {
          p_attempt_id: submission.attempt_id
        }
      );

      if (error) throw error;

      const items = data || [];

      const initialDrafts = {};

      items.forEach(question => {

        if (question.answer_id) {

          initialDrafts[question.answer_id] = {

            marks: question.marks_awarded ?? "",

            feedback: question.feedback || ""

          };

        }

      });

      setQuestions(items);
      setDrafts(initialDrafts);

    } catch (err) {

      setError(err.message);

    } finally {

      setSheetLoading(false);

    }

  }


  // ==========================================
  // UPDATE MARKING DRAFT
  // ==========================================

  function updateDraft(answerId, field, value) {

    setDrafts(previous => ({

      ...previous,

      [answerId]: {

        ...previous[answerId],

        [field]: value

      }

    }));

  }


  // ==========================================
  // VALIDATE MARKS
  // ==========================================

  function validateMarks(question) {

    const draft = drafts[question.answer_id];

    if (!draft || draft.marks === "") {

      throw new Error(
        `Enter marks for question ${question.question_number}.`
      );

    }

    const marks = Number(draft.marks);

    if (

      !Number.isInteger(marks) ||

      marks < 0 ||

      marks > question.maximum_marks

    ) {

      throw new Error(

        `Question ${question.question_number}: ` +
        `Marks must be between 0 and ${question.maximum_marks}.`

      );

    }

    if (

      !(question.student_answer || "").trim() &&

      marks > 0

    ) {

      throw new Error(

        "Unanswered questions must receive zero marks."

      );

    }

    return marks;

  }


  // ==========================================
  // SAVE INDIVIDUAL QUESTION MARKS
  // ==========================================

  async function saveQuestion(question) {

    if (busy || selected?.released) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const marks = validateMarks(question);

      const draft = drafts[question.answer_id];

      const { data, error } = await supabase.rpc(

        "mark_student_assessment_answer",

        {

          p_answer_id: question.answer_id,

          p_marks_awarded: marks,

          p_feedback: draft.feedback || null

        }

      );

      if (error) throw error;

      const result = Array.isArray(data)
        ? data[0]
        : data;

      setQuestions(previous =>

        previous.map(item =>

          item.answer_id === question.answer_id

            ? {

                ...item,

                marks_awarded: marks,

                feedback: draft.feedback

              }

            : item

        )

      );

      if (result) {

        setSelected(previous => ({

          ...previous,

          attempt_status: result.attempt_status,

          total_questions: result.total_questions,

          marked_questions: result.marked_questions,

          pending_questions: result.pending_questions,

          total_marks: result.total_marks,

          marks_obtained: result.marks_obtained,

          percentage: result.percentage,

          passed: result.passed

        }));

      }

      setMessage(

        `Question ${question.question_number} marked successfully.`

      );

      await loadSubmissions();

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }


  // ==========================================
  // IDENTIFY UNSAVED MARKS
  // ==========================================

  function hasUnsavedChanges() {

    return questions.some(question => {

      if (question.question_type !== "written") {
        return false;
      }

      const draft = drafts[question.answer_id];

      if (!draft) return false;

      return (

        String(draft.marks ?? "") !==

        String(question.marks_awarded ?? "")

        ||

        (draft.feedback || "") !==

        (question.feedback || "")

      );

    });

  }


  // ==========================================
  // SAVE ALL WRITTEN QUESTION MARKS
  // ==========================================

  async function saveAllMarks() {

    if (busy || selected?.released) return;

    setBusy(true);
    setError("");
    setMessage("");

    let savedCount = 0;

    try {

      const writtenQuestions = questions.filter(

        question =>

          question.question_type === "written"

          && question.answer_id

          && (

            String(
              drafts[question.answer_id]?.marks ?? ""
            ) !== String(
              question.marks_awarded ?? ""
            )

            ||

            (
              drafts[question.answer_id]?.feedback || ""
            ) !== (
              question.feedback || ""
            )

          )

      );

      if (writtenQuestions.length === 0) {

        setMessage("No unsaved marking changes.");
        return;

      }

      // Validate every question before saving

      const validated = writtenQuestions.map(

        question => ({

          question,

          marks: validateMarks(question),

          feedback:

            drafts[question.answer_id]?.feedback || ""

        })

      );

      for (const item of validated) {

        const { data, error } = await supabase.rpc(

          "mark_student_assessment_answer",

          {

            p_answer_id: item.question.answer_id,

            p_marks_awarded: item.marks,

            p_feedback: item.feedback || null

          }

        );

        if (error) throw error;

        savedCount += 1;

        setQuestions(previous =>

          previous.map(question =>

            question.answer_id === item.question.answer_id

              ? {

                  ...question,

                  marks_awarded: item.marks,

                  feedback: item.feedback

                }

              : question

          )

        );

        const result = Array.isArray(data)
          ? data[0]
          : data;

        if (result) {

          setSelected(previous => ({

            ...previous,

            attempt_status: result.attempt_status,

            marked_questions: result.marked_questions,

            pending_questions: result.pending_questions,

            total_marks: result.total_marks,

            marks_obtained: result.marks_obtained,

            percentage: result.percentage,

            passed: result.passed

          }));

        }

      }

      setMessage(

        `${savedCount} written question(s) saved successfully.`

      );

      await loadSubmissions();

    } catch (err) {

      setError(

        `${savedCount} question(s) saved. ${err.message}`

      );

    } finally {

      setBusy(false);

    }

  }


  // ==========================================
  // RELEASE FINAL RESULT
  // ==========================================

  async function releaseResult() {

    if (busy || !selected || selected.released) {
      return;
    }

    if (selected.attempt_status !== "marked") {

      setError(
        "Complete all marking before releasing results."
      );

      return;

    }

    if (hasUnsavedChanges()) {

      setError(
        "Save all marking changes before releasing results."
      );

      return;

    }

    const confirmed = window.confirm(

      `Release the final result for ` +

      `${selected.first_name} ${selected.surname}? ` +

      `The student will be able to view the result ` +

      `and feedback. Released marks cannot be edited.`

    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const { error } = await supabase.rpc(

        "release_assessment_result",

        {

          p_attempt_id: selected.attempt_id

        }

      );

      if (error) throw error;

      setSelected(previous => ({

        ...previous,

        released: true

      }));

      setQuestions(previous =>

        previous.map(question => ({

          ...question,

          released: true

        }))

      );

      setMessage(
        "Assessment result released successfully."
      );

      await loadSubmissions();

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }


  // ==========================================
  // RETURN TO SUBMISSION REGISTER
  // ==========================================

  function closeMarkingSheet() {

    if (busy) return;

    if (hasUnsavedChanges()) {

      const confirmed = window.confirm(

        "You have unsaved marks or feedback. " +

        "Leave without saving?"

      );

      if (!confirmed) return;

    }

    setSelected(null);
    setQuestions([]);
    setDrafts({});
    setError("");
    setMessage("");

    loadSubmissions();

  }


  // ==========================================
  // FILTER AND STATISTICS
  // ==========================================

  const awaitingMarking = submissions.filter(

    item => item.attempt_status === "submitted"

  ).length;

  const readyForRelease = submissions.filter(

    item =>

      item.attempt_status === "marked" &&

      !item.released

  ).length;

  const releasedCount = submissions.filter(

    item => item.released

  ).length;

  const filteredSubmissions = submissions.filter(

    item => {

      const text = [

        item.first_name,

        item.surname,

        item.programme,

        item.assessment_title,

        item.module_title

      ].join(" ").toLowerCase();

      const matchesSearch = text.includes(

        search.trim().toLowerCase()

      );

      const matchesFilter =

        filter === "all"

        ||

        (

          filter === "pending" &&

          item.attempt_status === "submitted"

        )

        ||

        (

          filter === "ready" &&

          item.attempt_status === "marked" &&

          !item.released

        )

        ||

        (

          filter === "released" &&

          item.released

        );

      return matchesSearch && matchesFilter;

    }

  );


  // ==========================================
  // INDIVIDUAL MARKING INTERFACE
  // ==========================================

  if (selected) {

    const markingProgress = selected.total_questions

      ? Math.round(

          Number(selected.marked_questions) /

          Number(selected.total_questions) * 100

        )

      : 0;

    return (

      <div>

        <button
          className="btn btn-secondary"
          disabled={busy || sheetLoading}
          onClick={closeMarkingSheet}
        >

          ← Back to Submissions

        </button>


        <div
          className="welcome-banner"
          style={{ marginTop: 20 }}
        >

          <h1>Assessment Marking</h1>

          <h2>

            {selected.first_name} {selected.surname}

          </h2>

          <p>{selected.programme}</p>

          <p>

            Module {selected.module_number}:
            {" "}{selected.module_title}

          </p>

          <p>{selected.assessment_title}</p>

        </div>


        {message && (

          <div
            className="card"
            style={{
              background: "#dcfce7",
              color: "#15803d"
            }}
          >

            ✓ {message}

          </div>

        )}


        {error && (

          <div
            className="card"
            style={{
              background: "#fee2e2",
              color: "#dc2626"
            }}
          >

            {error}

          </div>

        )}


        <div className="dashboard-grid">

          {[
            [
              "📝",
              "Total Questions",
              selected.total_questions
            ],
            [
              "✅",
              "Marked Questions",
              selected.marked_questions
            ],
            [
              "⏳",
              "Outstanding",
              selected.pending_questions
            ],
            [
              "📊",
              "Marks Awarded",
              `${selected.marks_obtained}/${selected.total_marks}`
            ]
          ].map(([icon, label, value]) => (

            <div className="stat-card" key={label}>

              <div className="stat-icon">
                {icon}
              </div>

              <h2>{value}</h2>

              <p>{label}</p>

            </div>

          ))}

        </div>


        <div className="card">

          <h3>Marking Progress</h3>

          <div className="progress-track">

            <div
              className="progress-fill"
              style={{
                width: `${markingProgress}%`,
                background: "#16a34a"
              }}
            />

          </div>

          <p>

            {markingProgress}% Complete

          </p>

          <p>

            <strong>Submitted:</strong>
            {" "}{formatDate(selected.submitted_at)}

          </p>

          <p style={{
            color: getStatusColour(selected),
            fontWeight: "bold"
          }}>

            ● {getStatus(selected)}

          </p>

        </div>


        {selected.attempt_status === "marked" && (

          <div className="card" style={{
            borderTop: "4px solid #2563eb"
          }}>

            <h2>Final Assessment Result</h2>

            <div className="dashboard-grid">

              <div className="stat-card">

                <p>Final Percentage</p>

                <h2 style={{
                  color: selected.passed
                    ? "#15803d"
                    : "#dc2626"
                }}>

                  {Number(selected.percentage).toFixed(2)}%

                </h2>

              </div>

              <div className="stat-card">

                <p>Assessment Outcome</p>

                <h2 style={{
                  color: selected.passed
                    ? "#15803d"
                    : "#dc2626"
                }}>

                  {selected.passed ? "PASSED" : "FAILED"}

                </h2>

              </div>

            </div>

            {selected.released ? (

              <p style={{ color: "#15803d" }}>

                ✓ Result released. Marking is locked.

              </p>

            ) : (

              <button
                className="btn btn-success"
                disabled={
                  busy ||
                  sheetLoading ||
                  questions.length === 0 ||
                  hasUnsavedChanges()
                }
                onClick={releaseResult}
              >

                Release Result to Student

              </button>

            )}

          </div>

        )}


        {sheetLoading ? (

          <div className="card">

            Loading marking sheet...

          </div>

        ) : (

          questions.map(question => {

            const isWritten =

              question.question_type === "written";

            const draft =

              drafts[question.answer_id] || {

                marks: "",

                feedback: ""

              };

            const marked =

              question.marks_awarded !== null;

            const changed =

              String(draft.marks ?? "") !==

              String(question.marks_awarded ?? "")

              ||

              (draft.feedback || "") !==

              (question.feedback || "");

            return (

              <div
                className="card"
                key={question.question_id}
                style={{
                  borderLeft: marked

                    ? "4px solid #16a34a"

                    : "4px solid #f59e0b"
                }}
              >

                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 12
                }}>

                  <h3>

                    Question {question.question_number}

                  </h3>

                  <strong style={{
                    color: "#1e40af"
                  }}>

                    {question.maximum_marks} Marks

                  </strong>

                </div>

                <p style={{
                  color: "#64748b",
                  textTransform: "capitalize"
                }}>

                  {question.question_type.replaceAll(
                    "_", " "
                  )}

                </p>

                <p style={{
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.8,
                  fontWeight: 500
                }}>

                  {question.question_text}

                </p>


                {/* STUDENT RESPONSE */}

                <div style={{
                  background: "#f1f5f9",
                  padding: 18,
                  borderRadius: 10,
                  margin: "15px 0"
                }}>

                  <h4>Student Answer</h4>

                  <p style={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    lineHeight: 1.8
                  }}>

                    {question.student_answer?.trim()

                      ? question.student_answer

                      : "No answer provided."}

                  </p>

                </div>


                {/* MARKING MEMORANDUM */}

                <div style={{
                  background: "#eff6ff",
                  border: "1px solid #bfdbfe",
                  padding: 18,
                  borderRadius: 10,
                  margin: "15px 0"
                }}>

                  <h4 style={{ color: "#1e40af" }}>

                    📘 Marking Memorandum

                  </h4>

                  {question.correct_answer && (

                    <p style={{
                      whiteSpace: "pre-wrap"
                    }}>

                      <strong>Correct Answer:</strong>

                      {" "}{question.correct_answer}

                    </p>

                  )}

                  {question.marking_guidelines && (

                    <div>

                      <strong>Marking Guidelines</strong>

                      <p style={{
                        whiteSpace: "pre-wrap",
                        lineHeight: 1.8
                      }}>

                        {question.marking_guidelines}

                      </p>

                    </div>

                  )}

                  {!question.correct_answer &&
                    !question.marking_guidelines && (

                    <p>No memorandum available.</p>

                  )}

                </div>


                {/* MANUAL MARKING */}

                {isWritten ? (

                  <div>

                    <div className="form-group">

                      <label>

                        Marks Awarded
                        {" "}(Maximum: {question.maximum_marks})

                      </label>

                      <input
                        type="number"
                        className="form-control"
                        min="0"
                        max={question.maximum_marks}
                        step="1"
                        disabled={
                          busy ||
                          selected.released ||
                          !question.answer_id
                        }
                        value={draft.marks}
                        onChange={event =>

                          updateDraft(

                            question.answer_id,

                            "marks",

                            event.target.value

                          )

                        }
                      />

                    </div>

                    <div className="form-group">

                      <label>Administrator Feedback</label>

                      <textarea
                        className="form-control"
                        rows={5}
                        maxLength={10000}
                        disabled={
                          busy ||
                          selected.released ||
                          !question.answer_id
                        }
                        placeholder="Provide constructive feedback..."
                        value={draft.feedback}
                        onChange={event =>

                          updateDraft(

                            question.answer_id,

                            "feedback",

                            event.target.value

                          )

                        }
                      />

                    </div>

                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 15
                    }}>

                      <button
                        className="btn btn-primary"
                        disabled={
                          busy ||
                          selected.released ||
                          !question.answer_id
                        }
                        onClick={() => saveQuestion(question)}
                      >

                        {busy ? "Please wait..." : "Save Marks"}

                      </button>

                      <span style={{
                        color: changed

                          ? "#b45309"

                          : marked

                            ? "#15803d"

                            : "#64748b"
                      }}>

                        {changed

                          ? "Unsaved changes"

                          : marked

                            ? `✓ Saved: ${question.marks_awarded}/${question.maximum_marks}`

                            : "Awaiting marking"}

                      </span>

                    </div>

                  </div>

                ) : (

                  <div style={{
                    background:

                      question.marks_awarded ===
                        question.maximum_marks

                        ? "#dcfce7"

                        : "#fef2f2",

                    padding: 15,

                    borderRadius: 10
                  }}>

                    <strong>

                      Automatically Marked:

                      {" "}{question.marks_awarded ?? "—"}

                      /{question.maximum_marks}

                    </strong>

                    <p>{question.feedback}</p>

                  </div>

                )}

              </div>

            );

          })

        )}


        {!sheetLoading &&
          questions.length > 0 &&
          !selected.released && (

          <div className="card">

            <h3>Complete Marking</h3>

            <p>

              Save all outstanding marks and feedback
              before releasing the final result.

            </p>

            <button
              className="btn btn-success"
              disabled={busy || !hasUnsavedChanges()}
              onClick={saveAllMarks}
            >

              {busy ? "Saving..." : "Save All Marks"}

            </button>

          </div>

        )}

      </div>

    );

  }


  // ==========================================
  // ADMINISTRATOR SUBMISSION REGISTER
  // ==========================================

  return (

    <div>

      <div className="welcome-banner">

        <h1>Assessment Marking</h1>

        <p>

          Manage student submissions, manual marking,
          academic results and assessment feedback.

        </p>

      </div>


      {error && (

        <div className="card" style={{
          background: "#fee2e2",
          color: "#dc2626"
        }}>

          {error}

        </div>

      )}


      {/* DASHBOARD STATISTICS */}

      <div className="dashboard-grid">

        {[
          [
            "📋",
            "Total Submissions",
            submissions.length,
            "#1e40af"
          ],
          [
            "⏳",
            "Awaiting Marking",
            awaitingMarking,
            "#b45309"
          ],
          [
            "📊",
            "Ready for Release",
            readyForRelease,
            "#2563eb"
          ],
          [
            "✅",
            "Released Results",
            releasedCount,
            "#15803d"
          ]
        ].map(([icon, label, value, colour]) => (

          <div className="stat-card" key={label}>

            <div className="stat-icon">
              {icon}
            </div>

            <h2 style={{ color: colour }}>
              {value}
            </h2>

            <p>{label}</p>

          </div>

        ))}

      </div>


      {/* SEARCH AND FILTER */}

      <div className="card">

        <h3>Student Submission Register</h3>

        <div style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12
        }}>

          <input
            className="form-control"
            placeholder="Search student, module or assessment..."
            value={search}
            onChange={event =>
              setSearch(event.target.value)
            }
            style={{
              flex: "2 1 250px"
            }}
          />

          <select
            className="form-control"
            value={filter}
            onChange={event =>
              setFilter(event.target.value)
            }
            style={{
              flex: "1 1 180px"
            }}
          >

            <option value="all">
              All Submissions
            </option>

            <option value="pending">
              Awaiting Marking
            </option>

            <option value="ready">
              Ready for Release
            </option>

            <option value="released">
              Released Results
            </option>

          </select>

          <button
            className="btn btn-secondary"
            disabled={loading}
            onClick={loadSubmissions}
          >

            Refresh

          </button>

        </div>

      </div>


      {/* SUBMISSION TABLE */}

      <div className="card">

        {loading ? (

          <p>Loading student submissions...</p>

        ) : filteredSubmissions.length === 0 ? (

          <div style={{
            textAlign: "center",
            padding: 40
          }}>

            <h2>📋</h2>

            <h3>No submissions found</h3>

            <p>

              Submitted assessments will appear here
              when students complete their assessments.

            </p>

          </div>

        ) : (

          <div className="table-wrapper">

            <table className="data-table">

              <thead>

                <tr>

                  <th>Student</th>

                  <th>Assessment</th>

                  <th>Submitted</th>

                  <th>Marking Progress</th>

                  <th>Marks</th>

                  <th>Result</th>

                  <th>Status</th>

                  <th>Action</th>

                </tr>

              </thead>

              <tbody>

                {filteredSubmissions.map(item => (

                  <tr key={item.attempt_id}>

                    <td>

                      <strong>

                        {item.first_name} {item.surname}

                      </strong>

                      <div style={{
                        color: "#64748b",
                        fontSize: 12
                      }}>

                        {item.programme}

                      </div>

                    </td>

                    <td>

                      <strong>

                        Module {item.module_number}

                      </strong>

                      <div>{item.assessment_title}</div>

                    </td>

                    <td>

                      {formatDate(item.submitted_at)}

                    </td>

                    <td>

                      {item.marked_questions}

                      /{item.total_questions}

                    </td>

                    <td>

                      {item.marks_obtained}

                      /{item.total_marks}

                    </td>

                    <td>

                      {item.percentage != null ? (

                        <strong style={{
                          color: item.passed

                            ? "#15803d"

                            : "#dc2626"
                        }}>

                          {Number(item.percentage).toFixed(2)}%

                          <br />

                          {item.passed ? "PASS" : "FAIL"}

                        </strong>

                      ) : (

                        "Pending"

                      )}

                    </td>

                    <td>

                      <span style={{
                        color: getStatusColour(item),
                        fontWeight: 600
                      }}>

                        {getStatus(item)}

                      </span>

                    </td>

                    <td>

                      <button
                        className="btn btn-primary"
                        onClick={() =>
                          openMarkingSheet(item)
                        }
                      >

                        {item.released

                          ? "View Result"

                          : item.attempt_status === "marked"

                            ? "Review Result"

                            : "Mark Assessment"}

                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>

  );

}
