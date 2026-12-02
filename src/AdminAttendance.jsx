
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

function AdminAttendance() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [programme, setProgramme] = useState("all");
  const [status, setStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Africa/Johannesburg"
  });

  useEffect(() => {
    fetchAttendance();
  }, []);

  // Retrieve attendance records and student information

  async function fetchAttendance() {
    setLoading(true);
    setError("");

    try {
      let allRecords = [];
      let from = 0;
      const pageSize = 500;

      while (true) {
        const { data, error } = await supabase
          .from("attendance")
          .select(`
            id,
            attendance_date,
            sign_in,
            sign_out,
            total_hours,
            students (
              first_name,
              surname,
              programme
            )
          `)
          .order("attendance_date", { ascending: false })
          .order("id", { ascending: true })
          .range(from, from + pageSize - 1);

        if (error) throw error;

        allRecords = [...allRecords, ...(data || [])];

        if (!data || data.length < pageSize) break;

        from += pageSize;
      }

      setRecords(allRecords);

    } catch (error) {
      setRecords([]);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  // Format South African time

  function formatTime(value) {
    if (!value) return "--";

    return new Date(value).toLocaleTimeString("en-ZA", {
      timeZone: "Africa/Johannesburg",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    });
  }

  // Determine attendance status

  function getStatus(record) {
    if (record.sign_out) return "Completed";

    if (record.attendance_date === today) {
      return "Signed In";
    }

    return "Missing Sign Out";
  }

  const programmes = [
    ...new Set(
      records
        .map(record => record.students?.programme)
        .filter(Boolean)
    )
  ].sort();

  // Filter attendance records

  const filteredRecords = records.filter(record => {
    const student = record.students;

    const fullName =
      `${student?.first_name || ""} ${student?.surname || ""}`;

    const matchesSearch = fullName
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesProgramme =
      programme === "all" ||
      student?.programme === programme;

    const matchesStatus =
      status === "all" ||
      getStatus(record) === status;

    const matchesStart =
      !startDate ||
      record.attendance_date >= startDate;

    const matchesEnd =
      !endDate ||
      record.attendance_date <= endDate;

    return (
      matchesSearch &&
      matchesProgramme &&
      matchesStatus &&
      matchesStart &&
      matchesEnd
    );
  });

  // Attendance statistics

  const todayRecords = records.filter(
    record => record.attendance_date === today
  );

  const signedInToday = todayRecords.length;

  const signedOutToday = todayRecords.filter(
    record => record.sign_out
  ).length;

  const currentlySignedIn =
    signedInToday - signedOutToday;

  const totalHours = filteredRecords.reduce(
    (total, record) =>
      total + Number(record.total_hours || 0),
    0
  );

  // Export filtered attendance records

  function exportAttendance() {
    const headings = [
      "Date",
      "First Name",
      "Surname",
      "Programme",
      "Sign In",
      "Sign Out",
      "Total Hours",
      "Status"
    ];

    const rows = filteredRecords.map(record => [
      record.attendance_date,
      record.students?.first_name || "",
      record.students?.surname || "",
      record.students?.programme || "",
      formatTime(record.sign_in),
      formatTime(record.sign_out),
      record.total_hours === null
        ? ""
        : Number(record.total_hours).toFixed(2),
      getStatus(record)
    ]);

    function escapeCSV(value) {
      let text = String(value ?? "");

      // Prevent spreadsheet formula injection
      if (/^[\s]*[=+\-@]/.test(text) ||
          /^[\t\r\n]/.test(text)) {
        text = "'" + text;
      }

      return '"' + text.replace(/"/g, '""') + '"';
    }

    const csvContent = [headings, ...rows]
      .map(row => row.map(escapeCSV).join(","))
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = `SmartLearn_Attendance_${today}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Page styling

  const cardStyle = {
    background: "white",
    padding: "25px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
  };

  const inputStyle = {
    padding: "12px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    width: "100%",
    boxSizing: "border-box",
    background: "white",
    color: "#1e293b",
    fontSize: "14px"
  };

  const buttonStyle = {
    background: "#2563eb",
    color: "white",
    padding: "12px 20px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "bold"
  };

  return (
    <main
      style={{
        padding: "25px",
        background: "#f1f5f9",
        color: "#1e293b",
        minHeight: "85vh",
        fontFamily: "Arial"
      }}
    >
      <h2>Attendance Management</h2>

      <p>
        Monitor student attendance and generate
        attendance reports.
      </p>

      {/* Attendance statistics */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "20px",
          marginBottom: "25px"
        }}
      >
        {[
          ["Signed In Today", signedInToday, "#2563eb"],
          ["Currently Signed In", currentlySignedIn, "#16a34a"],
          ["Signed Out Today", signedOutToday, "#d97706"],
          ["Filtered Total Hours", totalHours.toFixed(2), "#7c3aed"]
        ].map(([label, value, color]) => (
          <div key={label} style={cardStyle}>
            <p>{label}</p>

            <h1 style={{ color }}>
              {loading ? "..." : error ? "--" : value}
            </h1>
          </div>
        ))}
      </div>

      {/* Attendance filters */}

      <div
        style={{
          ...cardStyle,
          marginBottom: "25px"
        }}
      >
        <h3>Filter Attendance Records</h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "15px"
          }}
        >
          <div>
            <label>Search Student</label>

            <input
              style={inputStyle}
              placeholder="Name or surname"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div>
            <label>Programme</label>

            <select
              style={inputStyle}
              value={programme}
              onChange={e => setProgramme(e.target.value)}
            >
              <option value="all">
                All Programmes
              </option>

              {programmes.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label>Attendance Status</label>

            <select
              style={inputStyle}
              value={status}
              onChange={e => setStatus(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="Signed In">Signed In</option>
              <option value="Completed">Completed</option>
              <option value="Missing Sign Out">
                Missing Sign Out
              </option>
            </select>
          </div>

          <div>
            <label>From Date</label>

            <input
              type="date"
              style={inputStyle}
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
            />
          </div>

          <div>
            <label>To Date</label>

            <input
              type="date"
              style={inputStyle}
              value={endDate}
              min={startDate || undefined}
              onChange={e => setEndDate(e.target.value)}
            />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            marginTop: "20px"
          }}
        >
          <button
            style={buttonStyle}
            onClick={() => {
              setStartDate(today);
              setEndDate(today);
            }}
          >
            Today's Attendance
          </button>

          <button
            style={{
              ...buttonStyle,
              background: "#64748b"
            }}
            onClick={() => {
              setSearch("");
              setProgramme("all");
              setStatus("all");
              setStartDate("");
              setEndDate("");
            }}
          >
            Clear Filters
          </button>

          <button
            style={buttonStyle}
            disabled={loading}
            onClick={fetchAttendance}
          >
            Refresh
          </button>

          <button
            style={{
              ...buttonStyle,
              background: "#16a34a"
            }}
            disabled={
              loading ||
              Boolean(error) ||
              filteredRecords.length === 0
            }
            onClick={exportAttendance}
          >
            Export to Excel (CSV)
          </button>
        </div>
      </div>

      {/* Error message */}

      {error && (
        <p
          role="alert"
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: "15px",
            borderRadius: "6px"
          }}
        >
          {error}
        </p>
      )}

      {/* Attendance register */}

      <div style={cardStyle}>
        <h3>Student Attendance Register</h3>

        <p>
          Showing {filteredRecords.length} attendance records
        </p>

        {loading ? (
          <p>Loading attendance records...</p>
        ) : error ? (
          <p>Unable to retrieve attendance records.</p>
        ) : filteredRecords.length === 0 ? (
          <p>No matching attendance records found.</p>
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
                    "Date",
                    "Student Name",
                    "Programme",
                    "Sign In",
                    "Sign Out",
                    "Hours",
                    "Status"
                  ].map(heading => (
                    <th
                      key={heading}
                      style={{ padding: "15px" }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredRecords.map(record => (
                  <tr
                    key={record.id}
                    style={{
                      borderBottom: "1px solid #e2e8f0"
                    }}
                  >
                    <td style={{ padding: "15px" }}>
                      {record.attendance_date}
                    </td>

                    <td style={{ padding: "15px" }}>
                      {record.students?.first_name}{" "}
                      {record.students?.surname}
                    </td>

                    <td style={{ padding: "15px" }}>
                      {record.students?.programme}
                    </td>

                    <td style={{ padding: "15px" }}>
                      {formatTime(record.sign_in)}
                    </td>

                    <td style={{ padding: "15px" }}>
                      {formatTime(record.sign_out)}
                    </td>

                    <td style={{ padding: "15px" }}>
                      {record.total_hours === null
                        ? "--"
                        : Number(record.total_hours).toFixed(2)}
                    </td>

                    <td
                      style={{
                        padding: "15px",
                        fontWeight: "bold",
                        color:
                          getStatus(record) === "Completed"
                            ? "#16a34a"
                            : getStatus(record) === "Signed In"
                              ? "#2563eb"
                              : "#dc2626"
                      }}
                    >
                      {getStatus(record)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}

export default AdminAttendance;
