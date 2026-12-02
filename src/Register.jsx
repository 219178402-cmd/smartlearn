
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";
import { validateSouthAfricanID } from "./idValidation";

function Register() {
  const initialForm = {
    firstName: "",
    surname: "",
    idNumber: "",
    email: "",
    phone: "",
    programme: "",
    password: "",
    confirmPassword: ""
  };

  const [form, setForm] = useState(initialForm);
  const [programmes, setProgrammes] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [loadingProgrammes, setLoadingProgrammes] = useState(true);

  useEffect(() => {
    fetchProgrammes();
  }, []);

  async function fetchProgrammes() {
    try {
      const { data, error } = await supabase
        .from("programmes")
        .select("id, name")
        .eq("active", true)
        .order("name");

      if (error) throw error;

      setProgrammes(data || []);
    } catch (error) {
      setMessage("Unable to load available programmes.");
    } finally {
      setLoadingProgrammes(false);
    }
  }

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setSuccess(false);

    if (!validateSouthAfricanID(form.idNumber)) {
      setMessage("Please enter a valid South African ID number.");
      return;
    }

    if (!programmes.some(p => p.name === form.programme)) {
      setMessage("Please select an available programme.");
      return;
    }

    if (form.password.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: {
            first_name: form.firstName,
            surname: form.surname,
            id_number: form.idNumber,
            phone: form.phone,
            programme: form.programme
          }
        }
      });

      if (error) throw error;

      setSuccess(true);
      setMessage(
        "Registration submitted! Confirm your email if required and await administrator approval."
      );

      setForm(initialForm);

    } catch (error) {
      setMessage(error.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    display: "block",
    width: "100%",
    padding: "12px",
    marginTop: "6px",
    boxSizing: "border-box",
    border: "1px solid #ccc",
    borderRadius: "6px"
  };

  const fields = [
    ["firstName", "First Name", "text"],
    ["surname", "Surname", "text"],
    ["idNumber", "South African ID Number", "text"],
    ["email", "Email Address", "email"],
    ["phone", "Phone Number", "tel"],
    ["programme", "Learnership Programme", "select"],
    ["password", "Password", "password"],
    ["confirmPassword", "Confirm Password", "password"]
  ];

  return (
    <div
      style={{
        maxWidth: "550px",
        margin: "30px auto",
        padding: "25px",
        fontFamily: "Arial"
      }}
    >
      <h1 style={{ color: "#2563eb" }}>
        SmartLearn
      </h1>

      <h2>Student Registration</h2>

      <p>
        Register for an available learning programme.
      </p>

      <form onSubmit={handleSubmit}>
        {fields.map(([name, label, type]) => (
          <div
            key={name}
            style={{ marginBottom: "18px" }}
          >
            <label htmlFor={name}>{label}</label>

            {type === "select" ? (
              <select
                id={name}
                name={name}
                value={form[name]}
                onChange={handleChange}
                required
                disabled={loadingProgrammes}
                style={inputStyle}
              >
                <option value="">
                  {loadingProgrammes
                    ? "Loading programmes..."
                    : "Select a programme"}
                </option>

                {programmes.map(programme => (
                  <option
                    key={programme.id}
                    value={programme.name}
                  >
                    {programme.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={name}
                name={name}
                type={type}
                value={form[name]}
                onChange={handleChange}
                required
                maxLength={
                  name === "idNumber" ? 13 : undefined
                }
                inputMode={
                  name === "idNumber" ? "numeric" : undefined
                }
                minLength={
                  type === "password" ? 8 : undefined
                }
                style={inputStyle}
              />
            )}
          </div>
        ))}

        <button
          type="submit"
          disabled={
            loading ||
            loadingProgrammes ||
            programmes.length === 0
          }
          style={{
            width: "100%",
            padding: "13px",
            background: "#2563eb",
            color: "white",
            border: "none",
            borderRadius: "6px",
            fontSize: "16px",
            cursor: "pointer"
          }}
        >
          {loading
            ? "Registering..."
            : "Submit Registration"}
        </button>
      </form>

      {message && (
        <p
          role="status"
          style={{
            color: success ? "green" : "red",
            fontWeight: "bold"
          }}
        >
          {message}
        </p>
      )}
    </div>
  );
}

export default Register;
