
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

const initialForm = {
  question_text: "",
  question_type: "multiple_choice",
  options: ["", "", "", ""],
  correct_option: "",
  true_false_answer: "True",
  marks: 1,
  marking_guidelines: "",
};

function AssessmentQuestions({ assessment, onBack }) {
  const [questions, setQuestions] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [showMemo, setShowMemo] = useState(false);

  const savingRef = useRef(false);
  const formRef = useRef(null);

  // LOAD QUESTIONS

  async function loadQuestions() {
    setLoading(true);
    setMessage("");

    try {
      const records = [];
      const pageSize = 500;
      let offset = 0;

      while (true) {
        const { data, error } = await supabase
          .from("assessment_questions")
          .select(`
            id,
            question_text,
            question_type,
            options,
            marks,
            question_number,
            assessment_answer_keys (
              correct_answer,
              marking_guidelines
            )
          `)
          .eq("assessment_id", assessment.id)
          .order("question_number", {
            ascending: true,
          })
          .range(offset, offset + pageSize - 1);

        if (error) throw error;

        records.push(...(data || []));

        if (!data || data.length < pageSize) break;

        offset += pageSize;
      }

      setQuestions(records);

    } catch (error) {
      setMessage(
        error.message || "Unable to load questions."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQuestions();
  }, [assessment.id]);

  // GET MEMORANDUM

  function getMemo(question) {
    const memo = question.assessment_answer_keys;

    return Array.isArray(memo)
      ? memo[0]
      : memo;
  }

  // UPDATE FORM

  function updateForm(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function changeQuestionType(event) {
    setForm((previous) => ({
      ...previous,
      question_type: event.target.value,
      correct_option: "",
      true_false_answer: "True",
      marking_guidelines: "",
    }));
  }

  function updateOption(index, value) {
    setForm((previous) => ({
      ...previous,
      options: previous.options.map(
        (option, position) =>
          position === index ? value : option
      ),
    }));
  }

  // RESET FORM

  function resetForm() {
    setForm(initialForm);
    setEditingId(null);
  }

  function cancelEditing() {
    resetForm();
    setMessage("");
    setSuccess("");
  }

  // EDIT EXISTING QUESTION

  function editQuestion(question) {
    if (
      assessment.published ||
      savingRef.current
    ) {
      return;
    }

    const memo = getMemo(question);

    const options = Array.from(
      { length: 4 },
      (_, index) => question.options?.[index] || ""
    );

    const correctIndex = options.findIndex(
      (option) => option === memo?.correct_answer
    );

    setEditingId(question.id);

    setForm({
      question_text: question.question_text,
      question_type: question.question_type,
      options,
      correct_option:
        correctIndex >= 0
          ? String(correctIndex)
          : "",
      true_false_answer:
        memo?.correct_answer === "False"
          ? "False"
          : "True",
      marks: question.marks,
      marking_guidelines:
        memo?.marking_guidelines || "",
    });

    setMessage("");
    setSuccess("");

    formRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  // ADD OR UPDATE QUESTION

  async function saveQuestion(event) {
    event.preventDefault();

    if (
      savingRef.current ||
      assessment.published
    ) {
      return;
    }

    setMessage("");
    setSuccess("");

    const marks = Number(form.marks);

    if (!form.question_text.trim()) {
      setMessage("Enter the question text.");
      return;
    }

    if (!Number.isInteger(marks) || marks < 1) {
      setMessage(
        "Marks must be a positive whole number."
      );
      return;
    }

    let options = null;
    let correctAnswer = null;
    let guidelines = null;

    // MULTIPLE CHOICE VALIDATION

    if (form.question_type === "multiple_choice") {
      options = form.options.map(
        (option) => option.trim()
      );

      if (options.some((option) => !option)) {
        setMessage("Enter all four answer options.");
        return;
      }

      const uniqueOptions = new Set(
        options.map((option) =>
          option.toLowerCase()
        )
      );

      if (uniqueOptions.size !== 4) {
        setMessage(
          "All answer options must be different."
        );
        return;
      }

      if (
        !["0", "1", "2", "3"].includes(
          form.correct_option
        )
      ) {
        setMessage("Select the correct answer.");
        return;
      }

      correctAnswer =
        options[Number(form.correct_option)];
    }

    // TRUE OR FALSE

    if (form.question_type === "true_false") {
      options = ["True", "False"];
      correctAnswer = form.true_false_answer;
    }

    // WRITTEN QUESTION

    if (form.question_type === "written") {
      guidelines = form.marking_guidelines.trim();

      if (!guidelines) {
        setMessage("Enter the marking guidelines.");
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);

    try {
      const parameters = {
        p_question_text: form.question_text.trim(),
        p_question_type: form.question_type,
        p_options: options,
        p_marks: marks,
        p_correct_answer: correctAnswer,
        p_marking_guidelines: guidelines,
      };

      if (editingId) {

        // UPDATE EXISTING QUESTION

        const { error } = await supabase.rpc(
          "update_assessment_question",
          {
            p_question_id: editingId,
            ...parameters,
          }
        );

        if (error) throw error;

        setSuccess(
          "Question successfully updated."
        );

      } else {

        // ADD NEW QUESTION

        const { error } = await supabase.rpc(
          "add_assessment_question",
          {
            p_assessment_id: assessment.id,
            ...parameters,
          }
        );

        if (error) throw error;

        setSuccess(
          "Question successfully added."
        );
      }

      resetForm();
      await loadQuestions();

    } catch (error) {
      setMessage(
        error.message || "Unable to save question."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // DELETE QUESTION

  async function deleteQuestion(question) {
    if (
      savingRef.current ||
      assessment.published
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete Question ${
        question.question_number
      }?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setSuccess("");

    try {
      const { error } = await supabase.rpc(
        "delete_assessment_question",
        {
          p_question_id: question.id,
        }
      );

      if (error) throw error;

      if (editingId === question.id) {
        resetForm();
      }

      setSuccess(
        "Question deleted successfully. " +
        "Remaining questions have been renumbered."
      );

      await loadQuestions();

    } catch (error) {
      setMessage(
        error.message || "Unable to delete question."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // QUESTION TYPE LABELS

  function getQuestionType(type) {
    const labels = {
      multiple_choice: "Multiple Choice",
      true_false: "True or False",
      written: "Written Question",
    };

    return labels[type] || type;
  }

  // CALCULATE STATISTICS

  const totalMarks = questions.reduce(
    (sum, question) =>
      sum + Number(question.marks),
    0
  );

  const objectiveQuestions = questions.filter(
    (question) =>
      question.question_type !== "written"
  ).length;

  const writtenQuestions = questions.filter(
    (question) =>
      question.question_type === "written"
  ).length;

  const statistics = [
    {
      icon: "📝",
      label: "Total Questions",
      value: questions.length,
      colour: "#1e40af",
    },
    {
      icon: "🎯",
      label: "Total Marks",
      value: totalMarks,
      colour: "#15803d",
    },
    {
      icon: "⚡",
      label: "Objective Questions",
      value: objectiveQuestions,
      colour: "#7c3aed",
    },
    {
      icon: "✍️",
      label: "Written Questions",
      value: writtenQuestions,
      colour: "#d97706",
    },
  ];

  return (
    <div>

      {/* BACK BUTTON */}

      <button
        className="btn btn-secondary"
        disabled={saving}
        style={{ marginBottom: "20px" }}
        onClick={onBack}
      >
        ← Back to Assessments
      </button>

      {/* PAGE HEADER */}

      <section className="welcome-banner">

        <div className="welcome-label">
          SMARTLEARN | QUESTION BUILDER
        </div>

        <h1>{assessment.title}</h1>

        <p>
          Create, edit and manage assessment
          questions and marking memorandums.
        </p>

        <p>
          Pass Mark: {assessment.pass_percentage}%
          {" | "}
          Duration:{" "}
          {assessment.duration_minutes
            ? `${assessment.duration_minutes} minutes`
            : "Unlimited"}
        </p>

        <p>
          Status:{" "}
          {assessment.published
            ? "Published"
            : "Draft"}
        </p>

      </section>

      {/* ERROR MESSAGE */}

      {message && (
        <div
          className="card"
          role="alert"
          style={{
            color: "#dc2626",
            marginBottom: "20px",
            borderLeft: "5px solid #dc2626",
          }}
        >
          {message}
        </div>
      )}

      {/* SUCCESS MESSAGE */}

      {success && (
        <div
          className="card"
          role="status"
          style={{
            color: "#15803d",
            marginBottom: "20px",
            borderLeft: "5px solid #15803d",
          }}
        >
          {success}
        </div>
      )}

      {/* STATISTICS */}

      {!loading && (
        <section className="dashboard-grid">

          {statistics.map((stat) => (
            <article
              key={stat.label}
              className="stat-card"
            >
              <div className="stat-icon">
                {stat.icon}
              </div>

              <h2 style={{ color: stat.colour }}>
                {stat.value}
              </h2>

              <p>{stat.label}</p>
            </article>
          ))}

        </section>
      )}

      {/* QUESTION FORM */}

      {!assessment.published ? (
        <section
          ref={formRef}
          className="card"
          style={{
            marginBottom: "24px",
            scrollMarginTop: "90px",
            borderTop: editingId
              ? "5px solid #d97706"
              : "5px solid #2563eb",
          }}
        >

          <h2>
            {editingId
              ? "✏️ Edit Question"
              : "➕ Add New Question"}
          </h2>

          {editingId && (
            <p style={{ color: "#b45309" }}>
              You are editing an existing question.
              Save your changes when finished.
            </p>
          )}

          <form onSubmit={saveQuestion}>

            <fieldset
              disabled={saving || loading}
              style={{
                border: "none",
                padding: 0,
                margin: 0,
                minWidth: 0,
              }}
            >

              {/* QUESTION TYPE */}

              <div className="form-group">

                <label htmlFor="question-type">
                  Question Type
                </label>

                <select
                  id="question-type"
                  className="form-control"
                  name="question_type"
                  value={form.question_type}
                  onChange={changeQuestionType}
                >
                  <option value="multiple_choice">
                    Multiple Choice
                  </option>

                  <option value="true_false">
                    True or False
                  </option>

                  <option value="written">
                    Written Question
                  </option>

                </select>

              </div>

              {/* QUESTION TEXT */}

              <div className="form-group">

                <label htmlFor="question-text">
                  Question
                </label>

                <textarea
                  id="question-text"
                  className="form-control"
                  name="question_text"
                  value={form.question_text}
                  onChange={updateForm}
                  rows={5}
                  placeholder="Enter assessment question"
                  required
                />

              </div>

              {/* MULTIPLE CHOICE */}

              {form.question_type ===
                "multiple_choice" && (
                <div>

                  <h3>Answer Options</h3>

                  <p style={{ color: "#64748b" }}>
                    Enter four options and select
                    the correct answer.
                  </p>

                  {form.options.map(
                    (option, index) => (
                      <div
                        key={index}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          marginBottom: "15px",
                          padding: "12px",
                          border: "1px solid #e2e8f0",
                          borderRadius: "10px",
                          background:
                            form.correct_option ===
                            String(index)
                              ? "#dcfce7"
                              : "#f8fafc",
                        }}
                      >

                        <input
                          type="radio"
                          name="correct_option"
                          aria-label={
                            `Correct option ${
                              String.fromCharCode(
                                65 + index
                              )
                            }`
                          }
                          value={String(index)}
                          checked={
                            form.correct_option ===
                            String(index)
                          }
                          onChange={updateForm}
                          required
                        />

                        <strong>
                          {String.fromCharCode(
                            65 + index
                          )}.
                        </strong>

                        <input
                          className="form-control"
                          aria-label={
                            `Option ${
                              String.fromCharCode(
                                65 + index
                              )
                            }`
                          }
                          value={option}
                          onChange={(event) =>
                            updateOption(
                              index,
                              event.target.value
                            )
                          }
                          placeholder={
                            `Option ${
                              String.fromCharCode(
                                65 + index
                              )
                            }`
                          }
                          style={{
                            flex: 1,
                            minWidth: 0,
                          }}
                          required
                        />

                      </div>
                    )
                  )}

                </div>
              )}

              {/* TRUE OR FALSE */}

              {form.question_type ===
                "true_false" && (
                <div className="form-group">

                  <h3>Correct Answer</h3>

                  {["True", "False"].map(
                    (answer) => (
                      <label
                        key={answer}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          padding: "15px",
                          marginBottom: "10px",
                          border: "1px solid #e2e8f0",
                          borderRadius: "10px",
                          background:
                            form.true_false_answer ===
                            answer
                              ? "#dcfce7"
                              : "#f8fafc",
                        }}
                      >

                        <input
                          type="radio"
                          name="true_false_answer"
                          value={answer}
                          checked={
                            form.true_false_answer ===
                            answer
                          }
                          onChange={updateForm}
                        />

                        {answer}

                      </label>
                    )
                  )}

                </div>
              )}

              {/* WRITTEN QUESTION */}

              {form.question_type === "written" && (
                <div className="form-group">

                  <label htmlFor="marking-guidelines">
                    Marking Guidelines / Memorandum
                  </label>

                  <textarea
                    id="marking-guidelines"
                    className="form-control"
                    name="marking_guidelines"
                    value={form.marking_guidelines}
                    onChange={updateForm}
                    rows={7}
                    placeholder="Enter expected answers and mark allocation"
                    required
                  />

                  <small style={{ color: "#64748b" }}>
                    Intended for authorised administrators.
                  </small>

                </div>
              )}

              {/* QUESTION MARKS */}

              <div className="form-group">

                <label htmlFor="question-marks">
                  Question Marks
                </label>

                <input
                  id="question-marks"
                  className="form-control"
                  type="number"
                  name="marks"
                  min="1"
                  step="1"
                  value={form.marks}
                  onChange={updateForm}
                  required
                />

              </div>

              {/* FORM BUTTONS */}

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >

                <button
                  className="btn btn-success"
                  type="submit"
                  disabled={saving || loading}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "💾 Save Changes"
                    : "➕ Add Question"}
                </button>

                {editingId && (
                  <button
                    className="btn btn-secondary"
                    type="button"
                    onClick={cancelEditing}
                  >
                    Cancel Editing
                  </button>
                )}

              </div>

            </fieldset>

          </form>

        </section>
      ) : (
        <section className="card">
          🔒 This assessment is published.
          Question modifications are disabled.
        </section>
      )}

      {/* QUESTION LIST */}

      <section className="card">

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >

          <h2>Assessment Questions</h2>

          <div
            style={{
              display: "flex",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >

            <button
              className="btn btn-secondary"
              disabled={saving || loading}
              onClick={loadQuestions}
            >
              Refresh
            </button>

            <button
              className="btn btn-secondary"
              onClick={() =>
                setShowMemo(!showMemo)
              }
            >
              {showMemo
                ? "Hide Memorandum"
                : "Show Memorandum"}
            </button>

          </div>

        </div>

        <p>
          Total Marks: <strong>{totalMarks}</strong>
        </p>

        {loading ? (
          <p>Loading questions...</p>
        ) : questions.length === 0 ? (
          <p>No questions available.</p>
        ) : (
          questions.map((question) => {

            const memo = getMemo(question);

            return (
              <article
                key={question.id}
                style={{
                  border:
                    editingId === question.id
                      ? "2px solid #d97706"
                      : "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "20px",
                  marginBottom: "18px",
                }}
              >

                {/* QUESTION HEADER */}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >

                  <strong style={{ color: "#1e40af" }}>
                    Question {question.question_number}
                  </strong>

                  <strong>
                    [{question.marks} Marks]
                  </strong>

                </div>

                <small style={{ color: "#64748b" }}>
                  {getQuestionType(
                    question.question_type
                  )}
                </small>

                {editingId === question.id && (
                  <p style={{ color: "#d97706" }}>
                    Currently Editing
                  </p>
                )}

                <p
                  style={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    fontWeight: "500",
                  }}
                >
                  {question.question_text}
                </p>

                {/* ANSWER OPTIONS */}

                {Array.isArray(question.options) &&
                  question.options.map(
                    (option, index) => {

                      const isCorrect =
                        showMemo &&
                        memo?.correct_answer === option;

                      return (
                        <div
                          key={index}
                          style={{
                            padding: "12px",
                            marginBottom: "8px",
                            borderRadius: "8px",
                            background: isCorrect
                              ? "#dcfce7"
                              : "#f1f5f9",
                            color: isCorrect
                              ? "#166534"
                              : "#1e293b",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {String.fromCharCode(
                            65 + index
                          )}. {option}

                          {isCorrect && " ✓"}

                        </div>
                      );
                    }
                  )}

                {/* WRITTEN MEMORANDUM */}

                {showMemo &&
                  question.question_type ===
                    "written" && (
                    <div
                      style={{
                        background: "#dcfce7",
                        color: "#166534",
                        padding: "15px",
                        borderRadius: "8px",
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}
                    >

                      <strong>
                        Marking Memorandum
                      </strong>

                      <p>
                        {memo?.marking_guidelines ||
                          "No memorandum available."}
                      </p>

                    </div>
                  )}

                {showMemo && !memo && (
                  <p style={{ color: "#dc2626" }}>
                    Warning: Answer key is missing.
                  </p>
                )}

                {/* EDIT AND DELETE BUTTONS */}

                {!assessment.published && (
                  <div
                    style={{
                      display: "flex",
                      gap: "12px",
                      flexWrap: "wrap",
                      marginTop: "20px",
                      paddingTop: "15px",
                      borderTop: "1px solid #e2e8f0",
                    }}
                  >

                    <button
                      className="btn btn-primary"
                      disabled={saving || loading}
                      onClick={() =>
                        editQuestion(question)
                      }
                    >
                      ✏️ Edit Question
                    </button>

                    <button
                      className="btn btn-danger"
                      disabled={saving || loading}
                      onClick={() =>
                        deleteQuestion(question)
                      }
                    >
                      🗑️ Delete Question
                    </button>

                  </div>
                )}

              </article>
            );
          })
        )}

        {/* TOTAL MARKS */}

        <div
          style={{
            background: "#0f172a",
            color: "white",
            padding: "20px",
            borderRadius: "10px",
            textAlign: "right",
          }}
        >
          <h3>TOTAL: {totalMarks} MARKS</h3>
        </div>

      </section>

    </div>
  );
}

export default AssessmentQuestions;
