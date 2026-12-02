
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";

function StudentProfile({ user, onProfileUpdate }) {
  const [profile, setProfile] = useState(null);
  const [picture, setPicture] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [showID, setShowID] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, [user?.id]);

  async function fetchProfile() {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("students")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) throw error;

      setProfile(data);
      setPicture("");

      if (data.profile_picture) {
        const { data: image, error: imageError } =
          await supabase.storage
            .from("profile-pictures")
            .createSignedUrl(data.profile_picture, 3600);

        if (imageError) throw imageError;

        setPicture(image.signedUrl);
      }

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function uploadPicture(e) {
    const file = e.target.files?.[0];

    e.target.value = "";

    if (!file) return;

    setMessage("");

    const allowedTypes = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    };

    if (!allowedTypes[file.type]) {
      setMessage("Please select a JPG, PNG or WEBP image.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setMessage("Your profile picture must be less than 2 MB.");
      return;
    }

    setUploading(true);

    const extension = allowedTypes[file.type];

    const filePath =
      `${user.id}/${crypto.randomUUID()}.${extension}`;

    let uploaded = false;
    let saved = false;

    try {
      const { error: uploadError } =
        await supabase.storage
          .from("profile-pictures")
          .upload(filePath, file, {
            contentType: file.type,
            upsert: false
          });

      if (uploadError) throw uploadError;

      uploaded = true;

      const { data: image, error: imageError } =
        await supabase.storage
          .from("profile-pictures")
          .createSignedUrl(filePath, 3600);

      if (imageError) throw imageError;

      const { data, error: updateError } =
        await supabase
          .from("students")
          .update({
            profile_picture: filePath
          })
          .eq("id", user.id)
          .select("*")
          .single();

      if (updateError) throw updateError;

      saved = true;

      const oldPicture = profile.profile_picture;

      setProfile(data);
      setPicture(image.signedUrl);

      let cleanupFailed = false;

      if (oldPicture && oldPicture !== filePath) {
        const { error: cleanupError } =
          await supabase.storage
            .from("profile-pictures")
            .remove([oldPicture]);

        cleanupFailed = Boolean(cleanupError);
      }

      setMessage(
        cleanupFailed
          ? "Picture updated, but the old image could not be removed."
          : "Profile picture successfully updated."
      );

      if (onProfileUpdate) {
        onProfileUpdate(data, image.signedUrl);
      }

    } catch (error) {
      if (uploaded && !saved) {
        await supabase.storage
          .from("profile-pictures")
          .remove([filePath]);
      }

      setMessage(error.message);
    } finally {
      setUploading(false);
    }
  }

  const cardStyle = {
    background: "white",
    padding: "25px",
    borderRadius: "12px",
    marginBottom: "20px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
  };

  const buttonStyle = {
    display: "inline-block",
    padding: "12px 20px",
    background: "#2563eb",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer"
  };

  function maskID(value) {
    if (!value) return "Not available";

    return "•".repeat(
      Math.max(0, value.length - 4)
    ) + value.slice(-4);
  }

  if (loading) {
    return <p style={{ padding: "25px" }}>Loading profile...</p>;
  }

  if (!profile) {
    return (
      <div style={{ padding: "25px" }}>
        <p>{message || "Profile unavailable."}</p>

        <button
          onClick={fetchProfile}
          style={buttonStyle}
        >
          Try Again
        </button>
      </div>
    );
  }

  const fields = [
    ["First Name", profile.first_name],
    ["Surname", profile.surname],
    ["ID Number", showID
      ? profile.id_number
      : maskID(profile.id_number)],
    ["Email Address", user.email],
    ["Phone Number", profile.phone],
    ["Learnership Programme", profile.programme],
    ["Account Status", profile.approval_status],
    [
      "Registration Date",
      new Date(profile.created_at)
        .toLocaleDateString("en-ZA")
    ]
  ];

  return (
    <section
      style={{
        padding: "25px",
        background: "#f1f5f9",
        color: "#1e293b",
        fontFamily: "Arial"
      }}
    >
      <h2>My Profile</h2>

      {/* Profile picture and student name */}

      <div
        style={{
          ...cardStyle,
          textAlign: "center"
        }}
      >
        {picture ? (
          <img
            src={picture}
            alt="Student profile"
            onError={() => setPicture("")}
            style={{
              width: "150px",
              height: "150px",
              objectFit: "cover",
              borderRadius: "50%",
              border: "4px solid #2563eb"
            }}
          />
        ) : (
          <div
            style={{
              width: "150px",
              height: "150px",
              borderRadius: "50%",
              background: "#dbeafe",
              color: "#1e3a8a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "50px",
              fontWeight: "bold",
              margin: "0 auto"
            }}
          >
            {profile.first_name?.charAt(0)}
            {profile.surname?.charAt(0)}
          </div>
        )}

        <h2 style={{ color: "#1e3a8a" }}>
          {profile.first_name} {profile.surname}
        </h2>

        <p>{profile.programme} Student</p>

        <p
          style={{
            color: profile.approval_status === "approved"
              ? "#16a34a"
              : "#d97706",
            fontWeight: "bold",
            textTransform: "capitalize"
          }}
        >
          {profile.approval_status}
        </p>

        <label
          style={{
            ...buttonStyle,
            opacity: uploading ? 0.6 : 1
          }}
        >
          {uploading
            ? "Uploading..."
            : "Change Profile Picture"}

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={uploadPicture}
            disabled={
              uploading ||
              profile.approval_status !== "approved"
            }
            style={{ display: "none" }}
          />
        </label>

        <p style={{ color: "#64748b", fontSize: "13px" }}>
          JPG, PNG or WEBP. Maximum size: 2 MB.
        </p>

        {message && (
          <p role="status">{message}</p>
        )}
      </div>

      {/* Personal information */}

      <div style={cardStyle}>
        <h3 style={{ color: "#1e3a8a" }}>
          Personal Information
        </h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "20px"
          }}
        >
          {fields.map(([label, value]) => (
            <div
              key={label}
              style={{
                background: "#f8fafc",
                padding: "18px",
                borderRadius: "8px"
              }}
            >
              <small style={{ color: "#64748b" }}>
                {label}
              </small>

              <p
                style={{
                  fontWeight: "bold",
                  overflowWrap: "anywhere"
                }}
              >
                {value || "Not available"}
              </p>

              {label === "ID Number" && (
                <button
                  onClick={() => setShowID(!showID)}
                  style={{
                    ...buttonStyle,
                    padding: "7px 12px"
                  }}
                >
                  {showID ? "Hide ID" : "Show Full ID"}
                </button>
              )}
            </div>
          ))}
        </div>

        <p style={{ color: "#64748b", marginTop: "25px" }}>
          Contact the administrator if your personal
          information needs to be corrected.
        </p>
      </div>
    </section>
  );
}

export default StudentProfile;
