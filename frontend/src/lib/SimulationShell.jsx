import React from "react";

/** Moldura das telas que são só demonstração: o aviso fica sempre visível acima delas. */
export default function SimulationShell({ children, notice, className }) {
  return (
    <div className={className} style={{ height: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", background: "#FFFFFF" }}>
      <p role="note" style={{ margin: 0, width: "100%", boxSizing: "border-box", padding: "10px 16px", background: "#FDF3EE", borderBottom: "1px solid #F4D3C6", color: "#7A3A22", font: "500 13px/1.45 'Geist',-apple-system,system-ui,sans-serif", textAlign: "center" }}>
        {notice}
      </p>
      {children}
    </div>
  );
}
