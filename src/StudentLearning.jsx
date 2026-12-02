
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

function StudentLearning({ user }) {
  const [student, setStudent] = useState(null);
  const [modules, setModules] = useState([]);
  const [selectedModule, setSelectedModule] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetchLearning();
  }, [user?.id]);

  async function fetchLearning() {
    setLoading(true);
    setMessage("");
    setStudent(null);
    setModules([]);
    setSelectedModule(null);
    setSelectedMaterial(null);
    setMaterials([]);

    try {
      if (!user?.id) {
        throw new Error("Please log in again.");
      }

      const { data: profile, error: profileError } =
        await supabase
          .from("students")
          .select("first_name, surname, programme, approval_status")
          .eq("id", user.id)
          .single();

      if (profileError) throw profileError;

      if (profile.approval_status !== "approved") {
        throw new Error("Your account is not approved.");
      }

      setStudent(profile);

      const { data: programme, error: programmeError } =
        await supabase
          .from("programmes")
          .select("id, name")
          .eq("name", profile.programme)
          .eq("active", true)
          .single();

      if (programmeError) throw programmeError;

      const { data, error } = await supabase
        .from("modules")
        .select("*")
        .eq("programme_id", programme.id)
        .eq("published", true)
        .order("module_number");

      if (error) throw error;

      setModules(data || []);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function openModule(module) {
    setSelectedModule(module);
    setSelectedMaterial(null);
    setMaterials([]);
    setLoadingMaterials(true);
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("learning_materials")
        .select("*")
        .eq("module_id", module.id)
        .eq("published", true)
        .order("sort_order");

      if (error) throw error;

      setMaterials(data || []);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoadingMaterials(false);
    }
  }

  function backToModules() {
    setSelectedModule(null);
    setSelectedMaterial(null);
    setMaterials([]);
    setMessage("");
  }

  function safeResourceUrl(value) {
    try {
      const url = new URL(value);

      return url.protocol === "https:"
        ? url.href
        : null;

    } catch {
      return null;
    }
  }

  const buttonStyle = {
    padding: "12px 18px",
    background: "#2563eb",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "15px"
  };

  const cardStyle = {
    background: "white",
    padding: "25px",
    borderRadius: "10px",
    marginBottom: "20px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
  };

  const typeLabels = {
    lesson: "Written Lesson",
    pdf: "PDF Document",
    video: "Video",
    link: "External Resource"
  };

  const typeIcons = {
    lesson: "📖",
    pdf: "📄",
    video: "▶️",
    link: "🔗"
  };

  return (
    <section
      style={{
        padding: "25px",
        background: "#f1f5f9",
        color: "#1e293b",
        fontFamily: "Arial",
        minHeight: "80vh"
      }}
    >
      <h2>My Learning</h2>

      {message && (
        <p
          role="alert"
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: "15px",
            borderRadius: "6px"
          }}
        >
          {message}
        </p>
      )}

      {loading ? (
        <p>Loading your learning programme...</p>
      ) : (
        <>
          {student && (
            <div
              style={{
                ...cardStyle,
                background: "#1e3a8a",
                color: "white"
              }}
            >
              <h2>{student.programme}</h2>

              <p>
                Welcome, {student.first_name}{" "}
                {student.surname}
              </p>

              <p>Registered Learning Programme</p>

              <p>
                Available Modules: {modules.length}
              </p>
            </div>
          )}

          {/* Display available modules */}

          {!selectedModule && (
            <>
              <h3>Available Modules</h3>

              {modules.length === 0 ? (
                <div style={cardStyle}>
                  <p>
                    No modules have been published yet.
                  </p>

                  <button
                    onClick={fetchLearning}
                    style={buttonStyle}
                  >
                    Refresh
                  </button>
                </div>
              ) : (
                modules.map(module => (
                  <div
                    key={module.id}
                    style={cardStyle}
                  >
                    <small>
                      Module {module.module_number}
                    </small>

                    <h3 style={{ color: "#1e3a8a" }}>
                      {module.title}
                    </h3>

                    <p>{module.description}</p>

                    <button
                      onClick={() => openModule(module)}
                      style={buttonStyle}
                    >
                      Open Module
                    </button>
                  </div>
                ))
              )}
            </>
          )}

          {/* Display module learning materials */}

          {selectedModule && !selectedMaterial && (
            <>
              <button
                onClick={backToModules}
                disabled={loadingMaterials}
                style={{
                  ...buttonStyle,
                  background: "#475569"
                }}
              >
                Back to Modules
              </button>

              <h2>{selectedModule.title}</h2>

              <p>{selectedModule.description}</p>

              <h3>Learning Materials</h3>

              {loadingMaterials ? (
                <p>Loading learning materials...</p>
              ) : materials.length === 0 ? (
                <div style={cardStyle}>
                  <p>
                    No learning materials have been
                    published for this module yet.
                  </p>
                </div>
              ) : (
                materials.map(material => (
                  <div
                    key={material.id}
                    style={cardStyle}
                  >
                    <small>
                      {typeLabels[material.material_type]}
                    </small>

                    <h3>
                      {typeIcons[material.material_type]}{" "}
                      {material.title}
                    </h3>

                    <button
                      onClick={() =>
                        setSelectedMaterial(material)
                      }
                      style={buttonStyle}
                    >
                      Open Material
                    </button>
                  </div>
                ))
              )}
            </>
          )}

          {/* Display selected learning material */}

          {selectedMaterial && (
            <>
              <button
                onClick={() => setSelectedMaterial(null)}
                style={{
                  ...buttonStyle,
                  background: "#475569"
                }}
              >
                Back to Learning Materials
              </button>

              <div
                style={{
                  ...cardStyle,
                  marginTop: "20px"
                }}
              >
                <small>
                  {typeLabels[selectedMaterial.material_type]}
                </small>

                <h2 style={{ color: "#1e3a8a" }}>
                  {selectedMaterial.title}
                </h2>

                <hr />

                {selectedMaterial.material_type === "lesson" ? (
                  <div
                    style={{
                      whiteSpace: "pre-wrap",
                      lineHeight: "1.9",
                      fontSize: "17px",
                      overflowWrap: "anywhere"
                    }}
                  >
                    {selectedMaterial.content}
                  </div>
                ) : (
                  <>
                    <p>
                      Open the learning resource using
                      the button below.
                    </p>

                    {safeResourceUrl(
                      selectedMaterial.resource_url
                    ) ? (
                      <a
                        href={safeResourceUrl(
                          selectedMaterial.resource_url
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          ...buttonStyle,
                          display: "inline-block",
                          textDecoration: "none"
                        }}
                      >
                        {selectedMaterial.material_type === "pdf"
                          ? "Open PDF Document"
                          : selectedMaterial.material_type === "video"
                          ? "Watch Video"
                          : "Open Resource"}
                      </a>
                    ) : (
                      <p>Resource unavailable.</p>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

export default StudentLearning;
