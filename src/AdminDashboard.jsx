
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

function AdminDashboard({ user, onLogout }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    fetchStudents();
  }, []);

  async function fetchStudents() {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("students")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      setStudents(data || []);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  // Secure student approval function

  async function updateStatus(id, status) {
    const confirmed = window.confirm(
      `Are you sure you want to change this student's status to ${status}?`
    );

    if (!confirmed) return;

    setUpdating(true);
    setMessage("");

    try {
      const { error } = await supabase.rpc(
        "update_student_approval",
        {
          student_id: id,
          new_status: status
        }
      );

      if (error) throw error;

      setStudents(previous =>
        previous.map(student =>
          student.id === id
            ? {
                ...student,
                approval_status: status
              }
            : student
        )
      );

      setMessage(
        `Student status successfully changed to ${status}.`
      );

    } catch (error) {
      setMessage(error.message);
    } finally {
      setUpdating(false);
    }
  }

  // Student statistics

  const totalStudents = students.length;

  const pendingStudents = students.filter(
    student => student.approval_status === "pending"
  ).length;

  const approvedStudents = students.filter(
    student => student.approval_status === "approved"
  ).length;

  const rejectedStudents = students.filter(
    student => student.approval_status === "rejected"
  ).length;

  // Search and filter students

  const filteredStudents = students.filter(student => {
    const searchValue = search.toLowerCase().trim();

    const matchesSearch = [
      student.first_name,
      student.surname,
      student.id_number,
      student.phone,
      student.programme
    ].some(value =>
      String(value || "")
        .toLowerCase()
        .includes(searchValue)
    );

    const matchesFilter =
      filter === "all" ||
      student.approval_status === filter;

    return matchesSearch && matchesFilter;
  });

  function maskID(idNumber) {
    if (!idNumber) return "Not available";

    return "•".repeat(
      Math.max(0, idNumber.length - 4)
    ) + idNumber.slice(-4);
  }

  const buttonStyle = {
    padding: "10px 15px",
    border: "none",
    borderRadius: "6px",
    color: "white",
    cursor: "pointer",
    margin: "3px"
  };

  const cardStyle = {
    background: "white",
    padding: "22px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
  };

  const statusColors = {
    pending: "#d97706",
    approved: "#16a34a",
    rejected: "#dc2626"
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f1f5f9",
        color: "#1e293b",
        fontFamily: "Arial"
      }}
    >

      {/* Administrator header */}

      <header
        style={{
          background: "#1e3a8a",
          color: "white",
          padding: "25px"
        }}
      >
        <h1 style={{ margin: 0 }}>
          SmartLearn
        </h1>

        <p>Administration Portal</p>

        <small>{user?.email}</small>
      </header>

      <main style={{ padding: "25px" }}>

        <h2>Student Management</h2>

        <p>
          Manage student registrations and account approvals.
        </p>

        {/* Statistics cards */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "20px",
            marginBottom: "30px"
          }}
        >
          {[
            ["Total Students", totalStudents, "#2563eb"],
            ["Pending Approval", pendingStudents, "#d97706"],
            ["Approved Students", approvedStudents, "#16a34a"],
            ["Rejected Students", rejectedStudents, "#dc2626"]
          ].map(([label, value, color]) => (
            <div
              key={label}
              style={{
                ...cardStyle,
                borderTop: `4px solid ${color}`
              }}
            >
              <p>{label}</p>

              <h1 style={{ color, marginBottom: 0 }}>
                {loading ? "..." : value}
              </h1>
            </div>
          ))}
        </div>

        {/* Search and filter */}

        <div
          style={{
            ...cardStyle,
            marginBottom: "25px",
            display: "flex",
            gap: "15px",
            flexWrap: "wrap",
            alignItems: "center"
          }}
        >
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search students..."
            aria-label="Search students"
            style={{
              flex: 1,
              minWidth: "180px",
              padding: "12px",
              border: "1px solid #cbd5e1",
              borderRadius: "6px"
            }}
          />

          <select
            value={filter}
            onChange={e => setFilter(e.target.value)}
            aria-label="Filter student status"
            style={{
              padding: "12px",
              border: "1px solid #cbd5e1",
              borderRadius: "6px"
            }}
          >
            <option value="all">All Students</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          <button
            onClick={fetchStudents}
            disabled={loading || updating}
            style={{
              ...buttonStyle,
              background: "#2563eb"
            }}
          >
            Refresh
          </button>
        </div>

        {/* System messages */}

        {message && (
          <p
            role="status"
            style={{
              background: "#dbeafe",
              padding: "15px",
              borderRadius: "6px"
            }}
          >
            {message}
          </p>
        )}

        {/* Student records */}

        <div style={cardStyle}>

          <h3>Registered Students</h3>

          {loading ? (
            <p>Loading students...</p>
          ) : filteredStudents.length === 0 ? (
            <p>No students found.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>

              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  textAlign: "left",
                  minWidth: "850px"
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#1e3a8a",
                      color: "white"
                    }}
                  >
                    {[
                      "First Name",
                      "Surname",
                      "ID Number",
                      "Phone Number",
                      "Programme",
                      "Status",
                      "Actions"
                    ].map(heading => (
                      <th
                        key={heading}
                        style={{ padding: "14px" }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.map(student => (
                    <tr
                      key={student.id}
                      style={{
                        borderBottom: "1px solid #e2e8f0"
                      }}
                    >
                      <td style={{ padding: "14px" }}>
                        {student.first_name}
                      </td>

                      <td style={{ padding: "14px" }}>
                        {student.surname}
                      </td>

                      <td style={{ padding: "14px" }}>
                        {maskID(student.id_number)}
                      </td>

                      <td style={{ padding: "14px" }}>
                        {student.phone}
                      </td>

                      <td style={{ padding: "14px" }}>
                        {student.programme}
                      </td>

                      <td style={{ padding: "14px" }}>
                        <span
                          style={{
                            color:
                              statusColors[
                                student.approval_status
                              ],
                            fontWeight: "bold",
                            textTransform: "capitalize"
                          }}
                        >
                          {student.approval_status}
                        </span>
                      </td>

                      <td style={{ padding: "14px" }}>

                        {student.approval_status !==
                          "approved" && (
                          <button
                            disabled={updating}
                            onClick={() =>
                              updateStatus(
                                student.id,
                                "approved"
                              )
                            }
                            style={{
                              ...buttonStyle,
                              background: "#16a34a"
                            }}
                          >
                            Approve
                          </button>
                        )}

                        {student.approval_status !==
                          "rejected" && (
                          <button
                            disabled={updating}
                            onClick={() =>
                              updateStatus(
                                student.id,
                                "rejected"
                              )
                            }
                            style={{
                              ...buttonStyle,
                              background: "#dc2626"
                            }}
                          >
                            Reject
                          </button>
                        )}

                        {student.approval_status !==
                          "pending" && (
                          <button
                            disabled={updating}
                            onClick={() =>
                              updateStatus(
                                student.id,
                                "pending"
                              )
                            }
                            style={{
                              ...buttonStyle,
                              background: "#d97706"
                            }}
                          >
                            Set Pending
                          </button>
                        )}

                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

            </div>
          )}

          <p style={{ color: "#64748b" }}>
            Showing {filteredStudents.length} of{" "}
            {totalStudents} students.
          </p>

        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
