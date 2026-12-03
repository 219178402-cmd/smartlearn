
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

import Login from "./Login";
import Register from "./Register";
import AdminPortal from "./AdminPortal";

import StudentLearning from "./StudentLearning";
import StudentProfile from "./StudentProfile";
import StudentAttendance from "./StudentAttendance";
import StudentContracts from "./StudentContracts";
import StudentAssessments from "./StudentAssessments";
import StudentResults from "./StudentResults";

import "./App.css";

// ==========================================
// STUDENT NAVIGATION
// ==========================================

const studentTabs = [
  { id: "dashboard", label: "Dashboard", icon: "🏠" },
  { id: "attendance", label: "My Attendance", icon: "📅" },
  { id: "learning", label: "My Learning", icon: "📚" },
  { id: "assessments", label: "My Assessments", icon: "📝" },
  { id: "results", label: "My Results", icon: "📊" },
  { id: "contracts", label: "Documents & Contracts", icon: "📁" },
  { id: "profile", label: "My Profile", icon: "👤" },
];

// ==========================================
// DASHBOARD QUICK ACCESS
// ==========================================

const quickAccess = [
  {
    id: "attendance",
    title: "My Attendance",
    icon: "📅",
    description: "Sign in, sign out and view attendance.",
    color: "#0d9488",
  },
  {
    id: "learning",
    title: "My Learning",
    icon: "📚",
    description: "Access modules and learning materials.",
    color: "#2563eb",
  },
  {
    id: "assessments",
    title: "My Assessments",
    icon: "📝",
    description: "Complete your programme assessments.",
    color: "#b45309",
  },
  {
    id: "results",
    title: "My Results",
    icon: "📊",
    description: "View released marks and feedback.",
    color: "#7c3aed",
  },
  {
    id: "contracts",
    title: "Documents & Contracts",
    icon: "📁",
    description: "Access contracts and documents.",
    color: "#1e40af",
  },
  {
    id: "profile",
    title: "My Profile",
    icon: "👤",
    description: "Manage your personal information.",
    color: "#475569",
  },
];

// ==========================================
// DAILY MOTIVATIONAL QUOTE
// ==========================================

function getDailyQuote(quotes) {
  if (!Array.isArray(quotes) || quotes.length === 0) {
    return "Discipline today creates opportunities tomorrow.";
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());

  const getPart = (type) =>
    Number(parts.find((part) => part.type === type)?.value);

  const dayNumber = Math.floor(
    Date.UTC(
      getPart("year"),
      getPart("month") - 1,
      getPart("day")
    ) / 86400000
  );

  return quotes[dayNumber % quotes.length];
}

// ==========================================
// MAIN APPLICATION
// ==========================================

function App() {

  const [page, setPage] = useState("login");
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null);

  const [studentTab, setStudentTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [profile, setProfile] = useState(null);
  const [picture, setPicture] = useState("");
  const [programme, setProgramme] = useState(null);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [moduleCount, setModuleCount] = useState(null);
  const [dailyQuote, setDailyQuote] = useState("");

  const [monthlyCompleted, setMonthlyCompleted] = useState(null);
  const [progressError, setProgressError] = useState("");
  const [progressLoading, setProgressLoading] = useState(false);

  // ==========================================
  // LOAD MONTHLY LEARNING PROGRESS
  // ==========================================

  useEffect(() => {

    if (
      role !== "student" ||
      !user?.id ||
      studentTab !== "dashboard"
    ) {
      return;
    }

    let active = true;

    async function loadMonthlyProgress() {

      setProgressLoading(true);
      setProgressError("");
      setMonthlyCompleted(null);

      try {

        const { data, error } = await supabase.rpc(
          "get_monthly_lesson_progress"
        );

        if (error) throw error;

        if (active) {
          setMonthlyCompleted(Number(data));
        }

      } catch (error) {

        if (active) {
          setMonthlyCompleted(null);
          setProgressError(
            "Unable to load monthly progress."
          );
        }

      } finally {

        if (active) {
          setProgressLoading(false);
        }

      }
    }

    loadMonthlyProgress();

    const timer = setInterval(
      loadMonthlyProgress,
      60000
    );

    return () => {
      active = false;
      clearInterval(timer);
    };

  }, [role, user?.id, studentTab]);

  // ==========================================
  // LOAD STUDENT INFORMATION
  // ==========================================

  useEffect(() => {

    if (role !== "student" || !user?.id) return;

    let active = true;

    async function loadDashboard() {

      setLoading(true);
      setMessage("");

      try {

        const {
          data: student,
          error: studentError
        } = await supabase
          .from("students")
          .select("*")
          .eq("id", user.id)
          .single();

        if (studentError) throw studentError;

        if (student.approval_status !== "approved") {
          throw new Error(
            "Your student account is not approved."
          );
        }

        if (!active) return;

        setProfile(student);

        // LOAD PROGRAMME

        const {
          data: programmeData,
          error: programmeError
        } = await supabase
          .from("programmes")
          .select("*")
          .eq("name", student.programme)
          .eq("active", true)
          .single();

        if (programmeError) throw programmeError;

        if (!active) return;

        setProgramme(programmeData);

        // COUNT PUBLISHED MODULES

        const {
          count,
          error: moduleError
        } = await supabase
          .from("modules")
          .select("id", {
            count: "exact",
            head: true,
          })
          .eq("programme_id", programmeData.id)
          .eq("published", true);

        if (moduleError) throw moduleError;

        if (!active) return;

        setModuleCount(count);

        // LOAD PROFILE PICTURE

        if (student.profile_picture) {

          const {
            data: image,
            error: imageError
          } = await supabase.storage
            .from("profile-pictures")
            .createSignedUrl(
              student.profile_picture,
              3600
            );

          if (!imageError && active) {
            setPicture(image.signedUrl);
          }

        }

      } catch (error) {

        if (active) {
          setMessage(error.message);
        }

      } finally {

        if (active) {
          setLoading(false);
        }

      }
    }

    loadDashboard();

    return () => {
      active = false;
    };

  }, [role, user?.id]);

  // ==========================================
  // DAILY MOTIVATIONAL QUOTES
  // ==========================================

  useEffect(() => {

    if (!programme) return;

    function updateQuote() {

      setDailyQuote(
        getDailyQuote(
          programme.motivational_quotes
        )
      );

    }

    updateQuote();

    const timer = setInterval(
      updateQuote,
      60000
    );

    return () => clearInterval(timer);

  }, [programme]);

  // ==========================================
  // MOBILE MENU
  // ==========================================

  useEffect(() => {

    function handleEscape(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };

  }, []);

  // ==========================================
  // LOGIN
  // ==========================================

  function handleLogin(accountRole, accountUser) {

    setProfile(null);
    setPicture("");
    setProgramme(null);
    setModuleCount(null);
    setDailyQuote("");

    setRole(accountRole);
    setUser(accountUser);

    setPage("dashboard");
    setStudentTab("dashboard");
    setSidebarOpen(false);
    setMessage("");

    setLoading(accountRole === "student");
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  async function handleLogout() {

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(
        "Unable to sign out. Please try again."
      );
      return;
    }

    setRole(null);
    setUser(null);
    setProfile(null);
    setProgramme(null);
    setPicture("");
    setModuleCount(null);
    setDailyQuote("");

    setPage("login");
    setStudentTab("dashboard");
    setSidebarOpen(false);
    setMessage("");
  }

  // ==========================================
  // UPDATE STUDENT PROFILE
  // ==========================================

  function handleProfileUpdate(
    updatedProfile,
    imageURL
  ) {
    setProfile(updatedProfile);
    setPicture(imageURL);
  }

  // ==========================================
  // STUDENT NAVIGATION
  // ==========================================

  function navigateTo(tab) {

    setStudentTab(tab);
    setSidebarOpen(false);

    window.scrollTo({
      top: 0,
      behavior: "auto"
    });
  }

  // ==========================================
  // REGISTRATION PAGE
  // ==========================================

  if (page === "register") {

    return (
      <div>

        <div style={{
          maxWidth: "550px",
          margin: "20px auto",
          padding: "15px",
        }}>

          <button
            className="btn btn-primary"
            onClick={() => setPage("login")}
          >
            Back to Login
          </button>

        </div>

        <Register />

      </div>
    );
  }

  // ==========================================
  // ADMINISTRATOR PORTAL
  // ==========================================

  if (page === "dashboard" && role === "admin") {

    return (
      <>
        {message && (
          <p
            role="alert"
            style={{ color: "#dc2626" }}
          >
            {message}
          </p>
        )}

        <AdminPortal
          user={user}
          onLogout={handleLogout}
        />
      </>
    );
  }

  // ==========================================
  // STUDENT PORTAL
  // ==========================================

  if (page === "dashboard" && role === "student") {

    const programmeName =
      programme?.display_name ||
      profile?.programme ||
      "Learning Programme";

    const provider =
      programme?.training_provider ||
      "Training Provider";

    const target =
      programme?.monthly_lesson_target;

    const duration =
      programme?.duration_months;

    const stipend =
      programme?.monthly_stipend != null
        ? new Intl.NumberFormat("en-ZA", {
            style: "currency",
            currency: "ZAR",
            maximumFractionDigits: 0,
          }).format(programme.monthly_stipend)
        : "Not configured";

    const statistics = [

      {
        icon: "📅",
        label: "Programme Duration",
        value: duration
          ? `${duration} Months`
          : "—",
        color: "#2563eb",
      },

      {
        icon: "💰",
        label: "Monthly Stipend",
        value: stipend,
        color: "#15803d",
      },

      {
        icon: "📚",
        label: "Monthly Lesson Target",
        value: target ?? "—",
        color: "#7c3aed",
      },

      {
        icon: "🎯",
        label: "Annual Lesson Target",
        value: target && duration
          ? target * duration
          : "—",
        color: "#0d9488",
      },

      {
        icon: "📖",
        label: "Available Modules",
        value: moduleCount ?? "—",
        color: "#1e40af",
      },

    ];

    return (

      <div className="app-layout">

        {/* MOBILE OVERLAY */}

        <div
          className={
            `sidebar-overlay ${
              sidebarOpen ? "open" : ""
            }`
          }
          onClick={() => setSidebarOpen(false)}
        />

        {/* STUDENT SIDEBAR */}

        <aside
          id="student-sidebar"
          className={
            `sidebar ${
              sidebarOpen ? "open" : ""
            }`
          }
        >

          <div className="sidebar-brand">

            <h1>🎓 SmartLearn</h1>

            <p>Learning Management System</p>

            <p>{provider}</p>

            <button
              className="mobile-menu-button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
            >
              ×
            </button>

          </div>

          <div className="sidebar-label">
            Student Workspace
          </div>

          <nav className="sidebar-nav">

            {studentTabs.map((tab) => (

              <button
                key={tab.id}
                className={
                  `nav-button ${
                    studentTab === tab.id
                      ? "active"
                      : ""
                  }`
                }
                aria-current={
                  studentTab === tab.id
                    ? "page"
                    : undefined
                }
                onClick={() => navigateTo(tab.id)}
              >

                <span aria-hidden="true">
                  {tab.icon}
                </span>

                {tab.label}

              </button>

            ))}

          </nav>

          <div className="sidebar-footer">

            <p>
              Training Provider: {provider}
            </p>

            <p style={{
              fontSize: "12px",
              overflowWrap: "anywhere"
            }}>
              {user?.email}
            </p>

            <button
              className="btn btn-danger"
              style={{ width: "100%" }}
              onClick={handleLogout}
            >
              Logout
            </button>

            <p>Powered by SmartLearn</p>

          </div>

        </aside>

        {/* MAIN WORKSPACE */}

        <div className="main-content">

          {/* TOP NAVIGATION */}

          <header className="topbar">

            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}>

              <button
                className="mobile-menu-button"
                aria-label="Open navigation"
                aria-expanded={sidebarOpen}
                aria-controls="student-sidebar"
                onClick={() =>
                  setSidebarOpen(!sidebarOpen)
                }
              >
                ☰
              </button>

              <div>

                <h2>
                  {
                    studentTabs.find(
                      (tab) => tab.id === studentTab
                    )?.label
                  }
                </h2>

                <small style={{
                  color: "#64748b"
                }}>
                  {programmeName}
                </small>

              </div>

            </div>

            {/* STUDENT PROFILE BUTTON */}

            <button
              onClick={() => navigateTo("profile")}
              className="btn btn-secondary"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >

              {picture ? (

                <img
                  src={picture}
                  alt="Student profile"
                  onError={() => setPicture("")}
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "50%",
                    objectFit: "cover",
                  }}
                />

              ) : (

                <div style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  background: "#1e40af",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "bold",
                }}>
                  {
                    profile?.first_name
                      ?.charAt(0)
                      ?.toUpperCase() || "S"
                  }
                </div>

              )}

              <div>

                <strong>
                  {profile?.first_name || "Student"}
                </strong>

                <div style={{
                  fontSize: "12px",
                  color: "#64748b"
                }}>
                  My Profile
                </div>

              </div>

            </button>

          </header>

          {/* ERROR MESSAGE */}

          {message && (

            <div
              role="alert"
              className="card"
              style={{
                margin: "20px",
                background: "#fee2e2",
                color: "#dc2626",
              }}
            >
              {message}
            </div>

          )}

          {/* LOADING AND APPROVAL */}

          {loading ? (

            <main className="page-content">

              <div className="card">
                Loading your student information...
              </div>

            </main>

          ) : profile?.approval_status !== "approved" ? (

            <main className="page-content">

              <div className="card">
                Your approved student profile is unavailable.
                Please contact the administrator.
              </div>

            </main>

          ) : (

            <main className="page-content">

              {/* =====================================
                  STUDENT DASHBOARD
              ===================================== */}

              {studentTab === "dashboard" && (

                <>

                  <section className="welcome-banner">

                    <div className="welcome-label">
                      Your professional journey starts here
                    </div>

                    <h1>
                      Welcome, {profile.first_name}
                      {" "}
                      {profile.surname}!
                    </h1>

                    <h3>{programmeName}</h3>

                    <p>
                      Training Provider: {provider}
                    </p>

                    <span className="status status-approved">
                      Approved Student
                    </span>

                    <p style={{
                      whiteSpace: "pre-line"
                    }}>
                      {programme?.welcome_message ||
                        "Welcome to your learning journey."}
                    </p>

                    <div className="motivation-quote">

                      <small>DAILY MOTIVATION</small>

                      <div>
                        “{dailyQuote ||
                          "Every lesson is an opportunity to grow."}”
                      </div>

                    </div>

                  </section>

                  {/* PROGRAMME STATISTICS */}

                  <section className="dashboard-grid">

                    {statistics.map((item) => (

                      <article
                        className="stat-card"
                        key={item.label}
                      >

                        <div
                          className="stat-icon"
                          style={{ color: item.color }}
                        >
                          {item.icon}
                        </div>

                        <h2 style={{
                          color: item.color
                        }}>
                          {item.value}
                        </h2>

                        <p>{item.label}</p>

                      </article>

                    ))}

                  </section>

                  {/* MONTHLY LEARNING PROGRESS */}

                  <section
                    className="card"
                    style={{ marginBottom: "24px" }}
                  >

                    <h2>Monthly Learning Progress</h2>

                    <p style={{
                      color: "#64748b"
                    }}>
                      Complete your monthly learning target
                      and remain consistent throughout your
                      learnership.
                    </p>

                    {progressLoading ? (

                      <p>Loading your progress...</p>

                    ) : progressError ? (

                      <p style={{
                        color: "#dc2626"
                      }}>
                        {progressError}
                      </p>

                    ) : monthlyCompleted === null ||
                      !(target > 0) ? (

                      <p>
                        Monthly progress is unavailable.
                      </p>

                    ) : (

                      <>

                        <div className="dashboard-grid">

                          <div className="stat-card">
                            <div className="stat-icon">✅</div>
                            <h2 style={{ color: "#15803d" }}>
                              {monthlyCompleted}
                            </h2>
                            <p>Lessons Completed</p>
                          </div>

                          <div className="stat-card">
                            <div className="stat-icon">📚</div>
                            <h2>
                              {Math.max(
                                target - monthlyCompleted,
                                0
                              )}
                            </h2>
                            <p>Lessons Remaining</p>
                          </div>

                          <div className="stat-card">
                            <div className="stat-icon">🎯</div>
                            <h2 style={{ color: "#7c3aed" }}>
                              {target}
                            </h2>
                            <p>Monthly Target</p>
                          </div>

                          <div className="stat-card">
                            <div className="stat-icon">📈</div>
                            <h2 style={{ color: "#0d9488" }}>
                              {Math.round(
                                (monthlyCompleted / target) * 100
                              )}%
                            </h2>
                            <p>Target Achievement</p>
                          </div>

                        </div>

                        <h3>
                          {monthlyCompleted} / {target} Lessons
                        </h3>

                        <div
                          className="progress-track"
                          role="progressbar"
                          aria-label="Monthly learning progress"
                          aria-valuemin={0}
                          aria-valuemax={target}
                          aria-valuenow={
                            Math.min(monthlyCompleted, target)
                          }
                        >

                          <div
                            className={
                              "progress-fill " +
                              (
                                monthlyCompleted >= target
                                  ? "progress-green"
                                  : monthlyCompleted / target >= 2 / 3
                                    ? "progress-blue"
                                    : monthlyCompleted / target >= 1 / 3
                                      ? "progress-orange"
                                      : "progress-red"
                              )
                            }
                            style={{
                              width: `${
                                Math.min(
                                  (monthlyCompleted / target) * 100,
                                  100
                                )
                              }%`,
                            }}
                          />

                        </div>

                        <p style={{
                          fontWeight: "bold",
                          color:
                            monthlyCompleted >= target
                              ? "#15803d"
                              : "#475569",
                        }}>

                          {monthlyCompleted >= target
                            ? "Congratulations! You have achieved your monthly learning target."
                            : `You have ${
                                target - monthlyCompleted
                              } lessons remaining this month.`}

                        </p>

                        <p style={{
                          color: "#64748b"
                        }}>
                          Reporting month:{" "}
                          {new Intl.DateTimeFormat("en-ZA", {
                            month: "long",
                            year: "numeric",
                            timeZone: "Africa/Johannesburg",
                          }).format(new Date())}
                        </p>

                        <button
                          className="btn btn-primary"
                          onClick={() => navigateTo("learning")}
                        >
                          Continue Learning →
                        </button>

                      </>

                    )}

                  </section>

                  {/* PROGRAMME DESCRIPTION */}

                  <section className="programme-description">

                    <h2>About Your Learnership</h2>

                    <p>
                      {programme?.description ||
                        "Programme information is unavailable."}
                    </p>

                  </section>

                  {/* PROGRAMME INSTRUCTIONS */}

                  <section className="instruction-box">

                    <h3>⚠ Programme Instructions</h3>

                    <p>
                      {programme?.programme_instruction ||
                        "Contact your administrator for instructions."}
                    </p>

                  </section>

                  {/* QUICK ACCESS */}

                  <h2>Quick Access</h2>

                  <section className="dashboard-grid">

                    {quickAccess.map((item) => (

                      <article
                        className="card"
                        key={item.id}
                        style={{
                          borderTop: `4px solid ${item.color}`,
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >

                        <div style={{ fontSize: "32px" }}>
                          {item.icon}
                        </div>

                        <h3 style={{ color: item.color }}>
                          {item.title}
                        </h3>

                        <p style={{ color: "#64748b" }}>
                          {item.description}
                        </p>

                        <button
                          className="btn"
                          style={{
                            background: item.color,
                            color: "white",
                            width: "100%",
                            marginTop: "auto",
                          }}
                          onClick={() => navigateTo(item.id)}
                        >
                          Open
                        </button>

                      </article>

                    ))}

                  </section>

                </>

              )}

              {/* =====================================
                  STUDENT ATTENDANCE
              ===================================== */}

              {studentTab === "attendance" && (
                <StudentAttendance user={user} />
              )}

              {/* =====================================
                  STUDENT LEARNING
              ===================================== */}

              {studentTab === "learning" && (
                <StudentLearning user={user} />
              )}

              {/* =====================================
                  STUDENT ASSESSMENTS
              ===================================== */}

              {studentTab === "assessments" && (
                <StudentAssessments />
              )}

              {/* =====================================
                  STUDENT RESULTS
              ===================================== */}

              {studentTab === "results" && (
                <StudentResults />
              )}

              {/* =====================================
                  DOCUMENTS AND CONTRACTS
              ===================================== */}

              {studentTab === "contracts" && (
                <StudentContracts user={user} />
              )}

              {/* =====================================
                  STUDENT PROFILE
              ===================================== */}

              {studentTab === "profile" && (
                <StudentProfile
                  user={user}
                  onProfileUpdate={handleProfileUpdate}
                />
              )}

            </main>

          )}

          {/* FOOTER */}

          <footer className="app-footer">

            <p>
              {provider} | {programmeName}
            </p>

            <p>
              © {new Date().getFullYear()} SmartLearn.
              All rights reserved.
            </p>

          </footer>

        </div>

      </div>

    );
  }

  // ==========================================
  // DEFAULT LOGIN PAGE
  // ==========================================

  return (
    <Login
      onLogin={handleLogin}
      onRegister={() => setPage("register")}
    />
  );

}

export default App;
