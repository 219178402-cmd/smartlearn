
import { useState } from "react";
import { supabase } from "./supabaseClient";

function Login({ onLogin, onRegister }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      // Sign in using Supabase Authentication
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) {
        setMessage(error.message);
        return;
      }

      // Check administrator privileges
      const { data: isAdmin, error: adminError } =
        await supabase.rpc("is_admin");

      if (adminError) {
        throw adminError;
      }

      if (isAdmin) {
        onLogin("admin", data.user);
        return;
      }

      // Check student profile
      const { data: student, error: studentError } =
        await supabase
          .from("students")
          .select("first_name, surname, approval_status")
          .eq("id", data.user.id)
          .single();

      if (studentError || !student) {
        await supabase.auth.signOut();
        setMessage("Student account not found.");
        return;
      }

      // Check approval status
      if (student.approval_status === "pending") {
        await supabase.auth.signOut();
        setMessage(
          "Your account is awaiting administrator approval."
        );
        return;
      }

      if (student.approval_status === "rejected") {
        await supabase.auth.signOut();
        setMessage(
          "Your registration has been rejected. Contact the administrator."
        );
        return;
      }

      if (student.approval_status === "approved") {
        onLogin("student", data.user);
        return;
      }

      await supabase.auth.signOut();
      setMessage("Access denied.");

    } catch (error) {
      await supabase.auth.signOut();
      setMessage(
        "Unable to log in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    display: "block",
    width: "100%",
    padding: "12px",
    marginTop: "8px",
    marginBottom: "20px",
    border: "1px solid #ccc",
    borderRadius: "6px",
    boxSizing: "border-box"
  };

  return (
    <div
      style={{
        maxWidth: "420px",
        margin: "60px auto",
        padding: "25px",
        fontFamily: "Arial"
      }}
    >
      <h1 style={{ color: "#2563eb" }}>
        SmartLearn
      </h1>

      <p>Online Learnership Platform</p>

      <h2>Welcome Back</h2>

      <p>Sign in to your account.</p>

      <form onSubmit={handleLogin}>
        <label>Email Address</label>

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
          autoComplete="email"
          required
          style={inputStyle}
        />

        <label>Password</label>

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          style={inputStyle}
        />

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            padding: "13px",
            backgroundColor: "#2563eb",
            color: "white",
            border: "none",
            borderRadius: "6px",
            fontSize: "16px",
            cursor: loading ? "not-allowed" : "pointer"
          }}
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      {message && (
        <p role="status" style={{ color: "red" }}>
          {message}
        </p>
      )}

      <p style={{ textAlign: "center" }}>
        Don't have an account?
      </p>

      <button
        type="button"
        onClick={onRegister}
        style={{
          width: "100%",
          padding: "12px",
          backgroundColor: "transparent",
          color: "#2563eb",
          border: "1px solid #2563eb",
          borderRadius: "6px",
          cursor: "pointer"
        }}
      >
        Register Here
      </button>
    </div>
  );
}

export default Login;
