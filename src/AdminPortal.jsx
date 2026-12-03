
import { useState, useEffect } from "react";

import AdminDashboard from "./AdminDashboard";
import ModuleManagement from "./ModuleManagement";
import LearningMaterials from "./LearningMaterials";
import AdminAttendance from "./AdminAttendance";
import AdminProgress from "./AdminProgress";
import AdminAssessments from "./AdminAssessments";

import "./App.css";

const adminTabs = [
  {
    id: "students",
    label: "Student Management",
    icon: "👥",
  },
  {
    id: "modules",
    label: "Module Management",
    icon: "📚",
  },
  {
    id: "materials",
    label: "Learning Materials",
    icon: "📖",
  },
  {
    id: "attendance",
    label: "Attendance",
    icon: "📅",
  },
  {
    id: "progress",
    label: "Student Progress",
    icon: "📊",
  },
  {
    id: "assessments",
    label: "Assessments",
    icon: "📝",
  },
];

function AdminPortal({ user, onLogout }) {

  const [activeTab, setActiveTab] =
    useState("students");

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const currentTab = adminTabs.find(
    (tab) => tab.id === activeTab
  );

  // NAVIGATION

  function navigateTo(tab) {
    setActiveTab(tab);
    setSidebarOpen(false);

    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  }

  // CLOSE MOBILE SIDEBAR

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, []);

  return (
    <div className="app-layout">

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (
        <div
          className="sidebar-overlay open"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ADMIN SIDEBAR */}

      <aside
        id="admin-sidebar"
        className={
          `sidebar ${sidebarOpen ? "open" : ""}`
        }
      >

        {/* BRAND */}

        <div className="sidebar-brand">
          <h2>SmartLearn</h2>
          <p>NEMISA Administration</p>

          <button
            className="mobile-menu-button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          >
            ✕
          </button>
        </div>

        <div className="sidebar-label">
          ADMINISTRATION
        </div>

        {/* NAVIGATION MENU */}

        <nav
          className="sidebar-nav"
          aria-label="Administrator navigation"
        >
          {adminTabs.map((tab) => (
            <button
              key={tab.id}
              className={
                `nav-button ${
                  activeTab === tab.id
                    ? "active"
                    : ""
                }`
              }
              aria-current={
                activeTab === tab.id
                  ? "page"
                  : undefined
              }
              onClick={() => navigateTo(tab.id)}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* SIDEBAR FOOTER */}

        <div className="sidebar-footer">
          <p>Administrator Portal</p>

          <button
            className="nav-button"
            onClick={onLogout}
          >
            🚪 Logout
          </button>
        </div>

      </aside>

      {/* MAIN ADMIN CONTENT */}

      <main className="main-content">

        {/* TOP NAVIGATION BAR */}

        <header className="topbar">

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >

            <button
              className="mobile-menu-button"
              aria-label="Open navigation"
              aria-controls="admin-sidebar"
              aria-expanded={sidebarOpen}
              onClick={() =>
                setSidebarOpen(!sidebarOpen)
              }
            >
              ☰
            </button>

            <div>
              <h3 style={{ margin: 0 }}>
                {currentTab?.label}
              </h3>

              <small style={{ color: "#64748b" }}>
                SmartLearn Administration
              </small>
            </div>

          </div>

          {/* ADMIN PROFILE */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div
              style={{
                background: "#1e40af",
                color: "white",
                borderRadius: "50%",
                width: "40px",
                height: "40px",
                display: "grid",
                placeItems: "center",
                fontWeight: "bold",
              }}
            >
              A
            </div>

            <strong>Admin</strong>
          </div>

        </header>

        {/* ADMIN PAGES */}

        <div className="page-content">

          {/* STUDENT MANAGEMENT */}

          {activeTab === "students" && (
            <AdminDashboard user={user} />
          )}

          {/* MODULE MANAGEMENT */}

          {activeTab === "modules" && (
            <ModuleManagement user={user} />
          )}

          {/* LEARNING MATERIALS */}

          {activeTab === "materials" && (
            <LearningMaterials user={user} />
          )}

          {/* ATTENDANCE */}

          {activeTab === "attendance" && (
            <AdminAttendance user={user} />
          )}

          {/* STUDENT PROGRESS */}

          {activeTab === "progress" && (
            <AdminProgress />
          )}

          {/* ASSESSMENT MANAGEMENT */}

          {activeTab === "assessments" && (
            <AdminAssessments />
          )}

          {/* FOOTER */}

          <footer className="app-footer">
            <p>
              SmartLearn | NEMISA Administration
            </p>

            <small>
              © {new Date().getFullYear()} SmartLearn.
              All rights reserved.
            </small>
          </footer>

        </div>

      </main>

    </div>
  );
}

export default AdminPortal;
