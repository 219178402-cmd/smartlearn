
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

function ModuleManagement() {
  const [modules, setModules] = useState([]);
  const [programme, setProgramme] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    module_number: ""
  });

  useEffect(() => {
    fetchModules();
  }, []);

  async function fetchModules() {
    setLoading(true);

    try {
      const { data: programmeData, error: programmeError } =
        await supabase
          .from("programmes")
          .select("id, name")
          .eq("name", "Auditing")
          .single();

      if (programmeError) throw programmeError;

      setProgramme(programmeData);

      const { data, error } = await supabase
        .from("modules")
        .select("*")
        .eq("programme_id", programmeData.id)
        .order("module_number");

      if (error) throw error;

      setModules(data || []);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  }

  function resetForm() {
    setForm({
      title: "",
      description: "",
      module_number: ""
    });

    setEditingId(null);
    setShowForm(false);
  }

  function createModule() {
    setEditingId(null);
    setMessage("");

    const nextNumber =
      Math.max(0, ...modules.map(m => m.module_number)) + 1;

    setForm({
      title: "",
      description: "",
      module_number: nextNumber
    });

    setShowForm(true);
  }

  function editModule(module) {
    setEditingId(module.id);
    setMessage("");

    setForm({
      title: module.title,
      description: module.description || "",
      module_number: module.module_number
    });

    setShowForm(true);
  }

  async function saveModule(e) {
    e.preventDefault();
    setMessage("");

    if (!programme) {
      setMessage("Auditing programme not found.");
      return;
    }

    if (!form.title.trim()) {
      setMessage("Please enter a module title.");
      return;
    }

    setSaving(true);

    try {
      const moduleData = {
        title: form.title.trim(),
        description: form.description.trim(),
        module_number: Number(form.module_number)
      };

      if (editingId) {
        const { error } = await supabase
          .from("modules")
          .update(moduleData)
          .eq("id", editingId)
          .select("id")
          .single();

        if (error) throw error;

        setMessage("Module successfully updated.");

      } else {
        const { error } = await supabase
          .from("modules")
          .insert({
            ...moduleData,
            programme_id: programme.id,
            published: false
          });

        if (error) throw error;

        setMessage("Module successfully created.");
      }

      resetForm();
      await fetchModules();

    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(module) {
    const newStatus = !module.published;

    const confirmed = window.confirm(
      newStatus
        ? "Publish this module for approved students?"
        : "Unpublish this module?"
    );

    if (!confirmed) return;

    setSaving(true);
    setMessage("");

    try {
      const { error } = await supabase
        .from("modules")
        .update({
          published: newStatus
        })
        .eq("id", module.id)
        .select("id")
        .single();

      if (error) throw error;

      setMessage(
        newStatus
          ? "Module successfully published."
          : "Module successfully unpublished."
      );

      await fetchModules();

    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  const published = modules.filter(
    module => module.published
  ).length;

  const unpublished = modules.length - published;

  const buttonStyle = {
    padding: "10px 16px",
    border: "none",
    borderRadius: "6px",
    color: "white",
    cursor: "pointer",
    margin: "4px"
  };

  const inputStyle = {
    display: "block",
    width: "100%",
    padding: "12px",
    marginTop: "6px",
    marginBottom: "18px",
    border: "1px solid #ccc",
    borderRadius: "6px",
    boxSizing: "border-box"
  };

  const cardStyle = {
    background: "white",
    padding: "22px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
  };

  return (
    <section
      style={{
        padding: "25px",
        background: "#f1f5f9",
        color: "#1e293b",
        fontFamily: "Arial"
      }}
    >
      <h2>Module Management</h2>

      <p>Manage the Auditing learning programme.</p>

      {/* Module statistics */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "15px",
          marginBottom: "25px"
        }}
      >
        {[
          ["Total Modules", modules.length, "#2563eb"],
          ["Published", published, "#16a34a"],
          ["Unpublished", unpublished, "#d97706"]
        ].map(([label, value, color]) => (
          <div
            key={label}
            style={{
              ...cardStyle,
              borderTop: `4px solid ${color}`
            }}
          >
            <p>{label}</p>

            <h1 style={{ color }}>
              {loading ? "..." : value}
            </h1>
          </div>
        ))}
      </div>

      <button
        onClick={createModule}
        disabled={loading || saving || !programme}
        style={{
          ...buttonStyle,
          background: "#2563eb"
        }}
      >
        + Create Module
      </button>

      <button
        onClick={fetchModules}
        disabled={loading || saving}
        style={{
          ...buttonStyle,
          background: "#475569"
        }}
      >
        Refresh
      </button>

      {message && (
        <p
          role="status"
          style={{
            background: "#e2e8f0",
            padding: "12px",
            borderRadius: "6px"
          }}
        >
          {message}
        </p>
      )}

      {/* Create or edit module form */}

      {showForm && (
        <div
          style={{
            ...cardStyle,
            marginTop: "20px",
            marginBottom: "20px"
          }}
        >
          <h3>
            {editingId ? "Edit Module" : "Create Module"}
          </h3>

          <form onSubmit={saveModule}>
            <label>Module Number</label>

            <input
              type="number"
              name="module_number"
              value={form.module_number}
              onChange={handleChange}
              min="1"
              required
              style={inputStyle}
            />

            <label>Module Title</label>

            <input
              type="text"
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              style={inputStyle}
            />

            <label>Module Description</label>

            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows="5"
              style={inputStyle}
            />

            <button
              type="submit"
              disabled={saving}
              style={{
                ...buttonStyle,
                background: "#16a34a"
              }}
            >
              {saving ? "Saving..." : "Save Module"}
            </button>

            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              style={{
                ...buttonStyle,
                background: "#64748b"
              }}
            >
              Cancel
            </button>
          </form>
        </div>
      )}

      {/* Display modules */}

      <h3>Auditing Modules</h3>

      {loading ? (
        <p>Loading modules...</p>
      ) : modules.length === 0 ? (
        <p>No modules found.</p>
      ) : (
        <div
          style={{
            display: "grid",
            gap: "15px"
          }}
        >
          {modules.map(module => (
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

              <p
                style={{
                  color: module.published
                    ? "#16a34a"
                    : "#d97706",
                  fontWeight: "bold"
                }}
              >
                {module.published
                  ? "Published"
                  : "Unpublished"}
              </p>

              <button
                onClick={() => editModule(module)}
                disabled={saving}
                style={{
                  ...buttonStyle,
                  background: "#2563eb"
                }}
              >
                Edit Module
              </button>

              <button
                onClick={() => togglePublish(module)}
                disabled={saving}
                style={{
                  ...buttonStyle,
                  background: module.published
                    ? "#d97706"
                    : "#16a34a"
                }}
              >
                {module.published
                  ? "Unpublish"
                  : "Publish"}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default ModuleManagement;
