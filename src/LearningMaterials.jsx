
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

const emptyForm = {
  title: "",
  material_type: "lesson",
  content: "",
  resource_url: "",
  sort_order: 1
};

function LearningMaterials() {
  const [modules, setModules] = useState([]);
  const [selectedModule, setSelectedModule] = useState("");
  const [materials, setMaterials] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchModules();
  }, []);

  useEffect(() => {
    if (selectedModule) {
      fetchMaterials(selectedModule);
    }
  }, [selectedModule]);

  async function fetchModules() {
    try {
      const { data: programme, error: programmeError } =
        await supabase
          .from("programmes")
          .select("id")
          .eq("name", "Auditing")
          .single();

      if (programmeError) throw programmeError;

      const { data, error } = await supabase
        .from("modules")
        .select("id, title, module_number")
        .eq("programme_id", programme.id)
        .order("module_number");

      if (error) throw error;

      setModules(data || []);

      if (data?.length > 0) {
        setSelectedModule(data[0].id);
      }

    } catch (error) {
      setMessage(error.message);
    }
  }

  async function fetchMaterials(moduleId) {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("learning_materials")
        .select("*")
        .eq("module_id", moduleId)
        .order("sort_order");

      if (error) throw error;

      setMaterials(data || []);

    } catch (error) {
      setMaterials([]);
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function handleChange(e) {
    setForm(previous => ({
      ...previous,
      [e.target.name]: e.target.value
    }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function changeModule(e) {
    setMaterials([]);
    setSelectedModule(e.target.value);
    setMessage("");
    resetForm();
  }

  async function saveMaterial(e) {
    e.preventDefault();
    setMessage("");

    if (!selectedModule) {
      setMessage("Please select a module.");
      return;
    }

    if (!form.title.trim()) {
      setMessage("Please enter a material title.");
      return;
    }

    if (form.material_type === "lesson") {
      if (!form.content.trim()) {
        setMessage("Please enter lesson content.");
        return;
      }
    } else {
      try {
        const url = new URL(form.resource_url);

        if (url.protocol !== "https:") {
          throw new Error();
        }
      } catch {
        setMessage("Please enter a valid HTTPS URL.");
        return;
      }
    }

    setSaving(true);

    try {
      const materialData = {
        module_id: selectedModule,
        title: form.title.trim(),
        material_type: form.material_type,
        content:
          form.material_type === "lesson"
            ? form.content.trim()
            : null,
        resource_url:
          form.material_type !== "lesson"
            ? form.resource_url.trim()
            : null,
        sort_order: Number(form.sort_order)
      };

      if (editingId) {
        const { error } = await supabase
          .from("learning_materials")
          .update(materialData)
          .eq("id", editingId)
          .eq("module_id", selectedModule)
          .select("id")
          .single();

        if (error) throw error;

        setMessage("Learning material updated.");

      } else {
        const { error } = await supabase
          .from("learning_materials")
          .insert({
            ...materialData,
            published: false
          });

        if (error) throw error;

        setMessage("Learning material saved as draft.");
      }

      resetForm();
      await fetchMaterials(selectedModule);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  function editMaterial(material) {
    setEditingId(material.id);

    setForm({
      title: material.title,
      material_type: material.material_type,
      content: material.content || "",
      resource_url: material.resource_url || "",
      sort_order: material.sort_order
    });

    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function togglePublish(material) {
    const newStatus = !material.published;

    if (!window.confirm(
      newStatus
        ? "Publish this learning material?"
        : "Unpublish this learning material?"
    )) return;

    setSaving(true);
    setMessage("");

    try {
      const { error } = await supabase
        .from("learning_materials")
        .update({ published: newStatus })
        .eq("id", material.id)
        .select("id")
        .single();

      if (error) throw error;

      setMessage(
        newStatus
          ? "Material published."
          : "Material unpublished."
      );

      await fetchMaterials(selectedModule);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteMaterial(material) {
    const confirmed = window.confirm(
      `Permanently delete "${material.title}"?`
    );

    if (!confirmed) return;

    setSaving(true);
    setMessage("");

    try {
      const { error } = await supabase
        .from("learning_materials")
        .delete()
        .eq("id", material.id)
        .select("id")
        .single();

      if (error) throw error;

      if (editingId === material.id) {
        resetForm();
      }

      setMessage("Learning material deleted.");
      await fetchMaterials(selectedModule);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  const inputStyle = {
    display: "block",
    width: "100%",
    padding: "12px",
    marginTop: "6px",
    marginBottom: "18px",
    border: "1px solid #cbd5e1",
    borderRadius: "6px",
    boxSizing: "border-box",
    fontSize: "15px"
  };

  const buttonStyle = {
    padding: "10px 16px",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    margin: "4px"
  };

  const cardStyle = {
    background: "white",
    padding: "22px",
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

  return (
    <section
      style={{
        padding: "25px",
        background: "#f1f5f9",
        color: "#1e293b",
        fontFamily: "Arial"
      }}
    >
      <h2>Learning Materials Management</h2>
      <p>Auditing Programme</p>

      <div style={cardStyle}>
        <label>Select Module</label>

        <select
          value={selectedModule}
          onChange={changeModule}
          disabled={saving || loading}
          style={inputStyle}
        >
          <option value="" disabled>
            Select a module
          </option>

          {modules.map(module => (
            <option key={module.id} value={module.id}>
              Module {module.module_number}: {module.title}
            </option>
          ))}
        </select>
      </div>

      {message && (
        <p
          role="status"
          style={{
            padding: "12px",
            background: "#dbeafe",
            borderRadius: "6px"
          }}
        >
          {message}
        </p>
      )}

      <div style={cardStyle}>
        <h3>
          {editingId
            ? "Edit Learning Material"
            : "Add Learning Material"}
        </h3>

        <form onSubmit={saveMaterial}>

          <label>Material Title</label>

          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="e.g. What is Auditing?"
            required
            style={inputStyle}
          />

          <label>Material Type</label>

          <select
            name="material_type"
            value={form.material_type}
            onChange={handleChange}
            style={inputStyle}
          >
            <option value="lesson">Written Lesson</option>
            <option value="pdf">PDF Document</option>
            <option value="video">Video</option>
            <option value="link">External Resource</option>
          </select>

          {form.material_type === "lesson" ? (
            <>
              <label>Lesson Content</label>

              <textarea
                name="content"
                value={form.content}
                onChange={handleChange}
                rows="12"
                placeholder="Enter the complete lesson here..."
                required
                style={inputStyle}
              />
            </>
          ) : (
            <>
              <label>Resource URL</label>

              <input
                type="url"
                name="resource_url"
                value={form.resource_url}
                onChange={handleChange}
                placeholder="https://..."
                required
                style={inputStyle}
              />
            </>
          )}

          <label>Display Order</label>

          <input
            type="number"
            name="sort_order"
            value={form.sort_order}
            onChange={handleChange}
            min="1"
            required
            style={inputStyle}
          />

          <button
            type="submit"
            disabled={saving || loading || !selectedModule}
            style={{
              ...buttonStyle,
              background: "#2563eb"
            }}
          >
            {saving
              ? "Saving..."
              : editingId
              ? "Save Changes"
              : "Save as Draft"}
          </button>

          {editingId && (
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
          )}

        </form>
      </div>

      <h3>Existing Learning Materials</h3>

      {loading ? (
        <p>Loading materials...</p>
      ) : materials.length === 0 ? (
        <div style={cardStyle}>
          <p>No learning materials added to this module yet.</p>
        </div>
      ) : (
        materials.map(material => (
          <div key={material.id} style={cardStyle}>

            <small>
              Material {material.sort_order} |{" "}
              {typeLabels[material.material_type]}
            </small>

            <h3 style={{ color: "#1e3a8a" }}>
              {material.title}
            </h3>

            {material.material_type === "lesson" ? (
              <p style={{ whiteSpace: "pre-wrap" }}>
                {material.content?.slice(0, 250)}
                {material.content?.length > 250 ? "..." : ""}
              </p>
            ) : (
              <p style={{ overflowWrap: "anywhere" }}>
                {material.resource_url}
              </p>
            )}

            <p
              style={{
                color: material.published
                  ? "#16a34a"
                  : "#d97706",
                fontWeight: "bold"
              }}
            >
              {material.published
                ? "Published"
                : "Unpublished"}
            </p>

            <button
              onClick={() => editMaterial(material)}
              disabled={saving}
              style={{
                ...buttonStyle,
                background: "#2563eb"
              }}
            >
              Edit
            </button>

            <button
              onClick={() => togglePublish(material)}
              disabled={saving}
              style={{
                ...buttonStyle,
                background: material.published
                  ? "#d97706"
                  : "#16a34a"
              }}
            >
              {material.published
                ? "Unpublish"
                : "Publish"}
            </button>

            <button
              onClick={() => deleteMaterial(material)}
              disabled={saving}
              style={{
                ...buttonStyle,
                background: "#dc2626"
              }}
            >
              Delete
            </button>

          </div>
        ))
      )}
    </section>
  );
}

export default LearningMaterials;
