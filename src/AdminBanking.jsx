
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

function AdminBanking() {
  const [students, setStudents] = useState([]);
  const [banking, setBanking] = useState([]);
  const [documents, setDocuments] = useState([]);

  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  const [showAccount, setShowAccount] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const savingRef = useRef(false);

  // FETCH DATABASE RECORDS

  async function fetchRecords(table, columns, proofOnly = false) {
    let records = [];
    let start = 0;
    const pageSize = 500;

    while (true) {
      let query = supabase
        .from(table)
        .select(columns);

      if (proofOnly) {
        query = query.eq(
          "document_type",
          "proof_of_account"
        );
      }

      const { data, error } = await query
        .order("id")
        .range(start, start + pageSize - 1);

      if (error) throw error;

      records.push(...(data || []));

      if (!data || data.length < pageSize) {
        break;
      }

      start += pageSize;
    }

    return records;
  }

  // LOAD BANKING REGISTER

  async function loadRecords() {
    setLoading(true);
    setLoadError(false);
    setMessage("");
    setShowAccount(false);

    try {
      const [studentData, bankingData, documentData] =
        await Promise.all([
          fetchRecords(
            "students",
            "id,first_name,surname,programme,approval_status"
          ),

          fetchRecords(
            "student_banking_details",
            "*"
          ),

          fetchRecords(
            "student_documents",
            "id,student_id,document_type,file_path,file_name,verification_status",
            true
          ),
        ]);

      setStudents(
        studentData
          .filter(
            (student) =>
              student.approval_status === "approved"
          )
          .sort((a, b) =>
            `${a.surname} ${a.first_name}`.localeCompare(
              `${b.surname} ${b.first_name}`
            )
          )
      );

      setBanking(bankingData);
      setDocuments(documentData);

      return true;

    } catch (error) {
      setLoadError(true);

      setStudents([]);
      setBanking([]);
      setDocuments([]);

      setMessage(
        error.message ||
        "Unable to load banking records."
      );

      return false;

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecords();
  }, []);

  // FIND STUDENT BANKING DETAILS

  function getBanking(studentId) {
    return banking.find(
      (record) =>
        record.student_id === studentId
    );
  }

  function getProof(studentId) {
    return documents.find(
      (document) =>
        document.student_id === studentId
    );
  }

  // VERIFICATION STATUS

  function getStatus(status) {
    switch (status) {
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

      case "pending":
        return {
          label: "Pending Verification",
          color: "#b45309",
          background: "#fef3c7",
        };

      default:
        return {
          label: "Not Submitted",
          color: "#64748b",
          background: "#f1f5f9",
        };
    }
  }

  function formatDate(value) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("en-ZA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Johannesburg",
    }).format(new Date(value));
  }

  // OPEN PROOF OF ACCOUNT

  async function viewProof(proof) {
    if (!proof) return;

    setMessage("");

    const preview = window.open(
      "about:blank",
      "_blank"
    );

    if (!preview) {
      setMessage(
        "Allow pop-ups to view the document."
      );
      return;
    }

    preview.opener = null;

    try {
      const { data, error } =
        await supabase.storage
          .from("student-documents")
          .createSignedUrl(
            proof.file_path,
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
        "Unable to open Proof of Account."
      );
    }
  }

  // APPROVE OR REJECT BANKING DETAILS

  async function verifyBanking(record, status) {
    if (
      savingRef.current ||
      loading ||
      loadError ||
      record.verification_status !== "pending"
    ) {
      return;
    }

    setMessage("");
    setSuccess("");

    const proof = getProof(record.student_id);

    if (status === "approved") {
      if (
        !proof ||
        proof.verification_status !== "approved" ||
        proof.id !== record.proof_document_id ||
        proof.file_path !== record.proof_file_path
      ) {
        setMessage(
          "The matching Proof of Account must " +
          "be approved before approving banking details."
        );
        return;
      }
    }

    if (
      status === "rejected" &&
      !reason.trim()
    ) {
      setMessage(
        "Please provide a rejection reason."
      );
      return;
    }

    const confirmed = window.confirm(
      status === "approved"
        ? "Confirm that you have compared the banking " +
          "details against the approved bank confirmation " +
          "letter and verified the account holder."
        : "Reject these banking details and request resubmission?"
    );

    if (!confirmed) return;

    savingRef.current = true;
    setSaving(true);

    try {
      const { error } = await supabase.rpc(
        "verify_banking_details",
        {
          p_banking_id: record.id,
          p_status: status,
          p_rejection_reason:
            status === "rejected"
              ? reason.trim()
              : null,
        }
      );

      if (error) throw error;

      setSuccess(
        status === "approved"
          ? "Banking details approved successfully."
          : "Banking details rejected. Student must resubmit."
      );

      setRejecting(false);
      setReason("");
      setShowAccount(false);

      await loadRecords();

    } catch (error) {
      setMessage(
        error.message ||
        "Unable to verify banking details."
      );

    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // NAVIGATION

  function openStudent(student) {
    setSelectedId(student.id);
    setShowAccount(false);
    setRejecting(false);
    setReason("");
    setMessage("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function closeStudent() {
    setSelectedId(null);
    setShowAccount(false);
    setRejecting(false);
    setReason("");
    setMessage("");
    setSuccess("");
  }

  // DASHBOARD STATISTICS

  const studentIds = new Set(
    students.map((student) => student.id)
  );

  const activeBanking = banking.filter(
    (record) =>
      studentIds.has(record.student_id)
  );

  const submitted = activeBanking.length;

  const approved = activeBanking.filter(
    (record) =>
      record.verification_status === "approved"
  ).length;

  const pending = activeBanking.filter(
    (record) =>
      record.verification_status === "pending"
  ).length;

  const rejected = activeBanking.filter(
    (record) =>
      record.verification_status === "rejected"
  ).length;

  const outstanding =
    students.length - submitted;

  const statistics = [
    {
      label: "Total Students",
      value: students.length,
      icon: "👥",
      color: "#2563eb",
    },
    {
      label: "Submitted",
      value: submitted,
      icon: "🏦",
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
      label: "Not Submitted",
      value: outstanding,
      icon: "📄",
      color: "#64748b",
    },
  ];

  // SEARCH AND FILTER

  const filteredStudents = students.filter(
    (student) => {
      const record = getBanking(student.id);

      const text =
        `${student.first_name} ${student.surname} ${student.programme} ${record?.bank_name || ""}`
          .toLowerCase();

      const matchesSearch = text.includes(
        search.trim().toLowerCase()
      );

      const status =
        record?.verification_status ||
        "not_submitted";

      const matchesFilter =
        filter === "all" ||
        status === filter;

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

  const refreshButton = (
    <button
      className="btn btn-secondary"
      onClick={loadRecords}
      disabled={loading || saving}
      style={{ marginBottom: "20px" }}
    >
      Refresh Banking Register
    </button>
  );

  // INDIVIDUAL STUDENT BANKING PAGE

  if (selectedId) {
    const student = students.find(
      (item) => item.id === selectedId
    );

    const record = getBanking(selectedId);
    const proof = getProof(selectedId);

    const status = getStatus(
      record?.verification_status
    );

    const matchingProof =
      record &&
      proof &&
      proof.id === record.proof_document_id &&
      proof.file_path === record.proof_file_path &&
      proof.verification_status === "approved";

    return (
      <div>

        <button
          className="btn btn-secondary"
          onClick={closeStudent}
          disabled={saving}
          style={{ marginBottom: "20px" }}
        >
          ← Back to Banking Register
        </button>

        <section className="welcome-banner">
          <div className="welcome-label">
            NEMISA | BANKING VERIFICATION
          </div>

          <h1>
            {student
              ? `${student.first_name} ${student.surname}`
              : "Student Banking Details"}
          </h1>

          <p>{student?.programme}</p>
        </section>

        {notifications}

        {refreshButton}

        {loading ? (
          <div className="card">
            Loading banking details...
          </div>
        ) : loadError ? (
          <div className="card">
            Unable to load records. Please refresh.
          </div>
        ) : !student ? (
          <div className="card">
            Student is no longer in the approved register.
          </div>
        ) : (
          <>

            {/* BANKING STATUS */}

            <section className="card">

              <h2>Verification Status</h2>

              <span
                style={{
                  display: "inline-block",
                  padding: "8px 15px",
                  borderRadius: "20px",
                  color: status.color,
                  background: status.background,
                  fontWeight: "600",
                }}
              >
                {status.label}
              </span>

              {record && (
                <>
                  <p>
                    <strong>Submitted:</strong>{" "}
                    {formatDate(record.submitted_at)}
                  </p>

                  <p>
                    <strong>Reviewed:</strong>{" "}
                    {formatDate(record.verified_at)}
                  </p>
                </>
              )}

            </section>

            {/* PROOF OF ACCOUNT */}

            <section className="card">

              <h2>Proof of Account</h2>

              {proof ? (
                <>
                  <p
                    style={{
                      overflowWrap: "anywhere",
                    }}
                  >
                    <strong>File:</strong>{" "}
                    {proof.file_name}
                  </p>

                  <p
                    style={{
                      color: getStatus(
                        proof.verification_status
                      ).color,
                      fontWeight: "600",
                    }}
                  >
                    {
                      getStatus(
                        proof.verification_status
                      ).label
                    }
                  </p>

                  <button
                    className="btn btn-primary"
                    onClick={() => viewProof(proof)}
                  >
                    View Proof of Account
                  </button>
                </>
              ) : (
                <p style={{ color: "#dc2626" }}>
                  No Proof of Account uploaded.
                </p>
              )}

              {record && !matchingProof && (
                <p style={{ color: "#b45309" }}>
                  The matching Proof of Account must
                  be approved before banking approval.
                  If the document has changed, reject
                  the banking submission and request
                  resubmission.
                </p>
              )}

            </section>

            {/* BANKING DETAILS */}

            <section className="card">

              <h2>Submitted Banking Details</h2>

              {!record ? (
                <p>
                  This student has not submitted
                  banking details.
                </p>
              ) : (
                <>

                  <div className="table-wrapper">

                    <table className="data-table">
                      <tbody>

                        <tr>
                          <th>Student Name</th>
                          <td>
                            {student.first_name}{" "}
                            {student.surname}
                          </td>
                        </tr>

                        <tr>
                          <th>Account Holder</th>
                          <td>{record.account_holder}</td>
                        </tr>

                        <tr>
                          <th>Bank Name</th>
                          <td>{record.bank_name}</td>
                        </tr>

                        <tr>
                          <th>Account Number</th>

                          <td>
                            {showAccount
                              ? record.account_number
                              : "••••••" +
                                record.account_number.slice(-4)}

                            <button
                              className="btn btn-secondary"
                              style={{ marginLeft: "10px" }}
                              onClick={() =>
                                setShowAccount(
                                  !showAccount
                                )
                              }
                            >
                              {showAccount
                                ? "Hide"
                                : "Show"}
                            </button>
                          </td>
                        </tr>

                        <tr>
                          <th>Branch Code</th>
                          <td>{record.branch_code}</td>
                        </tr>

                        <tr>
                          <th>Account Type</th>

                          <td
                            style={{
                              textTransform: "capitalize",
                            }}
                          >
                            {record.account_type}
                          </td>
                        </tr>

                        <tr>
                          <th>Declaration Accepted</th>

                          <td
                            style={{
                              color: "#15803d",
                            }}
                          >
                            {record.declaration_accepted
                              ? "✓ Yes"
                              : "No"}
                          </td>
                        </tr>

                      </tbody>
                    </table>

                  </div>

                  {/* APPROVE OR REJECT */}

                  {record.verification_status ===
                    "pending" && (
                    <div style={{ marginTop: "25px" }}>

                      <h3>Administrator Decision</h3>

                      <p>
                        Compare the account holder,
                        account number, bank name,
                        branch code and account type
                        against the bank confirmation letter.
                      </p>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "10px",
                        }}
                      >

                        <button
                          className="btn btn-success"
                          disabled={
                            saving ||
                            !matchingProof
                          }
                          onClick={() =>
                            verifyBanking(
                              record,
                              "approved"
                            )
                          }
                        >
                          ✓ Approve Banking Details
                        </button>

                        <button
                          className="btn btn-danger"
                          disabled={saving}
                          onClick={() => {
                            setRejecting(true);
                            setReason("");
                          }}
                        >
                          ✕ Reject Banking Details
                        </button>

                      </div>

                      {rejecting && (
                        <div
                          className="form-group"
                          style={{
                            marginTop: "20px",
                          }}
                        >

                          <label htmlFor="bank-reason">
                            Rejection Reason
                          </label>

                          <textarea
                            id="bank-reason"
                            className="form-control"
                            rows={4}
                            maxLength={1000}
                            value={reason}
                            disabled={saving}
                            placeholder="Explain why the banking details were rejected..."
                            onChange={(event) =>
                              setReason(
                                event.target.value
                              )
                            }
                          />

                          <button
                            className="btn btn-danger"
                            disabled={
                              saving ||
                              !reason.trim()
                            }
                            onClick={() =>
                              verifyBanking(
                                record,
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
                              setRejecting(false);
                              setReason("");
                            }}
                          >
                            Cancel
                          </button>

                        </div>
                      )}

                    </div>
                  )}

                  {record.verification_status ===
                    "approved" && (
                    <p
                      style={{
                        color: "#15803d",
                        fontWeight: "600",
                      }}
                    >
                      ✓ Banking details verified
                      and approved.
                    </p>
                  )}

                  {record.verification_status ===
                    "rejected" && (
                    <div
                      style={{
                        background: "#fef2f2",
                        color: "#dc2626",
                        padding: "15px",
                        borderRadius: "8px",
                        marginTop: "20px",
                      }}
                    >
                      <strong>Rejection Reason</strong>

                      <p>{record.rejection_reason}</p>

                      Awaiting student resubmission.
                    </div>
                  )}

                </>
              )}

            </section>

          </>
        )}

      </div>
    );
  }

  // MAIN BANKING DASHBOARD

  return (
    <div>

      <section className="welcome-banner">

        <div className="welcome-label">
          SMARTLEARN | NEMISA ADMINISTRATION
        </div>

        <h1>🏦 Student Banking Management</h1>

        <p>
          Manage and verify student banking
          details for stipend administration.
        </p>

      </section>

      {notifications}

      {refreshButton}

      {loading ? (
        <div className="card">
          Loading banking register...
        </div>
      ) : loadError ? (
        <div className="card">
          Unable to load banking records.
          Please refresh.
        </div>
      ) : (
        <>

          {/* STATISTICS */}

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

          {/* BANKING REGISTER */}

          <section className="card">

            <h2>Student Banking Register</h2>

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
                placeholder="Search student, programme or bank..."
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

                <option value="approved">
                  Approved
                </option>

                <option value="pending">
                  Pending Verification
                </option>

                <option value="rejected">
                  Rejected
                </option>

                <option value="not_submitted">
                  Not Submitted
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
                    <th>Bank</th>
                    <th>Account Number</th>
                    <th>Proof of Account</th>
                    <th>Banking Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>

                  {filteredStudents.map(
                    (student) => {
                      const record =
                        getBanking(student.id);

                      const proof =
                        getProof(student.id);

                      const status = getStatus(
                        record?.verification_status
                      );

                      const proofStatus = getStatus(
                        proof?.verification_status
                      );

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

                          <td>
                            {record?.bank_name || "—"}
                          </td>

                          <td>
                            {record
                              ? "••••" +
                                record.account_number.slice(-4)
                              : "—"}
                          </td>

                          <td>
                            <span
                              style={{
                                color: proofStatus.color,
                                fontWeight: "600",
                              }}
                            >
                              {proofStatus.label}
                            </span>
                          </td>

                          <td>
                            <span
                              style={{
                                color: status.color,
                                fontWeight: "600",
                              }}
                            >
                              {status.label}
                            </span>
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
                        colSpan={7}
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

export default AdminBanking;
