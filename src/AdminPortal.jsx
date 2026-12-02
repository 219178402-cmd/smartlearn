
import { useState } from "react";
import AdminDashboard from "./AdminDashboard";
import ModuleManagement from "./ModuleManagement";
import LearningMaterials from "./LearningMaterials";

function AdminPortal({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState("students");

  const tabs = [
    ["students", "Student Management"],
    ["modules", "Module Management"],
    ["materials", "Learning Materials"]
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f1f5f9",
        fontFamily: "Arial"
      }}
    >
      <nav
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "10px",
          padding: "15px",
          background: "#0f172a"
        }}
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            style={{
              padding: "12px 20px",
              background:
                activeTab === id
                  ? "#2563eb"
                  : "#334155",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontSize: "15px"
            }}
          >
            {label}
          </button>
        ))}

        <button
          onClick={onLogout}
          style={{
            marginLeft: "auto",
            padding: "12px 20px",
            background: "#dc2626",
            color: "white",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer"
          }}
        >
          Logout
        </button>
      </nav>

      {activeTab === "students" && (
        <AdminDashboard
          user={user}
          onLogout={onLogout}
        />
      )}

      {activeTab === "modules" && (
        <ModuleManagement />
      )}

      {activeTab === "materials" && (
        <LearningMaterials />
      )}
    </div>
  );
}

export default AdminPortal;
