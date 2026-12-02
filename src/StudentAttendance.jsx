
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

function StudentAttendance({ user }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [clock, setClock] = useState(new Date());

  // South African date and time

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(clock);

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (user?.id) {
      fetchAttendance();
    }
  }, [user?.id, today]);

  // Retrieve student attendance records

  async function fetchAttendance() {
    setLoading(true);
    setLoadFailed(false);

    try {
      const { data, error } = await supabase
        .from("attendance")
        .select("*")
        .eq("student_id", user.id)
        .order("attendance_date", {
          ascending: false
        });

      if (error) throw error;

      setRecords(data || []);

    } catch (error) {
      setMessage(error.message);
      setIsError(true);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }

  // Sign in and sign out

  async function recordAttendance(action) {
    setProcessing(true);
    setMessage("");
    setIsError(false);

    try {
      const functionName =
        action === "in"
          ? "student_sign_in"
          : "student_sign_out";

      const { error } = await supabase.rpc(
        functionName
      );

      if (error) throw error;

      setMessage(
        action === "in"
          ? "You have successfully signed in."
          : "You have successfully signed out."
      );

      await fetchAttendance();

    } catch (error) {
      setMessage(error.message);
      setIsError(true);
    } finally {
      setProcessing(false);
    }
  }

  // Format attendance times

  function formatTime(value) {
    if (!value) return "--:--";

    return new Date(value).toLocaleTimeString(
      "en-ZA",
      {
        timeZone: "Africa/Johannesburg",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }
    );
  }

  function formatDate(value) {
    return new Date(
      `${value}T12:00:00+02:00`
    ).toLocaleDateString("en-ZA", {
      timeZone: "Africa/Johannesburg",
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  const todayRecord = records.find(
    record => record.attendance_date === today
  );

  const signedIn = Boolean(todayRecord?.sign_in);
  const signedOut = Boolean(todayRecord?.sign_out);

  const totalHours = records.reduce(
    (total, record) =>
      total + Number(record.total_hours || 0),
    0
  );

  const completedDays = records.filter(
    record => record.sign_out
  ).length;

  const attendanceStatus = signedOut
    ? "Attendance completed"
    : signedIn
      ? "Currently signed in"
      : "Not signed in";

  const cardStyle = {
    background: "white",
    padding: "25px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
  };

  const buttonStyle = {
    padding: "15px 25px",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
    flex: 1
  };

  const disableSignIn =
    loading || processing || loadFailed || signedIn;

  const disableSignOut =
    loading || processing || loadFailed ||
    !signedIn || signedOut;

  return (
    <main
      style={{
        padding: "25px",
        background: "#f1f5f9",
        color: "#1e293b",
        fontFamily: "Arial",
        minHeight: "80vh"
      }}
    >

      <h2>My Attendance</h2>

      <p>
        Record your daily attendance and view
        your attendance history.
      </p>

      {/* Live clock */}

      <div
        style={{
          background: "#1e3a8a",
          color: "white",
          padding: "30px",
          borderRadius: "12px",
          textAlign: "center",
          marginBottom: "25px"
        }}
      >
        <p>
          {clock.toLocaleDateString("en-ZA", {
            timeZone: "Africa/Johannesburg",
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
          })}
        </p>

        <h1 style={{ fontSize: "45px", margin: "10px" }}>
          {formatTime(clock)}
        </h1>

        <small>South African Standard Time</small>
      </div>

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
          ["Days Recorded", records.length],
          ["Completed Days", completedDays],
          ["Total Attendance Hours", totalHours.toFixed(2)]
        ].map(([label, value]) => (
          <div key={label} style={cardStyle}>
            <p>{label}</p>

            <h1 style={{ color: "#2563eb" }}>
              {loading ? "..." : loadFailed ? "--" : value}
            </h1>
          </div>
        ))}
      </div>

      {/* Today's attendance */}

      <div
        style={{
          ...cardStyle,
          marginBottom: "25px"
        }}
      >
        <h3>Today's Attendance</h3>

        <p
          style={{
            color: signedIn ? "#16a34a" : "#d97706",
            fontWeight: "bold"
          }}
        >
          {loading
            ? "Loading attendance..."
            : loadFailed
              ? "Attendance unavailable"
              : attendanceStatus}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "15px",
            marginBottom: "25px"
          }}
        >
          <div
            style={{
              background: "#dcfce7",
              padding: "20px",
              borderRadius: "8px"
            }}
          >
            <p>Sign In Time</p>

            <h2 style={{ color: "#16a34a" }}>
              {formatTime(todayRecord?.sign_in)}
            </h2>
          </div>

          <div
            style={{
              background: "#fee2e2",
              padding: "20px",
              borderRadius: "8px"
            }}
          >
            <p>Sign Out Time</p>

            <h2 style={{ color: "#dc2626" }}>
              {formatTime(todayRecord?.sign_out)}
            </h2>
          </div>

          <div
            style={{
              background: "#dbeafe",
              padding: "20px",
              borderRadius: "8px"
            }}
          >
            <p>Today's Total Hours</p>

            <h2 style={{ color: "#2563eb" }}>
              {signedOut
                ? Number(todayRecord.total_hours).toFixed(2)
                : "--"}
            </h2>
          </div>
        </div>

        {/* Sign in and sign out buttons */}

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "15px"
          }}
        >
          <button
            disabled={disableSignIn}
            onClick={() => recordAttendance("in")}
            style={{
              ...buttonStyle,
              background: disableSignIn
                ? "#94a3b8"
                : "#16a34a"
            }}
          >
            {processing ? "Please wait..." : "Sign In"}
          </button>

          <button
            disabled={disableSignOut}
            onClick={() => recordAttendance("out")}
            style={{
              ...buttonStyle,
              background: disableSignOut
                ? "#94a3b8"
                : "#dc2626"
            }}
          >
            {processing ? "Please wait..." : "Sign Out"}
          </button>
        </div>

        {message && (
          <p
            role="status"
            style={{
              padding: "15px",
              borderRadius: "6px",
              background: isError
                ? "#fee2e2"
                : "#dcfce7",
              color: isError
                ? "#991b1b"
                : "#166534"
            }}
          >
            {message}
          </p>
        )}
      </div>

      {/* Attendance history */}

      <div style={cardStyle}>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap"
          }}
        >
          <h3>Attendance History</h3>

          <button
            onClick={fetchAttendance}
            disabled={loading || processing}
            style={{
              ...buttonStyle,
              flex: "none",
              background: "#2563eb",
              padding: "10px 15px"
            }}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading attendance records...</p>
        ) : loadFailed ? (
          <p>Unable to load records. Please refresh.</p>
        ) : records.length === 0 ? (
          <p>No attendance records found.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>

            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                textAlign: "left",
                minWidth: "650px"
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
                    "Sign In",
                    "Sign Out",
                    "Total Hours",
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
                {records.map(record => (
                  <tr
                    key={record.id}
                    style={{
                      borderBottom: "1px solid #e2e8f0"
                    }}
                  >
                    <td style={{ padding: "15px" }}>
                      {formatDate(record.attendance_date)}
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
                        : Number(record.total_hours)
                            .toFixed(2)}
                    </td>

                    <td
                      style={{
                        padding: "15px",
                        fontWeight: "bold",
                        color: record.sign_out
                          ? "#16a34a"
                          : "#d97706"
                      }}
                    >
                      {record.sign_out
                        ? "Completed"
                        : record.attendance_date === today
                          ? "Signed In"
                          : "Missing Sign Out"}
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

export default StudentAttendance;
