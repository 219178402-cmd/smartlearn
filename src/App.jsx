
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";
import Login from "./Login";
import Register from "./Register";
import AdminPortal from "./AdminPortal";
import StudentLearning from "./StudentLearning";
import StudentProfile from "./StudentProfile";
import StudentAttendance from "./StudentAttendance";

function App() {
  const [page, setPage] = useState("login");
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState("");
  const [studentTab, setStudentTab] = useState("dashboard");

  const [profile, setProfile] = useState(null);
  const [picture, setPicture] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [showID, setShowID] = useState(false);

  // Load student profile

  useEffect(() => {
    if (role !== "student" || !user?.id) return;

    let active = true;

    async function fetchProfile() {
      setProfileLoading(true);
      setMessage("");

      try {
        const { data, error } = await supabase
          .from("students")
          .select("*")
          .eq("id", user.id)
          .single();

        if (error) throw error;
        if (!active) return;

        setProfile(data);
        setPicture("");

        if (data.profile_picture) {
          const { data: image, error: imageError } =
            await supabase.storage
              .from("profile-pictures")
              .createSignedUrl(data.profile_picture, 3600);

          if (imageError) throw imageError;

          if (active) {
            setPicture(image.signedUrl);
          }
        }
      } catch (error) {
        if (active) setMessage(error.message);
      } finally {
        if (active) setProfileLoading(false);
      }
    }

    fetchProfile();

    return () => {
      active = false;
    };
  }, [role, user?.id]);

  // Account login

  function handleLogin(accountRole, accountUser) {
    setProfile(null);
    setPicture("");
    setShowID(false);
    setRole(accountRole);
    setUser(accountUser);
    setPage("dashboard");
    setStudentTab("dashboard");
    setMessage("");
    setProfileLoading(accountRole === "student");
  }

  // Account logout

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage("Unable to sign out. Please try again.");
      return;
    }

    setRole(null);
    setUser(null);
    setProfile(null);
    setPicture("");
    setShowID(false);
    setPage("login");
    setStudentTab("dashboard");
    setMessage("");
  }

  // Update student profile

  function handleProfileUpdate(updatedProfile, imageURL) {
    setProfile(updatedProfile);
    setPicture(imageURL);
  }

  // Protect student ID number on screen

  function maskID(value) {
    if (!value) return "Not available";

    return (
      "•".repeat(Math.max(0, value.length - 4)) +
      value.slice(-4)
    );
  }

  const buttonStyle = {
    padding: "12px 20px",
    backgroundColor: "#2563eb",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "15px"
  };

  const cardStyle = {
    background: "white",
    padding: "25px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
  };

  // Registration page

  if (page === "register") {
    return (
      <div>
        <div
          style={{
            maxWidth: "550px",
            margin: "20px auto",
            padding: "10px"
          }}
        >
          <button
            style={buttonStyle}
            onClick={() => setPage("login")}
          >
            Back to Login
          </button>
        </div>

        <Register />
      </div>
    );
  }

  // Administrator portal

  if (page === "dashboard" && role === "admin") {
    return (
      <>
        {message && (
          <p role="alert" style={{ color: "red" }}>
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

  // Student portal

  if (page === "dashboard" && role === "student") {

    const studentTabs = [
      ["dashboard", "Dashboard"],
      ["attendance", "My Attendance"],
      ["learning", "My Learning"],
      ["assessments", "My Assessments"],
      ["results", "My Results"],
      ["profile", "My Profile"]
    ];

    const dashboardCards = [
      {
        id: "attendance",
        title: "My Attendance",
        description:
          "Sign in, sign out and view your attendance history.",
        icon: "📅"
      },
      {
        id: "learning",
        title: "My Learning",
        description:
          "Access your modules and learning materials.",
        icon: "📚"
      },
      {
        id: "assessments",
        title: "My Assessments",
        description:
          "Complete your programme assessments.",
        icon: "📝"
      },
      {
        id: "results",
        title: "My Results",
        description:
          "View your assessment results.",
        icon: "📊"
      },
      {
        id: "profile",
        title: "My Profile",
        description:
          "View your personal information and update your picture.",
        icon: "👤"
      }
    ];

    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#f1f5f9",
          color: "#1e293b",
          fontFamily: "Arial"
        }}
      >

        {/* Header */}

        <header
          style={{
            background: "#1e3a8a",
            color: "white",
            padding: "20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "15px"
          }}
        >
          <div>
            <h1 style={{ margin: 0 }}>
              SmartLearn
            </h1>

            <small>Student Portal</small>
          </div>

          <button
            onClick={handleLogout}
            style={{
              ...buttonStyle,
              backgroundColor: "#dc2626"
            }}
          >
            Logout
          </button>
        </header>

        {/* Navigation menu */}

        <nav
          style={{
            background: "#0f172a",
            padding: "15px",
            display: "flex",
            flexWrap: "wrap",
            gap: "10px"
          }}
        >
          {studentTabs.map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setStudentTab(id);
                setShowID(false);
              }}
              style={{
                ...buttonStyle,
                backgroundColor:
                  studentTab === id
                    ? "#2563eb"
                    : "#334155"
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        {message && (
          <p
            role="alert"
            style={{
              color: "red",
              padding: "15px"
            }}
          >
            {message}
          </p>
        )}

        {/* Student dashboard */}

        {studentTab === "dashboard" && (
          <main style={{ padding: "30px" }}>

            <h2>Student Dashboard</h2>

            <div
              style={{
                background: "#1e3a8a",
                color: "white",
                padding: "30px",
                borderRadius: "12px",
                marginBottom: "25px",
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "30px"
              }}
            >
              {profileLoading ? (
                <p>Loading student information...</p>
              ) : profile ? (
                <>
                  <div>
                    {picture ? (
                      <img
                        src={picture}
                        alt="Student profile"
                        onError={() => setPicture("")}
                        style={{
                          width: "130px",
                          height: "130px",
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: "4px solid white"
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "130px",
                          height: "130px",
                          borderRadius: "50%",
                          background: "#dbeafe",
                          color: "#1e3a8a",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "45px",
                          fontWeight: "bold"
                        }}
                      >
                        {profile.first_name?.charAt(0)}
                        {profile.surname?.charAt(0)}
                      </div>
                    )}
                  </div>

                  <div>
                    <small>Welcome back</small>

                    <h1 style={{ margin: "10px 0" }}>
                      {profile.first_name} {profile.surname}
                    </h1>

                    <p>
                      <strong>ID Number:</strong>{" "}
                      {showID
                        ? profile.id_number
                        : maskID(profile.id_number)}
                    </p>

                    <button
                      onClick={() => setShowID(!showID)}
                      style={{
                        ...buttonStyle,
                        padding: "6px 12px",
                        fontSize: "13px"
                      }}
                    >
                      {showID ? "Hide ID" : "Show ID"}
                    </button>

                    <p>
                      <strong>Programme:</strong>{" "}
                      {profile.programme}
                    </p>

                    <p>
                      <strong>Email:</strong>{" "}
                      {user?.email}
                    </p>

                    <p
                      style={{
                        color:
                          profile.approval_status === "approved"
                            ? "#86efac"
                            : "#fde68a",
                        fontWeight: "bold",
                        textTransform: "capitalize"
                      }}
                    >
                      Account Status: {profile.approval_status}
                    </p>

                    <button
                      onClick={() => {
                        setStudentTab("profile");
                        setShowID(false);
                      }}
                      style={{
                        ...buttonStyle,
                        background: "white",
                        color: "#1e3a8a"
                      }}
                    >
                      View My Profile
                    </button>
                  </div>
                </>
              ) : (
                <p>Student information unavailable.</p>
              )}
            </div>

            {/* Dashboard cards */}

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "20px"
              }}
            >
              {dashboardCards.map(card => (
                <div key={card.id} style={cardStyle}>

                  <div style={{ fontSize: "35px" }}>
                    {card.icon}
                  </div>

                  <h3 style={{ color: "#2563eb" }}>
                    {card.title}
                  </h3>

                  <p>{card.description}</p>

                  <button
                    onClick={() => {
                      setStudentTab(card.id);
                      setShowID(false);
                    }}
                    style={buttonStyle}
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          </main>
        )}

        {/* Attendance page */}

        {studentTab === "attendance" && (
          <StudentAttendance user={user} />
        )}

        {/* Learning page */}

        {studentTab === "learning" && (
          <StudentLearning user={user} />
        )}

        {/* Assessments page */}

        {studentTab === "assessments" && (
          <main style={{ padding: "30px" }}>
            <h2>My Assessments</h2>

            <div style={cardStyle}>
              <p>Assessment functionality is coming soon.</p>
            </div>
          </main>
        )}

        {/* Results page */}

        {studentTab === "results" && (
          <main style={{ padding: "30px" }}>
            <h2>My Results</h2>

            <div style={cardStyle}>
              <p>Your assessment results will appear here.</p>
            </div>
          </main>
        )}

        {/* Profile page */}

        {studentTab === "profile" && (
          <StudentProfile
            user={user}
            onProfileUpdate={handleProfileUpdate}
          />
        )}

      </div>
    );
  }

  // Login page

  return (
    <Login
      onLogin={handleLogin}
      onRegister={() => setPage("register")}
    />
  );
}

export default App;
