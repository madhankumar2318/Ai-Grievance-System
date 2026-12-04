"use client";

import React, { useState } from "react";
import { parseEmbeddedTag, CitizenFeedbackData } from "@/lib/grievanceUtils";
import { submitCitizenFeedbackServerAction } from "@/app/actions/complaintActions";

interface CitizenFeedbackCardProps {
    complaintId: string;
    status: string;
    description: string;
    onSubmitted?: (updatedDescription: string) => void;
}

export default function CitizenFeedbackCard({
    complaintId,
    status,
    description,
    onSubmitted,
}: CitizenFeedbackCardProps) {
    const existing = parseEmbeddedTag<CitizenFeedbackData>(description || "", "CITIZEN_FEEDBACK");

    const [editing, setEditing] = useState(!existing);
    const [satisfied, setSatisfied] = useState<boolean>(existing ? existing.satisfied : true);
    const [comment, setComment] = useState<string>(existing?.comment || "");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [localSubmitted, setLocalSubmitted] = useState<CitizenFeedbackData | null>(null);

    if (status !== "Resolved") return null;

    const displayed = localSubmitted || existing;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setError("");
        setSubmitting(true);
        try {
            const res = await submitCitizenFeedbackServerAction(complaintId, {
                satisfied,
                comment: comment.trim(),
            });
            if (res.success && res.description) {
                const newReview: CitizenFeedbackData = {
                    satisfied,
                    comment: comment.trim() || undefined,
                    submittedAt: new Date().toISOString(),
                };
                setLocalSubmitted(newReview);
                setEditing(false);
                if (onSubmitted) onSubmitted(res.description);
            } else {
                setError(res.error || "Could not submit review.");
            }
        } catch {
            setError("Network error while saving review.");
        } finally {
            setSubmitting(false);
        }
    };

    if (displayed && !editing) {
        return (
            <div
                onClick={e => e.stopPropagation()}
                style={{
                    marginTop: "0.85rem",
                    padding: "0.9rem 1.05rem",
                    borderRadius: "0.75rem",
                    background: displayed.satisfied
                        ? "rgba(16, 185, 129, 0.1)"
                        : "rgba(239, 68, 68, 0.1)",
                    border: displayed.satisfied
                        ? "1px solid rgba(16, 185, 129, 0.35)"
                        : "1px solid rgba(239, 68, 68, 0.35)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.4rem",
                }}
            >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                    <div style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.45rem",
                        fontSize: "0.82rem",
                        fontWeight: "800",
                        color: displayed.satisfied ? "#34d399" : "#fca5a5",
                    }}>
                        <span>{displayed.satisfied ? "👍" : "👎"}</span>
                        <span>
                            {displayed.satisfied ? "Your Review: Satisfied (Issue Fixed)" : "Your Review: Still Not Fixed"}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setSatisfied(displayed.satisfied);
                            setComment(displayed.comment || "");
                            setEditing(true);
                        }}
                        style={{
                            padding: "0.25rem 0.65rem",
                            borderRadius: "0.45rem",
                            background: "rgba(255, 255, 255, 0.08)",
                            border: "1px solid rgba(255, 255, 255, 0.15)",
                            color: "#cbd5e1",
                            fontSize: "0.72rem",
                            fontWeight: "700",
                            cursor: "pointer",
                        }}
                    >
                        Edit Review
                    </button>
                </div>

                {displayed.comment && (
                    <div style={{ fontSize: "0.83rem", color: "#e2e8f0", lineHeight: 1.45 }}>
                        &ldquo;{displayed.comment}&rdquo;
                    </div>
                )}

                <div style={{ fontSize: "0.7rem", color: "var(--text-faint)" }}>
                    Submitted {displayed.submittedAt ? new Date(displayed.submittedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "recently"} · Visible to District Collector &amp; Chief
                </div>
            </div>
        );
    }

    return (
        <form
            onSubmit={handleSubmit}
            onClick={e => e.stopPropagation()}
            style={{
                marginTop: "0.85rem",
                padding: "1rem 1.1rem",
                borderRadius: "0.85rem",
                background: "rgba(99, 102, 241, 0.08)",
                border: "1px solid rgba(99, 102, 241, 0.28)",
                display: "flex",
                flexDirection: "column",
                gap: "0.7rem",
            }}
        >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                <div style={{ fontSize: "0.84rem", fontWeight: "800", color: "#f8fafc" }}>
                    ⭐ Citizen Verification: Was this issue actually fixed?
                </div>
                {existing && (
                    <button
                        type="button"
                        onClick={() => setEditing(false)}
                        style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--text-muted)",
                            fontSize: "0.75rem",
                            fontWeight: "700",
                            cursor: "pointer",
                        }}
                    >
                        Cancel
                    </button>
                )}
            </div>

            <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap", alignItems: "center" }}>
                <button
                    type="button"
                    onClick={() => setSatisfied(true)}
                    style={{
                        padding: "0.4rem 0.95rem",
                        borderRadius: "99px",
                        background: satisfied ? "rgba(16, 185, 129, 0.22)" : "rgba(255, 255, 255, 0.04)",
                        border: satisfied ? "1.5px solid #10b981" : "1px solid rgba(255, 255, 255, 0.12)",
                        color: satisfied ? "#6ee7b7" : "var(--text-muted)",
                        fontWeight: "700",
                        fontSize: "0.78rem",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                    }}
                >
                    👍 Satisfied
                </button>
                <button
                    type="button"
                    onClick={() => setSatisfied(false)}
                    style={{
                        padding: "0.4rem 0.95rem",
                        borderRadius: "99px",
                        background: !satisfied ? "rgba(239, 68, 68, 0.22)" : "rgba(255, 255, 255, 0.04)",
                        border: !satisfied ? "1.5px solid #ef4444" : "1px solid rgba(255, 255, 255, 0.12)",
                        color: !satisfied ? "#fca5a5" : "var(--text-muted)",
                        fontWeight: "700",
                        fontSize: "0.78rem",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                    }}
                >
                    👎 Still Not Fixed
                </button>
            </div>

            <textarea
                rows={2}
                placeholder="Type your review (optional)... e.g., Road repaired cleanly, or issue is still pending"
                value={comment}
                onChange={e => setComment(e.target.value)}
                style={{
                    width: "100%",
                    padding: "0.65rem 0.85rem",
                    borderRadius: "0.6rem",
                    background: "rgba(15, 23, 42, 0.7)",
                    border: "1px solid rgba(255, 255, 255, 0.14)",
                    color: "#f8fafc",
                    fontSize: "0.82rem",
                    outline: "none",
                    resize: "vertical",
                    boxSizing: "border-box",
                }}
            />

            {error && (
                <div style={{ fontSize: "0.78rem", color: "#fca5a5", fontWeight: "700" }}>
                    ⚠️ {error}
                </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                    type="submit"
                    disabled={submitting}
                    style={{
                        padding: "0.55rem 1.15rem",
                        borderRadius: "0.6rem",
                        background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                        color: "#ffffff",
                        border: "none",
                        fontWeight: "800",
                        fontSize: "0.8rem",
                        cursor: submitting ? "not-allowed" : "pointer",
                        opacity: submitting ? 0.7 : 1,
                    }}
                >
                    {submitting ? "Submitting..." : "Submit Review"}
                </button>
            </div>
        </form>
    );
}
