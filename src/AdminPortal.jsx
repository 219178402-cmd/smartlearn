
import { useState } from "react";
import AdminDashboard from "./AdminDashboard";
import ModuleManagement from "./ModuleManagement";
import LearningMaterials from "./LearningMaterials";
import AdminAttendance from "./AdminAttendance";

function AdminPortal({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState("students");

  const tabs = [
    ["students", "Students"],
    ["modules", "Modules"],
    ["materials", "Learning Materials"],
    ["attendance", "Attendance"]
  ];

  const buttonStyle = {
    padding: "12px 20px",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "15px",
    fontWeight: "bold"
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

          <small>Administrator Portal</small>

          <p style={{ marginBottom: 0 }}>
            {user?.email}
          </p>
        </div>

        <button
          onClick={onLogout}
          style={{
            ...buttonStyle,
            background: "#dc2626"
          }}
        >
          Logout
        </button>
      </header>

      {/* Administrator navigation */}

      <nav
        style={{
          background: "#0f172a",
          padding: "15px",
          display: "flex",
          flexWrap: "wrap",
          gap: "10px"
        }}
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            style={{
              ...buttonStyle,
              background:
                activeTab === id
                  ? "#2563eb"
                  : "#334155"
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Student management */}

      {activeTab === "students" && (
        <AdminDashboard
          user={user}
          onLogout={onLogout}
        />
      )}

      {/* Module management */}

      {activeTab === "modules" && (
        <ModuleManagement />
      )}

      {/* Learning materials */}

      {activeTab === "materials" && (
        <LearningMaterials />
      )}

      {/* Attendance management */}

      {activeTab === "attendance" && (
        <AdminAttendance />
      )}

    </div>
  );
}

export default AdminPortal;
