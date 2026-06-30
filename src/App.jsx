import { useState } from "react";
import BlatConfigurator from "./BlatConfigurator.jsx";
import LavuarConfigurator from "./LavuarConfigurator.jsx";

export default function App() {
  const [page, setPage] = useState("blat");
  return (
    <div>
      <div
        style={{
          position: "fixed", top: 14, left: "50%", transform: "translateX(-50%)",
          zIndex: 50, display: "flex", gap: 4, padding: 4,
          background: "#fbf8f2", border: "1px solid rgba(26,24,20,.12)",
          borderRadius: 9999, boxShadow: "0 4px 18px rgba(26,24,20,.10)",
        }}
      >
        {[["blat", "Blat"], ["lavoar", "Lavoar"]].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setPage(k)}
            style={{
              padding: "7px 22px", borderRadius: 9999, border: 0, cursor: "pointer",
              fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase",
              fontFamily: "Manrope, ui-sans-serif, system-ui",
              transition: "all .3s",
              background: page === k ? "#1a1814" : "transparent",
              color: page === k ? "#fbf8f2" : "#3a342c",
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {page === "blat" ? <BlatConfigurator /> : <LavuarConfigurator />}
    </div>
  );
}
