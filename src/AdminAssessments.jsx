
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import AssessmentQuestions from "./AssessmentQuestions";
import "./App.css";

const initialForm = {
  module_id: "",
  title: "",
  instructions: "",
  pass_percentage: 80,
  duration_minutes: 45,
  opening_date: "",
  closing_date: "",
};

// CONVERT DATABASE DATE TO SOUTH AFRICAN TIME

function toLocalDate(value) {
  if (!value) return "";

  const date = new Date(value);

  return new Date(
    date.getTime() + 2 * 60 * 60 * 1000
  ).toISOString().slice(0, 16);
}

function formatDate(value) {
  if (!value) return "Not scheduled";

  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Johannesburg",
  }).format(new Date(value));
}

function AdminAssessments() {
  const [modules, setModules] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [form, setForm] = useState(initialForm);

  const [selectedAssessment, setSelectedAssessment] =
    useState(null);

  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const savingRef = useRef(false);
  const formRef = useRef(null);

  // FETCH RECORDS WITH PAGINATION

  async function fetchRecords(
    table,
    columns,
    orderColumn
  ) {
    const records = [];
    const pageSize = 500;
    let offset = 0;

    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .order(orderColumn, { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;

      records.push(...(data || []));

      if (!data || data.length < pageSize) break;

      offset += pageSize;
    }

    return records;
  }

  // LOAD MODULES AND ASSESSMENTS

  async function loadAssessments() {
    setLoading(true);
    setMessage("");

    try {
      const [moduleData, assessmentData] =
        await Promise.all([
          fetchRecords(
            "modules",
            "id, title, module_number, published",
            "module_number"
          ),
          fetchRecords(
            "assessments",
            "*",
            "created_at"
          ),
        ]);

      setModules(moduleData);
      setAssessments(assessmentData.reverse());

    } catch (error) {
      setMessage(
        error.message || "Unable to load assessments."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssessments();
  }, []);

  // UPDATE FORM

  function updateForm(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // RESET FORM

  function resetForm() {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  }

  function openCreateForm() {
    setForm(initialForm);
    setEditingId(null);
    setMessage("");
    setSuccess("");
    setShowForm(true);
  }

  // EDIT ASSESSMENT SETTINGS

  function editAssessment(assessment) {
    if (
      assessment.published ||
      savingRef.current
    ) {
      return;
    }

    setEditingId(assessment.id);

    setForm({
      module_id: assessment.module_id,
      title: assessment.title,
      instructions: assessment.instructions || "",
      pass_percentage: assessment.pass_percentage,
      duration_minutes:
        assessment.duration_minutes || 45,
      opening_date:
        toLocalDate(assessment.opening_date),
      closing_date:
        toLocalDate(assessment.closing_date),
    });

    setMessage("");
    setSuccess("");
    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // CREATE OR UPDATE ASSESSMENT

  async function saveAssessment(event) {
    event.preventDefault();

    if (savingRef.current) return;

    setMessage("");
    setSuccess("");

    const passMark = Number(form.pass_percentage);
    const duration = Number(form.duration_minutes);

    if (!form.module_id || !form.title.trim()) {
      setMessage(
        "Select a module and enter an assessment title."
      );
      return;
    }

    if (
      form.pass_percentage === "" ||
      !Number.isFinite(passMark) ||
      passMark < 0 ||
      passMark > 100
    ) {
      setMessage(
        "Pass mark must be between 0 and 100."
      );
      return;
    }

    if (
      !Number.isInteger(duration) ||
      duration < 1
    ) {
      setMessage(
        "Enter a valid duration in minutes."
      );
      return;
    }

    const openingDate = form.opening_date
      ? new Date(form.opening_date + "+02:00")
      : null;

    const closingDate = form.closing_date
      ? new Date(form.closing_date + "+02:00")
      : null;

    if (
      (openingDate &&
        Number.isNaN(openingDate.getTime())) ||
      (closingDate &&
        Number.isNaN(closingDate.getTime()))
    ) {
      setMessage("Invalid assessment date.");
      return;
    }

    if (
      openingDate &&
      closingDate &&
      closingDate <= openingDate
    ) {
      setMessage(
        "Closing date must be after the opening date."
      );
      return;
    }

    const opening = openingDate
      ? openingDate.toISOString()
      : null;

    const closing = closingDate
      ? closingDate.toISOString()
      : null;

    savingRef.current = true;
    setSaving(true);

    try {

      if (editingId) {

        // UPDATE EXISTING ASSESSMENT

        const { error } = await supabase.rpc(
          "update_assessment_settings",
          {
            p_assessment_id: editingId,
            p_title: form.title.trim(),
            p_instructions:
              form.instructions.trim(),
            p_pass_percentage: passMark,
            p_duration_minutes: duration,
            p_opening_date: opening,
            p_closing_date: closing,
          }
        );

        if (error) throw error;

        resetForm();

        setSuccess(
          "Assessment settings updated successfully."
        );

        await loadAssessments();

      } else {

        // CREATE NEW DRAFT ASSESSMENT

        const { data, error } = await supabase
          .from("assessments")
          .insert({
            module_id: form.module_id,
            title: form.title.trim(),
            instructions:
              form.instructions.trim(),
            pass_percentage: passMark,
            duration_minutes: duration,
            opening_date: opening,
            closing_date: closing,
            published: false,
          })
          .select()
          .single();

        if (error) throw error;

        setAssessments((previous) => [
          data,
          ...previous,
        ]);

        resetForm();

        setSelectedAssessment(data);

        window.scrollTo({
          top: 0,
          behavior: "instant",
        });
      }

    } catch (error) {
      setMessage(
        error.message || "Unable to save assessment."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // PUBLISH ASSESSMENT

  async function publishAssessment(assessment) {
    if (
      savingRef.current ||
      assessment.published
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Publish "${assessment.title}"?\n\n` +
      "Questions, memorandums and assessment " +
      "settings will be locked after publishing.\n\n" +
      "Make sure everything is correct before continuing."
    );

    if (!confirmed) return;

    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setSuccess("");

    try {
      const { error } = await supabase.rpc(
        "publish_assessment",
        {
          p_assessment_id: assessment.id,
        }
      );

      if (error) throw error;

      setAssessments((previous) =>
        previous.map((item) =>
          item.id === assessment.id
            ? { ...item, published: true }
            : item
        )
      );

      if (editingId === assessment.id) {
        resetForm();
      }

      setSuccess(
        "Assessment published successfully."
      );

      await loadAssessments();

    } catch (error) {
      setMessage(
        error.message ||
        "Unable to publish assessment."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  }

  // OPEN QUESTION BUILDER

  function openQuestions(assessment) {
    setSelectedAssessment(assessment);
    setMessage("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  }

  function backToAssessments() {
    setSelectedAssessment(null);
    loadAssessments();

    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  }

  // GET MODULE NAME

  function getModuleName(moduleId) {
    const module = modules.find(
      (item) => item.id === moduleId
    );

    return module?.title || "Unknown Module";
  }

  // ASSESSMENT AVAILABILITY

  function getAvailability(assessment) {
    if (!assessment.published) {
      return {
        label: "Draft",
        background: "#fef3c7",
        colour: "#92400e",
      };
    }

    const now = Date.now();

    if (
      assessment.closing_date &&
      new Date(assessment.closing_date).getTime()
        <= now
    ) {
      return {
        label: "Closed",
        background: "#fee2e2",
        colour: "#991b1b",
      };
    }

    if (
      assessment.opening_date &&
      new Date(assessment.opening_date).getTime()
        > now
    ) {
      return {
        label: "Scheduled",
        background: "#dbeafe",
        colour: "#1e40af",
      };
    }

    return {
      label: "Published",
      background: "#dcfce7",
      colour: "#166534",
    };
  }

  // SEARCH AND FILTER

  const filteredAssessments = assessments.filter(
    (assessment) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        assessment.title
          .toLowerCase()
          .includes(query) ||
        getModuleName(assessment.module_id)
          .toLowerCase()
          .includes(query);

      const availability =
        getAvailability(assessment).label;

      const matchesFilter =
        filter === "all" ||
        (filter === "draft" &&
          !assessment.published) ||
        (filter === "published" &&
          assessment.published) ||
        (filter === "scheduled" &&
          availability === "Scheduled") ||
        (filter === "closed" &&
          availability === "Closed");

      return matchesSearch && matchesFilter;
    }
  );

  // STATISTICS

  const publishedCount = assessments.filter(
    (assessment) => assessment.published
  ).length;

  const scheduledCount = assessments.filter(
    (assessment) =>
      getAvailability(assessment).label ===
      "Scheduled"
  ).length;

  const closedCount = assessments.filter(
    (assessment) =>
      getAvailability(assessment).label ===
      "Closed"
  ).length;

  const statistics = [
    {
      icon: "📝",
      label: "Total Assessments",
      value: assessments.length,
      colour: "#1e40af",
    },
    {
      icon: "📋",
      label: "Draft Assessments",
      value: assessments.length - publishedCount,
      colour: "#d97706",
    },
    {
      icon: "✅",
      label: "Published Assessments",
      value: publishedCount,
      colour: "#15803d",
    },
    {
      icon: "📅",
      label: "Scheduled",
      value: scheduledCount,
      colour: "#7c3aed",
    },
    {
      icon: "🔒",
      label: "Closed",
      value: closedCount,
      colour: "#dc2626",
    },
  ];

  // DISPLAY QUESTION BUILDER

  if (selectedAssessment) {
    return (
      <AssessmentQuestions
        key={selectedAssessment.id}
        assessment={selectedAssessment}
        onBack={backToAssessments}
      />
    );
  }

  return (
    <div>

      {/* PAGE HEADER */}

      <section className="welcome-banner">

        <div className="welcome-label">
          SMARTLEARN | NEMISA ADMINISTRATION
        </div>

        <h1>Assessment Management</h1>

        <p>
          Create, edit, schedule and publish
          student assessments.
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

      {/* CREATE ASSESSMENT BUTTON */}

      <button
        className="btn btn-primary"
        disabled={saving || loading}
        style={{ marginBottom: "24px" }}
        onClick={() => {
          if (showForm) {
            resetForm();
          } else {
            openCreateForm();
          }
        }}
      >
        {showForm
          ? "Close Form"
          : "+ Create New Assessment"}
      </button>

      {/* CREATE OR EDIT FORM */}

      {showForm && (
        <section
          ref={formRef}
          className="card"
          style={{
            marginBottom: "24px",
            borderTop: editingId
              ? "5px solid #d97706"
              : "5px solid #2563eb",
          }}
        >

          <h2>
            {editingId
              ? "✏️ Edit Assessment Settings"
              : "➕ Create New Assessment"}
          </h2>

          {editingId && (
            <p style={{ color: "#b45309" }}>
              You are editing a draft assessment.
            </p>
          )}

          <form onSubmit={saveAssessment}>

            <fieldset
              disabled={saving || loading}
              style={{
                border: "none",
                padding: 0,
                margin: 0,
                minWidth: 0,
              }}
            >

              {/* MODULE */}

              <div className="form-group">

                <label htmlFor="assessment-module">
                  Learning Module
                </label>

                <select
                  id="assessment-module"
                  className="form-control"
                  name="module_id"
                  value={form.module_id}
                  onChange={updateForm}
                  disabled={Boolean(editingId)}
                  required
                >

                  <option value="">
                    Select a module
                  </option>

                  {modules.map((module) => (
                    <option
                      key={module.id}
                      value={module.id}
                    >
                      Module {module.module_number}
                      {" - "}
                      {module.title}
                      {!module.published
                        ? " (Draft)"
                        : ""}
                    </option>
                  ))}

                </select>

                {editingId && (
                  <small style={{ color: "#64748b" }}>
                    The linked module cannot be changed.
                  </small>
                )}

              </div>

              {/* ASSESSMENT TITLE */}

              <div className="form-group">

                <label htmlFor="assessment-title">
                  Assessment Title
                </label>

                <input
                  id="assessment-title"
                  className="form-control"
                  name="title"
                  value={form.title}
                  onChange={updateForm}
                  placeholder="Enter assessment title"
                  required
                />

              </div>

              {/* INSTRUCTIONS */}

              <div className="form-group">

                <label htmlFor="assessment-instructions">
                  Assessment Instructions
                </label>

                <textarea
                  id="assessment-instructions"
                  className="form-control"
                  name="instructions"
                  value={form.instructions}
                  onChange={updateForm}
                  rows={6}
                  placeholder="Enter student instructions"
                />

              </div>

              <div className="dashboard-grid">

                {/* PASS MARK */}

                <div className="form-group">

                  <label htmlFor="assessment-pass">
                    Pass Mark (%)
                  </label>

                  <input
                    id="assessment-pass"
                    className="form-control"
                    type="number"
                    name="pass_percentage"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.pass_percentage}
                    onChange={updateForm}
                    required
                  />

                </div>

                {/* DURATION */}

                <div className="form-group">

                  <label htmlFor="assessment-duration">
                    Duration (Minutes)
                  </label>

                  <input
                    id="assessment-duration"
                    className="form-control"
                    type="number"
                    name="duration_minutes"
                    min="1"
                    step="1"
                    value={form.duration_minutes}
                    onChange={updateForm}
                    required
                  />

                </div>

                {/* OPENING DATE */}

                <div className="form-group">

                  <label htmlFor="assessment-opening">
                    Opening Date (SAST)
                  </label>

                  <input
                    id="assessment-opening"
                    className="form-control"
                    type="datetime-local"
                    name="opening_date"
                    value={form.opening_date}
                    onChange={updateForm}
                  />

                </div>

                {/* CLOSING DATE */}

                <div className="form-group">

                  <label htmlFor="assessment-closing">
                    Closing Date (SAST)
                  </label>

                  <input
                    id="assessment-closing"
                    className="form-control"
                    type="datetime-local"
                    name="closing_date"
                    value={form.closing_date}
                    onChange={updateForm}
                  />

                </div>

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
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "💾 Save Changes"
                    : "Save and Add Questions"}
                </button>

                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={resetForm}
                >
                  Cancel
                </button>

              </div>

            </fieldset>

          </form>

        </section>
      )}

      {/* SEARCH AND FILTERS */}

      <section
        className="card"
        style={{ marginBottom: "24px" }}
      >

        <h2>Manage Assessments</h2>

        <div className="dashboard-grid">

          <div className="form-group">

            <label htmlFor="assessment-search">
              Search Assessments
            </label>

            <input
              id="assessment-search"
              className="form-control"
              placeholder="Search by title or module"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

          </div>

          <div className="form-group">

            <label htmlFor="assessment-filter">
              Assessment Status
            </label>

            <select
              id="assessment-filter"
              className="form-control"
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value)
              }
            >

              <option value="all">
                All Assessments
              </option>

              <option value="draft">
                Draft Assessments
              </option>

              <option value="published">
                Published Assessments
              </option>

              <option value="scheduled">
                Scheduled Assessments
              </option>

              <option value="closed">
                Closed Assessments
              </option>

            </select>

          </div>

        </div>

        <button
          className="btn btn-secondary"
          disabled={loading || saving}
          onClick={loadAssessments}
        >
          Refresh Assessments
        </button>

      </section>

      {/* ASSESSMENT CARDS */}

      {loading ? (
        <div className="card">
          Loading assessments...
        </div>
      ) : (
        <section className="module-grid">

          {filteredAssessments.length === 0 && (
            <div className="card">
              No matching assessments found.
            </div>
          )}

          {filteredAssessments.map((assessment) => {

            const status =
              getAvailability(assessment);

            return (
              <article
                key={assessment.id}
                className="module-card"
              >

                {/* CARD HEADER */}

                <div className="module-header">

                  <div style={{ fontSize: "30px" }}>
                    📝
                  </div>

                  <small>
                    {getModuleName(
                      assessment.module_id
                    )}
                  </small>

                  <h3>{assessment.title}</h3>

                </div>

                {/* CARD CONTENT */}

                <div className="module-body">

                  <span
                    style={{
                      display: "inline-block",
                      padding: "6px 12px",
                      borderRadius: "20px",
                      fontWeight: "600",
                      fontSize: "13px",
                      background: status.background,
                      color: status.colour,
                    }}
                  >
                    {status.label}
                  </span>

                  <p>
                    <strong>Pass Mark:</strong>{" "}
                    {assessment.pass_percentage}%
                  </p>

                  <p>
                    <strong>Duration:</strong>{" "}
                    {assessment.duration_minutes
                      ? `${assessment.duration_minutes} minutes`
                      : "Unlimited"}
                  </p>

                  <p>
                    <strong>Opens:</strong>{" "}
                    {formatDate(
                      assessment.opening_date
                    )}
                  </p>

                  <p>
                    <strong>Closes:</strong>{" "}
                    {formatDate(
                      assessment.closing_date
                    )}
                  </p>

                  <p
                    style={{
                      color: "#64748b",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {assessment.instructions ||
                      "No instructions provided."}
                  </p>

                  {/* ASSESSMENT ACTIONS */}

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                      marginTop: "20px",
                    }}
                  >

                    <button
                      className="btn btn-primary"
                      disabled={saving}
                      onClick={() =>
                        openQuestions(assessment)
                      }
                    >
                      {assessment.published
                        ? "📖 View Questions"
                        : "📝 Manage Questions"}
                    </button>

                    {!assessment.published && (
                      <>

                        <button
                          className="btn btn-secondary"
                          disabled={saving}
                          onClick={() =>
                            editAssessment(assessment)
                          }
                        >
                          ✏️ Edit Settings
                        </button>

                        <button
                          className="btn btn-success"
                          disabled={saving || showForm}
                          onClick={() =>
                            publishAssessment(assessment)
                          }
                        >
                          🚀 Publish Assessment
                        </button>

                      </>
                    )}

                    {assessment.published && (
                      <div
                        style={{
                          background: "#f1f5f9",
                          padding: "12px",
                          borderRadius: "8px",
                          color: "#64748b",
                          fontSize: "13px",
                          textAlign: "center",
                        }}
                      >
                        🔒 Assessment settings locked
                      </div>
                    )}

                  </div>

                </div>

              </article>
            );
          })}

        </section>
      )}

    </div>
  );
}

export default AdminAssessments;
