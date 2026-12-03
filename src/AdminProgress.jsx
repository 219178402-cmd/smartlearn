
import { useState, useEffect, useMemo } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year"
  ).value;

  const month = parts.find(
    (part) => part.type === "month"
  ).value;

  return `${year}-${month}`;
}

function getProgressColour(row) {
  if (!(row.monthly_target > 0)) return "#64748b";

  const ratio =
    row.completed_lessons / row.monthly_target;

  if (ratio >= 1) return "#15803d";
  if (ratio >= 2 / 3) return "#2563eb";
  if (ratio >= 1 / 3) return "#d97706";

  return "#dc2626";
}

function AdminProgress() {
  const [reportMonth, setReportMonth] =
    useState(getCurrentMonth);

  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [programme, setProgramme] = useState("all");

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);

  // LOAD STUDENT PROGRESS

  useEffect(() => {
    let active = true;

    async function loadProgress() {
      setLoading(true);
      setMessage("");
      setStudents([]);

      try {
        const [year, month] =
          reportMonth.split("-").map(Number);

        const records = [];
        const pageSize = 500;
        let offset = 0;

        while (true) {
          const { data, error } = await supabase
            .rpc("get_admin_student_progress", {
              p_year: year,
              p_month: month,
            })
            .range(offset, offset + pageSize - 1);

          if (error) throw error;
          if (!active) return;

          records.push(...(data || []));

          if (!data || data.length < pageSize) break;

          offset += pageSize;
        }

        if (active) setStudents(records);

      } catch (error) {
        if (active) {
          setMessage(
            error.message ||
            "Unable to load student progress."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProgress();

    return () => {
      active = false;
    };
  }, [reportMonth, refresh]);

  // PROGRAMME OPTIONS

  const programmes = useMemo(() => {
    return [
      ...new Set(
        students.map((student) => student.programme)
      ),
    ].sort();
  }, [students]);

  // FILTER STUDENTS

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return students.filter((student) => {
      const fullName =
        `${student.first_name} ${student.surname}`
          .toLowerCase();

      const matchesSearch =
        fullName.includes(query);

      const matchesStatus =
        status === "all" ||
        student.progress_status === status;

      const matchesProgramme =
        programme === "all" ||
        student.programme === programme;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesProgramme
      );
    });
  }, [students, search, status, programme]);

  // CALCULATE STATISTICS

  const totalStudents = filteredStudents.length;

  const configuredStudents = filteredStudents.filter(
    (student) => student.monthly_target > 0
  );

  const achieved = configuredStudents.filter(
    (student) =>
      student.completed_lessons >= student.monthly_target
  ).length;

  const belowTarget = configuredStudents.length - achieved;

  const notConfigured =
    totalStudents - configuredStudents.length;

  const notStarted = filteredStudents.filter(
    (student) => student.completed_lessons === 0
  ).length;

  const totalCompleted = filteredStudents.reduce(
    (sum, student) =>
      sum + Number(student.completed_lessons),
    0
  );

  const averageAchievement = configuredStudents.length
    ? (
        configuredStudents.reduce(
          (sum, student) =>
            sum +
            Number(student.achievement_percentage),
          0
        ) / configuredStudents.length
      ).toFixed(1)
    : null;

  const statistics = [
    {
      icon: "👥",
      label: "Approved Students",
      value: totalStudents,
      colour: "#1e40af",
    },
    {
      icon: "🏆",
      label: "Target Achieved",
      value: achieved,
      colour: "#15803d",
    },
    {
      icon: "📈",
      label: "Below Target",
      value: belowTarget,
      colour: "#d97706",
    },
    {
      icon: "⚪",
      label: "Not Started",
      value: notStarted,
      colour: "#64748b",
    },
    {
      icon: "📚",
      label: "Total Completed Lessons",
      value: totalCompleted,
      colour: "#0d9488",
    },
    {
      icon: "🎯",
      label: "Average Achievement",
      value:
        averageAchievement === null
          ? "—"
          : `${averageAchievement}%`,
      colour: "#7c3aed",
    },
  ];

  return (
    <div>

      {/* PAGE HEADER */}

      <section className="welcome-banner">
        <div className="welcome-label">
          SMARTLEARN | ADMINISTRATION
        </div>

        <h1>Student Progress Monitoring</h1>

        <p>
          Monitor monthly lesson completion,
          learning targets and student performance.
        </p>
      </section>

      {/* REPORT FILTERS */}

      <section
        className="card"
        style={{ marginBottom: "24px" }}
      >
        <h2>Report Filters</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
            gap: "15px",
          }}
        >
          <div className="form-group">
            <label htmlFor="report-month">
              Reporting Month
            </label>

            <input
              id="report-month"
              className="form-control"
              type="month"
              min="2000-01"
              max={getCurrentMonth()}
              value={reportMonth}
              onChange={(event) => {
                const value = event.target.value;

                if (
                  value &&
                  value >= "2000-01" &&
                  value <= getCurrentMonth()
                ) {
                  setReportMonth(value);
                  setProgramme("all");
                }
              }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="student-search">
              Search Student
            </label>

            <input
              id="student-search"
              className="form-control"
              type="text"
              placeholder="Enter student name"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <div className="form-group">
            <label htmlFor="programme-filter">
              Programme
            </label>

            <select
              id="programme-filter"
              className="form-control"
              value={programme}
              onChange={(event) =>
                setProgramme(event.target.value)
              }
            >
              <option value="all">
                All Programmes
              </option>

              {programmes.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="status-filter">
              Progress Status
            </label>

            <select
              id="status-filter"
              className="form-control"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value)
              }
            >
              <option value="all">All Statuses</option>
              <option value="Target Achieved">
                Target Achieved
              </option>
              <option value="Approaching Target">
                Approaching Target
              </option>
              <option value="Making Progress">
                Making Progress
              </option>
              <option value="Getting Started">
                Getting Started
              </option>
              <option value="Not Started">
                Not Started
              </option>
              <option value="Target Not Configured">
                Target Not Configured
              </option>
            </select>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            marginTop: "15px",
          }}
        >
          <button
            className="btn btn-primary"
            disabled={loading}
            onClick={() =>
              setRefresh((previous) => previous + 1)
            }
          >
            Refresh Report
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => {
              setSearch("");
              setStatus("all");
              setProgramme("all");
              setReportMonth(getCurrentMonth());
            }}
          >
            Reset Filters
          </button>
        </div>
      </section>

      {/* LOADING AND ERROR MESSAGES */}

      {loading && (
        <div className="card">
          Loading student progress...
        </div>
      )}

      {message && (
        <div
          className="card"
          role="alert"
          style={{ color: "#dc2626" }}
        >
          {message}
        </div>
      )}

      {!loading && !message && (
        <>

          {/* PERFORMANCE STATISTICS */}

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

          {notConfigured > 0 && (
            <div
              className="card"
              style={{
                color: "#b45309",
                marginBottom: "20px",
              }}
            >
              {notConfigured} student(s) have no
              configured monthly lesson target.
            </div>
          )}

          {/* STUDENT PROGRESS TABLE */}

          <section className="card">
            <h2>Monthly Student Performance</h2>

            <p style={{ color: "#64748b" }}>
              Reporting period: {reportMonth}
              {" | "}
              Showing {filteredStudents.length} of{" "}
              {students.length} approved students.
            </p>

            {filteredStudents.length === 0 ? (
              <p>No matching student records.</p>
            ) : (
              <div
                className="table-wrapper"
                style={{ overflowX: "auto" }}
              >
                <table
                  className="data-table"
                  style={{ minWidth: "950px" }}
                >
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>Student Name</th>
                      <th>Programme</th>
                      <th>Target</th>
                      <th>Completed</th>
                      <th>Remaining</th>
                      <th>Achievement</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredStudents.map(
                      (student, index) => {
                        const colour =
                          getProgressColour(student);

                        const percentage =
                          student.achievement_percentage;

                        return (
                          <tr key={student.student_id}>
                            <td>{index + 1}</td>

                            <td>
                              <strong>
                                {student.first_name}{" "}
                                {student.surname}
                              </strong>
                            </td>

                            <td>{student.programme}</td>

                            <td>
                              {student.monthly_target ?? "—"}
                            </td>

                            <td
                              style={{
                                color: "#15803d",
                                fontWeight: "bold",
                              }}
                            >
                              {student.completed_lessons}
                            </td>

                            <td>
                              {student.remaining_lessons ?? "—"}
                            </td>

                            <td
                              style={{ minWidth: "150px" }}
                            >
                              {percentage === null ? (
                                "—"
                              ) : (
                                <>
                                  <strong
                                    style={{ color: colour }}
                                  >
                                    {percentage}%
                                  </strong>

                                  <div
                                    className="progress-track"
                                    style={{
                                      marginTop: "8px",
                                    }}
                                  >
                                    <div
                                      className="progress-fill"
                                      style={{
                                        background: colour,
                                        width: `${
                                          Math.min(
                                            Number(percentage),
                                            100
                                          )
                                        }%`,
                                      }}
                                    />
                                  </div>
                                </>
                              )}
                            </td>

                            <td>
                              <span
                                style={{
                                  color: colour,
                                  fontWeight: "bold",
                                  fontSize: "13px",
                                }}
                              >
                                {student.progress_status}
                              </span>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* REPORT NOTICE */}

          <section
            className="card"
            style={{
              marginTop: "24px",
              borderLeft: "5px solid #2563eb",
            }}
          >
            <h3>Reporting Information</h3>

            <p>
              Progress is calculated from unique lesson
              completion records for the selected calendar
              month using South African time.
            </p>

            <p>
              Historical reports use current programme
              targets and student approval statuses.
            </p>

            <p>
              Lesson completion alone does not determine
              stipend eligibility or assessment competency.
            </p>
          </section>
        </>
      )}
    </div>
  );
}

export default AdminProgress;
