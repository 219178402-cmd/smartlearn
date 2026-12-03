
import { useState, useEffect } from "react";
import AdminDashboard from "./AdminDashboard";
import ModuleManagement from "./ModuleManagement";
import LearningMaterials from "./LearningMaterials";
import AdminAttendance from "./AdminAttendance";
import AdminProgress from "./AdminProgress";
import AdminAssessments from "./AdminAssessments";
import AdminContracts from "./AdminContracts";
import AdminDocuments from "./AdminDocuments";
import AdminBanking from "./AdminBanking";
import "./App.css";

const adminTabs = [
  {
    id: "students",
    label: "Students",
    icon: "👥",
  },
  {
    id: "modules",
    label: "Modules",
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
  {
    id: "contracts",
    label: "Documents & Contracts",
    icon: "📁",
  },
  {
    id: "documents",
    label: "Document Verification",
    icon: "📄",
  },
  {
    id: "banking",
    label: "Banking Details",
    icon: "🏦",
  },
];

function AdminPortal({ user, onLogout }) {
  const [activeTab, setActiveTab] =
    useState("students");

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  // NAVIGATION

  function navigateTo(tab) {
    setActiveTab(tab);
    setSidebarOpen(false);

    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  }

  // CLOSE SIDEBAR USING ESCAPE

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

  const currentTab = adminTabs.find(
    (tab) => tab.id === activeTab
  );

  return (
    <div className="app-layout">

      {/* MOBILE SIDEBAR OVERLAY */}

      <div
        className={
          sidebarOpen
            ? "sidebar-overlay open"
            : "sidebar-overlay"
        }
        onClick={() => setSidebarOpen(false)}
      />

      {/* ADMINISTRATOR SIDEBAR */}

      <aside
        id="admin-sidebar"
        className={
          sidebarOpen
            ? "sidebar open"
            : "sidebar"
        }
        style={{
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
        }}
      >

        {/* BRANDING */}

        <div
          className="sidebar-brand"
          style={{ flexShrink: 0 }}
        >
          <div
            style={{
              fontSize: "30px",
              marginBottom: "8px",
            }}
          >
            🎓
          </div>

          <h2>SmartLearn</h2>

          <p>NEMISA Administration</p>

          <button
            className="mobile-menu-button"
            aria-label="Close navigation"
            onClick={() =>
              setSidebarOpen(false)
            }
          >
            ✕
          </button>
        </div>

        <div
          className="sidebar-label"
          style={{ flexShrink: 0 }}
        >
          ADMINISTRATION
        </div>

        {/* NAVIGATION */}

        <nav
          className="sidebar-nav"
          aria-label="Administrator navigation"
          style={{
            flex: "1 0 auto",
            overflow: "visible",
          }}
        >
          {adminTabs.map((tab) => (
            <button
              key={tab.id}
              className={
                activeTab === tab.id
                  ? "nav-button active"
                  : "nav-button"
              }
              aria-current={
                activeTab === tab.id
                  ? "page"
                  : undefined
              }
              onClick={() =>
                navigateTo(tab.id)
              }
              style={{
                flexShrink: 0,
                whiteSpace: "normal",
              }}
            >
              <span>{tab.icon}</span>

              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* SIDEBAR FOOTER */}

        <div
          className="sidebar-footer"
          style={{ flexShrink: 0 }}
        >

          <div
            style={{
              padding: "12px",
              marginBottom: "12px",
              background:
                "rgba(255,255,255,0.06)",
              borderRadius: "10px",
            }}
          >
            <strong>Administrator</strong>

            <p
              style={{
                fontSize: "12px",
                opacity: 0.7,
                overflowWrap: "anywhere",
              }}
            >
              {user?.email ||
                "SmartLearn Management"}
            </p>
          </div>

          <button
            className="nav-button"
            onClick={onLogout}
            style={{
              color: "#fca5a5",
            }}
          >
            <span>🚪</span>
            <span>Logout</span>
          </button>

        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">

        {/* TOP NAVIGATION */}

        <header className="topbar">

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              minWidth: 0,
            }}
          >
            <button
              className="mobile-menu-button"
              aria-label="Open navigation"
              aria-controls="admin-sidebar"
              aria-expanded={sidebarOpen}
              onClick={() =>
                setSidebarOpen(true)
              }
            >
              ☰
            </button>

            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: "20px",
                }}
              >
                {currentTab?.label ||
                  "Administration"}
              </h2>

              <small
                style={{
                  color: "#64748b",
                }}
              >
                SmartLearn Management Portal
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
                width: "42px",
                height: "42px",
                borderRadius: "50%",
                background: "#1e40af",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: "bold",
                flexShrink: 0,
              }}
            >
              A
            </div>
          </div>

        </header>

        {/* ADMINISTRATOR PAGES */}

        <div className="page-content">

          {activeTab === "students" && (
            <AdminDashboard user={user} />
          )}

          {activeTab === "modules" && (
            <ModuleManagement />
          )}

          {activeTab === "materials" && (
            <LearningMaterials />
          )}

          {activeTab === "attendance" && (
            <AdminAttendance />
          )}

          {activeTab === "progress" && (
            <AdminProgress />
          )}

          {activeTab === "assessments" && (
            <AdminAssessments />
          )}

          {activeTab === "contracts" && (
            <AdminContracts />
          )}

          {activeTab === "documents" && (
            <AdminDocuments />
          )}

          {activeTab === "banking" && (
            <AdminBanking />
          )}

        </div>

        {/* FOOTER */}

        <footer className="app-footer">
          <p>
            © {new Date().getFullYear()} SmartLearn
            | NEMISA Administration Portal
          </p>

          <small>
            Learnership Management System
          </small>
        </footer>

      </main>
    </div>
  );
}

export default AdminPortal;
