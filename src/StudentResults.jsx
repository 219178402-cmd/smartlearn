
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

export default function StudentResults() {

  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState([]);

  const [loading, setLoading] = useState(true);
  const [feedbackLoading, setFeedbackLoading] =
    useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");


  // ==========================================
  // LOAD RELEASED STUDENT RESULTS
  // ==========================================

  async function loadResults() {

    setLoading(true);
    setError("");

    try {

      const { data, error } = await supabase.rpc(
        "get_student_assessment_results"
      );

      if (error) throw error;

      setResults(data || []);

    } catch (err) {

      setResults([]);
      setError(err.message);

    } finally {

      setLoading(false);

    }

  }

  useEffect(() => {

    loadResults();

  }, []);


  // ==========================================
  // LOAD QUESTION FEEDBACK
  // ==========================================

  async function viewResult(result) {

    setSelected(result);
    setFeedback([]);
    setFeedbackLoading(true);
    setError("");

    try {

      const { data, error } = await supabase.rpc(

        "get_student_assessment_feedback",

        {
          p_attempt_id: result.attempt_id
        }

      );

      if (error) throw error;

      setFeedback(data || []);

    } catch (err) {

      setError(err.message);

    } finally {

      setFeedbackLoading(false);

    }

  }


  // ==========================================
  // FORMAT DATE
  // ==========================================

  function formatDate(value) {

    if (!value) return "Not available";

    return new Date(value).toLocaleString("en-ZA", {

      timeZone: "Africa/Johannesburg",

      dateStyle: "medium",

      timeStyle: "short"

    });

  }


  // ==========================================
  // FORMAT PERCENTAGE
  // ==========================================

  function formatPercentage(value) {

    if (value == null) return "—";

    return `${Number(value).toFixed(2)}%`;

  }


  // ==========================================
  // RETURN TO RESULTS DASHBOARD
  // ==========================================

  function closeResult() {

    setSelected(null);
    setFeedback([]);
    setError("");

  }


  // ==========================================
  // PERFORMANCE STATISTICS
  // ==========================================

  const totalResults = results.length;

  const passedCount = results.filter(

    result => result.passed

  ).length;

  const failedCount = results.filter(

    result => !result.passed

  ).length;

  const averagePercentage = totalResults

    ? results.reduce(

        (total, result) =>

          total + Number(result.percentage),

        0

      ) / totalResults

    : null;

  const highestPercentage = totalResults

    ? Math.max(

        ...results.map(

          result => Number(result.percentage)

        )

      )

    : null;

  const passRate = totalResults

    ? passedCount / totalResults * 100

    : null;


  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredResults = results.filter(result => {

    const text = [

      result.assessment_title,

      result.module_title,

      `Module ${result.module_number}`

    ].join(" ").toLowerCase();

    const matchesSearch = text.includes(

      search.trim().toLowerCase()

    );

    const matchesFilter =

      filter === "all"

      ||

      (filter === "passed" && result.passed)

      ||

      (filter === "failed" && !result.passed);

    return matchesSearch && matchesFilter;

  });


  // ==========================================
  // INDIVIDUAL ASSESSMENT RESULT
  // ==========================================

  if (selected) {

    return (

      <div>

        <button
          className="btn btn-secondary"
          disabled={feedbackLoading}
          onClick={closeResult}
        >

          ← Back to My Results

        </button>


        {/* RESULT HEADER */}

        <div
          className="welcome-banner"
          style={{ marginTop: 20 }}
        >

          <p>

            MODULE {selected.module_number}

          </p>

          <h1>

            {selected.assessment_title}

          </h1>

          <p>

            {selected.module_title}

          </p>

          <p>

            Official Released Assessment Result

          </p>

        </div>


        {/* ERROR MESSAGE */}

        {error && (

          <div
            className="card"
            role="alert"
            style={{
              background: "#fee2e2",
              color: "#dc2626"
            }}
          >

            {error}

            <button
              className="btn btn-secondary"
              disabled={feedbackLoading}
              onClick={() => viewResult(selected)}
            >

              Retry

            </button>

          </div>

        )}


        {/* FINAL RESULT */}

        <div
          className="card"
          style={{

            textAlign: "center",

            padding: 35,

            borderTop: selected.passed

              ? "5px solid #16a34a"

              : "5px solid #dc2626"

          }}
        >

          <div style={{ fontSize: 55 }}>

            {selected.passed ? "🏆" : "📚"}

          </div>

          <h2>Final Assessment Result</h2>

          <h1 style={{

            fontSize: 60,

            margin: "15px 0",

            color: selected.passed

              ? "#15803d"

              : "#dc2626"

          }}>

            {formatPercentage(selected.percentage)}

          </h1>

          <span style={{

            display: "inline-block",

            padding: "10px 25px",

            borderRadius: 30,

            fontWeight: "bold",

            background: selected.passed

              ? "#dcfce7"

              : "#fee2e2",

            color: selected.passed

              ? "#15803d"

              : "#dc2626"

          }}>

            {selected.passed

              ? "COMPETENT — PASSED"

              : "NOT YET COMPETENT — FAILED"}

          </span>

          <p style={{
            marginTop: 20,
            lineHeight: 1.8
          }}>

            {selected.passed

              ? "Congratulations! You have successfully achieved the required assessment pass mark."

              : "You have not achieved the required pass mark. Review your feedback and contact your lecturer for further guidance."}

          </p>

        </div>


        {/* RESULT STATISTICS */}

        <div className="dashboard-grid">

          {[
            [
              "📊",
              "Marks Obtained",
              selected.marks_obtained
            ],
            [
              "📝",
              "Total Marks",
              selected.total_marks
            ],
            [
              "🎯",
              "Required Pass Mark",
              `${selected.pass_percentage}%`
            ],
            [
              "📈",
              "Final Percentage",
              formatPercentage(selected.percentage)
            ]
          ].map(([icon, label, value]) => (

            <div
              className="stat-card"
              key={label}
            >

              <div className="stat-icon">

                {icon}

              </div>

              <h2>{value}</h2>

              <p>{label}</p>

            </div>

          ))}

        </div>


        {/* PERFORMANCE BAR */}

        <div className="card">

          <h3>Assessment Performance</h3>

          <div style={{

            position: "relative",

            height: 22,

            background: "#e2e8f0",

            borderRadius: 10,

            margin: "30px 0 15px"

          }}>

            <div style={{

              width: `${
                Math.max(
                  0,
                  Math.min(
                    Number(selected.percentage),
                    100
                  )
                )
              }%`,

              height: "100%",

              borderRadius: 10,

              background: selected.passed

                ? "#16a34a"

                : "#dc2626"

            }}/>

            <div style={{

              position: "absolute",

              left: `${
                Number(selected.pass_percentage)
              }%`,

              top: -8,

              height: 38,

              width: 3,

              background: "#0f172a"

            }}/>

          </div>

          <div style={{

            display: "flex",

            justifyContent: "space-between",

            color: "#64748b",

            fontSize: 13

          }}>

            <span>0%</span>

            <span>

              Pass Mark: {selected.pass_percentage}%

            </span>

            <span>100%</span>

          </div>

        </div>


        {/* ASSESSMENT RECORD */}

        <div className="card">

          <h3>Assessment Information</h3>

          <div className="table-wrapper">

            <table className="data-table">

              <tbody>

                <tr>

                  <th>Assessment</th>

                  <td>

                    {selected.assessment_title}

                  </td>

                </tr>

                <tr>

                  <th>Module</th>

                  <td>

                    {selected.module_number}
                    {" — "}
                    {selected.module_title}

                  </td>

                </tr>

                <tr>

                  <th>Started</th>

                  <td>

                    {formatDate(selected.started_at)}

                  </td>

                </tr>

                <tr>

                  <th>Submitted</th>

                  <td>

                    {formatDate(selected.submitted_at)}

                  </td>

                </tr>

                <tr>

                  <th>Marked</th>

                  <td>

                    {formatDate(selected.marked_at)}

                  </td>

                </tr>

                <tr>

                  <th>Result Status</th>

                  <td style={{

                    color: "#15803d",

                    fontWeight: "bold"

                  }}>

                    Released

                  </td>

                </tr>

              </tbody>

            </table>

          </div>

        </div>


        {/* QUESTION FEEDBACK HEADER */}

        <div className="card">

          <h2>Question-by-Question Feedback</h2>

          <p>

            Review your submitted answers, marks
            awarded and lecturer feedback to improve
            your understanding.

          </p>

        </div>


        {/* QUESTION FEEDBACK */}

        {feedbackLoading ? (

          <div className="card">

            Loading assessment feedback...

          </div>

        ) : error ? (

          <div className="card">

            Feedback could not be loaded.
            Use the Retry button above.

          </div>

        ) : feedback.length === 0 ? (

          <div className="card">

            No question feedback is available.

          </div>

        ) : (

          feedback.map(question => {

            const awarded =

              question.marks_awarded == null

                ? null

                : Number(question.marks_awarded);

            const maximum =

              Number(question.maximum_marks);

            const fullMarks = awarded === maximum;

            const zeroMarks = awarded === 0;

            const colour = awarded === null

              ? "#64748b"

              : fullMarks

                ? "#15803d"

                : zeroMarks

                  ? "#dc2626"

                  : "#b45309";

            return (

              <div
                className="card"
                key={question.question_number}
                style={{

                  borderLeft: `4px solid ${colour}`

                }}
              >

                <div style={{

                  display: "flex",

                  justifyContent: "space-between",

                  alignItems: "center",

                  flexWrap: "wrap",

                  gap: 12

                }}>

                  <h3>

                    Question {question.question_number}

                  </h3>

                  <strong style={{

                    color: colour,

                    fontSize: 20

                  }}>

                    {awarded ?? "—"}/{maximum}

                  </strong>

                </div>


                <p style={{

                  color: "#64748b",

                  textTransform: "capitalize",

                  fontSize: 13

                }}>

                  {question.question_type.replaceAll(
                    "_", " "
                  )}

                </p>


                {/* QUESTION TEXT */}

                <p style={{

                  whiteSpace: "pre-wrap",

                  overflowWrap: "anywhere",

                  lineHeight: 1.8,

                  fontWeight: 500

                }}>

                  {question.question_text}

                </p>


                {/* STUDENT ANSWER */}

                <div style={{

                  background: "#f1f5f9",

                  padding: 18,

                  borderRadius: 10,

                  margin: "15px 0"

                }}>

                  <h4>Your Answer</h4>

                  <p style={{

                    whiteSpace: "pre-wrap",

                    overflowWrap: "anywhere",

                    lineHeight: 1.8

                  }}>

                    {question.student_answer?.trim()

                      ? question.student_answer

                      : "No answer submitted."}

                  </p>

                </div>


                {/* QUESTION OUTCOME */}

                <p style={{

                  color: colour,

                  fontWeight: "bold"

                }}>

                  {awarded === null

                    ? "Mark unavailable"

                    : fullMarks

                      ? "✓ Full marks awarded"

                      : zeroMarks

                        ? "No marks awarded"

                        : "Partial marks awarded"}

                </p>


                {/* ADMINISTRATOR FEEDBACK */}

                <div style={{

                  background: "#eff6ff",

                  padding: 18,

                  borderRadius: 10,

                  border: "1px solid #bfdbfe"

                }}>

                  <h4 style={{
                    color: "#1e40af"
                  }}>

                    Lecturer Feedback

                  </h4>

                  <p style={{

                    whiteSpace: "pre-wrap",

                    overflowWrap: "anywhere",

                    lineHeight: 1.8

                  }}>

                    {question.feedback?.trim()

                      ? question.feedback

                      : "No additional feedback provided."}

                  </p>

                </div>

              </div>

            );

          })

        )}


        {/* BACK BUTTON */}

        <div className="card">

          <button
            className="btn btn-primary"
            disabled={feedbackLoading}
            onClick={closeResult}
          >

            ← Return to My Results

          </button>

        </div>

      </div>

    );

  }


  // ==========================================
  // STUDENT RESULTS DASHBOARD
  // ==========================================

  return (

    <div>


      {/* WELCOME HEADER */}

      <div className="welcome-banner">

        <h1>My Academic Results</h1>

        <p>

          Monitor your assessment performance,
          achievements and academic development.

        </p>

      </div>


      {/* ERROR MESSAGE */}

      {error && (

        <div
          className="card"
          role="alert"
          style={{

            background: "#fee2e2",

            color: "#dc2626"

          }}
        >

          {error}

        </div>

      )}


      {/* ACADEMIC STATISTICS */}

      <div className="dashboard-grid">

        {[
          [
            "📋",
            "Released Results",
            totalResults,
            "#1e40af"
          ],
          [
            "🏆",
            "Assessments Passed",
            passedCount,
            "#15803d"
          ],
          [
            "📚",
            "Assessments Failed",
            failedCount,
            "#dc2626"
          ],
          [
            "📊",
            "Average Percentage",
            formatPercentage(averagePercentage),
            "#7c3aed"
          ],
          [
            "⭐",
            "Highest Percentage",
            formatPercentage(highestPercentage),
            "#b45309"
          ],
          [
            "🎯",
            "Assessment Pass Rate",
            formatPercentage(passRate),
            "#0d9488"
          ]
        ].map(([icon, label, value, colour]) => (

          <div
            className="stat-card"
            key={label}
          >

            <div className="stat-icon">

              {icon}

            </div>

            <h2 style={{
              color: colour
            }}>

              {loading || error ? "—" : value}

            </h2>

            <p>{label}</p>

          </div>

        ))}

      </div>


      {/* PERFORMANCE SUMMARY */}

      {!loading && !error && totalResults > 0 && (

        <div className="card">

          <h2>Academic Performance Summary</h2>

          <div style={{

            display: "flex",

            height: 25,

            borderRadius: 10,

            overflow: "hidden",

            margin: "20px 0"

          }}>

            <div style={{

              width: `${passRate}%`,

              background: "#16a34a"

            }}/>

            <div style={{

              width: `${100 - passRate}%`,

              background: "#dc2626"

            }}/>

          </div>

          <div style={{

            display: "flex",

            justifyContent: "space-between",

            flexWrap: "wrap",

            gap: 12

          }}>

            <strong style={{
              color: "#15803d"
            }}>

              ● Passed: {passedCount}

            </strong>

            <strong style={{
              color: "#dc2626"
            }}>

              ● Failed: {failedCount}

            </strong>

          </div>

          <p style={{

            color: "#64748b",

            marginTop: 15

          }}>

            This summary includes released assessment
            results only. The average percentage gives
            equal weight to each assessment.

          </p>

        </div>

      )}


      {/* SEARCH AND FILTER */}

      <div className="card">

        <h3>Assessment Results Register</h3>

        <div style={{

          display: "flex",

          flexWrap: "wrap",

          gap: 12

        }}>

          <input
            className="form-control"
            placeholder="Search module or assessment..."
            value={search}
            onChange={event =>

              setSearch(event.target.value)

            }
            style={{

              flex: "2 1 250px"

            }}
          />

          <select
            className="form-control"
            value={filter}
            onChange={event =>

              setFilter(event.target.value)

            }
            style={{

              flex: "1 1 180px"

            }}
          >

            <option value="all">

              All Results

            </option>

            <option value="passed">

              Passed

            </option>

            <option value="failed">

              Failed

            </option>

          </select>

          <button
            className="btn btn-secondary"
            disabled={loading}
            onClick={loadResults}
          >

            Refresh Results

          </button>

        </div>

      </div>


      {/* RESULTS REGISTER */}

      {loading ? (

        <div className="card">

          Loading your academic results...

        </div>

      ) : error ? (

        <div className="card">

          Results could not be loaded.
          Please refresh and try again.

        </div>

      ) : filteredResults.length === 0 ? (

        <div
          className="card"
          style={{

            textAlign: "center",

            padding: 40

          }}
        >

          <div style={{
            fontSize: 50
          }}>

            📊

          </div>

          <h2>

            No Results Available

          </h2>

          <p>

            {totalResults === 0

              ? "Your assessment results will appear here once marking is completed and the administrator releases them."

              : "No results match your selected search or filter."}

          </p>

        </div>

      ) : (

        <div className="module-grid">

          {filteredResults.map(result => (

            <div
              className="module-card"
              key={result.result_id}
            >

              <div
                className="module-header"
                style={{

                  background: result.passed

                    ? "#15803d"

                    : "#b91c1c"

                }}
              >

                MODULE {result.module_number}

              </div>


              <div className="module-body">

                <h3>

                  {result.assessment_title}

                </h3>

                <p>

                  {result.module_title}

                </p>


                {/* PERCENTAGE */}

                <div style={{

                  textAlign: "center",

                  padding: 20

                }}>

                  <h1 style={{

                    fontSize: 40,

                    color: result.passed

                      ? "#15803d"

                      : "#dc2626"

                  }}>

                    {formatPercentage(result.percentage)}

                  </h1>

                  <span style={{

                    display: "inline-block",

                    borderRadius: 20,

                    padding: "6px 18px",

                    fontWeight: "bold",

                    background: result.passed

                      ? "#dcfce7"

                      : "#fee2e2",

                    color: result.passed

                      ? "#15803d"

                      : "#dc2626"

                  }}>

                    {result.passed ? "PASSED" : "FAILED"}

                  </span>

                </div>


                {/* MARKS */}

                <div className="progress-track">

                  <div
                    className="progress-fill"
                    style={{

                      width: `${
                        Math.max(
                          0,
                          Math.min(
                            Number(result.percentage),
                            100
                          )
                        )
                      }%`,

                      background: result.passed

                        ? "#16a34a"

                        : "#dc2626"

                    }}
                  />

                </div>

                <p>

                  <strong>Marks:</strong>

                  {" "}{result.marks_obtained}

                  /{result.total_marks}

                </p>

                <p>

                  <strong>Pass Mark:</strong>

                  {" "}{result.pass_percentage}%

                </p>

                <p style={{

                  fontSize: 13,

                  color: "#64748b"

                }}>

                  Marked: {formatDate(result.marked_at)}

                </p>

                <button
                  className="btn btn-primary"
                  style={{

                    width: "100%"

                  }}
                  onClick={() => viewResult(result)}
                >

                  View Result & Feedback →

                </button>

              </div>

            </div>

          ))}

        </div>

      )}


      {/* IMPORTANT INFORMATION */}

      <div
        className="instruction-box"
        style={{ marginTop: 25 }}
      >

        <h3>Important Information</h3>

        <p>

          Only assessment results released by the
          administrator are displayed on this page.

          If you have questions about your marks,
          please contact your lecturer or programme
          administrator.

        </p>

      </div>

    </div>

  );

}
