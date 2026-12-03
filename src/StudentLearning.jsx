
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

function getModuleTheme(title = "") {
  const name = title.toLowerCase();

  if (name.includes("excel"))
    return { className: "excel", icon: "📊" };

  if (name.includes("word"))
    return { className: "word", icon: "📄" };

  if (name.includes("powerpoint"))
    return { className: "powerpoint", icon: "📽️" };

  if (name.includes("html"))
    return { className: "html", icon: "💻" };

  return { className: "auditing", icon: "📚" };
}

function getMaterialIcon(type) {
  const icons = {
    lesson: "📖",
    pdf: "📄",
    video: "🎬",
    link: "🔗",
  };

  return icons[type] || "📚";
}

function getSafeURL(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function StudentLearning({ user }) {
  const [programme, setProgramme] = useState(null);
  const [modules, setModules] = useState([]);
  const [materials, setMaterials] = useState([]);

  const [selectedModule, setSelectedModule] =
    useState(null);

  const [selectedIndex, setSelectedIndex] =
    useState(null);

  const [completedIds, setCompletedIds] =
    useState(new Set());

  const [monthlyCompleted, setMonthlyCompleted] =
    useState(null);

  const [loading, setLoading] = useState(true);

  const [materialLoading, setMaterialLoading] =
    useState(false);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  const requestId = useRef(0);
  const contentRef = useRef(null);
  const savingRef = useRef(false);

  // LOAD COMPLETED LESSONS

  async function fetchCompletedLessons(studentId) {
    const ids = new Set();
    const pageSize = 500;
    let offset = 0;

    while (true) {
      const { data, error } = await supabase
        .from("lesson_completions")
        .select("material_id")
        .eq("student_id", studentId)
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;

      for (const record of data || []) {
        ids.add(record.material_id);
      }

      if (!data || data.length < pageSize) break;

      offset += pageSize;
    }

    return ids;
  }

  // LOAD MONTHLY PROGRESS

  async function fetchMonthlyProgress() {
    const { data, error } = await supabase.rpc(
      "get_monthly_lesson_progress"
    );

    if (error) throw error;

    return Number(data);
  }

  // LOAD PROGRAMME AND MODULES

  useEffect(() => {
    let active = true;

    async function loadLearning() {
      setLoading(true);
      setMessage("");
      setSuccess("");
      setProgramme(null);
      setModules([]);
      setMaterials([]);
      setSelectedModule(null);
      setSelectedIndex(null);
      setCompletedIds(new Set());
      setMonthlyCompleted(null);

      try {
        const { data: student, error: studentError } =
          await supabase
            .from("students")
            .select("programme, approval_status")
            .eq("id", user.id)
            .single();

        if (studentError) throw studentError;

        if (student.approval_status !== "approved") {
          throw new Error("Your account is not approved.");
        }

        const { data: programmeData, error: programmeError } =
          await supabase
            .from("programmes")
            .select("*")
            .eq("name", student.programme)
            .eq("active", true)
            .single();

        if (programmeError) throw programmeError;

        const { data: moduleData, error: moduleError } =
          await supabase
            .from("modules")
            .select("*")
            .eq("programme_id", programmeData.id)
            .eq("published", true)
            .order("module_number", {
              ascending: true,
            });

        if (moduleError) throw moduleError;

        const [completed, monthly] = await Promise.all([
          fetchCompletedLessons(user.id),
          fetchMonthlyProgress(),
        ]);

        if (!active) return;

        setProgramme(programmeData);
        setModules(moduleData || []);
        setCompletedIds(completed);
        setMonthlyCompleted(monthly);

      } catch (error) {
        if (active) setMessage(error.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    if (user?.id) {
      loadLearning();
    } else {
      setLoading(false);
      setMessage("Please log in again.");
    }

    return () => {
      active = false;
      requestId.current += 1;
    };
  }, [user?.id]);

  // OPEN MODULE

  async function openModule(module) {
    const currentRequest = ++requestId.current;

    setSelectedModule(module);
    setSelectedIndex(null);
    setMaterials([]);
    setMaterialLoading(true);
    setMessage("");
    setSuccess("");

    try {
      const { data, error } = await supabase
        .from("learning_materials")
        .select("*")
        .eq("module_id", module.id)
        .eq("published", true)
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true });

      if (error) throw error;

      if (currentRequest !== requestId.current) return;

      setMaterials(data || []);

    } catch (error) {
      if (currentRequest === requestId.current) {
        setMessage(error.message);
      }
    } finally {
      if (currentRequest === requestId.current) {
        setMaterialLoading(false);
      }
    }
  }

  // BACK TO MODULES

  function backToModules() {
    if (savingRef.current) return;

    requestId.current += 1;

    setSelectedModule(null);
    setSelectedIndex(null);
    setMaterials([]);
    setMaterialLoading(false);
    setMessage("");
    setSuccess("");
  }

  // OPEN LESSON

  function openLesson(index) {
    if (savingRef.current) return;

    if (index < 0 || index >= materials.length) {
      return;
    }

    setSelectedIndex(index);
    setMessage("");
    setSuccess("");
  }

  function backToContent() {
    if (savingRef.current) return;

    setSelectedIndex(null);
    setMessage("");
    setSuccess("");
  }

  useEffect(() => {
    if (selectedIndex !== null) {
      contentRef.current?.scrollIntoView({
        block: "start",
      });
    }
  }, [selectedIndex]);

  const selectedMaterial =
    selectedIndex !== null
      ? materials[selectedIndex]
      : null;

  // MARK LESSON AS COMPLETED

  async function markAsCompleted() {
    if (!selectedMaterial) return;

    if (selectedMaterial.material_type !== "lesson") {
      return;
    }

    if (completedIds.has(selectedMaterial.id)) return;

    if (savingRef.current) return;

    const materialId = selectedMaterial.id;
    const currentRequest = requestId.current;

    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setSuccess("");

    try {
      const { data, error } = await supabase.rpc(
        "complete_lesson",
        {
          p_material_id: materialId,
        }
      );

      if (error) throw error;

      if (currentRequest !== requestId.current) return;

      setCompletedIds((previous) => {
        const updated = new Set(previous);
        updated.add(materialId);
        return updated;
      });

      setSuccess(
        data
          ? "Lesson successfully completed!"
          : "This lesson was already completed."
      );

      try {
        const monthly = await fetchMonthlyProgress();

        if (currentRequest === requestId.current) {
          setMonthlyCompleted(monthly);
        }
      } catch {
        if (currentRequest === requestId.current) {
          setMonthlyCompleted(null);
          setMessage(
            "Lesson saved, but monthly progress could not be refreshed. Reopen My Learning to refresh."
          );
        }
      }

    } catch (error) {
      if (currentRequest === requestId.current) {
        setMessage(error.message);
      }
    } finally {
      savingRef.current = false;

      if (currentRequest === requestId.current) {
        setSaving(false);
      }
    }
  }

  // PROGRESS CALCULATIONS

  const programmeName =
    programme?.display_name ||
    programme?.name ||
    "Learning Programme";

  const target =
    Number(programme?.monthly_lesson_target) || 0;

  const progressAvailable =
    monthlyCompleted !== null && target > 0;

  const percentage = progressAvailable
    ? Math.round((monthlyCompleted / target) * 100)
    : 0;

  const remaining = progressAvailable
    ? Math.max(target - monthlyCompleted, 0)
    : null;

  const progressClass =
    percentage >= 100
      ? "progress-green"
      : percentage >= 66.666
      ? "progress-blue"
      : percentage >= 33.333
      ? "progress-orange"
      : "progress-red";

  const writtenLessons = materials.filter(
    (material) => material.material_type === "lesson"
  );

  const moduleCompleted = writtenLessons.filter(
    (material) => completedIds.has(material.id)
  ).length;

  const modulePercentage = writtenLessons.length
    ? Math.round(
        (moduleCompleted / writtenLessons.length) * 100
      )
    : 0;

  const isCompleted = selectedMaterial
    ? completedIds.has(selectedMaterial.id)
    : false;

  if (loading) {
    return (
      <div className="card">
        <h3>Loading your learning programme...</h3>
        <p>Please wait.</p>
      </div>
    );
  }

  return (
    <div>

      {/* PAGE HEADER */}

      <section className="welcome-banner">
        <div className="welcome-label">
          {programme?.training_provider || "SmartLearn"}
          {" | Learning Centre"}
        </div>

        <h1>My Learning</h1>
        <h3>{programmeName}</h3>

        <p>
          Learn consistently, complete your monthly
          targets and prepare for your professional future.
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
          }}
        >
          {message}
        </div>
      )}

      {/* MONTHLY PROGRESS */}

      <section
        className="card"
        style={{ marginBottom: "24px" }}
      >
        <h2>Monthly Learning Progress</h2>

        {progressAvailable ? (
          <>
            <h1 style={{ color: "#1e40af" }}>
              {monthlyCompleted} / {target} Lessons
            </h1>

            <div
              className="progress-track"
              role="progressbar"
              aria-label="Monthly lesson progress"
              aria-valuemin={0}
              aria-valuemax={target}
              aria-valuenow={
                Math.min(monthlyCompleted, target)
              }
            >
              <div
                className={
                  `progress-fill ${progressClass}`
                }
                style={{
                  width: `${Math.min(percentage, 100)}%`,
                }}
              />
            </div>

            <strong>{percentage}% of monthly target</strong>

            <p
              style={{
                color:
                  remaining === 0
                    ? "#15803d"
                    : "#64748b",
              }}
            >
              {remaining === 0
                ? "Congratulations! Monthly target achieved."
                : `${remaining} more lessons to reach your monthly target.`}
            </p>
          </>
        ) : (
          <p>Monthly progress is currently unavailable.</p>
        )}
      </section>

      {/* MODULE LIST */}

      {!selectedModule && (
        <>
          <section className="dashboard-grid">

            <div className="stat-card">
              <div className="stat-icon">📚</div>
              <h2>{modules.length}</h2>
              <p>Available Modules</p>
            </div>

            <div className="stat-card">
              <div className="stat-icon">✅</div>
              <h2 style={{ color: "#15803d" }}>
                {programme ? completedIds.size : "—"}
              </h2>
              <p>Total Lessons Completed</p>
            </div>

            <div className="stat-card">
              <div className="stat-icon">🎯</div>
              <h2>{remaining ?? "—"}</h2>
              <p>Remaining This Month</p>
            </div>

            <div className="stat-card">
              <div className="stat-icon">📅</div>
              <h2>
                {programme?.duration_months ?? "—"}
              </h2>
              <p>Programme Duration (Months)</p>
            </div>

          </section>

          <h2>Your Learning Modules</h2>

          {modules.length === 0 && !message && (
            <div className="card">
              No published modules are available yet.
            </div>
          )}

          <section className="module-grid">
            {modules.map((module) => {
              const theme = getModuleTheme(module.title);

              return (
                <article
                  key={module.id}
                  className={
                    `module-card ${theme.className}`
                  }
                >
                  <div className="module-header">
                    <div style={{ fontSize: "30px" }}>
                      {theme.icon}
                    </div>

                    <small>
                      MODULE {String(
                        module.module_number
                      ).padStart(2, "0")}
                    </small>

                    <h3>{module.title}</h3>
                  </div>

                  <div className="module-body">
                    <p>
                      {module.description ||
                        "Access your learning materials."}
                    </p>

                    <button
                      className="module-button"
                      onClick={() => openModule(module)}
                    >
                      Open Module →
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}

      {/* SELECTED MODULE */}

      {selectedModule && (
        <>
          <button
            className="btn btn-secondary"
            onClick={backToModules}
            disabled={saving}
            style={{ marginBottom: "20px" }}
          >
            ← All Modules
          </button>

          <section
            className={
              `module-card ${
                getModuleTheme(selectedModule.title)
                  .className
              }`
            }
            style={{ marginBottom: "24px" }}
          >
            <div className="module-header">
              <small>
                MODULE {selectedModule.module_number}
              </small>

              <h2>{selectedModule.title}</h2>
            </div>

            <div className="module-body">
              <p>{selectedModule.description}</p>

              {!materialLoading && materials.length > 0 && (
                <>
                  <strong>
                    {moduleCompleted} of{" "}
                    {writtenLessons.length} Lessons Completed
                  </strong>

                  <div className="progress-track">
                    <div
                      className="progress-fill progress-green"
                      style={{
                        width: `${modulePercentage}%`,
                      }}
                    />
                  </div>

                  <small>
                    {modulePercentage}% Module Completion
                  </small>
                </>
              )}
            </div>
          </section>

          {materialLoading ? (
            <div className="card">
              Loading learning materials...
            </div>
          ) : (
            <>

              {/* LESSON LIST */}

              {!selectedMaterial && (
                <>
                  <h2>Module Content</h2>

                  {materials.length === 0 && !message && (
                    <div className="card">
                      No published learning materials.
                    </div>
                  )}

                  <div className="lesson-list">
                    {materials.map((material, index) => {
                      const completed =
                        completedIds.has(material.id);

                      return (
                        <article
                          key={material.id}
                          className={
                            `lesson-item ${
                              completed ? "completed" : ""
                            }`
                          }
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "15px",
                              flex: 1,
                              minWidth: 0,
                            }}
                          >
                            <span
                              style={{ fontSize: "28px" }}
                            >
                              {completed
                                ? "✅"
                                : getMaterialIcon(
                                    material.material_type
                                  )}
                            </span>

                            <div>
                              <small
                                style={{ color: "#64748b" }}
                              >
                                CONTENT {index + 1}
                              </small>

                              <h3 style={{ margin: "6px 0" }}>
                                {material.title}
                              </h3>

                              <span
                                className={
                                  `status ${
                                    completed
                                      ? "status-completed"
                                      : "status-not-started"
                                  }`
                                }
                              >
                                {completed
                                  ? "Completed"
                                  : material.material_type ===
                                    "lesson"
                                  ? "Not Completed"
                                  : "Learning Resource"}
                              </span>
                            </div>
                          </div>

                          <button
                            className="btn btn-primary"
                            onClick={() => openLesson(index)}
                          >
                            {completed ? "Review" : "Open"}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}

              {/* LESSON READER */}

              {selectedMaterial && (
                <section ref={contentRef}>

                  <button
                    className="btn btn-secondary"
                    onClick={backToContent}
                    disabled={saving}
                    style={{ marginBottom: "20px" }}
                  >
                    ← Module Content
                  </button>

                  <div
                    className="card"
                    style={{ marginBottom: "20px" }}
                  >
                    <small style={{ color: "#64748b" }}>
                      CONTENT {selectedIndex + 1} OF{" "}
                      {materials.length}
                    </small>

                    <h2>{selectedMaterial.title}</h2>

                    {isCompleted && (
                      <span className="status status-completed">
                        ✓ Completed
                      </span>
                    )}
                  </div>

                  {/* WRITTEN LESSON */}

                  {selectedMaterial.material_type ===
                    "lesson" && (
                    <div className="lesson-content">
                      {selectedMaterial.content}
                    </div>
                  )}

                  {/* EXTERNAL RESOURCES */}

                  {selectedMaterial.material_type !==
                    "lesson" && (
                    <div className="card">
                      <h3>Learning Resource</h3>

                      {getSafeURL(
                        selectedMaterial.resource_url
                      ) ? (
                        <a
                          className="btn btn-primary"
                          style={{
                            display: "inline-block",
                            textDecoration: "none",
                          }}
                          href={getSafeURL(
                            selectedMaterial.resource_url
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open Learning Resource ↗
                        </a>
                      ) : (
                        <p>Resource link unavailable.</p>
                      )}
                    </div>
                  )}

                  {/* COMPLETION BUTTON */}

                  {selectedMaterial.material_type ===
                    "lesson" && (
                    <div
                      className="card"
                      style={{
                        marginTop: "24px",
                        textAlign: "center",
                      }}
                    >
                      <h3>
                        {isCompleted
                          ? "Lesson Completed"
                          : "Have you finished this lesson?"}
                      </h3>

                      <p>
                        {isCompleted
                          ? "You can review this lesson at any time."
                          : "Confirm that you have studied the lesson before marking it as completed."}
                      </p>

                      <button
                        className="btn btn-success"
                        onClick={markAsCompleted}
                        disabled={saving || isCompleted}
                        style={{
                          width: "100%",
                          maxWidth: "350px",
                        }}
                      >
                        {saving
                          ? "Saving..."
                          : isCompleted
                          ? "✓ Already Completed"
                          : "✓ Mark as Completed"}
                      </button>

                      {success && (
                        <p
                          role="status"
                          style={{
                            color: "#15803d",
                            fontWeight: "bold",
                          }}
                        >
                          {success}
                        </p>
                      )}
                    </div>
                  )}

                  {/* LESSON NAVIGATION */}

                  <div
                    className="card"
                    style={{
                      marginTop: "24px",
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <button
                      className="btn btn-secondary"
                      onClick={() =>
                        openLesson(selectedIndex - 1)
                      }
                      disabled={
                        saving || selectedIndex === 0
                      }
                    >
                      ← Previous Lesson
                    </button>

                    {selectedIndex <
                    materials.length - 1 ? (
                      <button
                        className="btn btn-primary"
                        disabled={saving}
                        onClick={() =>
                          openLesson(selectedIndex + 1)
                        }
                      >
                        Next Lesson →
                      </button>
                    ) : (
                      <button
                        className="btn btn-primary"
                        disabled={saving}
                        onClick={backToContent}
                      >
                        Return to Module Content
                      </button>
                    )}
                  </div>

                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default StudentLearning;
