
import { useState, useEffect } from "react";

import AdminDashboard from "./AdminDashboard";
import ModuleManagement from "./ModuleManagement";
import LearningMaterials from "./LearningMaterials";
import AdminAttendance from "./AdminAttendance";
import AdminProgress from "./AdminProgress";
import AdminAssessments from "./AdminAssessments";
import AdminMarking from "./AdminMarking";
import AdminContracts from "./AdminContracts";
import AdminDocuments from "./AdminDocuments";
import AdminBanking from "./AdminBanking";

import "./App.css";

const adminTabs = [

  {
    id: "students",
    label: "Student Management",
    icon: "👥"
  },

  {
    id: "modules",
    label: "Module Management",
    icon: "📚"
  },

  {
    id: "materials",
    label: "Learning Materials",
    icon: "📖"
  },

  {
    id: "attendance",
    label: "Attendance Management",
    icon: "📅"
  },

  {
    id: "progress",
    label: "Student Progress",
    icon: "📈"
  },

  {
    id: "assessments",
    label: "Assessment Management",
    icon: "📝"
  },

  {
    id: "marking",
    label: "Assessment Marking",
    icon: "✍️"
  },

  {
    id: "contracts",
    label: "Documents & Contracts",
    icon: "📁"
  },

  {
    id: "documents",
    label: "Document Verification",
    icon: "📄"
  },

  {
    id: "banking",
    label: "Banking Details",
    icon: "🏦"
  }

];

export default function AdminPortal({
  user,
  onLogout
}) {

  const [activeTab, setActiveTab] =
    useState("students");

  const [sidebarOpen, setSidebarOpen] =
    useState(false);


  // ==========================================
  // NAVIGATION
  // ==========================================

  function navigateTo(tab) {

    setActiveTab(tab);

    setSidebarOpen(false);

    window.scrollTo({
      top: 0,
      behavior: "auto"
    });

  }


  // ==========================================
  // CLOSE MOBILE SIDEBAR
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
  // CURRENT PAGE TITLE
  // ==========================================

  const currentTab = adminTabs.find(

    tab => tab.id === activeTab

  );


  // ==========================================
  // ADMINISTRATOR PORTAL
  // ==========================================

  return (

    <div className="app-layout">


      {/* MOBILE SIDEBAR OVERLAY */}

      <div
        className={
          `sidebar-overlay ${
            sidebarOpen ? "open" : ""
          }`
        }
        onClick={() => setSidebarOpen(false)}
      />


      {/* ADMINISTRATOR SIDEBAR */}

      <aside
        id="admin-sidebar"
        className={
          `sidebar ${
            sidebarOpen ? "open" : ""
          }`
        }
        style={{
          display: "flex",
          flexDirection: "column",
          overflowY: "auto"
        }}
      >


        {/* BRANDING */}

        <div
          className="sidebar-brand"
          style={{
            flexShrink: 0
          }}
        >

          <h1>🎓 SmartLearn</h1>

          <p>Administrator Portal</p>

          <p>NEMISA Administration</p>

          <button
            className="mobile-menu-button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          >

            ×

          </button>

        </div>


        {/* NAVIGATION LABEL */}

        <div
          className="sidebar-label"
          style={{
            flexShrink: 0
          }}
        >

          ADMINISTRATOR WORKSPACE

        </div>


        {/* NAVIGATION BUTTONS */}

        <nav
          className="sidebar-nav"
          style={{
            flex: "1 0 auto",
            overflow: "visible"
          }}
        >

          {adminTabs.map(tab => (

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
              onClick={() =>
                navigateTo(tab.id)
              }
              style={{
                flexShrink: 0,
                whiteSpace: "normal"
              }}
            >

              <span aria-hidden="true">

                {tab.icon}

              </span>

              {tab.label}

            </button>

          ))}

        </nav>


        {/* SIDEBAR FOOTER */}

        <div
          className="sidebar-footer"
          style={{
            flexShrink: 0
          }}
        >

          <p>Signed in as Administrator</p>

          <p style={{
            fontSize: "12px",
            overflowWrap: "anywhere"
          }}>

            {user?.email}

          </p>

          <button
            className="btn btn-danger"
            style={{
              width: "100%"
            }}
            onClick={onLogout}
          >

            Logout

          </button>

          <p>Powered by SmartLearn</p>

        </div>

      </aside>


      {/* MAIN ADMINISTRATOR WORKSPACE */}

      <div className="main-content">


        {/* TOP NAVIGATION */}

        <header className="topbar">

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "12px"
          }}>

            <button
              className="mobile-menu-button"
              aria-label="Open navigation"
              aria-expanded={sidebarOpen}
              aria-controls="admin-sidebar"
              onClick={() =>
                setSidebarOpen(!sidebarOpen)
              }
            >

              ☰

            </button>

            <div>

              <h2>

                {currentTab?.label ||
                  "Administrator Dashboard"}

              </h2>

              <small style={{
                color: "#64748b"
              }}>

                SmartLearn Administration

              </small>

            </div>

          </div>


          {/* ADMINISTRATOR PROFILE */}

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "12px"
          }}>

            <div style={{
              width: "42px",
              height: "42px",
              borderRadius: "50%",
              background: "#1e40af",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "bold"
            }}>

              A

            </div>

            <div>

              <strong>Administrator</strong>

              <div style={{
                color: "#64748b",
                fontSize: "12px"
              }}>

                Management Portal

              </div>

            </div>

          </div>

        </header>


        {/* =====================================
            ADMINISTRATOR PAGE CONTENT
        ===================================== */}

        <main className="page-content">


          {/* STUDENT MANAGEMENT */}

          {activeTab === "students" && (

            <AdminDashboard />

          )}


          {/* MODULE MANAGEMENT */}

          {activeTab === "modules" && (

            <ModuleManagement />

          )}


          {/* LEARNING MATERIALS */}

          {activeTab === "materials" && (

            <LearningMaterials />

          )}


          {/* ATTENDANCE MANAGEMENT */}

          {activeTab === "attendance" && (

            <AdminAttendance />

          )}


          {/* STUDENT PROGRESS */}

          {activeTab === "progress" && (

            <AdminProgress />

          )}


          {/* ASSESSMENT MANAGEMENT */}

          {activeTab === "assessments" && (

            <AdminAssessments />

          )}


          {/* ASSESSMENT MARKING */}

          {activeTab === "marking" && (

            <AdminMarking />

          )}


          {/* DOCUMENTS AND CONTRACTS */}

          {activeTab === "contracts" && (

            <AdminContracts />

          )}


          {/* DOCUMENT VERIFICATION */}

          {activeTab === "documents" && (

            <AdminDocuments />

          )}


          {/* BANKING DETAILS */}

          {activeTab === "banking" && (

            <AdminBanking />

          )}

        </main>


        {/* ADMINISTRATOR FOOTER */}

        <footer className="app-footer">

          <p>

            NEMISA | SmartLearn Administrator Portal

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
