
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import ContractAssignments from "./ContractAssignments";
import "./App.css";

const initialForm = {
  programme_id: "",
  title: "",
  description: "",
  contract_content: "",
  version: 1,
};

function AdminContracts() {
  const [programmes, setProgrammes] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [preview, setPreview] = useState(null);

  const [selectedContract, setSelectedContract] =
    useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const savingRef = useRef(false);

  // FETCH RECORDS

  async function fetchRecords(table, columns) {
    const records = [];
    const pageSize = 500;
    let offset = 0;

    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) throw error;

      records.push(...(data || []));

      if (!data || data.length < pageSize) {
        break;
      }

      offset += pageSize;
    }

    return records;
  }

  // LOAD CONTRACTS

  async function loadContracts() {
    setLoading(true);
    setMessage("");

    try {
      const [programmeData, contractData] =
        await Promise.all([
          fetchRecords(
            "programmes",
            "id, name, display_name, active"
          ),
          fetchRecords("contracts", "*"),
        ]);

      setProgrammes(programmeData);

      setContracts(
        contractData.sort(
          (a, b) =>
            new Date(b.created_at) -
            new Date(a.created_at)
        )
      );
    } catch (error) {
      setMessage(
        error.message || "Unable to load contracts."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadContracts();
  }, []);

  // UPDATE FORM

  function updateForm(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function resetForm() {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
    setPreview(null);
  }

  function openCreateForm() {
    setForm(initialForm);
    setEditingId(null);
    setPreview(null);
    setMessage("");
    setSuccess("");
    setShowForm(true);
  }

  // PROGRAMME NAME

  function getProgrammeName(programmeId) {
    const programme = programmes.find(
      (item) => item.id === programmeId
    );

    return (
      programme?.display_name ||
      programme?.name ||
      "Unknown Programme"
    );
  }

  // FORMAT DATE

  function formatDate(value) {
    if (!value) return "Not published";

    return new Intl.DateTimeFormat("en-ZA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Johannesburg",
    }).format(new Date(value));
  }

  // EDIT DRAFT

  function editContract(contract) {
    if (
      contract.published ||
      savingRef.current
    ) {
      return;
    }

    setEditingId(contract.id);

    setForm({
      programme_id: contract.programme_id,
      title: contract.title,
      description: contract.description || "",
      contract_content: contract.contract_content,
      version: contract.version,
    });

    setShowForm(true);
    setPreview(null);
    setMessage("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // CREATE NEW VERSION

  function createNewVersion(contract) {
    if (savingRef.current) return;

    const matchingVersions = contracts.filter(
      (item) =>
        item.programme_id === contract.programme_id &&
        item.title === contract.title
    );

    const nextVersion =
      Math.max(
        contract.version,
        ...matchingVersions.map(
          (item) => item.version
        )
      ) + 1;

    setEditingId(null);

    setForm({
      programme_id: contract.programme_id,
      title: contract.title,
      description: contract.description || "",
      contract_content: contract.contract_content,
      version: nextVersion,
    });

    setShowForm(true);
    setPreview(null);
    setMessage("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // SAVE CONTRACT

  async function saveContract(event) {
    event.preventDefault();

    if (savingRef.current) return;

    setMessage("");
    setSuccess("");

    const version = Number(form.version);

    if (!form.programme_id) {
      setMessage("Select a learnership programme.");
      return;
    }

    if (!form.title.trim()) {
      setMessage("Enter a contract title.");
      return;
    }

    if (!form.contract_content.trim()) {
      setMessage("Enter the full contract content.");
      return;
    }

    if (
      !Number.isInteger(version) ||
      version < 1
    ) {
      setMessage("Enter a valid contract version.");
      return;
    }

    savingRef.current = true;
    setSaving(true);

    try {
      if (editingId) {
        const { error } = await supabase.rpc(
          "update_contract",
          {
            p_contract_id: editingId,
            p_title: form.title.trim(),
            p_description: form.description.trim(),
            p_contract_content:
              form.contract_content,
          }
        );

        if (error) throw error;

        setSuccess(
          "Contract updated successfully."
        );
      } else {
        const { error } = await supabase.rpc(
          "create_contract",
          {
            p_programme_id: form.programme_id,
            p_title: form.title.trim(),
            p_description: form.description.trim(),
            p_contract_content:
              form.contract_content,
            p_version: version,
          }
        );

        if (error) throw error;

        setSuccess(
          "Draft contract created successfully."
        );
      }

      resetForm();
      await loadContracts();

    } catch (error) {
      setMessage(
        error.message || "Unable to save contract."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // PUBLISH CONTRACT

  async function publishContract(contract) {
    if (
      savingRef.current ||
      contract.published
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Publish "${contract.title}"?\n\n` +
      `Version: ${contract.version}\n\n` +
      "Published contracts cannot be edited. " +
      "Confirm that the agreement has been " +
      "reviewed and approved."
    );

    if (!confirmed) return;

    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setSuccess("");

    try {
      const { error } = await supabase.rpc(
        "publish_contract",
        {
          p_contract_id: contract.id,
        }
      );

      if (error) throw error;

      setPreview(null);

      setSuccess(
        "Contract published successfully."
      );

      await loadContracts();

    } catch (error) {
      setMessage(
        error.message || "Unable to publish contract."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // PREVIEW CONTRACT

  function previewContract(contract) {
    setPreview({ ...contract });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // OPEN CONTRACT ASSIGNMENTS

  function openAssignments(contract) {
    if (
      !contract.published ||
      savingRef.current ||
      showForm
    ) {
      return;
    }

    setPreview(null);
    setMessage("");
    setSuccess("");
    setSelectedContract(contract);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // RETURN TO CONTRACT MANAGEMENT

  function closeAssignments() {
    setSelectedContract(null);
    loadContracts();

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // SEARCH AND FILTER

  const filteredContracts = contracts.filter(
    (contract) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        contract.title.toLowerCase().includes(query) ||
        getProgrammeName(contract.programme_id)
          .toLowerCase()
          .includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "draft" &&
          !contract.published) ||
        (filter === "published" &&
          contract.published);

      return matchesSearch && matchesFilter;
    }
  );

  const publishedCount = contracts.filter(
    (contract) => contract.published
  ).length;

  const statistics = [
    {
      icon: "📑",
      label: "Total Contracts",
      value: contracts.length,
      colour: "#2563eb",
    },
    {
      icon: "📝",
      label: "Draft Contracts",
      value: contracts.length - publishedCount,
      colour: "#d97706",
    },
    {
      icon: "✅",
      label: "Published Contracts",
      value: publishedCount,
      colour: "#15803d",
    },
  ];

  // DISPLAY ASSIGNMENT PAGE

  if (selectedContract) {
    return (
      <ContractAssignments
        key={selectedContract.id}
        contract={selectedContract}
        onBack={closeAssignments}
      />
    );
  }

  return (
    <div>

      {/* PAGE HEADER */}

      <section className="welcome-banner">
        <div className="welcome-label">
          SMARTLEARN | NEMISA ADMINISTRATION
        </div>

        <h1>Contract Management</h1>

        <p>
          Create, publish and distribute electronic
          learnership agreements.
        </p>
      </section>

      {/* MESSAGES */}

      {message && (
        <div
          className="card"
          role="alert"
          style={{
            color: "#dc2626",
            borderLeft: "5px solid #dc2626",
            marginBottom: "20px",
          }}
        >
          {message}
        </div>
      )}

      {success && (
        <div
          className="card"
          role="status"
          style={{
            color: "#15803d",
            borderLeft: "5px solid #15803d",
            marginBottom: "20px",
          }}
        >
          {success}
        </div>
      )}

      {/* STATISTICS */}

      {!loading && (
        <section className="dashboard-grid">
          {statistics.map((stat) => (
            <article
              className="stat-card"
              key={stat.label}
            >
              <div className="stat-icon">
                {stat.icon}
              </div>

              <h2 style={{ color: stat.colour }}>
                {stat.value}
              </h2>

              <p>{stat.label}</p>
            </article>
          ))}
        </section>
      )}

      {/* CREATE BUTTON */}

      <button
        className="btn btn-primary"
        disabled={saving || loading}
        style={{ marginBottom: "24px" }}
        onClick={() =>
          showForm ? resetForm() : openCreateForm()
        }
      >
        {showForm
          ? "Close Form"
          : "+ Create New Contract"}
      </button>

      {/* CONTRACT PREVIEW */}

      {preview && (
        <section
          className="card"
          style={{
            marginBottom: "24px",
            borderTop: "5px solid #2563eb",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <h2>Contract Preview</h2>

            <button
              className="btn btn-secondary"
              onClick={() => setPreview(null)}
            >
              Close Preview
            </button>
          </div>

          <div
            style={{
              border: "1px solid #e2e8f0",
              padding: "clamp(16px, 4vw, 40px)",
              borderRadius: "8px",
              background: "#ffffff",
              marginTop: "20px",
            }}
          >
            <div style={{ textAlign: "center" }}>
              <h2 style={{ color: "#0f172a" }}>
                NEMISA
              </h2>

              <p>SMARTLEARN</p>

              <hr />

              <h2>{preview.title}</h2>

              <p>
                {getProgrammeName(
                  preview.programme_id
                )}
              </p>

              <p>
                Version {preview.version}
              </p>
            </div>

            <hr />

            <div
              style={{
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                lineHeight: "1.9",
                paddingTop: "20px",
                color: "#1e293b",
              }}
            >
              {preview.contract_content ||
                "No contract content entered."}
            </div>

            <div
              style={{
                marginTop: "40px",
                borderTop: "1px solid #cbd5e1",
                paddingTop: "20px",
              }}
            >
              <h3>Student Signature</h3>

              <p>
                Full Name: ____________________
              </p>

              <p>
                Signature: ____________________
              </p>

              <p>
                Date: ________________________
              </p>

              <small style={{ color: "#64748b" }}>
                Unsigned contract preview.
              </small>
            </div>
          </div>
        </section>
      )}

      {/* CREATE OR EDIT CONTRACT */}

      {showForm && (
        <section
          className="card"
          style={{
            marginBottom: "24px",
            borderTop: editingId
              ? "5px solid #d97706"
              : "5px solid #2563eb",
          }}
        >
          <h2>
            {editingId
              ? "Edit Draft Contract"
              : "Create New Contract"}
          </h2>

          <form onSubmit={saveContract}>
            <fieldset
              disabled={saving || loading}
              style={{
                border: "none",
                margin: 0,
                padding: 0,
                minWidth: 0,
              }}
            >

              <div className="form-group">
                <label htmlFor="contract-programme">
                  Learnership Programme
                </label>

                <select
                  id="contract-programme"
                  className="form-control"
                  name="programme_id"
                  value={form.programme_id}
                  onChange={updateForm}
                  disabled={Boolean(editingId)}
                  required
                >
                  <option value="">
                    Select programme
                  </option>

                  {programmes
                    .filter(
                      (programme) =>
                        programme.active ||
                        programme.id ===
                          form.programme_id
                    )
                    .map((programme) => (
                      <option
                        key={programme.id}
                        value={programme.id}
                      >
                        {programme.display_name ||
                          programme.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="contract-title">
                  Contract Title
                </label>

                <input
                  id="contract-title"
                  className="form-control"
                  name="title"
                  value={form.title}
                  onChange={updateForm}
                  placeholder="e.g. Learnership Agreement"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="contract-version">
                  Contract Version
                </label>

                <input
                  id="contract-version"
                  className="form-control"
                  name="version"
                  type="number"
                  min="1"
                  step="1"
                  value={form.version}
                  onChange={updateForm}
                  disabled={Boolean(editingId)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="contract-description">
                  Description
                </label>

                <textarea
                  id="contract-description"
                  className="form-control"
                  name="description"
                  value={form.description}
                  onChange={updateForm}
                  rows={3}
                  placeholder="Brief description"
                />
              </div>

              <div className="form-group">
                <label htmlFor="contract-content">
                  Full Contract Content
                </label>

                <textarea
                  id="contract-content"
                  className="form-control"
                  name="contract_content"
                  value={form.contract_content}
                  onChange={updateForm}
                  rows={20}
                  placeholder="Paste the complete agreement here..."
                  style={{
                    lineHeight: "1.8",
                    resize: "vertical",
                  }}
                  required
                />

                <small style={{ color: "#64748b" }}>
                  {form.contract_content.length}
                  {" characters"}
                </small>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  className="btn btn-success"
                  type="submit"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Save Draft"}
                </button>

                <button
                  className="btn btn-primary"
                  type="button"
                  onClick={() =>
                    previewContract(form)
                  }
                >
                  Preview Contract
                </button>

                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={resetForm}
                >
                  Cancel
                </button>
              </div>

            </fieldset>
          </form>
        </section>
      )}

      {/* SEARCH AND FILTER */}

      <section
        className="card"
        style={{ marginBottom: "24px" }}
      >
        <h2>Manage Contracts</h2>

        <div className="dashboard-grid">

          <div className="form-group">
            <label htmlFor="contract-search">
              Search Contracts
            </label>

            <input
              id="contract-search"
              className="form-control"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search title or programme"
            />
          </div>

          <div className="form-group">
            <label htmlFor="contract-filter">
              Contract Status
            </label>

            <select
              id="contract-filter"
              className="form-control"
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value)
              }
            >
              <option value="all">
                All Contracts
              </option>

              <option value="draft">
                Draft Contracts
              </option>

              <option value="published">
                Published Contracts
              </option>
            </select>
          </div>

        </div>

        <button
          className="btn btn-secondary"
          onClick={loadContracts}
          disabled={loading || saving}
        >
          Refresh Contracts
        </button>
      </section>

      {/* CONTRACT LIST */}

      {loading ? (
        <div className="card">
          Loading contracts...
        </div>
      ) : (
        <section className="module-grid">

          {filteredContracts.length === 0 && (
            <div className="card">
              No contracts found.
            </div>
          )}

          {filteredContracts.map((contract) => (
            <article
              key={contract.id}
              className="module-card"
            >
              <div className="module-header">
                <div style={{ fontSize: "32px" }}>
                  📄
                </div>

                <small>
                  {getProgrammeName(
                    contract.programme_id
                  )}
                </small>

                <h3>{contract.title}</h3>

                <small>
                  Version {contract.version}
                </small>
              </div>

              <div className="module-body">

                <span
                  style={{
                    display: "inline-block",
                    padding: "6px 12px",
                    borderRadius: "20px",
                    fontWeight: "600",
                    fontSize: "13px",
                    background: contract.published
                      ? "#dcfce7"
                      : "#fef3c7",
                    color: contract.published
                      ? "#166534"
                      : "#92400e",
                  }}
                >
                  {contract.published
                    ? "Published"
                    : "Draft"}
                </span>

                <p
                  style={{
                    overflowWrap: "anywhere",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {contract.description ||
                    "No description provided."}
                </p>

                <p>
                  <strong>Created:</strong>{" "}
                  {formatDate(contract.created_at)}
                </p>

                <p>
                  <strong>Published:</strong>{" "}
                  {formatDate(contract.published_at)}
                </p>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    marginTop: "20px",
                  }}
                >

                  <button
                    className="btn btn-primary"
                    disabled={saving}
                    onClick={() =>
                      previewContract(contract)
                    }
                  >
                    View Contract
                  </button>

                  {!contract.published && (
                    <>
                      <button
                        className="btn btn-secondary"
                        disabled={saving || showForm}
                        onClick={() =>
                          editContract(contract)
                        }
                      >
                        Edit Draft
                      </button>

                      <button
                        className="btn btn-success"
                        disabled={saving || showForm}
                        onClick={() =>
                          publishContract(contract)
                        }
                      >
                        Publish Contract
                      </button>
                    </>
                  )}

                  {contract.published && (
                    <>

                      {/* NEW ASSIGNMENT BUTTON */}

                      <button
                        className="btn btn-success"
                        disabled={saving || showForm}
                        onClick={() =>
                          openAssignments(contract)
                        }
                      >
                        👥 Assign Contract
                      </button>

                      <button
                        className="btn btn-secondary"
                        disabled={saving || showForm}
                        onClick={() =>
                          openAssignments(contract)
                        }
                      >
                        📊 View Signature Register
                      </button>

                      <button
                        className="btn btn-secondary"
                        disabled={saving || showForm}
                        onClick={() =>
                          createNewVersion(contract)
                        }
                      >
                        Create New Version
                      </button>

                      <div
                        style={{
                          padding: "12px",
                          background: "#f1f5f9",
                          borderRadius: "8px",
                          textAlign: "center",
                          color: "#64748b",
                          fontSize: "13px",
                        }}
                      >
                        🔒 Published contract locked
                      </div>

                    </>
                  )}

                </div>
              </div>
            </article>
          ))}

        </section>
      )}

      {/* MANAGEMENT NOTICE */}

      <div
        className="card"
        style={{
          marginTop: "24px",
          borderLeft: "5px solid #2563eb",
        }}
      >
        <h3>Contract Management Notice</h3>

        <p>
          Published agreements cannot be edited.
          Create a new version when changes
          are required.
        </p>

        <p>
          Assign published contracts to approved
          students and monitor their signature status.
        </p>

        <p>
          Student electronic signing will be
          enabled in the next development stage.
        </p>
      </div>

    </div>
  );
}

export default AdminContracts;
