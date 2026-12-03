
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

const documentTypes = [
  {
    id: "matric",
    title: "Matric Certificate",
    icon: "🎓",
    description: "Upload your National Senior Certificate.",
  },
  {
    id: "id_document",
    title: "Identity Document",
    icon: "🪪",
    description: "Upload a certified copy of your ID.",
  },
  {
    id: "proof_of_account",
    title: "Proof of Account",
    icon: "🏦",
    description: "Upload your bank confirmation letter.",
  },
  {
    id: "sars",
    title: "SARS Registration",
    icon: "📄",
    description: "Upload your SARS IT150 registration document.",
  },
];

function StudentDocuments({ user }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(null);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  const uploadingRef = useRef(false);

  // LOAD STUDENT DOCUMENTS

  async function loadDocuments() {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("student_documents")
        .select("*")
        .eq("student_id", user.id);

      if (error) throw error;

      setDocuments(data || []);
      return true;

    } catch (error) {
      setMessage(
        error.message ||
        "Unable to load your documents."
      );

      return false;

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDocuments();
  }, [user.id]);

  // FIND DOCUMENT

  function getDocument(type) {
    return documents.find(
      (document) =>
        document.document_type === type
    );
  }

  // UPLOAD DOCUMENT

  async function uploadDocument(type, file) {
    if (!file || uploadingRef.current) return;

    setMessage("");
    setSuccess("");

    const existing = getDocument(type);

    if (
      existing &&
      existing.verification_status !== "rejected"
    ) {
      setMessage(
        "This document cannot currently be replaced."
      );
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage(
        "Only PDF, JPG, JPEG and PNG files are allowed."
      );
      return;
    }

    if (
      file.size === 0 ||
      file.size > 5 * 1024 * 1024
    ) {
      setMessage(
        "Select a non-empty file no larger than 5 MB."
      );
      return;
    }

    if (file.name.length > 255) {
      setMessage("The filename is too long.");
      return;
    }

    uploadingRef.current = true;
    setUploading(type);

    try {
      const extensions = {
        "application/pdf": "pdf",
        "image/jpeg": "jpg",
        "image/png": "png",
      };

      const extension = extensions[file.type];

      const filePath =
        `${user.id}/${type}/` +
        `${crypto.randomUUID()}.${extension}`;

      // UPLOAD TO PRIVATE STORAGE

      const { error: uploadError } =
        await supabase.storage
          .from("student-documents")
          .upload(filePath, file, {
            contentType: file.type,
            upsert: false,
          });

      if (uploadError) throw uploadError;

      // REGISTER DOCUMENT IN DATABASE

      const { data, error: databaseError } =
        await supabase.rpc(
          "submit_student_document",
          {
            p_document_type: type,
            p_file_path: filePath,
            p_file_name: file.name,
          }
        );

      if (databaseError) throw databaseError;

      if (!data) {
        throw new Error(
          "Document registration was not confirmed."
        );
      }

      setSuccess(
        "Document uploaded successfully. " +
        "Awaiting administrator verification."
      );

      const refreshed = await loadDocuments();

      if (!refreshed) {
        setMessage(
          "Document submitted. Please refresh " +
          "to see its updated status."
        );
      }

    } catch (error) {
      setMessage(
        error.message ||
        "Unable to upload document."
      );

    } finally {
      uploadingRef.current = false;
      setUploading(null);
    }
  }

  // VIEW PRIVATE DOCUMENT

  async function viewDocument(document) {
    setMessage("");

    const preview = window.open(
      "about:blank",
      "_blank"
    );

    if (!preview) {
      setMessage(
        "Please allow pop-ups to view your document."
      );
      return;
    }

    preview.opener = null;

    try {
      const { data, error } =
        await supabase.storage
          .from("student-documents")
          .createSignedUrl(
            document.file_path,
            60
          );

      if (error) throw error;

      if (!data?.signedUrl) {
        throw new Error(
          "Document link unavailable."
        );
      }

      preview.location.href = data.signedUrl;

    } catch (error) {
      preview.close();

      setMessage(
        error.message ||
        "Unable to open document."
      );
    }
  }

  // STATUS INFORMATION

  function getStatus(document) {
    if (!document) {
      return {
        label: "Not Uploaded",
        color: "#64748b",
        background: "#f1f5f9",
      };
    }

    switch (document.verification_status) {
      case "approved":
        return {
          label: "Approved",
          color: "#15803d",
          background: "#dcfce7",
        };

      case "rejected":
        return {
          label: "Rejected",
          color: "#dc2626",
          background: "#fee2e2",
        };

      default:
        return {
          label: "Pending Verification",
          color: "#b45309",
          background: "#fef3c7",
        };
    }
  }

  // FORMAT DATE

  function formatDate(value) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("en-ZA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Johannesburg",
    }).format(new Date(value));
  }

  // STATISTICS

  const submitted = documents.length;

  const approved = documents.filter(
    (document) =>
      document.verification_status === "approved"
  ).length;

  const pending = documents.filter(
    (document) =>
      document.verification_status === "pending"
  ).length;

  const rejected = documents.filter(
    (document) =>
      document.verification_status === "rejected"
  ).length;

  const outstanding =
    documentTypes.length - submitted;

  const percentage = Math.round(
    (submitted / documentTypes.length) * 100
  );

  const statistics = [
    {
      label: "Required Documents",
      value: documentTypes.length,
      icon: "📁",
      color: "#2563eb",
    },
    {
      label: "Submitted",
      value: submitted,
      icon: "📤",
      color: "#0d9488",
    },
    {
      label: "Approved",
      value: approved,
      icon: "✅",
      color: "#15803d",
    },
    {
      label: "Pending Verification",
      value: pending,
      icon: "⏳",
      color: "#d97706",
    },
    {
      label: "Rejected",
      value: rejected,
      icon: "❌",
      color: "#dc2626",
    },
    {
      label: "Not Uploaded",
      value: outstanding,
      icon: "📄",
      color: "#64748b",
    },
  ];

  return (
    <div style={{ marginTop: "30px" }}>

      {/* DOCUMENT HEADER */}

      <section className="welcome-banner">
        <div className="welcome-label">
          SMARTLEARN | NEMISA
        </div>

        <h1>Supporting Documents</h1>

        <p>
          Submit all four compulsory documents
          for your learnership registration.
        </p>
      </section>

      {/* NOTIFICATIONS */}

      {message && (
        <div
          className="card"
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#dc2626",
            borderLeft: "5px solid #dc2626",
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
            background: "#f0fdf4",
            color: "#15803d",
            borderLeft: "5px solid #15803d",
          }}
        >
          ✓ {success}
        </div>
      )}

      <button
        className="btn btn-secondary"
        onClick={loadDocuments}
        disabled={loading || uploading !== null}
        style={{ marginBottom: "20px" }}
      >
        Refresh Documents
      </button>

      {loading ? (
        <div className="card">
          Loading your documents...
        </div>
      ) : (
        <>
          {/* STATISTICS */}

          <section className="dashboard-grid">
            {statistics.map((item) => (
              <article
                className="stat-card"
                key={item.label}
              >
                <div className="stat-icon">
                  {item.icon}
                </div>

                <h2 style={{ color: item.color }}>
                  {item.value}
                </h2>

                <p>{item.label}</p>
              </article>
            ))}
          </section>

          {/* SUBMISSION PROGRESS */}

          <section className="card">
            <h2>Document Submission Progress</h2>

            <h3>
              {submitted} / 4 Documents Submitted
            </h3>

            <div
              className="progress-track"
              role="progressbar"
              aria-label="Document submission progress"
              aria-valuemin={0}
              aria-valuemax={4}
              aria-valuenow={submitted}
            >
              <div
                className="progress-fill"
                style={{
                  width: `${percentage}%`,
                  background:
                    percentage === 100
                      ? "#15803d"
                      : "#2563eb",
                }}
              />
            </div>

            <p>
              {percentage}% submitted
            </p>

            <p>
              {approved} of 4 documents approved.
            </p>

            {approved === 4 && (
              <h3 style={{ color: "#15803d" }}>
                ✓ All required documents approved.
              </h3>
            )}
          </section>

          {/* UPLOAD INSTRUCTIONS */}

          <section className="instruction-box">
            <h3>Document Upload Instructions</h3>

            <p>
              All four documents are compulsory.
              Ensure your documents are clear
              and readable.
            </p>

            <p>
              Accepted formats: PDF, JPG, JPEG
              and PNG.
            </p>

            <p>
              Maximum file size: 5 MB per document.
            </p>
          </section>

          {/* DOCUMENT CARDS */}

          <section className="module-grid">

            {documentTypes.map((type) => {
              const document = getDocument(type);
              const status = getStatus(document);

              const canUpload =
                !document ||
                document.verification_status ===
                  "rejected";

              return (
                <article
                  className="module-card"
                  key={type.id}
                >
                  <div className="module-header">

                    <div style={{ fontSize: "36px" }}>
                      {type.icon}
                    </div>

                    <h3>{type.title}</h3>

                    <small>
                      Compulsory Document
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
                        color: status.color,
                        background: status.background,
                      }}
                    >
                      {status.label}
                    </span>

                    <p>{type.description}</p>

                    {document && (
                      <>
                        <p
                          style={{
                            overflowWrap: "anywhere",
                          }}
                        >
                          <strong>File:</strong>{" "}
                          {document.file_name}
                        </p>

                        <p>
                          <strong>Uploaded:</strong>{" "}
                          {formatDate(
                            document.uploaded_at
                          )}
                        </p>

                        {document.verified_at && (
                          <p>
                            <strong>Reviewed:</strong>{" "}
                            {formatDate(
                              document.verified_at
                            )}
                          </p>
                        )}

                        <button
                          className="btn btn-secondary"
                          style={{
                            width: "100%",
                            marginBottom: "12px",
                          }}
                          onClick={() =>
                            viewDocument(document)
                          }
                        >
                          View Document
                        </button>
                      </>
                    )}

                    {/* REJECTION REASON */}

                    {document?.verification_status ===
                      "rejected" && (
                      <div
                        style={{
                          padding: "15px",
                          background: "#fef2f2",
                          color: "#dc2626",
                          borderRadius: "8px",
                          marginBottom: "15px",
                        }}
                      >
                        <strong>
                          Rejection Reason
                        </strong>

                        <p>
                          {document.rejection_reason}
                        </p>

                        Please upload a corrected
                        document.
                      </div>
                    )}

                    {/* UPLOAD BUTTON */}

                    {canUpload ? (
                      <div className="form-group">

                        <label htmlFor={`file-${type.id}`}>
                          Select Document
                        </label>

                        <input
                          id={`file-${type.id}`}
                          type="file"
                          className="form-control"
                          accept=".pdf,.jpg,.jpeg,.png"
                          disabled={
                            uploading !== null
                          }
                          onChange={(event) => {
                            const file =
                              event.target.files?.[0];

                            event.target.value = "";

                            if (file) {
                              uploadDocument(
                                type.id,
                                file
                              );
                            }
                          }}
                        />

                        <p
                          style={{
                            fontSize: "13px",
                            color: "#64748b",
                          }}
                        >
                          {uploading === type.id
                            ? "Uploading document..."
                            : "Upload starts when you select a file."}
                        </p>

                      </div>
                    ) : (
                      <p
                        style={{
                          color: status.color,
                          fontWeight: "600",
                        }}
                      >
                        {document.verification_status ===
                          "approved"
                          ? "✓ Verified and approved"
                          : "Awaiting administrator review"}
                      </p>
                    )}

                  </div>
                </article>
              );
            })}

          </section>
        </>
      )}
    </div>
  );
}

export default StudentDocuments;
