
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

const documentTypes = [
  {
    id: "matric",
    title: "Matric Certificate",
    icon: "🎓",
  },
  {
    id: "id_document",
    title: "Identity Document",
    icon: "🪪",
  },
  {
    id: "proof_of_account",
    title: "Proof of Account",
    icon: "🏦",
  },
  {
    id: "sars",
    title: "SARS Registration",
    icon: "📄",
  },
];

function AdminDocuments() {
  const [students, setStudents] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedStudent, setSelectedStudent] =
    useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  const [rejectingId, setRejectingId] =
    useState(null);

  const [rejectionReason, setRejectionReason] =
    useState("");

  const savingRef = useRef(false);

  // LOAD ALL DATABASE RECORDS

  async function fetchRecords(table, columns) {
    let records = [];
    let start = 0;
    const pageSize = 500;

    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .order("id")
        .range(start, start + pageSize - 1);

      if (error) throw error;

      records = [...records, ...(data || [])];

      if (!data || data.length < pageSize) {
        break;
      }

      start += pageSize;
    }

    return records;
  }

  // LOAD STUDENTS AND DOCUMENTS

  async function loadRecords() {
    setLoading(true);
    setMessage("");

    try {
      const [studentData, documentData] =
        await Promise.all([
          fetchRecords(
            "students",
            "id,first_name,surname,programme,approval_status"
          ),
          fetchRecords(
            "student_documents",
            "*"
          ),
        ]);

      setStudents(
        studentData.filter(
          (student) =>
            student.approval_status === "approved"
        )
      );

      setDocuments(documentData);

    } catch (error) {
      setMessage(
        error.message ||
        "Unable to load student documents."
      );

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecords();
  }, []);

  // FIND STUDENT DOCUMENTS

  function getStudentDocuments(studentId) {
    return documents.filter(
      (document) =>
        document.student_id === studentId
    );
  }

  function getDocument(studentId, type) {
    return documents.find(
      (document) =>
        document.student_id === studentId &&
        document.document_type === type
    );
  }

  // DOCUMENT STATUS

  function getStatus(document) {
    if (!document) {
      return {
        label: "Not Uploaded",
        color: "#64748b",
        background: "#f1f5f9",
      };
    }

    switch (document.verification_status) {
      case "approved":
        return {
          label: "Approved",
          color: "#15803d",
          background: "#dcfce7",
        };

      case "rejected":
        return {
          label: "Rejected",
          color: "#dc2626",
          background: "#fee2e2",
        };

      default:
        return {
          label: "Pending Verification",
          color: "#b45309",
          background: "#fef3c7",
        };
    }
  }

  // FORMAT DATE

  function formatDate(value) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("en-ZA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Johannesburg",
    }).format(new Date(value));
  }

  // OPEN PRIVATE DOCUMENT

  async function viewDocument(document) {
    setMessage("");

    const preview = window.open(
      "about:blank",
      "_blank"
    );

    if (!preview) {
      setMessage(
        "Please allow pop-ups to view documents."
      );
      return;
    }

    preview.opener = null;

    try {
      const { data, error } =
        await supabase.storage
          .from("student-documents")
          .createSignedUrl(
            document.file_path,
            60
          );

      if (error) throw error;

      if (!data?.signedUrl) {
        throw new Error(
          "Document link unavailable."
        );
      }

      preview.location.href = data.signedUrl;

    } catch (error) {
      preview.close();

      setMessage(
        error.message ||
        "Unable to open document."
      );
    }
  }

  // APPROVE OR REJECT DOCUMENT

  async function verifyDocument(
    document,
    status
  ) {
    if (savingRef.current) return;

    setMessage("");
    setSuccess("");

    if (
      document.verification_status !== "pending"
    ) {
      setMessage(
        "Only pending documents can be reviewed."
      );
      return;
    }

    if (
      status === "rejected" &&
      !rejectionReason.trim()
    ) {
      setMessage(
        "Please provide a rejection reason."
      );
      return;
    }

    const confirmed = window.confirm(
      status === "approved"
        ? "Confirm that you have reviewed and approved this document?"
        : "Reject this document and request resubmission?"
    );

    if (!confirmed) return;

    savingRef.current = true;
    setSaving(true);

    try {
      const { error } = await supabase.rpc(
        "verify_student_document",
        {
          p_document_id: document.id,
          p_status: status,
          p_rejection_reason:
            status === "rejected"
              ? rejectionReason.trim()
              : null,
        }
      );

      if (error) throw error;

      setSuccess(
        status === "approved"
          ? "Document approved successfully."
          : "Document rejected. Student must resubmit."
      );

      setRejectingId(null);
      setRejectionReason("");

      await loadRecords();

    } catch (error) {
      setMessage(
        error.message ||
        "Unable to verify document."
      );

    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // OPEN STUDENT RECORD

  function openStudent(student) {
    setSelectedStudent(student);
    setMessage("");
    setSuccess("");
    setRejectingId(null);
    setRejectionReason("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function closeStudent() {
    setSelectedStudent(null);
    setRejectingId(null);
    setRejectionReason("");
    setMessage("");
    setSuccess("");
  }

  // DASHBOARD STATISTICS

  const studentIds = new Set(
    students.map((student) => student.id)
  );

  const activeDocuments = documents.filter(
    (document) =>
      studentIds.has(document.student_id)
  );

  const required = students.length * 4;

  const submitted = activeDocuments.length;

  const approved = activeDocuments.filter(
    (document) =>
      document.verification_status === "approved"
  ).length;

  const pending = activeDocuments.filter(
    (document) =>
      document.verification_status === "pending"
  ).length;

  const rejected = activeDocuments.filter(
    (document) =>
      document.verification_status === "rejected"
  ).length;

  const outstanding = Math.max(
    0,
    required - submitted
  );

  const completedStudents = students.filter(
    (student) =>
      getStudentDocuments(student.id).filter(
        (document) =>
          document.verification_status === "approved"
      ).length === 4
  ).length;

  const statistics = [
    {
      label: "Total Students",
      value: students.length,
      icon: "👥",
      color: "#2563eb",
    },
    {
      label: "Required Documents",
      value: required,
      icon: "📁",
      color: "#7c3aed",
    },
    {
      label: "Submitted",
      value: submitted,
      icon: "📤",
      color: "#0d9488",
    },
    {
      label: "Approved",
      value: approved,
      icon: "✅",
      color: "#15803d",
    },
    {
      label: "Pending Verification",
      value: pending,
      icon: "⏳",
      color: "#d97706",
    },
    {
      label: "Rejected",
      value: rejected,
      icon: "❌",
      color: "#dc2626",
    },
    {
      label: "Outstanding",
      value: outstanding,
      icon: "📄",
      color: "#64748b",
    },
    {
      label: "Fully Verified Students",
      value: completedStudents,
      icon: "🎓",
      color: "#15803d",
    },
  ];

  // SEARCH AND FILTER

  const filteredStudents = students.filter(
    (student) => {
      const text =
        `${student.first_name} ${student.surname} ${student.programme}`
          .toLowerCase();

      const matchesSearch = text.includes(
        search.trim().toLowerCase()
      );

      const records = getStudentDocuments(
        student.id
      );

      const approvedCount = records.filter(
        (document) =>
          document.verification_status === "approved"
      ).length;

      let matchesFilter = true;

      if (filter === "complete") {
        matchesFilter = approvedCount === 4;
      }

      if (filter === "outstanding") {
        matchesFilter = records.length < 4;
      }

      if (filter === "pending") {
        matchesFilter = records.some(
          (document) =>
            document.verification_status === "pending"
        );
      }

      if (filter === "rejected") {
        matchesFilter = records.some(
          (document) =>
            document.verification_status === "rejected"
        );
      }

      return matchesSearch && matchesFilter;
    }
  );

  // NOTIFICATIONS

  const notifications = (
    <>
      {message && (
        <div
          className="card"
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#dc2626",
          }}
        >
          {message}
        </div>
      )}

      {success && (
        <div
          className="card"
          role="status"
          style={{
            background: "#f0fdf4",
            color: "#15803d",
          }}
        >
          ✓ {success}
        </div>
      )}
    </>
  );

  // INDIVIDUAL STUDENT DOCUMENT PAGE

  if (selectedStudent) {
    const records = getStudentDocuments(
      selectedStudent.id
    );

    const studentApproved = records.filter(
      (document) =>
        document.verification_status === "approved"
    ).length;

    return (
      <div>

        <button
          className="btn btn-secondary"
          onClick={closeStudent}
          disabled={saving}
          style={{ marginBottom: "20px" }}
        >
          ← Back to Student Register
        </button>

        <section className="welcome-banner">
          <div className="welcome-label">
            NEMISA | DOCUMENT VERIFICATION
          </div>

          <h1>
            {selectedStudent.first_name}{" "}
            {selectedStudent.surname}
          </h1>

          <p>{selectedStudent.programme}</p>

          <p>
            {studentApproved} of 4 documents approved
          </p>
        </section>

        {notifications}

        <button
          className="btn btn-secondary"
          onClick={loadRecords}
          disabled={loading || saving}
          style={{ marginBottom: "20px" }}
        >
          Refresh Documents
        </button>

        {loading ? (
          <div className="card">
            Loading documents...
          </div>
        ) : (
          <section className="module-grid">

            {documentTypes.map((type) => {
              const document = getDocument(
                selectedStudent.id,
                type.id
              );

              const status = getStatus(document);

              return (
                <article
                  className="module-card"
                  key={type.id}
                >
                  <div className="module-header">

                    <div style={{ fontSize: "36px" }}>
                      {type.icon}
                    </div>

                    <h3>{type.title}</h3>

                  </div>

                  <div className="module-body">

                    <span
                      style={{
                        display: "inline-block",
                        padding: "6px 12px",
                        borderRadius: "20px",
                        color: status.color,
                        background: status.background,
                        fontWeight: "600",
                      }}
                    >
                      {status.label}
                    </span>

                    {!document ? (
                      <p>
                        Student has not submitted
                        this document.
                      </p>
                    ) : (
                      <>
                        <p
                          style={{
                            overflowWrap: "anywhere",
                          }}
                        >
                          <strong>File:</strong>{" "}
                          {document.file_name}
                        </p>

                        <p>
                          <strong>Uploaded:</strong>{" "}
                          {formatDate(
                            document.uploaded_at
                          )}
                        </p>

                        <p>
                          <strong>Reviewed:</strong>{" "}
                          {formatDate(
                            document.verified_at
                          )}
                        </p>

                        <button
                          className="btn btn-primary"
                          style={{
                            width: "100%",
                            marginBottom: "15px",
                          }}
                          onClick={() =>
                            viewDocument(document)
                          }
                        >
                          View Document
                        </button>

                        {document.verification_status ===
                          "pending" && (
                          <>
                            <div
                              style={{
                                display: "flex",
                                gap: "10px",
                                flexWrap: "wrap",
                              }}
                            >
                              <button
                                className="btn btn-success"
                                disabled={saving}
                                onClick={() =>
                                  verifyDocument(
                                    document,
                                    "approved"
                                  )
                                }
                              >
                                ✓ Approve
                              </button>

                              <button
                                className="btn btn-danger"
                                disabled={saving}
                                onClick={() => {
                                  setRejectingId(
                                    document.id
                                  );

                                  setRejectionReason("");
                                }}
                              >
                                ✕ Reject
                              </button>
                            </div>

                            {rejectingId ===
                              document.id && (
                              <div
                                className="form-group"
                                style={{
                                  marginTop: "20px",
                                }}
                              >
                                <label>
                                  Rejection Reason
                                </label>

                                <textarea
                                  className="form-control"
                                  rows={4}
                                  value={rejectionReason}
                                  maxLength={1000}
                                  disabled={saving}
                                  placeholder="Explain why this document was rejected..."
                                  onChange={(event) =>
                                    setRejectionReason(
                                      event.target.value
                                    )
                                  }
                                />

                                <button
                                  className="btn btn-danger"
                                  disabled={
                                    saving ||
                                    !rejectionReason.trim()
                                  }
                                  onClick={() =>
                                    verifyDocument(
                                      document,
                                      "rejected"
                                    )
                                  }
                                >
                                  Confirm Rejection
                                </button>

                                <button
                                  className="btn btn-secondary"
                                  disabled={saving}
                                  onClick={() => {
                                    setRejectingId(null);
                                    setRejectionReason("");
                                  }}
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </>
                        )}

                        {document.verification_status ===
                          "rejected" && (
                          <div
                            style={{
                              background: "#fef2f2",
                              color: "#dc2626",
                              padding: "15px",
                              borderRadius: "8px",
                            }}
                          >
                            <strong>
                              Rejection Reason
                            </strong>

                            <p>
                              {document.rejection_reason}
                            </p>

                            Awaiting resubmission.
                          </div>
                        )}

                        {document.verification_status ===
                          "approved" && (
                          <p
                            style={{
                              color: "#15803d",
                              fontWeight: "600",
                            }}
                          >
                            ✓ Document verified
                            successfully.
                          </p>
                        )}
                      </>
                    )}

                  </div>
                </article>
              );
            })}

          </section>
        )}

      </div>
    );
  }

  // MAIN ADMINISTRATOR DASHBOARD

  return (
    <div>

      <section className="welcome-banner">
        <div className="welcome-label">
          SMARTLEARN | NEMISA ADMINISTRATION
        </div>

        <h1>Student Document Management</h1>

        <p>
          Review and verify compulsory student
          supporting documents.
        </p>
      </section>

      {notifications}

      <button
        className="btn btn-secondary"
        onClick={loadRecords}
        disabled={loading || saving}
        style={{ marginBottom: "20px" }}
      >
        Refresh Register
      </button>

      {loading ? (
        <div className="card">
          Loading student document register...
        </div>
      ) : (
        <>
          <section className="dashboard-grid">

            {statistics.map((item) => (
              <article
                className="stat-card"
                key={item.label}
              >
                <div className="stat-icon">
                  {item.icon}
                </div>

                <h2 style={{ color: item.color }}>
                  {item.value}
                </h2>

                <p>{item.label}</p>
              </article>
            ))}

          </section>

          <section className="card">

            <h2>Student Document Register</h2>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "15px",
                marginBottom: "20px",
              }}
            >
              <input
                className="form-control"
                placeholder="Search student or programme..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                style={{
                  flex: "1 1 250px",
                }}
              />

              <select
                className="form-control"
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value)
                }
                style={{
                  flex: "1 1 200px",
                }}
              >
                <option value="all">
                  All Students
                </option>

                <option value="complete">
                  Fully Verified
                </option>

                <option value="outstanding">
                  Missing Documents
                </option>

                <option value="pending">
                  Pending Verification
                </option>

                <option value="rejected">
                  Rejected Documents
                </option>
              </select>

            </div>

            <p>
              Showing {filteredStudents.length} of{" "}
              {students.length} students.
            </p>

            <div className="table-wrapper">

              <table className="data-table">

                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Programme</th>
                    <th>Matric</th>
                    <th>ID</th>
                    <th>Bank</th>
                    <th>SARS</th>
                    <th>Approved</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>

                  {filteredStudents.map(
                    (student) => {
                      const records =
                        getStudentDocuments(
                          student.id
                        );

                      const count = records.filter(
                        (document) =>
                          document.verification_status ===
                          "approved"
                      ).length;

                      return (
                        <tr key={student.id}>

                          <td>
                            <strong>
                              {student.first_name}{" "}
                              {student.surname}
                            </strong>
                          </td>

                          <td>
                            {student.programme}
                          </td>

                          {documentTypes.map(
                            (type) => {
                              const document =
                                getDocument(
                                  student.id,
                                  type.id
                                );

                              const status =
                                getStatus(document);

                              return (
                                <td key={type.id}>
                                  <span
                                    style={{
                                      color: status.color,
                                      fontWeight: "600",
                                      fontSize: "12px",
                                    }}
                                  >
                                    {status.label}
                                  </span>
                                </td>
                              );
                            }
                          )}

                          <td>
                            <strong
                              style={{
                                color:
                                  count === 4
                                    ? "#15803d"
                                    : "#2563eb",
                              }}
                            >
                              {count}/4
                            </strong>
                          </td>

                          <td>
                            <button
                              className="btn btn-primary"
                              onClick={() =>
                                openStudent(student)
                              }
                            >
                              Review
                            </button>
                          </td>

                        </tr>
                      );
                    }
                  )}

                  {filteredStudents.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        style={{
                          textAlign: "center",
                          padding: "30px",
                        }}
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

export default AdminDocuments;
