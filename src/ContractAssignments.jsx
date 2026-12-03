
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

function ContractAssignments({ contract, onBack }) {
  const [students, setStudents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [signatures, setSignatures] = useState([]);
  const [programme, setProgramme] = useState(null);

  const [mode, setMode] = useState("all");
  const [selected, setSelected] = useState([]);
  const [dueDate, setDueDate] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  const savingRef = useRef(false);

  // FETCH PAGINATED RECORDS

  async function fetchRecords(
    table,
    columns,
    applyFilter
  ) {
    const records = [];
    const pageSize = 500;
    let offset = 0;

    while (true) {
      let query = supabase
        .from(table)
        .select(columns);

      if (applyFilter) {
        query = applyFilter(query);
      }

      const { data, error } = await query
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;

      records.push(...(data || []));

      if (!data || data.length < pageSize) {
        break;
      }

      offset += pageSize;
    }

    return records;
  }

  // LOAD STUDENTS AND ASSIGNMENTS

  async function loadRecords() {
    setLoading(true);
    setMessage("");

    try {
      const {
        data: programmeData,
        error: programmeError,
      } = await supabase
        .from("programmes")
        .select("id, name, display_name, active")
        .eq("id", contract.programme_id)
        .single();

      if (programmeError) throw programmeError;

      setProgramme(programmeData);

      const [
        studentData,
        assignmentData,
        signatureData,
      ] = await Promise.all([

        fetchRecords(
          "students",
          "id, first_name, surname, programme, approval_status",
          (query) =>
            query
              .eq("programme", programmeData.name)
              .eq("approval_status", "approved")
        ),

        fetchRecords(
          "student_contracts",
          "id, student_id, assigned_at, due_date, students(first_name, surname, approval_status)",
          (query) =>
            query.eq("contract_id", contract.id)
        ),

        fetchRecords(
          "contract_signatures",
          "id, student_contract_id, signed_at, student_contracts!inner(contract_id)",
          (query) =>
            query.eq(
              "student_contracts.contract_id",
              contract.id
            )
        ),

      ]);

      setStudents(studentData);
      setAssignments(assignmentData);
      setSignatures(signatureData);

      const assignedIds = new Set(
        assignmentData.map(
          (item) => item.student_id
        )
      );

      setSelected((previous) =>
        previous.filter(
          (id) =>
            !assignedIds.has(id) &&
            studentData.some(
              (student) => student.id === id
            )
        )
      );

    } catch (error) {
      setMessage(
        error.message ||
          "Unable to load contract assignments."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecords();
  }, [contract.id]);

  // ASSIGNMENT LOOKUP

  const assignmentMap = new Map(
    assignments.map((item) => [
      item.student_id,
      item,
    ])
  );

  const signatureMap = new Map(
    signatures.map((item) => [
      item.student_contract_id,
      item,
    ])
  );

  const unassignedStudents = students.filter(
    (student) =>
      !assignmentMap.has(student.id)
  );

  // INCLUDE PREVIOUSLY ASSIGNED STUDENTS

  const studentMap = new Map(
    students.map((student) => [
      student.id,
      student,
    ])
  );

  assignments.forEach((assignment) => {
    if (!studentMap.has(assignment.student_id)) {
      studentMap.set(assignment.student_id, {
        id: assignment.student_id,
        first_name:
          assignment.students?.first_name ||
          "Unknown",
        surname:
          assignment.students?.surname || "",
        approval_status:
          assignment.students?.approval_status ||
          "unknown",
      });
    }
  });

  const allStudents = [...studentMap.values()];

  // STUDENT STATUS

  function getStatus(studentId) {
    const assignment =
      assignmentMap.get(studentId);

    if (!assignment) {
      return "Not Assigned";
    }

    if (signatureMap.has(assignment.id)) {
      return "Signed";
    }

    if (
      assignment.due_date &&
      new Date(assignment.due_date).getTime() <
        Date.now()
    ) {
      return "Overdue";
    }

    return "Awaiting Signature";
  }

  function getStatusColour(status) {
    switch (status) {
      case "Signed":
        return "#15803d";

      case "Overdue":
        return "#dc2626";

      case "Awaiting Signature":
        return "#d97706";

      default:
        return "#64748b";
    }
  }

  // FORMAT DATES IN SOUTH AFRICAN TIME

  function formatDate(value) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("en-ZA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Johannesburg",
    }).format(new Date(value));
  }

  // SELECT INDIVIDUAL STUDENTS

  function toggleStudent(studentId) {
    if (assignmentMap.has(studentId)) {
      return;
    }

    setSelected((previous) =>
      previous.includes(studentId)
        ? previous.filter(
            (id) => id !== studentId
          )
        : [...previous, studentId]
    );
  }

  function selectAllAvailable() {
    setSelected(
      unassignedStudents.map(
        (student) => student.id
      )
    );
  }

  // ASSIGN CONTRACT

  async function assignContract() {
    if (
      savingRef.current ||
      loading ||
      message ||
      !contract.published ||
      !programme?.active
    ) {
      return;
    }

    setMessage("");
    setSuccess("");

    const count =
      mode === "all"
        ? unassignedStudents.length
        : selected.length;

    if (count === 0) {
      setMessage(
        "No eligible students selected."
      );
      return;
    }

    let deadline = null;

    if (dueDate) {
      const date = new Date(
        `${dueDate}:00+02:00`
      );

      if (
        Number.isNaN(date.getTime()) ||
        date.getTime() <= Date.now()
      ) {
        setMessage(
          "Select a future signing deadline."
        );
        return;
      }

      deadline = date.toISOString();
    }

    const confirmed = window.confirm(
      `Assign "${contract.title}" ` +
        `Version ${contract.version}?\n\n` +
        `Students selected: ${count}\n\n` +
        "Confirm that this agreement has " +
        "been authorised for distribution."
    );

    if (!confirmed) return;

    savingRef.current = true;
    setSaving(true);

    try {
      const { data, error } = await supabase.rpc(
        "assign_contract",
        {
          p_contract_id: contract.id,
          p_student_ids:
            mode === "all"
              ? unassignedStudents.map(
                  (student) => student.id
                )
              : selected,
          p_due_date: deadline,
        }
      );

      if (error) throw error;

      setSuccess(
        `${data} new contract assignment(s) created.`
      );

      setSelected([]);

      await loadRecords();

    } catch (error) {
      setMessage(
        error.message ||
          "Unable to assign contract."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // SEARCH AND FILTER

  const filteredStudents = allStudents
    .filter((student) => {
      const name =
        `${student.first_name} ${student.surname}`
          .toLowerCase();

      const matchesSearch = name.includes(
        search.trim().toLowerCase()
      );

      const status = getStatus(student.id);

      const matchesFilter =
        filter === "all" ||
        status === filter;

      return matchesSearch && matchesFilter;
    })
    .sort((a, b) =>
      `${a.surname} ${a.first_name}`.localeCompare(
        `${b.surname} ${b.first_name}`
      )
    );

  // DASHBOARD STATISTICS

  const signedCount = assignments.filter(
    (item) => signatureMap.has(item.id)
  ).length;

  const overdueCount = assignments.filter(
    (item) =>
      getStatus(item.student_id) === "Overdue"
  ).length;

  const completionPercentage =
    assignments.length > 0
      ? Math.round(
          (signedCount / assignments.length) * 100
        )
      : 0;

  const statistics = [
    {
      icon: "👥",
      label: "Approved Students",
      value: students.length,
      colour: "#2563eb",
    },
    {
      icon: "📄",
      label: "Assigned Contracts",
      value: assignments.length,
      colour: "#7c3aed",
    },
    {
      icon: "✍️",
      label: "Signed Contracts",
      value: signedCount,
      colour: "#15803d",
    },
    {
      icon: "⏳",
      label: "Outstanding Signatures",
      value: assignments.length - signedCount,
      colour: "#d97706",
    },
    {
      icon: "⚠️",
      label: "Overdue Contracts",
      value: overdueCount,
      colour: "#dc2626",
    },
    {
      icon: "📋",
      label: "Not Assigned",
      value: unassignedStudents.length,
      colour: "#64748b",
    },
  ];

  return (
    <div>

      {/* BACK BUTTON */}

      <button
        className="btn btn-secondary"
        disabled={saving}
        onClick={onBack}
        style={{ marginBottom: "20px" }}
      >
        ← Back to Contracts
      </button>

      {/* HEADER */}

      <section className="welcome-banner">
        <div className="welcome-label">
          SMARTLEARN | CONTRACT ADMINISTRATION
        </div>

        <h1>Contract Assignments</h1>

        <h3>{contract.title}</h3>

        <p>
          Version {contract.version}
          {" | "}
          {programme?.display_name ||
            programme?.name ||
            "Loading programme..."}
        </p>
      </section>

      {/* MESSAGES */}

      {message && (
        <div
          className="card"
          role="alert"
          style={{
            color: "#dc2626",
            borderLeft: "5px solid #dc2626",
            marginBottom: "20px",
          }}
        >
          {message}

          <button
            className="btn btn-secondary"
            disabled={loading || saving}
            onClick={loadRecords}
            style={{
              display: "block",
              marginTop: "12px",
            }}
          >
            Reload Records
          </button>
        </div>
      )}

      {success && (
        <div
          className="card"
          role="status"
          style={{
            color: "#15803d",
            borderLeft: "5px solid #15803d",
            marginBottom: "20px",
          }}
        >
          {success}
        </div>
      )}

      {loading ? (
        <div className="card">
          Loading contract assignments...
        </div>
      ) : (
        <>

          {/* STATISTICS */}

          <section className="dashboard-grid">
            {statistics.map((stat) => (
              <article
                className="stat-card"
                key={stat.label}
              >
                <div className="stat-icon">
                  {stat.icon}
                </div>

                <h2
                  style={{ color: stat.colour }}
                >
                  {stat.value}
                </h2>

                <p>{stat.label}</p>
              </article>
            ))}
          </section>

          {/* SIGNATURE PROGRESS */}

          <section
            className="card"
            style={{ marginBottom: "24px" }}
          >
            <h2>Signature Completion</h2>

            <h1 style={{ color: "#15803d" }}>
              {completionPercentage}%
            </h1>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width:
                    `${completionPercentage}%`,
                  background: "#15803d",
                }}
              />
            </div>

            <p>
              {signedCount} of {assignments.length}
              {" assigned contracts signed."}
            </p>
          </section>

          {/* ASSIGNMENT FORM */}

          <section
            className="card"
            style={{ marginBottom: "24px" }}
          >
            <h2>Assign Contract</h2>

            <fieldset
              disabled={
                saving ||
                !programme?.active ||
                !contract.published
              }
              style={{
                border: "none",
                padding: 0,
                margin: 0,
                minWidth: 0,
              }}
            >

              <div className="form-group">
                <label htmlFor="assignment-mode">
                  Assignment Method
                </label>

                <select
                  id="assignment-mode"
                  className="form-control"
                  value={mode}
                  onChange={(event) =>
                    setMode(event.target.value)
                  }
                >
                  <option value="all">
                    All unassigned approved students
                  </option>

                  <option value="selected">
                    Select individual students
                  </option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="signing-deadline">
                  Signing Deadline (Optional)
                </label>

                <input
                  id="signing-deadline"
                  className="form-control"
                  type="datetime-local"
                  value={dueDate}
                  onChange={(event) =>
                    setDueDate(event.target.value)
                  }
                />

                <small>
                  All deadlines use South African
                  Standard Time.
                </small>
              </div>

              {mode === "selected" && (
                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginBottom: "16px",
                  }}
                >
                  <button
                    className="btn btn-secondary"
                    onClick={selectAllAvailable}
                  >
                    Select All Available
                  </button>

                  <button
                    className="btn btn-secondary"
                    onClick={() => setSelected([])}
                  >
                    Clear Selection
                  </button>
                </div>
              )}

              <div
                style={{
                  background: "#eff6ff",
                  padding: "20px",
                  borderRadius: "10px",
                  marginBottom: "20px",
                }}
              >
                <strong>Students Selected</strong>

                <h1 style={{ color: "#2563eb" }}>
                  {mode === "all"
                    ? unassignedStudents.length
                    : selected.length}
                </h1>
              </div>

              <button
                className="btn btn-primary"
                disabled={
                  saving ||
                  Boolean(message) ||
                  (mode === "all"
                    ? unassignedStudents.length === 0
                    : selected.length === 0)
                }
                onClick={assignContract}
              >
                {saving
                  ? "Assigning..."
                  : "Assign Contract"}
              </button>

            </fieldset>
          </section>

          {/* STUDENT REGISTER */}

          <section className="card">
            <h2>Student Contract Register</h2>

            <div className="dashboard-grid">

              <div className="form-group">
                <label htmlFor="student-search">
                  Search Student
                </label>

                <input
                  id="student-search"
                  className="form-control"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Name or surname"
                />
              </div>

              <div className="form-group">
                <label htmlFor="signature-filter">
                  Signature Status
                </label>

                <select
                  id="signature-filter"
                  className="form-control"
                  value={filter}
                  onChange={(event) =>
                    setFilter(event.target.value)
                  }
                >
                  <option value="all">
                    All Students
                  </option>

                  <option value="Not Assigned">
                    Not Assigned
                  </option>

                  <option value="Awaiting Signature">
                    Awaiting Signature
                  </option>

                  <option value="Signed">
                    Signed
                  </option>

                  <option value="Overdue">
                    Overdue
                  </option>
                </select>
              </div>

            </div>

            <button
              className="btn btn-secondary"
              disabled={saving || loading}
              onClick={loadRecords}
              style={{ marginBottom: "20px" }}
            >
              Refresh Records
            </button>

            <div className="table-wrapper">
              <table className="data-table">

                <thead>
                  <tr>
                    {mode === "selected" && (
                      <th>Select</th>
                    )}

                    <th>Student Name</th>
                    <th>Status</th>
                    <th>Assigned Date</th>
                    <th>Signing Deadline</th>
                    <th>Signed Date</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.map(
                    (student) => {
                      const assignment =
                        assignmentMap.get(
                          student.id
                        );

                      const signature =
                        assignment
                          ? signatureMap.get(
                              assignment.id
                            )
                          : null;

                      const status =
                        getStatus(student.id);

                      return (
                        <tr key={student.id}>

                          {mode === "selected" && (
                            <td>
                              <input
                                type="checkbox"
                                aria-label={
                                  `Select ${student.first_name} ${student.surname}`
                                }
                                checked={
                                  selected.includes(
                                    student.id
                                  )
                                }
                                disabled={
                                  saving ||
                                  Boolean(assignment) ||
                                  student.approval_status !==
                                    "approved"
                                }
                                onChange={() =>
                                  toggleStudent(
                                    student.id
                                  )
                                }
                              />
                            </td>
                          )}

                          <td>
                            {student.first_name}
                            {" "}
                            {student.surname}
                          </td>

                          <td>
                            <strong
                              style={{
                                color:
                                  getStatusColour(
                                    status
                                  ),
                              }}
                            >
                              {status}
                            </strong>
                          </td>

                          <td>
                            {formatDate(
                              assignment?.assigned_at
                            )}
                          </td>

                          <td>
                            {formatDate(
                              assignment?.due_date
                            )}
                          </td>

                          <td>
                            {formatDate(
                              signature?.signed_at
                            )}
                          </td>

                        </tr>
                      );
                    }
                  )}

                  {filteredStudents.length === 0 && (
                    <tr>
                      <td
                        colSpan={
                          mode === "selected"
                            ? 6
                            : 5
                        }
                      >
                        No matching students found.
                      </td>
                    </tr>
                  )}
                </tbody>

              </table>
            </div>
          </section>

        </>
      )}
    </div>
  );
}

export default ContractAssignments;
