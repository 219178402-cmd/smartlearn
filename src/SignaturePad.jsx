
import { useState, useRef } from "react";
import "./App.css";

function SignaturePad({ onSignatureChange }) {
  const [method, setMethod] = useState("typed");
  const [fullName, setFullName] = useState("");
  const [hasDrawing, setHasDrawing] = useState(false);
  const [consent, setConsent] = useState(false);

  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const hasDrawingRef = useRef(false);

  // SEND SIGNATURE INFORMATION TO PARENT

  function notifyParent(
    selectedMethod,
    name,
    accepted,
    drawnData = ""
  ) {
    const signatureData =
      selectedMethod === "typed"
        ? name.trim()
        : drawnData;

    onSignatureChange?.({
      signerName: name.trim(),
      signatureType: selectedMethod,
      signatureData,
      consentGiven: accepted,
      valid:
        name.trim().length > 0 &&
        signatureData.length > 0 &&
        accepted,
    });
  }

  function getDrawing() {
    if (
      !canvasRef.current ||
      !hasDrawingRef.current
    ) {
      return "";
    }

    return canvasRef.current.toDataURL("image/png");
  }

  // CHANGE SIGNATURE METHOD

  function changeMethod(newMethod) {
    if (newMethod === method) return;

    setMethod(newMethod);
    setHasDrawing(false);
    setConsent(false);

    drawingRef.current = false;
    hasDrawingRef.current = false;

    notifyParent(newMethod, fullName, false);
  }

  // UPDATE FULL NAME

  function updateName(value) {
    setFullName(value);
    setConsent(false);

    notifyParent(
      method,
      value,
      false,
      getDrawing()
    );
  }

  // CANVAS COORDINATES

  function getPosition(event) {
    const canvas = canvasRef.current;
    const rectangle =
      canvas.getBoundingClientRect();

    return {
      x:
        (event.clientX - rectangle.left) *
        (canvas.width / rectangle.width),

      y:
        (event.clientY - rectangle.top) *
        (canvas.height / rectangle.height),
    };
  }

  // START DRAWING

  function startDrawing(event) {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      !canvasRef.current
    ) {
      return;
    }

    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");

    if (!context) return;

    canvas.setPointerCapture(event.pointerId);

    const position = getPosition(event);

    context.beginPath();
    context.moveTo(position.x, position.y);

    drawingRef.current = true;

    setConsent(false);

    notifyParent(
      method,
      fullName,
      false,
      getDrawing()
    );
  }

  // DRAW SIGNATURE

  function draw(event) {
    if (
      !event.isPrimary ||
      !drawingRef.current ||
      !canvasRef.current
    ) {
      return;
    }

    const context =
      canvasRef.current.getContext("2d");

    if (!context) return;

    const position = getPosition(event);

    context.lineWidth = 3;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#172554";

    context.lineTo(position.x, position.y);
    context.stroke();

    hasDrawingRef.current = true;
    setHasDrawing(true);
  }

  // STOP DRAWING

  function stopDrawing(event) {
    if (
      !event.isPrimary ||
      !drawingRef.current
    ) {
      return;
    }

    drawingRef.current = false;

    notifyParent(
      method,
      fullName,
      false,
      getDrawing()
    );
  }

  // CLEAR SIGNATURE

  function clearSignature() {
    const canvas = canvasRef.current;

    if (canvas) {
      const context = canvas.getContext("2d");

      context?.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
      );
    }

    drawingRef.current = false;
    hasDrawingRef.current = false;

    setHasDrawing(false);
    setConsent(false);

    notifyParent(method, fullName, false);
  }

  // UPDATE ELECTRONIC CONSENT

  function updateConsent(checked) {
    setConsent(checked);

    notifyParent(
      method,
      fullName,
      checked,
      getDrawing()
    );
  }

  const signatureReady =
    fullName.trim().length > 0 &&
    (method === "typed" || hasDrawing);

  return (
    <section
      className="card"
      style={{
        marginTop: "24px",
        borderTop: "4px solid #1e40af",
      }}
    >
      <h2>✍️ Electronic Signature</h2>

      <p style={{ color: "#64748b" }}>
        Select your preferred signature method.
        Enter your full registered name and
        confirm your consent.
      </p>

      {/* SIGNATURE METHOD */}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "24px",
        }}
      >
        <button
          type="button"
          aria-pressed={method === "typed"}
          className={
            method === "typed"
              ? "btn btn-primary"
              : "btn btn-secondary"
          }
          onClick={() => changeMethod("typed")}
        >
          ⌨️ Type Signature
        </button>

        <button
          type="button"
          aria-pressed={method === "drawn"}
          className={
            method === "drawn"
              ? "btn btn-primary"
              : "btn btn-secondary"
          }
          onClick={() => changeMethod("drawn")}
        >
          ✍️ Draw Signature
        </button>
      </div>

      {/* REGISTERED NAME */}

      <div className="form-group">
        <label htmlFor="signer-full-name">
          Full Registered Name
        </label>

        <input
          id="signer-full-name"
          type="text"
          className="form-control"
          value={fullName}
          maxLength={200}
          autoComplete="name"
          placeholder="Enter your full name and surname"
          onChange={(event) =>
            updateName(event.target.value)
          }
        />
      </div>

      {/* TYPED SIGNATURE */}

      {method === "typed" && (
        <div>
          <h3>Signature Preview</h3>

          <div
            style={{
              minHeight: "150px",
              background: "#ffffff",
              border: "2px dashed #cbd5e1",
              borderRadius: "12px",
              padding: "24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                fontFamily:
                  "'Segoe Script', cursive",
                fontSize:
                  "clamp(20px, 4vw, 36px)",
                fontStyle: "italic",
                color: "#172554",
                textAlign: "center",
                overflowWrap: "anywhere",
                width: "100%",
                borderBottom:
                  "1px solid #94a3b8",
                paddingBottom: "12px",
              }}
            >
              {fullName.trim() ||
                "Your Signature"}
            </span>
          </div>
        </div>
      )}

      {/* DRAWN SIGNATURE */}

      {method === "drawn" && (
        <div>
          <h3>Draw Your Signature</h3>

          <p style={{ color: "#64748b" }}>
            Use your mouse, finger or stylus
            to sign inside the box.
          </p>

          <canvas
            ref={canvasRef}
            width={800}
            height={250}
            aria-label="Draw your signature here"
            onPointerDown={startDrawing}
            onPointerMove={draw}
            onPointerUp={stopDrawing}
            onPointerCancel={stopDrawing}
            onLostPointerCapture={stopDrawing}
            style={{
              display: "block",
              width: "100%",
              height: "auto",
              background: "#ffffff",
              border: "2px dashed #94a3b8",
              borderRadius: "12px",
              touchAction: "none",
              cursor: "crosshair",
            }}
          />

          <button
            type="button"
            className="btn btn-secondary"
            onClick={clearSignature}
            style={{ marginTop: "12px" }}
          >
            Clear Signature
          </button>

          <p
            style={{
              color: hasDrawing
                ? "#15803d"
                : "#64748b",
            }}
          >
            {hasDrawing
              ? "✓ Signature captured"
              : "Waiting for your signature"}
          </p>
        </div>
      )}

      {/* ELECTRONIC SIGNATURE CONSENT */}

      <div
        style={{
          marginTop: "24px",
          padding: "20px",
          background: "#eff6ff",
          border: "1px solid #bfdbfe",
          borderRadius: "10px",
        }}
      >
        <h3>Electronic Signature Declaration</h3>

        <label
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "12px",
            lineHeight: "1.7",
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={consent}
            disabled={!signatureReady}
            onChange={(event) =>
              updateConsent(event.target.checked)
            }
            style={{
              width: "20px",
              height: "20px",
              flexShrink: 0,
              marginTop: "4px",
            }}
          />

          <span>
            I confirm that I have read and
            understood the agreement presented
            to me. I voluntarily consent to
            signing this agreement electronically
            and confirm that the signature
            provided is my own.
          </span>
        </label>
      </div>

      {/* SIGNATURE STATUS */}

      <div
        style={{
          marginTop: "20px",
          padding: "15px",
          borderRadius: "8px",
          background:
            signatureReady && consent
              ? "#dcfce7"
              : "#fef3c7",
          color:
            signatureReady && consent
              ? "#15803d"
              : "#92400e",
        }}
      >
        {signatureReady && consent
          ? "✓ Signature ready for submission."
          : "Complete your signature and accept the declaration."}
      </div>

      <p
        style={{
          fontSize: "13px",
          color: "#64748b",
          marginTop: "15px",
        }}
      >
        Preparing your signature does not
        submit or sign the agreement.
        Submission requires secure confirmation.
      </p>
    </section>
  );
}

export default SignaturePad;
