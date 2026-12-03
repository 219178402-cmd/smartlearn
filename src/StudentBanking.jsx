
import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";
import "./App.css";

const banks = [
  "ABSA",
  "African Bank",
  "Capitec Bank",
  "Discovery Bank",
  "First National Bank (FNB)",
  "Investec",
  "Nedbank",
  "Standard Bank",
  "TymeBank",
  "Other",
];

const initialForm = {
  account_holder: "",
  bank_name: "",
  other_bank: "",
  account_number: "",
  confirm_account_number: "",
  branch_code: "",
  account_type: "",
  declaration: false,
};

function StudentBanking({ user }) {
  const [form, setForm] = useState(initialForm);
  const [banking, setBanking] = useState(null);
  const [proof, setProof] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [showAccount, setShowAccount] =
    useState(false);

  const savingRef = useRef(false);

  // LOAD BANKING DETAILS

  async function loadBanking() {
    setLoading(true);
    setMessage("");
    setLoadError(false);

    try {
      const [bankingResult, proofResult] =
        await Promise.all([
          supabase
            .from("student_banking_details")
            .select("*")
            .eq("student_id", user.id)
            .maybeSingle(),

          supabase
            .from("student_documents")
            .select(
              "id,file_path,file_name,verification_status"
            )
            .eq("student_id", user.id)
            .eq("document_type", "proof_of_account")
            .maybeSingle(),
        ]);

      if (bankingResult.error) {
        throw bankingResult.error;
      }

      if (proofResult.error) {
        throw proofResult.error;
      }

      const record = bankingResult.data;

      setBanking(record);
      setProof(proofResult.data);
      setShowAccount(false);

      if (record) {
        const knownBank = banks.includes(
          record.bank_name
        ) && record.bank_name !== "Other";

        setForm({
          account_holder: record.account_holder,
          bank_name: knownBank
            ? record.bank_name
            : "Other",
          other_bank: knownBank
            ? ""
            : record.bank_name,
          account_number: record.account_number,
          confirm_account_number: "",
          branch_code: record.branch_code,
          account_type: record.account_type,
          declaration: false,
        });
      } else {
        setForm({ ...initialForm });
      }

      return true;

    } catch (error) {
      setBanking(null);
      setProof(null);
      setLoadError(true);

      setMessage(
        error.message ||
        "Unable to load banking details."
      );

      return false;

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBanking();
  }, [user.id]);

  // UPDATE FORM

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
      ...(field !== "declaration"
        ? { declaration: false }
        : {}),
    }));
  }

  // BANKING STATUS

  function getStatus(status) {
    switch (status) {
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

      case "pending":
        return {
          label: "Pending Verification",
          color: "#b45309",
          background: "#fef3c7",
        };

      default:
        return {
          label: "Not Submitted",
          color: "#64748b",
          background: "#f1f5f9",
        };
    }
  }

  function formatDate(value) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("en-ZA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Johannesburg",
    }).format(new Date(value));
  }

  const canEdit =
    !banking ||
    banking.verification_status === "rejected";

  const validProof =
    proof &&
    ["pending", "approved"].includes(
      proof.verification_status
    );

  // SUBMIT BANKING DETAILS

  async function submitBanking(event) {
    event.preventDefault();

    if (
      savingRef.current ||
      !canEdit ||
      loading ||
      loadError
    ) {
      return;
    }

    setMessage("");
    setSuccess("");

    if (!validProof) {
      setMessage(
        "Upload your Proof of Account document first."
      );
      return;
    }

    const bankName =
      form.bank_name === "Other"
        ? form.other_bank.trim()
        : form.bank_name;

    if (!form.account_holder.trim()) {
      setMessage(
        "Enter the account holder's full name."
      );
      return;
    }

    if (!bankName) {
      setMessage("Select or enter your bank name.");
      return;
    }

    if (
      !/^[0-9]{5,20}$/.test(form.account_number)
    ) {
      setMessage("Enter a valid account number.");
      return;
    }

    if (
      form.account_number !==
      form.confirm_account_number
    ) {
      setMessage("Account numbers do not match.");
      return;
    }

    if (!/^[0-9]{6}$/.test(form.branch_code)) {
      setMessage(
        "Branch code must contain six digits."
      );
      return;
    }

    if (!form.account_type) {
      setMessage("Select your account type.");
      return;
    }

    if (!form.declaration) {
      setMessage(
        "Accept the banking declaration."
      );
      return;
    }

    const confirmed = window.confirm(
      "Confirm that your banking details are " +
      "correct and belong to you. Submitted " +
      "details cannot be edited while awaiting review."
    );

    if (!confirmed) return;

    savingRef.current = true;
    setSaving(true);

    try {
      const { data, error } = await supabase.rpc(
        "submit_banking_details",
        {
          p_account_holder:
            form.account_holder.trim(),

          p_bank_name: bankName,

          p_account_number:
            form.account_number,

          p_branch_code:
            form.branch_code,

          p_account_type:
            form.account_type,

          p_declaration_accepted:
            form.declaration,
        }
      );

      if (error) throw error;

      if (!data) {
        throw new Error(
          "Submission was not confirmed."
        );
      }

      setSuccess(
        "Banking details submitted successfully. " +
        "Awaiting administrator verification."
      );

      await loadBanking();

    } catch (error) {
      setMessage(
        error.message ||
        "Unable to submit banking details."
      );

    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const status = getStatus(
    banking?.verification_status
  );

  const proofChanged =
    banking &&
    proof &&
    banking.proof_file_path !== proof.file_path;

  return (
    <div style={{ marginTop: "30px" }}>

      {/* HEADER */}

      <section className="welcome-banner">
        <div className="welcome-label">
          SMARTLEARN | NEMISA
        </div>

        <h1>🏦 Banking Details</h1>

        <p>
          Submit your banking information
          for monthly stipend payments.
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
          }}
        >
          ✓ {success}
        </div>
      )}

      <button
        className="btn btn-secondary"
        onClick={loadBanking}
        disabled={loading || saving}
        style={{ marginBottom: "20px" }}
      >
        Refresh Banking Details
      </button>

      {loading ? (
        <div className="card">
          Loading banking details...
        </div>
      ) : loadError ? (
        <div className="card">
          Unable to load your records.
          Please refresh before continuing.
        </div>
      ) : (
        <>

          {/* VERIFICATION STATUS */}

          <section className="card">

            <h2>Banking Verification Status</h2>

            <span
              style={{
                display: "inline-block",
                padding: "8px 15px",
                borderRadius: "20px",
                fontWeight: "600",
                color: status.color,
                background: status.background,
              }}
            >
              {status.label}
            </span>

            {banking && (
              <>
                <p>
                  <strong>Submitted:</strong>{" "}
                  {formatDate(banking.submitted_at)}
                </p>

                <p>
                  <strong>Reviewed:</strong>{" "}
                  {formatDate(banking.verified_at)}
                </p>
              </>
            )}

            {banking?.verification_status ===
              "approved" && (
              <p style={{ color: "#15803d" }}>
                ✓ Your banking details have been
                verified and approved.
              </p>
            )}

            {banking?.verification_status ===
              "pending" && (
              <p style={{ color: "#b45309" }}>
                Your banking details are awaiting
                administrator verification.
              </p>
            )}

            {banking?.verification_status ===
              "rejected" && (
              <div
                style={{
                  padding: "15px",
                  background: "#fef2f2",
                  color: "#dc2626",
                  borderRadius: "8px",
                }}
              >
                <strong>Rejection Reason</strong>

                <p>{banking.rejection_reason}</p>

                Please correct your details
                and resubmit.
              </div>
            )}

          </section>

          {/* PROOF OF ACCOUNT */}

          <section className="card">

            <h2>Proof of Account</h2>

            {proof ? (
              <>
                <p
                  style={{
                    overflowWrap: "anywhere",
                  }}
                >
                  <strong>Document:</strong>{" "}
                  {proof.file_name}
                </p>

                <p
                  style={{
                    color: getStatus(
                      proof.verification_status
                    ).color,
                    fontWeight: "600",
                  }}
                >
                  {
                    getStatus(
                      proof.verification_status
                    ).label
                  }
                </p>
              </>
            ) : (
              <p style={{ color: "#dc2626" }}>
                No Proof of Account uploaded.
                Upload your bank confirmation
                letter in Supporting Documents.
              </p>
            )}

            {proof?.verification_status ===
              "rejected" && (
              <p style={{ color: "#dc2626" }}>
                Your Proof of Account was rejected.
                Upload a corrected document.
              </p>
            )}

            {proofChanged && (
              <p style={{ color: "#b45309" }}>
                Your bank confirmation letter has
                changed since your banking submission.
                Contact the administrator if your
                banking details are awaiting review.
              </p>
            )}

          </section>

          {/* SAVED BANKING DETAILS */}

          {!canEdit && banking ? (
            <section className="card">

              <h2>Submitted Banking Details</h2>

              <div className="table-wrapper">
                <table className="data-table">
                  <tbody>

                    <tr>
                      <th>Account Holder</th>
                      <td>{banking.account_holder}</td>
                    </tr>

                    <tr>
                      <th>Bank Name</th>
                      <td>{banking.bank_name}</td>
                    </tr>

                    <tr>
                      <th>Account Number</th>

                      <td>
                        {showAccount
                          ? banking.account_number
                          : "••••••" +
                            banking.account_number.slice(-4)}

                        <button
                          className="btn btn-secondary"
                          style={{ marginLeft: "10px" }}
                          onClick={() =>
                            setShowAccount(!showAccount)
                          }
                        >
                          {showAccount ? "Hide" : "Show"}
                        </button>
                      </td>
                    </tr>

                    <tr>
                      <th>Branch Code</th>
                      <td>{banking.branch_code}</td>
                    </tr>

                    <tr>
                      <th>Account Type</th>
                      <td
                        style={{
                          textTransform: "capitalize",
                        }}
                      >
                        {banking.account_type}
                      </td>
                    </tr>

                  </tbody>
                </table>
              </div>

              <p style={{ color: "#64748b" }}>
                Contact the administrator if
                you need to change your
                submitted banking details.
              </p>

            </section>
          ) : (
            <section className="card">

              <h2>
                {banking
                  ? "Correct Banking Details"
                  : "Submit Banking Details"}
              </h2>

              <form onSubmit={submitBanking}>

                <fieldset
                  disabled={saving || !validProof}
                  style={{
                    border: "none",
                    padding: 0,
                    margin: 0,
                    minWidth: 0,
                  }}
                >

                  {/* ACCOUNT HOLDER */}

                  <div className="form-group">
                    <label htmlFor="bank-holder">
                      Account Holder's Full Name *
                    </label>

                    <input
                      id="bank-holder"
                      className="form-control"
                      type="text"
                      required
                      maxLength={200}
                      value={form.account_holder}
                      placeholder="Enter full name"
                      onChange={(event) =>
                        updateForm(
                          "account_holder",
                          event.target.value
                        )
                      }
                    />
                  </div>

                  {/* BANK NAME */}

                  <div className="form-group">
                    <label htmlFor="bank-name">
                      Bank Name *
                    </label>

                    <select
                      id="bank-name"
                      className="form-control"
                      required
                      value={form.bank_name}
                      onChange={(event) =>
                        updateForm(
                          "bank_name",
                          event.target.value
                        )
                      }
                    >
                      <option value="">
                        Select your bank
                      </option>

                      {banks.map((bank) => (
                        <option
                          key={bank}
                          value={bank}
                        >
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>

                  {form.bank_name === "Other" && (
                    <div className="form-group">
                      <label htmlFor="other-bank">
                        Specify Bank Name *
                      </label>

                      <input
                        id="other-bank"
                        className="form-control"
                        required
                        maxLength={100}
                        value={form.other_bank}
                        onChange={(event) =>
                          updateForm(
                            "other_bank",
                            event.target.value
                          )
                        }
                      />
                    </div>
                  )}

                  {/* ACCOUNT NUMBER */}

                  <div className="form-group">
                    <label htmlFor="account-number">
                      Account Number *
                    </label>

                    <input
                      id="account-number"
                      className="form-control"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      maxLength={20}
                      value={form.account_number}
                      placeholder="Enter account number"
                      onChange={(event) =>
                        updateForm(
                          "account_number",
                          event.target.value.replace(
                            /\D/g,
                            ""
                          )
                        )
                      }
                    />
                  </div>

                  {/* CONFIRM ACCOUNT NUMBER */}

                  <div className="form-group">
                    <label htmlFor="confirm-account">
                      Confirm Account Number *
                    </label>

                    <input
                      id="confirm-account"
                      className="form-control"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      maxLength={20}
                      value={
                        form.confirm_account_number
                      }
                      placeholder="Re-enter account number"
                      onChange={(event) =>
                        updateForm(
                          "confirm_account_number",
                          event.target.value.replace(
                            /\D/g,
                            ""
                          )
                        )
                      }
                    />

                    {form.confirm_account_number &&
                      form.account_number !==
                        form.confirm_account_number && (
                        <small
                          style={{ color: "#dc2626" }}
                        >
                          Account numbers do not match.
                        </small>
                      )}

                    {form.confirm_account_number &&
                      form.account_number ===
                        form.confirm_account_number && (
                        <small
                          style={{ color: "#15803d" }}
                        >
                          ✓ Account numbers match.
                        </small>
                      )}
                  </div>

                  {/* BRANCH CODE */}

                  <div className="form-group">
                    <label htmlFor="branch-code">
                      Branch Code *
                    </label>

                    <input
                      id="branch-code"
                      className="form-control"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={form.branch_code}
                      placeholder="Six-digit branch code"
                      onChange={(event) =>
                        updateForm(
                          "branch_code",
                          event.target.value.replace(
                            /\D/g,
                            ""
                          )
                        )
                      }
                    />
                  </div>

                  {/* ACCOUNT TYPE */}

                  <div className="form-group">
                    <label htmlFor="account-type">
                      Account Type *
                    </label>

                    <select
                      id="account-type"
                      className="form-control"
                      required
                      value={form.account_type}
                      onChange={(event) =>
                        updateForm(
                          "account_type",
                          event.target.value
                        )
                      }
                    >
                      <option value="">
                        Select account type
                      </option>

                      <option value="savings">
                        Savings Account
                      </option>

                      <option value="current">
                        Current / Cheque Account
                      </option>

                      <option value="transmission">
                        Transmission Account
                      </option>
                    </select>
                  </div>

                  {/* DECLARATION */}

                  <div
                    style={{
                      padding: "20px",
                      background: "#eff6ff",
                      borderRadius: "10px",
                      margin: "20px 0",
                    }}
                  >
                    <h3>Banking Declaration</h3>

                    <label
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "12px",
                      }}
                    >
                      <input
                        type="checkbox"
                        required
                        checked={form.declaration}
                        onChange={(event) =>
                          updateForm(
                            "declaration",
                            event.target.checked
                          )
                        }
                      />

                      <span>
                        I confirm that the banking
                        information provided is
                        correct, that the account
                        belongs to me, and that
                        these details may be used
                        for my learnership stipend
                        payments.
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={
                      saving ||
                      !validProof ||
                      !form.declaration
                    }
                    style={{ width: "100%" }}
                  >
                    {saving
                      ? "Submitting..."
                      : banking
                        ? "Resubmit Banking Details"
                        : "Submit Banking Details"}
                  </button>

                </fieldset>

              </form>

            </section>
          )}

        </>
      )}

    </div>
  );
}

export default StudentBanking;
