"use client";

export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body style={{ background: "#0a0a0a", color: "#fff", fontFamily: "sans-serif", textAlign: "center", paddingTop: "20vh" }}>
        <h1>Something went wrong</h1>
        <button onClick={reset} style={{ padding: "8px 20px", background: "#b30d06", color: "#fff", border: 0, borderRadius: 4 }}>Try again</button>
      </body>
    </html>
  );
}
