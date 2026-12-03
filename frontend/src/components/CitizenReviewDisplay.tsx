"use client";

import React from "react";
import { parseEmbeddedTag, CitizenFeedbackData } from "@/lib/grievanceUtils";

export function CitizenReviewPill({ description, status }: { description?: string; status?: string }) {
    if (status !== "Resolved" || !description) return null;
    const fb = parseEmbeddedTag<CitizenFeedbackData>(description, "CITIZEN_FEEDBACK");
    if (!fb) return null;

    return (
        <span
            style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.28rem",
                padding: "0.18rem 0.55rem",
                borderRadius: "99px",
                fontSize: "0.68rem",
                fontWeight: "800",
                background: fb.satisfied ? "rgba(16, 185, 129, 0.16)" : "rgba(239, 68, 68, 0.18)",
                color: fb.satisfied ? "#34d399" : "#fca5a5",
                border: fb.satisfied ? "1px solid rgba(16, 185, 129, 0.35)" : "1px solid rgba(239, 68, 68, 0.4)",
                whiteSpace: "nowrap",
            }}
            title={fb.comment ? `Citizen review: "${fb.comment}"` : undefined}
        >
            <span>{fb.satisfied ? "👍" : "👎"}</span>
            <span>{fb.satisfied ? "Satisfied" : "Not Fixed"}</span>
        </span>
    );
}

export function CitizenReviewBox({ description }: { description?: string }) {
    if (!description) return null;
    const fb = parseEmbeddedTag<CitizenFeedbackData>(description, "CITIZEN_FEEDBACK");
    if (!fb) return null;

    return (
        <div
            style={{
                marginTop: "1rem",
                padding: "1rem 1.2rem",
                borderRadius: "0.85rem",
                background: fb.satisfied
                    ? "linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(15, 23, 42, 0.7))"
                    : "linear-gradient(135deg, rgba(239, 68, 68, 0.14), rgba(15, 23, 42, 0.7))",
                border: fb.satisfied
                    ? "1px solid rgba(16, 185, 129, 0.35)"
                    : "1px solid rgba(239, 68, 68, 0.4)",
                display: "flex",
                flexDirection: "column",
                gap: "0.45rem",
            }}
        >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    fontSize: "0.84rem",
                    fontWeight: "800",
                    color: fb.satisfied ? "#34d399" : "#fca5a5",
                }}>
                    <span>{fb.satisfied ? "👍" : "👎"}</span>
                    <span>
                        Citizen Verification Review: {fb.satisfied ? "Satisfied (Issue Fixed)" : "Still Not Fixed"}
                    </span>
                </div>
                <span style={{ fontSize: "0.72rem", color: "var(--text-faint)" }}>
                    {fb.submittedBy ? `${fb.submittedBy} · ` : ""}
                    {fb.submittedAt ? new Date(fb.submittedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Recent"}
                </span>
            </div>

            {fb.comment ? (
                <div style={{ fontSize: "0.86rem", color: "#f1f5f9", lineHeight: 1.5, fontStyle: "italic" }}>
                    &ldquo;{fb.comment}&rdquo;
                </div>
            ) : (
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Citizen submitted rating without additional text comment.
                </div>
            )}
        </div>
    );
}
