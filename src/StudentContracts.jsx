
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import SignaturePad from "./SignaturePad";
import StudentDocuments from "./StudentDocuments";
import "./App.css";

function StudentContracts({ user }) {
  const [contracts, setContracts] = useState([]);
  const [signatures, setSignatures] = useState([]);
  const [selectedContract, setSelectedContract] =
    useState(null);

  const [signatureInput, setSignatureInput] =
    useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [signingError, setSigningError] = useState("");
  const [success, setSuccess] = useState("");
  const [filter, setFilter] = useState("all");

  const savingRef = useRef(false);

  // FETCH DATABASE RECORDS

  async function fetchRecords(table, columns, field) {
    const records = [];
    const pageSize = 500;
    let offset = 0;

    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .eq(field, user.id)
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
      const [contractData, signatureData] =
        await Promise.all([
          fetchRecords(
            "student_contracts",
            `
              id,
              contract_id,
              student_id,
              assigned_at,
              due_date,
              contracts (
                id,
                title,
                description,
                contract_content,
                version,
                published,
                published_at
              )
            `,
            "student_id"
          ),

          fetchRecords(
            "contract_signatures",
            `
              id,
              student_contract_id,
              signer_name,
              signature_type,
              signature_data,
              consent_text,
              signed_at,
              contract_title,
              contract_version,
              contract_snapshot,
              contract_hash
            `,
            "signed_by"
          ),
        ]);

      const availableContracts = contractData
        .filter((item) => item.contracts?.published)
        .sort(
          (a, b) =>
            new Date(b.assigned_at) -
            new Date(a.assigned_at)
        );

      setContracts(availableContracts);
      setSignatures(signatureData);

      setSelectedContract((previous) => {
        if (!previous) return null;

        return (
          availableContracts.find(
            (item) => item.id === previous.id
          ) || null
        );
      });

      return true;

    } catch (error) {
      setContracts([]);
      setSignatures([]);
      setSelectedContract(null);

      setMessage(
        error.message ||
          "Unable to load your contracts."
      );

      return false;

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setSelectedContract(null);
    setSignatureInput(null);
    setSigningError("");
    setSuccess("");

    loadContracts();
  }, [user.id]);

  // SIGNATURE LOOKUP

  const signatureMap = new Map(
    signatures.map((signature) => [
      signature.student_contract_id,
      signature,
    ])
  );

  // CONTRACT STATUS

  function getStatus(assignment) {
    if (signatureMap.has(assignment.id)) {
      return "Signed";
    }

    if (
      assignment.due_date &&
      new Date(assignment.due_date).getTime() <
        Date.now()
    ) {
      return "Overdue";
    }

    return "Awaiting Signature";
  }

  function getStatusColour(status) {
    if (status === "Signed") return "#15803d";
    if (status === "Overdue") return "#dc2626";
    return "#d97706";
  }

  function getStatusBackground(status) {
    if (status === "Signed") return "#dcfce7";
    if (status === "Overdue") return "#fee2e2";
    return "#fef3c7";
  }

  // FORMAT SOUTH AFRICAN DATE AND TIME

  function formatDate(value) {
    if (!value) return "Not specified";

    return new Intl.DateTimeFormat("en-ZA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Johannesburg",
    }).format(new Date(value));
  }

  // OPEN CONTRACT

  function openContract(assignment) {
    if (savingRef.current) return;

    setSelectedContract(assignment);
    setSignatureInput(null);
    setSigningError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function closeContract() {
    if (savingRef.current) return;

    setSelectedContract(null);
    setSignatureInput(null);
    setSigningError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // SUBMIT ELECTRONIC SIGNATURE

  async function submitSignature() {
    if (
      savingRef.current ||
      !selectedContract ||
      !signatureInput?.valid
    ) {
      return;
    }

    if (signatureMap.has(selectedContract.id)) {
      setSigningError(
        "This agreement has already been signed."
      );

      return;
    }

    const confirmed = window.confirm(
      "You are about to electronically sign " +
        selectedContract.contracts.title +
        " (Version " +
        selectedContract.contracts.version +
        ").\n\n" +
        "Your signature will be permanently recorded. " +
        "You will not be able to edit it yourself " +
        "after submission.\n\n" +
        "Do you wish to continue?"
    );

    if (!confirmed) return;

    savingRef.current = true;

    setSaving(true);
    setSigningError("");
    setSuccess("");

    try {
      const { data, error } = await supabase.rpc(
        "sign_contract",
        {
          p_student_contract_id:
            selectedContract.id,

          p_signer_name:
            signatureInput.signerName,

          p_signature_type:
            signatureInput.signatureType,

          p_signature_data:
            signatureInput.signatureData,

          p_consent_given:
            signatureInput.consentGiven,
        }
      );

      if (error) throw error;

      if (!data) {
        throw new Error(
          "Signature confirmation was not received."
        );
      }

      setSignatureInput(null);

      setSuccess(
        "Your agreement has been successfully " +
        "signed and recorded."
      );

      const refreshed = await loadContracts();

      if (!refreshed) {
        setMessage(
          "Your signature was recorded, but the " +
          "contract list could not be refreshed. " +
          "Please refresh before attempting to sign again."
        );
      }

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

    } catch (error) {
      setSigningError(
        error.message ||
          "Unable to confirm signing. " +
          "Refresh your contracts before trying again."
      );

    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // STATISTICS

  const signedCount = contracts.filter(
    (item) => getStatus(item) === "Signed"
  ).length;

  const awaitingCount = contracts.filter(
    (item) =>
      getStatus(item) === "Awaiting Signature"
  ).length;

  const overdueCount = contracts.filter(
    (item) => getStatus(item) === "Overdue"
  ).length;

  const statistics = [
    {
      icon: "📄",
      label: "Assigned Contracts",
      value: contracts.length,
      colour: "#2563eb",
    },
    {
      icon: "✅",
      label: "Signed Contracts",
      value: signedCount,
      colour: "#15803d",
    },
    {
      icon: "✍️",
      label: "Awaiting Signature",
      value: awaitingCount,
      colour: "#d97706",
    },
    {
      icon: "⚠️",
      label: "Overdue Contracts",
      value: overdueCount,
      colour: "#dc2626",
    },
  ];

  const filteredContracts = contracts.filter(
    (item) =>
      filter === "all" ||
      getStatus(item) === filter
  );

  // SUPPORTING DOCUMENTS

  const documents = [
    {
      icon: "🪪",
      title: "Certified ID Copy",
      description:
        "Certified copy of your identity document.",
    },
    {
      icon: "🏦",
      title: "Bank Confirmation Letter",
      description:
        "Official confirmation of your bank account.",
    },
    {
      icon: "🏠",
      title: "Proof of Residence",
      description:
        "Supporting proof of your residential address.",
    },
    {
      icon: "🎓",
      title: "Qualification Certificate",
      description:
        "Copy of your relevant qualification.",
    },
    {
      icon: "📚",
      title: "Academic Record",
      description:
        "Copy of your academic transcript.",
    },
  ];

  // LOADING SCREEN

  if (loading) {
    return (
      <div className="card">
        Loading your contracts...
      </div>
    );
  }

  // FULL CONTRACT READER

  if (selectedContract && !message) {
    const contract = selectedContract.contracts;

    const signature = signatureMap.get(
      selectedContract.id
    );

    const status = getStatus(selectedContract);

    const signedLate =
      signature &&
      selectedContract.due_date &&
      new Date(signature.signed_at).getTime() >
        new Date(
          selectedContract.due_date
        ).getTime();

    return (
      <div>
        <button
          className="btn btn-secondary"
          onClick={closeContract}
          disabled={saving}
          style={{ marginBottom: "20px" }}
        >
          ← Back to My Contracts
        </button>

        <section className="welcome-banner">
          <div className="welcome-label">
            SMARTLEARN | NEMISA
          </div>

          <h1>Learnership Agreement</h1>

          <p>
            Read the complete agreement carefully
            before providing your signature.
          </p>
        </section>

        {success && (
          <div
            className="card"
            role="status"
            style={{
              background: "#f0fdf4",
              color: "#15803d",
              borderLeft: "5px solid #15803d",
              marginBottom: "20px",
            }}
          >
            ✓ {success}
          </div>
        )}

        {/* CONTRACT INFORMATION */}

        <section
          className="card"
          style={{ marginBottom: "24px" }}
        >
          <span
            style={{
              display: "inline-block",
              padding: "8px 14px",
              borderRadius: "20px",
              fontWeight: "600",
              color: getStatusColour(status),
              background: getStatusBackground(status),
            }}
          >
            {status}
          </span>

          <p>
            <strong>Assigned:</strong>{" "}
            {formatDate(
              selectedContract.assigned_at
            )}
          </p>

          <p>
            <strong>Signing Deadline:</strong>{" "}
            {formatDate(
              selectedContract.due_date
            )}
          </p>

          {status === "Overdue" && (
            <div
              style={{
                padding: "15px",
                background: "#fef2f2",
                color: "#dc2626",
                borderRadius: "8px",
              }}
            >
              Your signing deadline has passed.
              You may still sign this agreement,
              but your late submission will be
              recorded.
            </div>
          )}
        </section>

        {/* CONTRACT DOCUMENT */}

        <section
          className="card"
          style={{
            padding: "clamp(16px, 4vw, 48px)",
            marginBottom: "24px",
          }}
        >
          <div
            style={{
              textAlign: "center",
              borderBottom: "2px solid #1e40af",
              paddingBottom: "24px",
            }}
          >
            <h1 style={{ color: "#0f172a" }}>
              NEMISA
            </h1>

            <p>SMARTLEARN</p>

            <h2>
              {signature?.contract_title ||
                contract.title}
            </h2>

            <p>
              Version{" "}
              {signature?.contract_version ||
                contract.version}
            </p>
          </div>

          <div
            style={{
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              lineHeight: "1.9",
              color: "#1e293b",
              paddingTop: "30px",
            }}
          >
            {signature?.contract_snapshot ||
              contract.contract_content}
          </div>

          {/* SIGNED AGREEMENT */}

          {signature && (
            <div
              style={{
                marginTop: "40px",
                paddingTop: "24px",
                borderTop: "2px solid #1e40af",
              }}
            >
              <h2>Learner Signature</h2>

              <div
                style={{
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  padding: "24px",
                  borderRadius: "12px",
                }}
              >
                <h3 style={{ color: "#15803d" }}>
                  ✓ Electronically Signed
                </h3>

                {/* SIGNATURE DISPLAY */}

                <div
                  style={{
                    background: "#ffffff",
                    padding: "24px",
                    borderRadius: "8px",
                    marginBottom: "20px",
                    textAlign: "center",
                    border: "1px solid #cbd5e1",
                  }}
                >
                  {signature.signature_type ===
                  "drawn" ? (
                    signature.signature_data
                      ?.startsWith(
                        "data:image/png;base64,"
                      ) ? (
                      <img
                        src={signature.signature_data}
                        alt="Recorded learner signature"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "180px",
                          objectFit: "contain",
                        }}
                      />
                    ) : (
                      <p>
                        Signature image unavailable.
                      </p>
                    )
                  ) : (
                    <span
                      style={{
                        fontFamily:
                          "'Segoe Script', cursive",
                        fontStyle: "italic",
                        fontSize:
                          "clamp(20px, 4vw, 36px)",
                        color: "#172554",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {signature.signer_name}
                    </span>
                  )}
                </div>

                <p>
                  <strong>Signed by:</strong>{" "}
                  {signature.signer_name}
                </p>

                <p>
                  <strong>Date and Time:</strong>{" "}
                  {formatDate(signature.signed_at)}
                  {" "}SAST
                </p>

                <p>
                  <strong>Signature Method:</strong>{" "}
                  {signature.signature_type ===
                  "drawn"
                    ? "Drawn Signature"
                    : "Typed Signature"}
                </p>

                <p>
                  <strong>Contract Version:</strong>{" "}
                  {signature.contract_version}
                </p>

                <p>
                  <strong>Submission Status:</strong>{" "}
                  {signedLate
                    ? "Signed after deadline"
                    : "Signed"}
                </p>

                <h4>Electronic Consent</h4>

                <p style={{ lineHeight: "1.7" }}>
                  {signature.consent_text}
                </p>

                <h4>Signature Reference</h4>

                <p
                  style={{
                    fontFamily: "monospace",
                    overflowWrap: "anywhere",
                    fontSize: "13px",
                  }}
                >
                  {signature.id}
                </p>

                <h4>Contract SHA-256 Fingerprint</h4>

                <p
                  style={{
                    fontFamily: "monospace",
                    overflowWrap: "anywhere",
                    fontSize: "12px",
                  }}
                >
                  {signature.contract_hash}
                </p>

                <p style={{ color: "#15803d" }}>
                  Your signature has been recorded.
                  This record cannot be edited
                  through your student account.
                </p>

                <button
                  className="btn btn-secondary"
                  disabled
                >
                  📥 Download Signed PDF —
                  Coming Soon
                </button>
              </div>
            </div>
          )}
        </section>

        {/* UNSIGNED AGREEMENT */}

        {!signature && (
          <>
            <fieldset
              disabled={saving}
              style={{
                border: "none",
                padding: 0,
                margin: 0,
                minWidth: 0,
              }}
            >
              <SignaturePad
              
                key={selectedContract.id}
                onSignatureChange={
                  setSignatureInput
                }
                
              />
            </fieldset>

            {signingError && (
              <div
                className="card"
                role="alert"
                style={{
                  background: "#fef2f2",
                  color: "#dc2626",
                  marginTop: "20px",
                  borderLeft:
                    "5px solid #dc2626",
                }}
              >
                {signingError}

                <div style={{ marginTop: "12px" }}>
                  <button
                    className="btn btn-secondary"
                    onClick={() => {
                      setSignatureInput(null);
                      setSigningError("");
                      loadContracts();
                    }}
                    disabled={saving}
                  >
                    Refresh Contract Status
                  </button>
                </div>
              </div>
            )}

            <section
              className="card"
              style={{
                marginTop: "24px",
                textAlign: "center",
              }}
            >
              <h2>Submit Signed Agreement</h2>

              <p>
                By submitting, you confirm that
                you intend to electronically sign
                this agreement.
              </p>

              <button
                className="btn btn-success"
                disabled={
                  saving ||
                  !signatureInput?.valid
                }
                onClick={submitSignature}
                style={{
                  width: "100%",
                  padding: "16px",
                  fontSize: "16px",
                  opacity:
                    saving ||
                    !signatureInput?.valid
                      ? 0.6
                      : 1,
                }}
              >
                {saving
                  ? "Recording your signature..."
                  : "✍️ Sign and Submit Agreement"}
              </button>

              <p
                style={{
                  color: "#64748b",
                  fontSize: "13px",
                }}
              >
                Your signature and signing time
                will be recorded in SmartLearn.
              </p>
            </section>
          </>
        )}
      </div>
    );
  }

  // MAIN DOCUMENTS AND CONTRACTS DASHBOARD

  return (
    <div>
      <section className="welcome-banner">
        <div className="welcome-label">
          SMARTLEARN | NEMISA
        </div>

        <h1>Documents & Contracts</h1>

        <p>
          Access your learnership agreements,
          electronic signatures and supporting
          documents.
        </p>
      </section>

      {success && (
        <div
          className="card"
          role="status"
          style={{
            color: "#15803d",
            background: "#f0fdf4",
            marginBottom: "20px",
          }}
        >
          ✓ {success}
        </div>
      )}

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

      {/* STATISTICS */}

      {!message && (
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

      {/* CONTRACT FILTER */}

      <section
        className="card"
        style={{ marginBottom: "24px" }}
      >
        <h2>My Contracts</h2>

        <div className="form-group">
          <label htmlFor="contract-status">
            Contract Status
          </label>

          <select
            id="contract-status"
            className="form-control"
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
          >
            <option value="all">
              All Contracts
            </option>

            <option value="Awaiting Signature">
              Awaiting Signature
            </option>

            <option value="Signed">
              Signed Contracts
            </option>

            <option value="Overdue">
              Overdue Contracts
            </option>
          </select>
        </div>

        <button
          className="btn btn-secondary"
          onClick={loadContracts}
          disabled={saving}
        >
          Refresh Contracts
        </button>
      </section>

      {/* CONTRACT CARDS */}

      {!message && (
        <section className="module-grid">
          {filteredContracts.length === 0 && (
            <div className="card">
              <h3>No Contracts Found</h3>

              <p>
                No contracts match the selected
                status. Assigned agreements will
                appear here.
              </p>
            </div>
          )}

          {filteredContracts.map((assignment) => {
            const contract = assignment.contracts;
            const status = getStatus(assignment);

            const signature = signatureMap.get(
              assignment.id
            );

            return (
              <article
                className="module-card"
                key={assignment.id}
              >
                <div className="module-header">
                  <div style={{ fontSize: "36px" }}>
                    {signature ? "✅" : "📄"}
                  </div>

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
                      fontSize: "13px",
                      fontWeight: "600",
                      color: getStatusColour(status),
                      background:
                        getStatusBackground(status),
                    }}
                  >
                    {status}
                  </span>

                  <p>
                    {contract.description ||
                      "Learnership agreement"}
                  </p>

                  <p>
                    <strong>Assigned:</strong>{" "}
                    {formatDate(
                      assignment.assigned_at
                    )}
                  </p>

                  <p>
                    <strong>Deadline:</strong>{" "}
                    {formatDate(
                      assignment.due_date
                    )}
                  </p>

                  {signature && (
                    <p style={{ color: "#15803d" }}>
                      <strong>Signed:</strong>{" "}
                      {formatDate(
                        signature.signed_at
                      )}
                    </p>
                  )}

                  <button
                    className={
                      signature
                        ? "btn btn-success"
                        : "btn btn-primary"
                    }
                    style={{ width: "100%" }}
                    onClick={() =>
                      openContract(assignment)
                    }
                  >
                    {signature
                      ? "View Signed Contract"
                      : "Read and Sign Contract"}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* SUPPORTING DOCUMENTS */}

<StudentDocuments user={user} />

      <section
        className="card"
        style={{ marginTop: "30px" }}
      >
        <h2>Supporting Documents</h2>

        <p>
          Supporting document uploads will
          be available in a future update.
        </p>

        {documents.map((document) => (
          <div
            key={document.title}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "16px",
              padding: "20px 0",
              borderBottom: "1px solid #e2e8f0",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "15px",
                flex: 1,
              }}
            >
              <div style={{ fontSize: "30px" }}>
                {document.icon}
              </div>

              <div>
                <strong>{document.title}</strong>

                <p style={{ color: "#64748b" }}>
                  {document.description}
                </p>
              </div>
            </div>

            <button
              className="btn btn-secondary"
              disabled
            >
              Upload — Coming Soon
            </button>
          </div>
        ))}
      </section>

      {/* BANKING DETAILS */}

      <section
        className="card"
        style={{ marginTop: "24px" }}
      >
        <h2>🏦 Banking Details</h2>

        <p>
          Banking details submission and
          verification for stipend payments
          will be available in a future update.
        </p>

        <button
          className="btn btn-secondary"
          disabled
        >
          Submit Banking Details — Coming Soon
        </button>
      </section>
    </div>
  );
}

export default StudentContracts;

