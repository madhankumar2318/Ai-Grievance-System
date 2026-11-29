"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import ComplaintMap from "@/components/ComplaintMap";
import ChiefPrintReport from "@/components/ChiefPrintReport";
import ExecutiveReportModal from "@/components/ExecutiveReportModal";
import { useLang } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { getComplaintsServerAction, ActionTakenReportData } from "@/app/actions/complaintActions";
import {
    getRetirementNoticesServerAction,
    processRetirementNoticeServerAction,
    RetirementNotice,
} from "@/app/actions/authActions";
import { TAMIL_NADU_DISTRICTS } from "@/lib/indiaGeoData";
import {
    AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

/* ── Constants ────────────────────────────────────────────────────────────── */
const CATEGORY_COLORS: Record<string, string> = {
    Infrastructure: "#6366f1",
    Environment: "#10b981",
    Safety: "#f59e0b",
    "Public Health": "#ef4444",
    Administrative: "#8b5cf6",
    Other: "#06b6d4",
};
const PRIORITY_COLORS: Record<string, string> = {
    Critical: "#ef4444",
    High: "#f97316",
    Medium: "#f59e0b",
    Low: "#10b981",
};
const STATUS_DOT: Record<string, string> = {
    Resolved: "#10b981",
    "In Progress": "#6366f1",
    Pending: "#f59e0b",
    Rejected: "#ef4444",
};
const STAT_GRADS: Record<string, string> = {
    "#6366f1": "linear-gradient(135deg,#6366f1,#8b5cf6)",
    "#f59e0b": "linear-gradient(135deg,#f59e0b,#f97316)",
    "#10b981": "linear-gradient(135deg,#10b981,#06b6d4)",
    "#ef4444": "linear-gradient(135deg,#ef4444,#f97316)",
    "#06b6d4": "linear-gradient(135deg,#06b6d4,#6366f1)",
};
const TOOLTIP_STYLE = {
    background: "rgba(15,15,26,0.95)",
    border: "1px solid rgba(99,102,241,0.3)",
    borderRadius: "0.75rem",
    color: "#e2e8f0",
    fontSize: "0.82rem",
    padding: "0.6rem 1rem",
};

/* ── Helpers ──────────────────────────────────────────────────────────────── */
// Returns last N day labels (e.g. ["Jun 02", "Jun 03", ...])
function lastNDays(n: number): string[] {
    return Array.from({ length: n }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (n - 1 - i));
        return d.toLocaleDateString("en-IN", { month: "short", day: "2-digit" });
    });
}

function formatDayKey(isoDate: string): string {
    return new Date(isoDate).toLocaleDateString("en-IN", { month: "short", day: "2-digit" });
}

/* ── Sub-components ───────────────────────────────────────────────────────── */
function StatCard({ icon, label, value, color, sub }: {
    icon: string; label: string; value: number | string; color: string; sub?: string;
}) {
    const grad = STAT_GRADS[color] || `linear-gradient(135deg,${color},${color}aa)`;
    return (
        <div className="glass card-hover print-stat animate-fade-in" style={{
            padding: "1.75rem 1.25rem", borderRadius: "var(--radius)", textAlign: "center",
            borderTop: `3px solid ${color}`, position: "relative", overflow: "hidden",
        }}>
            <div style={{ position: "absolute", top: "-20px", right: "-20px", width: "80px", height: "80px", borderRadius: "50%", background: `${color}18`, filter: "blur(20px)" }} />
            <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "42px", height: "42px", borderRadius: "12px", background: grad, fontSize: "1.2rem", marginBottom: "0.75rem", boxShadow: `0 4px 12px ${color}44` }}>
                {icon}
            </div>
            <div style={{ fontSize: "2.25rem", fontWeight: "900", color, lineHeight: 1, marginBottom: "0.25rem" }}>{value}</div>
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: "600" }}>{label}</div>
            {sub && <div style={{ fontSize: "0.7rem", color: "var(--text-faint)", marginTop: "0.25rem" }}>{sub}</div>}
        </div>
    );
}

interface CustomTooltipProps {
    active?: boolean;
    payload?: Array<{
        name: string;
        value: number;
        color: string;
    }>;
    label?: string;
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
    if (!active || !payload?.length) return null;
    return (
        <div style={TOOLTIP_STYLE}>
            <div style={{ fontWeight: "700", marginBottom: "0.3rem", color: "#a5b4fc" }}>{label}</div>
            {payload.map((p) => (
                <div key={p.name} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: p.color, display: "inline-block" }} />
                    <span style={{ color: "#94a3b8" }}>{p.name}:</span>
                    <span style={{ fontWeight: "700", color: "#e2e8f0" }}>{p.value}</span>
                </div>
            ))}
        </div>
    );
};

// Skeleton loader card
function SkeletonCard() {
    return (
        <div className="glass" style={{ padding: "1.75rem 1.25rem", borderRadius: "var(--radius)", textAlign: "center", borderTop: "3px solid var(--border)" }}>
            <div style={{ width: "42px", height: "42px", borderRadius: "12px", background: "var(--border)", margin: "0 auto 0.75rem", animation: "pulse 1.5s ease infinite" }} />
            <div style={{ width: "60%", height: "2rem", background: "var(--border)", borderRadius: "0.5rem", margin: "0 auto 0.5rem", animation: "pulse 1.5s ease infinite" }} />
            <div style={{ width: "80%", height: "0.75rem", background: "var(--border)", borderRadius: "0.5rem", margin: "0 auto", animation: "pulse 1.5s ease infinite" }} />
        </div>
    );
}

/* ── Main Component ───────────────────────────────────────────────────────── */
export interface ChiefComplaint {
    id: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    user: string;
    location: string;
    date: string;
    created_at: string;
    updated_at: string;
    description?: string;
    aiNote?: string;
    attachments?: number;
}

export interface DbChiefComplaint {
    id: string;
    subject: string;
    category?: string;
    priority?: string;
    status?: string;
    user_email?: string;
    location?: string;
    created_at: string;
    updated_at: string;
}

export default function ChiefDashboard() {
    const { t, lang } = useLang();
    const { user } = useAuth();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [viewingPhoto, setViewingPhoto] = useState<{ url: string | null; title: string; location: string; category?: string; } | null>(null);
    const toggleRow = (id: string) => setExpandedId(prev => prev === id ? null : id);

    const [complaints, setComplaints] = useState<ChiefComplaint[]>(() => {
        if (typeof window !== "undefined") {
            try {
                const cached = sessionStorage.getItem("gs_chief_complaints_cache");
                if (cached) return JSON.parse(cached);
            } catch {}
        }
        return [];
    });
    const [loading, setLoading] = useState(() => {
        if (typeof window !== "undefined") {
            try {
                const cached = sessionStorage.getItem("gs_chief_complaints_cache");
                if (cached && JSON.parse(cached).length > 0) return false;
            } catch {}
        }
        return true;
    });
    const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
    const [isViewerOpen, setIsViewerOpen] = useState(false);
    const [selectedDistrictFilter, setSelectedDistrictFilter] = useState("all");
    const [leaderboardView, setLeaderboardView] = useState<"active" | "all">("active");
    const [leaderboardSearch, setLeaderboardSearch] = useState("");
    const [isPrinting, setIsPrinting] = useState(false);
    const isPrintStatePushed = useRef(false);

    useEffect(() => {
        const handleBeforePrint = () => setIsPrinting(true);
        const handleAfterPrint = () => {
            setIsPrinting(false);
            if (isPrintStatePushed.current && typeof window !== "undefined" && window.history.state?.chiefPrintModal) {
                isPrintStatePushed.current = false;
                window.history.back();
            } else {
                isPrintStatePushed.current = false;
            }
        };

        const handlePopState = () => {
            setIsPrinting(false);
            setIsViewerOpen(false);
            isPrintStatePushed.current = false;
        };

        window.addEventListener("beforeprint", handleBeforePrint);
        window.addEventListener("afterprint", handleAfterPrint);
        window.addEventListener("popstate", handlePopState);
        return () => {
            window.removeEventListener("beforeprint", handleBeforePrint);
            window.removeEventListener("afterprint", handleAfterPrint);
            window.removeEventListener("popstate", handlePopState);
        };
    }, []);

    const handleExportPDF = () => {
        // Open the Sleek In-App Executive Document Viewer Modal
        setIsViewerOpen(true);
    };

    /* ── Fetch from Supabase / Spring Boot ────────────────────────────────────────────── */
    const fetchComplaints = async () => {
        if (complaints.length === 0) setLoading(true);
        try {
            const res = await getComplaintsServerAction();
            if (res.success && res.complaints) {
                const mapped: ChiefComplaint[] = res.complaints.map((c) => ({
                    id: c.id,
                    subject: c.subject,
                    category: c.category || "Other",
                    priority: c.priority || "Medium",
                    status: c.status || "Pending",
                    user: c.user_email || "Anonymous",
                    location: c.location || "—",
                    date: c.created_at ? new Date(c.created_at).toLocaleDateString("en-IN") : new Date().toLocaleDateString("en-IN"),
                    created_at: c.created_at,
                    updated_at: c.updated_at || c.created_at,
                    description: c.description || "",
                    aiNote: c.ai_reasoning || "Triage engine verified complaint.",
                    attachments: c.attachment_count || 0,
                }));
                setComplaints(mapped);
                if (typeof window !== "undefined") {
                    try {
                        sessionStorage.setItem("gs_chief_complaints_cache", JSON.stringify(mapped));
                    } catch {}
                }
                setLastRefresh(new Date());
            }
        } catch (err) {
            console.error("Chief dashboard fetch error:", err);
        } finally {
            setLoading(false);
        }
    };

    const [retirementNotices, setRetirementNotices] = useState<RetirementNotice[]>([]);
    const [processingNoticeId, setProcessingNoticeId] = useState<string | null>(null);
    const [sanctionSuccessMsg, setSanctionSuccessMsg] = useState<string | null>(null);

    const fetchRetirementNotices = async () => {
        try {
            const localNotices: RetirementNotice[] = [];
            if (typeof window !== "undefined") {
                const keys = Object.keys(localStorage).filter(k => k.startsWith("gs_retirement_notice_"));
                keys.forEach(k => {
                    try {
                        const parsed = JSON.parse(localStorage.getItem(k) || "");
                        if (parsed && parsed.status === "pending") localNotices.push(parsed);
                    } catch {}
                });
            }

            const res = await getRetirementNoticesServerAction();
            if (res.success && res.notices) {
                const combined = [...res.notices];
                localNotices.forEach(ln => {
                    if (!combined.some(c => c.id === ln.id)) combined.push(ln);
                });
                setRetirementNotices(combined.filter(n => n.status === "pending"));
            } else if (localNotices.length > 0) {
                setRetirementNotices(localNotices);
            }
        } catch (err) {
            console.error("Retirement notices fetch error:", err);
        }
    };

    const handleProcessRetirement = async (noticeId: string, decision: "approved" | "rejected") => {
        setProcessingNoticeId(noticeId);
        try {
            const targetNotice = retirementNotices.find(n => n.id === noticeId);
            const res = await processRetirementNoticeServerAction({ noticeId, decision });
            if (res.success) {
                if (typeof window !== "undefined" && targetNotice) {
                    localStorage.setItem(`gs_officer_duty_${targetNotice.officerEmail}`, decision === "approved" ? "retired" : "active");
                    const updatedNotice = { ...targetNotice, status: decision };
                    localStorage.setItem(`gs_retirement_notice_${targetNotice.officerEmail}`, JSON.stringify(updatedNotice));
                }
                setRetirementNotices(prev => prev.filter(n => n.id !== noticeId));
                setSanctionSuccessMsg(decision === "approved"
                    ? `Executive Sanction Granted: Officer ${targetNotice?.officerName || "Field Officer"} has been honorably relieved. Active caseload transferred.`
                    : `Retirement notice for Officer ${targetNotice?.officerName || "Field Officer"} was declined.`);
                setTimeout(() => setSanctionSuccessMsg(null), 5000);
            }
        } catch (err) {
            console.error("Retirement sanction error:", err);
        } finally {
            setProcessingNoticeId(null);
        }
    };

    useEffect(() => {
        fetchComplaints();
        fetchRetirementNotices();
    }, []);

    /* ── Filtered complaints for current jurisdiction ── */
    const filteredComplaints = useMemo(() => {
        if (selectedDistrictFilter === "all") return complaints;
        const dLower = selectedDistrictFilter.toLowerCase();
        return complaints.filter(c => (c.location || "").toLowerCase().includes(dLower));
    }, [complaints, selectedDistrictFilter]);

    /* ── Derived Stats (Bound reactively to selected district) ── */
    const total       = filteredComplaints.length;
    const pending     = filteredComplaints.filter(c => c.status === "Pending").length;
    const resolved    = filteredComplaints.filter(c => c.status === "Resolved").length;
    const inProgress  = filteredComplaints.filter(c => c.status === "In Progress").length;
    const critical    = filteredComplaints.filter(c => c.priority === "Critical").length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    const categoryCounts = useMemo(() =>
        filteredComplaints.reduce<Record<string, number>>((acc, c) => {
            acc[c.category] = (acc[c.category] || 0) + 1; return acc;
        }, {}),
    [filteredComplaints]);

    const pieData = useMemo(() =>
        Object.entries(categoryCounts).map(([name, value]) => ({ name, value })),
    [categoryCounts]);

    const priorityBarData = useMemo(() =>
        Object.entries(PRIORITY_COLORS).map(([name]) => ({
            name,
            count: filteredComplaints.filter(c => c.priority === name).length,
        })),
    [filteredComplaints]);

    const priorityCounts = useMemo(() =>
        filteredComplaints.reduce<Record<string, number>>((acc, c) => {
            acc[c.priority] = (acc[c.priority] || 0) + 1; return acc;
        }, {}),
    [filteredComplaints]);

    /* ── Build real 7-day trend from actual complaint timestamps ───────── */
    const trendData = useMemo(() => {
        const days = lastNDays(7);
        const filedMap: Record<string, number> = {};
        const resolvedMap: Record<string, number> = {};
        days.forEach(d => { filedMap[d] = 0; resolvedMap[d] = 0; });

        filteredComplaints.forEach(c => {
            const filedKey = formatDayKey(c.created_at);
            if (filedKey in filedMap) filedMap[filedKey]++;

            if (c.status === "Resolved" && c.updated_at) {
                const resolvedKey = formatDayKey(c.updated_at);
                if (resolvedKey in resolvedMap) resolvedMap[resolvedKey]++;
            }
        });

        return days.map(day => ({
            day,
            Filed: filedMap[day],
            Resolved: resolvedMap[day],
        }));
    }, [filteredComplaints]);

    /* ── Statewide District Governance Performance Leaderboard ── */
    const districtLeaderboard = useMemo(() => {
        const stats = TAMIL_NADU_DISTRICTS.map(district => {
            const dLower = district.toLowerCase();
            const dComplaints = complaints.filter(c => (c.location || "").toLowerCase().includes(dLower));
            const dTotal = dComplaints.length;
            const dResolved = dComplaints.filter(c => c.status === "Resolved").length;
            const dPending = dComplaints.filter(c => c.status === "Pending" || c.status === "In Progress").length;
            const dCritical = dComplaints.filter(c => c.priority === "Critical" && c.status !== "Resolved").length;
            const rate = dTotal > 0 ? Math.round((dResolved / dTotal) * 100) : 0;

            let healthGrade = "Grade A";
            let healthColor = "#10b981";
            let healthLabel = "High Efficiency";
            if (dCritical > 0 || (dTotal > 0 && rate < 60)) {
                healthGrade = "Grade C";
                healthColor = "#ef4444";
                healthLabel = "Critical Backlog Alert";
            } else if (dPending > 1 || (dTotal > 0 && rate < 85)) {
                healthGrade = "Grade B";
                healthColor = "#f59e0b";
                healthLabel = "Moderate Backlog";
            }

            return {
                district,
                total: dTotal,
                resolved: dResolved,
                pending: dPending,
                critical: dCritical,
                rate,
                healthGrade,
                healthColor,
                healthLabel,
                hasActiveCases: dTotal > 0,
            };
        });

        return stats.sort((a, b) => {
            if (a.hasActiveCases && !b.hasActiveCases) return -1;
            if (!a.hasActiveCases && b.hasActiveCases) return 1;
            if (a.hasActiveCases && b.hasActiveCases) {
                if (b.rate !== a.rate) return b.rate - a.rate;
                return b.total - a.total;
            }
            return a.district.localeCompare(b.district);
        });
    }, [complaints]);

    /* ── Render ─────────────────────────────────────────────────────────── */
    const statusLabel = (s: string) =>
        s === "Pending" ? t("status_pending") : s === "In Progress" ? t("status_in_progress") : s === "Resolved" ? t("status_resolved") : s;
    const priorityLabel = (p: string) =>
        p === "Critical" ? t("priority_critical") : p === "High" ? t("priority_high") : p === "Medium" ? t("priority_medium") : t("priority_low");

    return (
        <ProtectedRoute allowedRoles={["chief"]}>
            <main className="container section">
                <div className="chief-screen-content">

                {/* ── Header ── */}
                <div className="no-print" style={{ marginBottom: "2.5rem", display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>

                    <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "0.5rem" }}>
                            <span style={{ fontSize: "2.5rem" }}>⭐</span>
                            <div>
                                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.25rem 0.75rem", borderRadius: "99px", background: "rgba(236,72,153,0.12)", border: "1px solid rgba(236,72,153,0.3)", color: "#ec4899", fontSize: "0.72rem", fontWeight: "800", marginBottom: "0.35rem" }}>
                                    <span>🏛️ Government of Tamil Nadu · State Command</span>
                                    <span style={{ color: "rgba(236,72,153,0.5)" }}>|</span>
                                    <span style={{ color: "#fca5a5" }}>Fort St. George, Chennai</span>
                                </div>
                                <h1 className="gradient-text" style={{ fontSize: "2.35rem", margin: 0 }}>{t("chief_title")}</h1>
                            </div>
                        </div>

                        {/* Executive Identity Sub-bar */}
                        <div style={{ marginLeft: "3.5rem", marginTop: "0.35rem" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", fontSize: "0.85rem" }}>
                                <span style={{ color: "var(--text-main)", fontWeight: "800" }}>
                                    🎖️ {user?.username || "Chief Secretary to Government"}
                                </span>
                                <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>·</span>
                                <span style={{ color: "#f43f5e", fontWeight: "700", fontSize: "0.8rem", background: "rgba(244,63,94,0.1)", padding: "0.15rem 0.55rem", borderRadius: "6px" }}>
                                    {user?.authorityRole || "Chief Secretary to Government (IAS)"}
                                </span>
                                {user?.serviceId && (
                                    <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontFamily: "monospace" }}>
                                        ({user.serviceId})
                                    </span>
                                )}
                            </div>
                            <p style={{ color: "var(--text-muted)", fontSize: "0.82rem", margin: "0.35rem 0 0" }}>
                                Statewide grievance surveillance and administrative oversight across all 38 districts of Tamil Nadu
                            </p>
                            {lastRefresh && (
                                <p style={{ color: "var(--text-faint)", fontSize: "0.75rem", margin: "0.25rem 0 0" }}>
                                    🔄 Live Data Feed · Last synced {lastRefresh.toLocaleTimeString("en-IN")}
                                </p>
                            )}
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                        {/* Refresh button */}
                        <button
                            onClick={fetchComplaints}
                            disabled={loading}
                            style={{
                                display: "flex", alignItems: "center", gap: "0.5rem",
                                padding: "0.75rem 1.25rem", borderRadius: "0.75rem",
                                background: "var(--bg-card)", color: "var(--text-main)",
                                border: "1px solid var(--border)", cursor: loading ? "not-allowed" : "pointer",
                                fontWeight: "700", fontSize: "0.85rem", transition: "var(--transition)",
                                opacity: loading ? 0.6 : 1,
                            }}
                        >
                            {loading ? "⏳" : "🔄"} Refresh
                        </button>
                        {/* Export PDF */}
                        <button
                            onClick={handleExportPDF}
                            className="no-print btn"
                            style={{
                                display: "flex", alignItems: "center", gap: "0.6rem",
                                padding: "0.75rem 1.5rem", borderRadius: "0.75rem",
                                background: "linear-gradient(135deg, #ef4444, #f97316)",
                                color: "white", border: "none", cursor: "pointer",
                                fontWeight: "700", fontSize: "0.9rem",
                                boxShadow: "0 4px 20px rgba(239,68,68,0.4)", transition: "var(--transition)",
                            }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 28px rgba(239,68,68,0.5)"; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 20px rgba(239,68,68,0.4)"; }}
                        >
                            {t("chief_export_pdf")}
                        </button>
                    </div>
                </div>

                {/* ── Global State District Command Bar ── */}
                <div className="no-print glass" style={{
                    padding: "1rem 1.35rem",
                    borderRadius: "1.15rem",
                    marginBottom: "2rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "1rem",
                    border: "1px solid rgba(99, 102, 241, 0.25)",
                    background: "linear-gradient(135deg, rgba(99, 102, 241, 0.08), rgba(236, 72, 153, 0.05))",
                    boxShadow: "0 4px 20px rgba(0, 0, 0, 0.2)",
                }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", flexWrap: "wrap" }}>
                        <div style={{
                            width: "42px",
                            height: "42px",
                            borderRadius: "12px",
                            background: "linear-gradient(135deg, #6366f1, #ec4899)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "1.3rem",
                            boxShadow: "0 4px 14px rgba(99, 102, 241, 0.35)",
                            flexShrink: 0
                        }}>
                            📍
                        </div>
                        <div>
                            <div style={{ fontSize: "0.72rem", fontWeight: "800", color: "#a5b4fc", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                Active Surveillance Scope
                            </div>
                            <div style={{ fontSize: "1.1rem", fontWeight: "900", color: "#f8fafc" }}>
                                {selectedDistrictFilter === "all" ? "Tamil Nadu (All 38 Districts Command)" : `${selectedDistrictFilter} District Collectorate Jurisdiction`}
                            </div>
                        </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "0.82rem", color: "var(--text-muted)", fontWeight: "600" }}>
                            Switch Jurisdiction:
                        </span>
                        <select
                            value={selectedDistrictFilter}
                            onChange={e => setSelectedDistrictFilter(e.target.value)}
                            style={{
                                padding: "0.6rem 1.1rem",
                                borderRadius: "0.65rem",
                                background: "var(--bg-card)",
                                color: "var(--text-main)",
                                border: "1.5px solid rgba(99, 102, 241, 0.4)",
                                fontWeight: "700",
                                fontSize: "0.85rem",
                                cursor: "pointer",
                                minWidth: "230px",
                                outline: "none",
                                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
                            }}
                        >
                            <option value="all">🏛️ Tamil Nadu (All 38 Districts)</option>
                            {TAMIL_NADU_DISTRICTS.map(d => (
                                <option key={d} value={d}>📍 {d} District</option>
                            ))}
                        </select>
                        {selectedDistrictFilter !== "all" && (
                            <button
                                onClick={() => setSelectedDistrictFilter("all")}
                                style={{
                                    padding: "0.6rem 0.95rem",
                                    borderRadius: "0.65rem",
                                    background: "rgba(239, 68, 68, 0.12)",
                                    border: "1px solid rgba(239, 68, 68, 0.3)",
                                    color: "#f87171",
                                    fontSize: "0.8rem",
                                    fontWeight: "700",
                                    cursor: "pointer",
                                    transition: "all 0.15s ease",
                                }}
                            >
                                ✕ Reset to All Districts
                            </button>
                        )}
                    </div>
                </div>

                {/* ── Executive Directive: Officer Retirement Sanctions ── */}
                {sanctionSuccessMsg && (
                    <div style={{
                        padding: "0.85rem 1.25rem",
                        borderRadius: "0.85rem",
                        background: "rgba(16,185,129,0.12)",
                        border: "1px solid rgba(16,185,129,0.4)",
                        color: "#10b981",
                        fontWeight: "700",
                        fontSize: "0.88rem",
                        marginBottom: "1.5rem",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem"
                    }}>
                        🎖️ {sanctionSuccessMsg}
                    </div>
                )}

                {retirementNotices.map((notice) => (
                    <div key={notice.id} style={{
                        background: "linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(239, 68, 68, 0.08))",
                        border: "1px solid rgba(245, 158, 11, 0.4)",
                        borderRadius: "1rem",
                        padding: "1.25rem 1.5rem",
                        marginBottom: "1.75rem",
                        boxShadow: "0 8px 24px rgba(245, 158, 11, 0.12)",
                    }}>
                        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
                            <div>
                                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.2rem 0.65rem", borderRadius: "99px", background: "rgba(245, 158, 11, 0.2)", color: "#f59e0b", fontSize: "0.72rem", fontWeight: "800", marginBottom: "0.35rem" }}>
                                    🔔 EXECUTIVE SANCTION REQUIRED · OFFICER RETIREMENT NOTICE
                                </div>
                                <div style={{ fontSize: "1.15rem", fontWeight: "800", color: "var(--text-main)" }}>
                                    {notice.officerName} <span style={{ fontSize: "0.85rem", color: "#f97316", fontWeight: "600" }}>({notice.authorityRole} · {notice.serviceId})</span>
                                </div>
                                <div style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.35rem", lineHeight: "1.5" }}>
                                    Department: <strong style={{ color: "var(--text-main)" }}>{notice.department}</strong> · 
                                    Jurisdiction: <strong style={{ color: "var(--text-main)" }}>{notice.district}</strong> · 
                                    Requested Date: <strong style={{ color: "var(--text-main)" }}>{notice.effectiveDate}</strong>
                                    <br />
                                    Grounds: <em style={{ color: "#f59e0b" }}>&ldquo;{notice.reason}&rdquo;</em>
                                </div>
                            </div>
                            <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
                                <button
                                    onClick={() => handleProcessRetirement(notice.id, "approved")}
                                    disabled={processingNoticeId === notice.id}
                                    className="btn btn-primary"
                                    style={{
                                        background: "linear-gradient(135deg, #10b981, #059669)",
                                        border: "none",
                                        padding: "0.6rem 1.15rem",
                                        fontSize: "0.82rem",
                                        fontWeight: "700",
                                        boxShadow: "0 4px 14px rgba(16, 185, 129, 0.35)",
                                    }}
                                >
                                    {processingNoticeId === notice.id ? "Processing..." : "✅ Sanction Retirement & Relieve Cases"}
                                </button>
                                <button
                                    onClick={() => handleProcessRetirement(notice.id, "rejected")}
                                    disabled={processingNoticeId === notice.id}
                                    className="btn btn-secondary"
                                    style={{ padding: "0.6rem 1rem", fontSize: "0.82rem" }}
                                >
                                    ❌ Decline
                                </button>
                            </div>
                        </div>
                    </div>
                ))}

                {/* ── Stat Cards ── */}
                <div className="chief-stats-grid">
                    {loading ? (
                        Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
                    ) : (
                        <>
                            <StatCard key={`${lang}-total`} icon="📋" label={t("chief_total")}       value={total}         color="#6366f1" />
                            <StatCard key={`${lang}-pending`} icon="⏳" label={t("chief_pending")}     value={pending}       color="#f59e0b" />
                            <StatCard key={`${lang}-in_progress`} icon="🔄" label={t("chief_in_progress")} value={inProgress}    color="#6366f1" />
                            <StatCard key={`${lang}-resolved`} icon="✅" label={t("chief_resolved")}    value={resolved}      color="#10b981" />
                            <StatCard key={`${lang}-critical`} icon="🚨" label={t("chief_critical")}    value={critical}      color="#ef4444" />
                            <StatCard key={`${lang}-rate`} icon="📈" label={t("chief_resolution_rate")} value={`${resolutionRate}%`} color="#06b6d4"
                                sub={total > 0 ? `${resolved} of ${total} resolved` : "No data yet"} />
                        </>
                    )}
                </div>

                {/* ── District Governance Performance Leaderboard & Health Scorecard ── */}
                <div className="glass no-print" style={{
                    padding: "2rem",
                    borderRadius: "1.5rem",
                    marginBottom: "2.5rem",
                    border: "1px solid rgba(99, 102, 241, 0.25)",
                    background: "linear-gradient(180deg, rgba(15, 15, 26, 0.75), rgba(15, 15, 26, 0.95))",
                    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.35)",
                }}>
                    {/* Header */}
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                            <div style={{
                                width: "48px",
                                height: "48px",
                                borderRadius: "14px",
                                background: "linear-gradient(135deg, #f59e0b, #d97706)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "1.6rem",
                                boxShadow: "0 6px 18px rgba(245, 158, 11, 0.35)",
                                flexShrink: 0
                            }}>
                                🏆
                            </div>
                            <div>
                                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.2rem 0.65rem", borderRadius: "99px", background: "rgba(245, 158, 11, 0.15)", color: "#f59e0b", fontSize: "0.72rem", fontWeight: "800", marginBottom: "0.25rem" }}>
                                    ⚡ STATE CABINET GOVERNANCE INDEX
                                </div>
                                <h2 style={{ fontSize: "1.45rem", fontWeight: "900", margin: 0, color: "#f8fafc" }}>
                                    Tamil Nadu District Performance &amp; Collectorate Leaderboard
                                </h2>
                                <p style={{ color: "var(--text-muted)", fontSize: "0.82rem", margin: "0.3rem 0 0" }}>
                                    Real-time ranking of all 38 District Collectorates by grievance resolution rate, speed, and critical backlog
                                </p>
                            </div>
                        </div>

                        {/* Search & Toggle Controls */}
                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                            <div style={{ display: "flex", background: "rgba(255, 255, 255, 0.04)", padding: "0.25rem", borderRadius: "0.6rem", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                                <button
                                    onClick={() => setLeaderboardView("active")}
                                    style={{
                                        padding: "0.4rem 0.85rem",
                                        borderRadius: "0.45rem",
                                        border: "none",
                                        background: leaderboardView === "active" ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "transparent",
                                        color: leaderboardView === "active" ? "#ffffff" : "var(--text-muted)",
                                        fontWeight: "700",
                                        fontSize: "0.78rem",
                                        cursor: "pointer",
                                        transition: "all 0.15s ease",
                                    }}
                                >
                                    Active Jurisdictions ({districtLeaderboard.filter(d => d.hasActiveCases).length})
                                </button>
                                <button
                                    onClick={() => setLeaderboardView("all")}
                                    style={{
                                        padding: "0.4rem 0.85rem",
                                        borderRadius: "0.45rem",
                                        border: "none",
                                        background: leaderboardView === "all" ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "transparent",
                                        color: leaderboardView === "all" ? "#ffffff" : "var(--text-muted)",
                                        fontWeight: "700",
                                        fontSize: "0.78rem",
                                        cursor: "pointer",
                                        transition: "all 0.15s ease",
                                    }}
                                >
                                    All 38 Districts
                                </button>
                            </div>

                            <input
                                type="text"
                                placeholder="🔍 Search district..."
                                value={leaderboardSearch}
                                onChange={e => setLeaderboardSearch(e.target.value)}
                                style={{
                                    padding: "0.45rem 0.85rem",
                                    borderRadius: "0.6rem",
                                    background: "rgba(255, 255, 255, 0.04)",
                                    border: "1px solid rgba(255, 255, 255, 0.1)",
                                    color: "#f8fafc",
                                    fontSize: "0.8rem",
                                    outline: "none",
                                    width: "160px",
                                }}
                            />
                        </div>
                    </div>

                    {/* Statewide Health Overview Ribbon */}
                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: "0.75rem",
                        marginBottom: "1.5rem",
                    }}>
                        <div style={{
                            padding: "0.85rem 1rem",
                            borderRadius: "0.75rem",
                            background: "rgba(16, 185, 129, 0.08)",
                            border: "1px solid rgba(16, 185, 129, 0.25)",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.75rem"
                        }}>
                            <span style={{ fontSize: "1.5rem" }}>🟢</span>
                            <div>
                                <div style={{ fontSize: "1.25rem", fontWeight: "900", color: "#10b981", lineHeight: 1 }}>
                                    {districtLeaderboard.filter(d => d.healthGrade === "Grade A" && d.hasActiveCases).length} Districts
                                </div>
                                <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                                    Grade A · High Efficiency (&ge;85% Resolved)
                                </div>
                            </div>
                        </div>

                        <div style={{
                            padding: "0.85rem 1rem",
                            borderRadius: "0.75rem",
                            background: "rgba(245, 158, 11, 0.08)",
                            border: "1px solid rgba(245, 158, 11, 0.25)",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.75rem"
                        }}>
                            <span style={{ fontSize: "1.5rem" }}>🟡</span>
                            <div>
                                <div style={{ fontSize: "1.25rem", fontWeight: "900", color: "#f59e0b", lineHeight: 1 }}>
                                    {districtLeaderboard.filter(d => d.healthGrade === "Grade B" && d.hasActiveCases).length} Districts
                                </div>
                                <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                                    Grade B · Moderate Backlog Under Review
                                </div>
                            </div>
                        </div>

                        <div style={{
                            padding: "0.85rem 1rem",
                            borderRadius: "0.75rem",
                            background: "rgba(239, 68, 68, 0.08)",
                            border: "1px solid rgba(239, 68, 68, 0.25)",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.75rem"
                        }}>
                            <span style={{ fontSize: "1.5rem" }}>🚨</span>
                            <div>
                                <div style={{ fontSize: "1.25rem", fontWeight: "900", color: "#ef4444", lineHeight: 1 }}>
                                    {districtLeaderboard.filter(d => d.healthGrade === "Grade C" && d.hasActiveCases).length} Districts
                                </div>
                                <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                                    Grade C · Red Alert / Critical Unresolved
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Leaderboard Table / Cards */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                        {(() => {
                            let list = districtLeaderboard;
                            if (leaderboardView === "active") {
                                list = list.filter(d => d.hasActiveCases);
                            }
                            if (leaderboardSearch.trim()) {
                                const q = leaderboardSearch.toLowerCase().trim();
                                list = list.filter(d => d.district.toLowerCase().includes(q));
                            }

                            if (list.length === 0) {
                                return (
                                    <div style={{ textAlign: "center", padding: "2.5rem 1rem", color: "var(--text-muted)" }}>
                                        <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>🔍</div>
                                        <div style={{ fontWeight: "700", color: "#f8fafc" }}>No districts match your search</div>
                                        <div style={{ fontSize: "0.8rem", marginTop: "0.25rem" }}>Try searching another district name or switch to &ldquo;All 38 Districts&rdquo;.</div>
                                    </div>
                                );
                            }

                            return list.map((item, idx) => {
                                const isCurrentDistrict = selectedDistrictFilter.toLowerCase() === item.district.toLowerCase();
                                const rankBadge = idx === 0 ? "🥇 Rank 1" : idx === 1 ? "🥈 Rank 2" : idx === 2 ? "🥉 Rank 3" : `#${idx + 1}`;
                                const rankColor = idx === 0 ? "#fbbf24" : idx === 1 ? "#cbd5e1" : idx === 2 ? "#d97706" : "var(--text-muted)";

                                return (
                                    <div
                                        key={item.district}
                                        style={{
                                            padding: "1rem 1.25rem",
                                            borderRadius: "1rem",
                                            background: isCurrentDistrict ? "rgba(99, 102, 241, 0.12)" : "rgba(255, 255, 255, 0.02)",
                                            border: isCurrentDistrict ? "1.5px solid rgba(99, 102, 241, 0.5)" : "1px solid rgba(255, 255, 255, 0.06)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            flexWrap: "wrap",
                                            gap: "1rem",
                                            transition: "all 0.2s ease",
                                            boxShadow: isCurrentDistrict ? "0 4px 20px rgba(99, 102, 241, 0.2)" : "none",
                                        }}
                                    >
                                        {/* Rank & District Info */}
                                        <div style={{ display: "flex", alignItems: "center", gap: "1rem", minWidth: "220px" }}>
                                            <div style={{
                                                minWidth: "68px",
                                                padding: "0.3rem 0.6rem",
                                                borderRadius: "0.5rem",
                                                background: idx < 3 ? "rgba(245, 158, 11, 0.15)" : "rgba(255, 255, 255, 0.04)",
                                                border: `1px solid ${idx < 3 ? "rgba(245, 158, 11, 0.3)" : "rgba(255, 255, 255, 0.08)"}`,
                                                color: rankColor,
                                                fontWeight: "900",
                                                fontSize: "0.8rem",
                                                textAlign: "center",
                                            }}>
                                                {rankBadge}
                                            </div>
                                            <div>
                                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                                    <span style={{ fontSize: "1.05rem", fontWeight: "800", color: "#f8fafc" }}>
                                                        {item.district}
                                                    </span>
                                                    <span style={{
                                                        padding: "0.15rem 0.5rem",
                                                        borderRadius: "99px",
                                                        fontSize: "0.68rem",
                                                        fontWeight: "700",
                                                        background: `${item.healthColor}18`,
                                                        color: item.healthColor,
                                                        border: `1px solid ${item.healthColor}35`,
                                                    }}>
                                                        {item.healthGrade} · {item.healthLabel}
                                                    </span>
                                                </div>
                                                <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                                                    District Collectorate &amp; Executive Magistrate · Tamil Nadu
                                                </div>
                                            </div>
                                        </div>

                                        {/* Resolution Rate & Progress Bar */}
                                        <div style={{ flex: "1 1 200px", minWidth: "180px", maxWidth: "340px" }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.35rem" }}>
                                                <span style={{ fontSize: "0.74rem", fontWeight: "700", color: "var(--text-muted)", textTransform: "uppercase" }}>
                                                    Resolution Rate
                                                </span>
                                                <span style={{ fontSize: "1.1rem", fontWeight: "900", color: item.total > 0 ? (item.rate >= 80 ? "#10b981" : item.rate >= 50 ? "#f59e0b" : "#ef4444") : "var(--text-muted)" }}>
                                                    {item.total > 0 ? `${item.rate}%` : "No Cases"}
                                                </span>
                                            </div>
                                            <div style={{
                                                height: "7px",
                                                borderRadius: "99px",
                                                background: "rgba(255, 255, 255, 0.08)",
                                                overflow: "hidden"
                                            }}>
                                                <div style={{
                                                    height: "100%",
                                                    width: `${item.total > 0 ? item.rate : 0}%`,
                                                    borderRadius: "99px",
                                                    background: item.rate >= 80 ? "linear-gradient(90deg, #10b981, #06b6d4)" : item.rate >= 50 ? "linear-gradient(90deg, #f59e0b, #f97316)" : "linear-gradient(90deg, #ef4444, #f43f5e)",
                                                    transition: "width 0.8s ease"
                                                }} />
                                            </div>
                                        </div>

                                        {/* Case Counts Summary */}
                                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", fontSize: "0.78rem" }}>
                                            <span style={{ padding: "0.25rem 0.55rem", borderRadius: "0.45rem", background: "rgba(99, 102, 241, 0.12)", color: "#93c5fd", fontWeight: "700" }}>
                                                📋 {item.total} Total
                                            </span>
                                            <span style={{ padding: "0.25rem 0.55rem", borderRadius: "0.45rem", background: "rgba(16, 185, 129, 0.12)", color: "#6ee7b7", fontWeight: "700" }}>
                                                ✅ {item.resolved} Resolved
                                            </span>
                                            <span style={{ padding: "0.25rem 0.55rem", borderRadius: "0.45rem", background: "rgba(245, 158, 11, 0.12)", color: "#fcd34d", fontWeight: "700" }}>
                                                ⏳ {item.pending} Pending
                                            </span>
                                            {item.critical > 0 && (
                                                <span style={{ padding: "0.25rem 0.55rem", borderRadius: "0.45rem", background: "rgba(239, 68, 68, 0.18)", color: "#fca5a5", fontWeight: "800", animation: "pulse 1.8s infinite" }}>
                                                    🚨 {item.critical} Critical
                                                </span>
                                            )}
                                        </div>

                                        {/* 1-Click Action to Focus Dashboard */}
                                        <button
                                            onClick={() => {
                                                if (isCurrentDistrict) {
                                                    setSelectedDistrictFilter("all");
                                                } else {
                                                    setSelectedDistrictFilter(item.district);
                                                }
                                            }}
                                            style={{
                                                padding: "0.55rem 1rem",
                                                borderRadius: "0.65rem",
                                                border: isCurrentDistrict ? "1px solid rgba(99, 102, 241, 0.4)" : "1px solid rgba(255, 255, 255, 0.12)",
                                                background: isCurrentDistrict ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "rgba(255, 255, 255, 0.05)",
                                                color: "#ffffff",
                                                fontSize: "0.8rem",
                                                fontWeight: "700",
                                                cursor: "pointer",
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "0.4rem",
                                                transition: "all 0.2s ease",
                                                boxShadow: isCurrentDistrict ? "0 4px 14px rgba(99, 102, 241, 0.4)" : "none",
                                            }}
                                        >
                                            {isCurrentDistrict ? (
                                                <>✓ Inspecting ({item.district})</>
                                            ) : (
                                                <>📍 Inspect District Command</>
                                            )}
                                        </button>
                                    </div>
                                );
                            });
                        })()}
                    </div>
                </div>

                {/* ── Analytics Charts (Space Pre-allocated & Skeleton Supported) ── */}
                {loading && complaints.length === 0 ? (
                    <div className="chief-analytics-section no-print" style={{ marginBottom: "3rem" }}>
                        <div style={{ height: "26px", width: "220px", borderRadius: "0.5rem", background: "rgba(99,102,241,0.15)", marginBottom: "1.5rem" }} />
                        {/* Area Chart Skeleton */}
                        <div className="glass chief-trend-card" style={{ height: "280px", borderRadius: "1.25rem", marginBottom: "1.5rem", background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
                            <div style={{ fontSize: "1.5rem", animation: "spin 1.5s linear infinite" }}>⏳</div>
                            <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", fontWeight: "600" }}>Loading system telemetry &amp; velocity analytics...</div>
                        </div>
                        {/* 2-Column Row Skeletons */}
                        <div className="chief-charts-row">
                            <div className="glass" style={{ height: "260px", borderRadius: "1.25rem", background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <div style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>Analyzing priority distribution...</div>
                            </div>
                            <div className="glass" style={{ height: "260px", borderRadius: "1.25rem", background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <div style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>Analyzing category telemetry...</div>
                            </div>
                        </div>
                    </div>
                ) : total > 0 ? (
                    <div className="chief-analytics-section" style={{ marginBottom: "3rem" }}>
                        <h2 className="no-print" style={{ fontSize: "1.5rem", fontWeight: "800", marginBottom: "1.5rem" }}>
                            📊 <span className="gradient-text">Analytics Overview</span>
                        </h2>

                        {/* Area Chart — Real 7-day Trend (Full Width in Print) */}
                        <div className="glass card-hover chief-trend-card" style={{ padding: isPrinting ? "0.6rem 0.85rem" : "1.75rem", borderRadius: "1.25rem", marginBottom: "1.5rem" }}>
                            <div style={{ fontWeight: "700", marginBottom: "0.2rem", fontSize: isPrinting ? "0.82rem" : "1rem" }}>📈 Complaints Over Time</div>
                            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: isPrinting ? "0.35rem" : "1.25rem" }}>
                                Last 7 days — filed vs resolved velocity (live data)
                            </div>
                            <div style={{ width: "100%", height: isPrinting ? 120 : 220 }}>
                                <ResponsiveContainer key={isPrinting ? "p-area" : "s-area"} width="100%" height="100%">
                                    <AreaChart data={trendData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="gradFiled" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                            </linearGradient>
                                            <linearGradient id="gradResolved" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%"  stopColor="#10b981" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                                        <XAxis dataKey="day" tick={{ fontSize: isPrinting ? 9 : 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: isPrinting ? 9 : 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                                        <Tooltip content={<CustomTooltip />} cursor={{ stroke: "rgba(99, 102, 241, 0.35)", strokeWidth: 1.5, strokeDasharray: "4 4" }} />
                                        <Area type="monotone" dataKey="Filed"    stroke="#6366f1" strokeWidth={2.5} fill="url(#gradFiled)"    dot={{ fill: "#6366f1", r: 3 }} activeDot={{ r: 5 }} />
                                        <Area type="monotone" dataKey="Resolved" stroke="#10b981" strokeWidth={2.5} fill="url(#gradResolved)" dot={{ fill: "#10b981", r: 3 }} activeDot={{ r: 5 }} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* 2-Column Row: Priority Bar Chart & Category Pie Chart (Symmetrical 50/50 Split) */}
                        <div className="chief-charts-row">
                            {/* Bar Chart — Priority Distribution */}
                            <div className="glass card-hover" style={{ padding: isPrinting ? "0.6rem 0.85rem" : "1.75rem", borderRadius: "1.25rem", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                                <div>
                                    <div style={{ fontWeight: "700", marginBottom: "0.2rem", fontSize: isPrinting ? "0.82rem" : "1rem" }}>📊 Priority Distribution</div>
                                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: isPrinting ? "0.35rem" : "1.25rem" }}>Complaints grouped by urgency level (live)</div>
                                </div>
                                <div style={{ width: "100%", height: isPrinting ? 115 : 210 }}>
                                    <ResponsiveContainer key={isPrinting ? "p-bar" : "s-bar"} width="100%" height="100%">
                                        <BarChart data={priorityBarData} margin={{ top: 8, right: 12, left: -22, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                            <XAxis dataKey="name" tick={{ fontSize: isPrinting ? 9 : 11, fill: "#64748b" }} interval={0} axisLine={false} tickLine={false} />
                                            <YAxis allowDecimals={false} tick={{ fontSize: isPrinting ? 9 : 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                                            <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(99, 102, 241, 0.08)", rx: 8, ry: 8 }} />
                                            <Bar dataKey="count" name="Complaints" radius={[6, 6, 0, 0]} maxBarSize={isPrinting ? 28 : 42}>
                                                {priorityBarData.map(entry => (
                                                    <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name]} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Pie Chart — Category Breakdown */}
                            <div className="glass card-hover" style={{ padding: isPrinting ? "0.6rem 0.85rem" : "1.75rem", borderRadius: "1.25rem", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                                <div>
                                    <div style={{ fontWeight: "700", marginBottom: "0.2rem", fontSize: isPrinting ? "0.82rem" : "1rem" }}>🍩 Category Breakdown</div>
                                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: isPrinting ? "0.35rem" : "1rem" }}>Distribution by complaint type</div>
                                </div>
                                {pieData.length > 0 ? (
                                    <>
                                        <div style={{ width: "100%", height: isPrinting ? 115 : 155 }}>
                                            <ResponsiveContainer key={isPrinting ? "p-pie" : "s-pie"} width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={pieData} cx="50%" cy="50%"
                                                        innerRadius={isPrinting ? 26 : 38} outerRadius={isPrinting ? 48 : 62}
                                                        dataKey="value" paddingAngle={3}
                                                        onMouseEnter={(_, index) => setActiveIndex(index)}
                                                        onMouseLeave={() => setActiveIndex(null)}
                                                    >
                                                        {pieData.map((entry, index) => (
                                                             <Cell
                                                                key={entry.name}
                                                                fill={CATEGORY_COLORS[entry.name] || "#6366f1"}
                                                                opacity={activeIndex === null || activeIndex === index ? 1 : 0.5}
                                                                stroke="none"
                                                            />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip content={<CustomTooltip />} />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        </div>
                                        <div className="chief-pie-legend no-print" style={{ display: "flex", flexDirection: "column", gap: "0.45rem", marginTop: "0.5rem" }}>
                                            {pieData.map(entry => (
                                                <div key={entry.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.76rem" }}>
                                                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                                                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: CATEGORY_COLORS[entry.name] || "#6366f1", display: "inline-block" }} />
                                                        <span style={{ color: "var(--text-muted)" }}>{entry.name}</span>
                                                    </div>
                                                    <span style={{ fontWeight: "700", color: CATEGORY_COLORS[entry.name] || "#6366f1" }}>{entry.value}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <div style={{ textAlign: "center", color: "var(--text-muted)", paddingTop: "2rem" }}>No data yet</div>
                                )}
                            </div>
                        </div>
                    </div>
                ) : null}

                {/* ── Empty state (no complaints yet) ── */}
                {!loading && total === 0 && (
                    <div className="glass animate-fade-in" style={{ padding: "4rem 2rem", borderRadius: "1.5rem", textAlign: "center", marginBottom: "3rem" }}>
                        <div style={{ fontSize: "3.5rem", marginBottom: "1rem" }}>📭</div>
                        <h2 style={{ marginBottom: "0.75rem" }}>No Complaints Yet</h2>
                        <p style={{ color: "var(--text-muted)" }}>When citizens submit grievances, live stats and charts will appear here.</p>
                    </div>
                )}

                {/* ── Interactive Complaint Map ── */}
                <div className="glass no-print" style={{ padding: "2rem", borderRadius: "1.5rem", marginBottom: "3rem" }}>
                    {loading && complaints.length === 0 ? (
                        <div style={{ height: "460px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "rgba(99,102,241,0.02)", borderRadius: "1rem" }}>
                            <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem", animation: "bounce 1.5s infinite" }}>🗺️</div>
                            <div style={{ fontWeight: "700", color: "#a5b4fc", fontSize: "1rem" }}>Initializing Geographic Surveillance Map...</div>
                            <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginTop: "0.25rem" }}>Plotting verified complaint locations across Tamil Nadu</div>
                        </div>
                    ) : (
                        <ComplaintMap
                            key={selectedDistrictFilter}
                            title={selectedDistrictFilter === "all" ? t("map_title") : `📍 ${selectedDistrictFilter} District Tactical Surveillance Map`}
                            subtitle={selectedDistrictFilter === "all" ? t("map_subtitle") : `Filtered complaints and active clusters in ${selectedDistrictFilter} District`}
                            initialComplaints={filteredComplaints}
                        />
                    )}
                </div>

                {/* ── Category + Officers Row ── */}
                {total > 0 && (
                    <div className="chief-info-grid">
                        {/* Category Breakdown progress bars */}
                        <div className="glass" style={{ padding: "2rem", borderRadius: "var(--radius)" }}>
                            <h3 style={{ marginBottom: "1.5rem" }}>{t("chief_category_breakdown")}</h3>
                            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                                {Object.entries(categoryCounts).length > 0 ? (
                                    Object.entries(categoryCounts)
                                        .sort(([, a], [, b]) => b - a)
                                        .map(([cat, count]) => (
                                            <div key={cat}>
                                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.4rem" }}>
                                                    <span style={{ fontWeight: "600", fontSize: "0.875rem" }}>{cat}</span>
                                                    <span style={{ fontWeight: "700", color: CATEGORY_COLORS[cat] || "#6366f1" }}>
                                                        {count} <span style={{ color: "var(--text-faint)", fontWeight: "400", fontSize: "0.75rem" }}>({Math.round((count / total) * 100)}%)</span>
                                                    </span>
                                                </div>
                                                <div style={{ height: "6px", borderRadius: "99px", background: "var(--border)" }}>
                                                    <div style={{
                                                        height: "100%", borderRadius: "99px",
                                                        background: CATEGORY_COLORS[cat] || "#6366f1",
                                                        width: `${(count / total) * 100}%`,
                                                        transition: "width 0.8s ease",
                                                    }} />
                                                </div>
                                            </div>
                                        ))
                                ) : (
                                    <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>No categories yet.</p>
                                )}
                            </div>
                        </div>

                        {/* Authority Status — workload based on real complaints */}
                        <div className="glass" style={{ padding: "2rem", borderRadius: "var(--radius)" }}>
                            <h3 style={{ marginBottom: "0.5rem" }}>{t("chief_authority_status")}</h3>
                            <p style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginBottom: "1.25rem" }}>
                                Active case load from live complaints
                            </p>
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                                {[
                                    { name: "Officer Priya",  dept: "Environment",   category: "Environment" },
                                    { name: "Officer Singh",  dept: "Infrastructure", category: "Infrastructure" },
                                    { name: "Officer Reddy",  dept: "Public Health",  category: "Public Health" },
                                    { name: "Officer Meera",  dept: "Safety",         category: "Safety" },
                                ].map(officer => {
                                    const load = complaints.filter(c =>
                                        c.category === officer.category &&
                                        (c.status === "Pending" || c.status === "In Progress")
                                    ).length;
                                    const status = load === 0 ? "Available" : load <= 3 ? "Active" : "Busy";
                                    const statusColor = status === "Available" ? "#10b981" : status === "Active" ? "#6366f1" : "#ef4444";
                                    const color = CATEGORY_COLORS[officer.category] || "#6366f1";
                                    const initials = officer.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2);
                                    return (
                                        <div
                                            key={officer.name}
                                            style={{ display: "flex", alignItems: "center", gap: "0.875rem", padding: "0.875rem 1rem", borderRadius: "0.75rem", background: "var(--bg-main)", transition: "var(--transition)" }}
                                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = `0 4px 16px ${color}22`; (e.currentTarget as HTMLElement).style.transform = "translateX(4px)"; }}
                                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = "none"; (e.currentTarget as HTMLElement).style.transform = "translateX(0)"; }}
                                        >
                                            <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: `linear-gradient(135deg,${color},${color}88)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.72rem", fontWeight: "800", color: "white", flexShrink: 0 }}>
                                                {initials}
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: "700", fontSize: "0.875rem", marginBottom: "0.1rem" }}>{officer.name}</div>
                                                <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                                                    {officer.dept} · {load} active {load === 1 ? "case" : "cases"}
                                                </div>
                                            </div>
                                            <span style={{ padding: "0.25rem 0.65rem", borderRadius: "99px", fontSize: "0.7rem", fontWeight: "700", background: `${statusColor}18`, color: statusColor, border: `1px solid ${statusColor}30`, flexShrink: 0 }}>
                                                {status}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── All Complaints Table ── */}
                <div className="glass chief-table-card" style={{ borderRadius: "1.5rem", overflow: "hidden", border: "1px solid var(--border)" }}>
                    <div className="chief-table-header-block" style={{ padding: "1.25rem 2rem", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
                        <div>
                            <h3 style={{ margin: 0 }}>{t("chief_all_grievances")}</h3>
                            <p style={{ margin: "0.3rem 0 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                👆 Click any grievance row to view full case details &amp; Action Taken Reports
                            </p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                                <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: "600" }}>📍 District:</span>
                                <select
                                    value={selectedDistrictFilter}
                                    onChange={e => setSelectedDistrictFilter(e.target.value)}
                                    style={{
                                        padding: "0.4rem 0.8rem",
                                        borderRadius: "0.5rem",
                                        fontSize: "0.8rem",
                                        fontWeight: "700",
                                        background: "var(--bg-main)",
                                        color: "var(--text-main)",
                                        border: "1px solid var(--border)",
                                        cursor: "pointer",
                                    }}
                                >
                                    <option value="all">Tamil Nadu (All 38 Districts)</option>
                                    {TAMIL_NADU_DISTRICTS.map(d => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                </select>
                            </div>
                            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                                {loading ? "Loading..." : `${filteredComplaints.length} of ${total} complaints`}
                            </span>
                        </div>
                    </div>

                    {loading && (
                        <div style={{ padding: "4rem 2rem", textAlign: "center" }}>
                            <div style={{ fontSize: "2rem", marginBottom: "0.75rem", display: "inline-block", animation: "spin 1s linear infinite" }}>⏳</div>
                            <p style={{ color: "var(--text-muted)", fontWeight: "600" }}>Loading complaints from Supabase...</p>
                        </div>
                    )}

                    {!loading && total === 0 && (
                        <div style={{ padding: "4rem 2rem", textAlign: "center" }}>
                            <div style={{ fontSize: "3rem", marginBottom: "0.75rem" }}>📭</div>
                            <p style={{ color: "var(--text-muted)", fontWeight: "600" }}>No complaints in the system yet.</p>
                        </div>
                    )}

                    {!loading && total > 0 && (
                        <>
                            {/* Desktop View (Table) */}
                            <div className="chief-desktop-table" style={{ overflowX: "auto" }}>
                                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                                    <thead style={{ background: "rgba(99,102,241,0.05)", borderBottom: "1px solid var(--border)" }}>
                                        <tr>
                                            {[
                                                t("chief_col_id"), t("chief_col_subject"), t("chief_col_citizen"),
                                                t("chief_col_location"), t("chief_col_priority"), t("chief_col_status"), t("chief_col_date")
                                            ].map(h => (
                                                <th key={h} style={{ padding: "1rem 1.25rem", fontWeight: "700", fontSize: "0.78rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>
                                                    {h}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredComplaints.map((c, idx) => {
                                            const isExpanded = expandedId === c.id;
                                            return (
                                                <React.Fragment key={c.id}>
                                                    <tr
                                                        className="animate-fade-in"
                                                        onClick={() => toggleRow(c.id)}
                                                        style={{
                                                            borderBottom: isExpanded ? "none" : "1px solid var(--border)",
                                                            animationDelay: `${idx * 30}ms`,
                                                            transition: "background 0.15s ease",
                                                            cursor: "pointer",
                                                            background: isExpanded ? "rgba(99,102,241,0.05)" : "transparent",
                                                        }}
                                                        onMouseEnter={e => { if (!isExpanded) (e.currentTarget as HTMLElement).style.background = "rgba(99,102,241,0.03)"; }}
                                                        onMouseLeave={e => { if (!isExpanded) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                                                    >
                                                        <td style={{ padding: "1rem 1.25rem", fontWeight: "700", fontFamily: "monospace", fontSize: "0.82rem", color: "#6366f1", whiteSpace: "nowrap" }}>{c.id}</td>
                                                        <td style={{ padding: "1rem 1.25rem" }}>
                                                            <div style={{ fontWeight: "600", marginBottom: "0.2rem", fontSize: "0.9rem" }}>{c.subject}</div>
                                                            <span style={{ fontSize: "0.7rem", padding: "0.15rem 0.5rem", borderRadius: "99px", background: `${CATEGORY_COLORS[c.category] || "#6366f1"}22`, color: CATEGORY_COLORS[c.category] || "#6366f1", fontWeight: "700" }}>
                                                                {c.category}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: "1rem 1.25rem", fontSize: "0.85rem", color: "var(--text-muted)", maxWidth: "160px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.user}</td>
                                                        <td style={{ padding: "1rem 1.25rem", fontSize: "0.82rem", color: "var(--text-muted)", whiteSpace: "nowrap" }}>📍 {c.location}</td>
                                                        <td style={{ padding: "1rem 1.25rem" }}>
                                                            <span style={{ padding: "0.2rem 0.7rem", borderRadius: "99px", fontSize: "0.75rem", fontWeight: "700", background: `${PRIORITY_COLORS[c.priority] || "#f59e0b"}22`, color: PRIORITY_COLORS[c.priority] || "#f59e0b", border: `1px solid ${PRIORITY_COLORS[c.priority] || "#f59e0b"}44`, whiteSpace: "nowrap" }}>
                                                                {priorityLabel(c.priority)}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: "1rem 1.25rem" }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                                                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: STATUS_DOT[c.status] || "#f59e0b", flexShrink: 0 }} />
                                                                <span style={{ fontSize: "0.85rem", whiteSpace: "nowrap" }}>{statusLabel(c.status)}</span>
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: "1rem 1.25rem", fontSize: "0.8rem", color: "var(--text-muted)", whiteSpace: "nowrap" }}>{c.date}</td>
                                                    </tr>

                                                    {/* ── Executive Audit & Case File Drawer ── */}
                                                    {isExpanded && (() => {
                                                        const atrMatch = (c.description || "").match(/\[ACTION_TAKEN_REPORT:([\s\S]*?)\]/);
                                                        let atrData: ActionTakenReportData | null = null;
                                                        if (atrMatch) {
                                                            try { atrData = JSON.parse(atrMatch[1]); } catch (e) { console.error(e); }
                                                        }
                                                        const photoMatch = (c.description || "").match(/\[EVIDENCE_PHOTO:([^\]]+)\]/);
                                                        const evidencePhoto = photoMatch ? photoMatch[1] : null;
                                                        const cleanDesc = (c.description || "")
                                                            .replace(/\[EVIDENCE_PHOTO:[^\]]+\]/g, "")
                                                            .replace(/\[ACTION_TAKEN_REPORT:[\s\S]*?\]/g, "")
                                                            .trim();

                                                        return (
                                                            <tr style={{ borderBottom: "1px solid var(--border)" }}>
                                                                <td colSpan={7} style={{ padding: 0 }}>
                                                                    <div style={{
                                                                        padding: "1.75rem 2rem",
                                                                        background: "rgba(99,102,241,0.03)",
                                                                        borderTop: `3px solid ${PRIORITY_COLORS[c.priority] || "#6366f1"}`,
                                                                        animation: "slideDown 0.25s ease",
                                                                    }}>
                                                                        {/* Executive Header Banner */}
                                                                        <div style={{
                                                                            display: "flex",
                                                                            justifyContent: "space-between",
                                                                            alignItems: "center",
                                                                            padding: "0.85rem 1.25rem",
                                                                            borderRadius: "0.75rem",
                                                                            background: "rgba(255,255,255,0.03)",
                                                                            border: "1px solid var(--border)",
                                                                            marginBottom: "1.25rem",
                                                                            flexWrap: "wrap",
                                                                            gap: "0.75rem"
                                                                        }}>
                                                                            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                                                                                <span style={{ fontSize: "1.2rem" }}>⚖️</span>
                                                                                <div>
                                                                                    <div style={{ fontSize: "0.92rem", fontWeight: "800", color: "#ffffff" }}>
                                                                                        Executive Case Audit File: <span style={{ fontFamily: "monospace", color: "#a5b4fc" }}>{c.id}</span>
                                                                                    </div>
                                                                                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                                                                        Chief oversight review · Full citizen testimony &amp; ground verification logs
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                                                                <span style={{
                                                                                    padding: "0.25rem 0.65rem",
                                                                                    borderRadius: "99px",
                                                                                    fontSize: "0.72rem",
                                                                                    fontWeight: "800",
                                                                                    background: c.status === "Resolved" ? "rgba(16,185,129,0.2)" : "rgba(245,158,11,0.2)",
                                                                                    color: c.status === "Resolved" ? "#10b981" : "#f59e0b",
                                                                                    border: c.status === "Resolved" ? "1px solid rgba(16,185,129,0.4)" : "1px solid rgba(245,158,11,0.4)",
                                                                                }}>
                                                                                    {c.status === "Resolved" ? "✓ GROUND WORK RESOLVED" : `STATUS: ${c.status.toUpperCase()}`}
                                                                                </span>
                                                                                <span style={{
                                                                                    padding: "0.25rem 0.65rem",
                                                                                    borderRadius: "99px",
                                                                                    fontSize: "0.72rem",
                                                                                    fontWeight: "800",
                                                                                    background: `${PRIORITY_COLORS[c.priority] || "#f59e0b"}22`,
                                                                                    color: PRIORITY_COLORS[c.priority] || "#f59e0b",
                                                                                    border: `1px solid ${PRIORITY_COLORS[c.priority] || "#f59e0b"}44`,
                                                                                }}>
                                                                                    {c.priority} PRIORITY
                                                                                </span>
                                                                            </div>
                                                                        </div>

                                                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1.5rem" }}>
                                                                            {/* Col 1 — Citizen Description & Before Evidence */}
                                                                            <div style={{ minWidth: 0 }}>
                                                                                <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "0.5rem" }}>
                                                                                    📁 Citizen Testimony &amp; Description
                                                                                </div>
                                                                                <p style={{ fontSize: "0.88rem", lineHeight: "1.65", color: "var(--text-main)", margin: 0, wordBreak: "break-word" }}>
                                                                                    {cleanDesc || "No additional description text provided."}
                                                                                </p>

                                                                                {/* Citizen Photo Evidence */}
                                                                                {(evidencePhoto || (c.attachments && c.attachments > 0)) && (
                                                                                    <div style={{ marginTop: "1rem", padding: "0.75rem", borderRadius: "0.75rem", background: "rgba(255,255,255,0.03)", border: "1px solid var(--border)" }}>
                                                                                        <div style={{ fontSize: "0.72rem", fontWeight: "800", color: "#a5b4fc", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.5rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                                                                            <span style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                                                                                                <span>📷</span>
                                                                                                <span>Citizen Evidence Upload</span>
                                                                                            </span>
                                                                                            <span style={{ fontSize: "0.68rem", color: "var(--text-muted)", fontWeight: "600" }}>Tap to inspect</span>
                                                                                        </div>

                                                                                        {evidencePhoto ? (
                                                                                            <div
                                                                                                onClick={() => setViewingPhoto({ url: evidencePhoto, title: c.subject, location: c.location, category: c.category })}
                                                                                                style={{
                                                                                                    position: "relative",
                                                                                                    borderRadius: "0.5rem",
                                                                                                    overflow: "hidden",
                                                                                                    cursor: "pointer",
                                                                                                    border: "1px solid rgba(99,102,241,0.3)",
                                                                                                    maxHeight: "150px",
                                                                                                    display: "flex",
                                                                                                    alignItems: "center",
                                                                                                    justifyContent: "center",
                                                                                                    background: "#000",
                                                                                                }}
                                                                                            >
                                                                                                <img
                                                                                                    src={evidencePhoto}
                                                                                                    alt="Citizen Uploaded Evidence"
                                                                                                    style={{ width: "100%", maxHeight: "150px", objectFit: "cover", transition: "transform 0.2s" }}
                                                                                                    onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.03)")}
                                                                                                    onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                                                                                                />
                                                                                                <div style={{
                                                                                                    position: "absolute", bottom: 0, left: 0, right: 0,
                                                                                                    background: "linear-gradient(to top, rgba(0,0,0,0.85), transparent)",
                                                                                                    padding: "0.35rem 0.6rem", fontSize: "0.7rem", color: "white",
                                                                                                    display: "flex", alignItems: "center", justifyContent: "space-between"
                                                                                                }}>
                                                                                                    <span>🔍 Click to inspect photo</span>
                                                                                                    <span style={{ color: "#4ade80", fontWeight: "700" }}>✓ Citizen Proof</span>
                                                                                                </div>
                                                                                            </div>
                                                                                        ) : (
                                                                                            <div style={{ padding: "0.75rem", borderRadius: "0.5rem", background: "rgba(99,102,241,0.08)", border: "1px dashed rgba(99,102,241,0.3)", textAlign: "center" }}>
                                                                                                <div style={{ fontSize: "1.2rem", marginBottom: "0.2rem" }}>📎</div>
                                                                                                <div style={{ fontSize: "0.78rem", fontWeight: "700", color: "#a5b4fc" }}>Photographic Evidence Tagged</div>
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                )}
                                                                            </div>

                                                                            {/* Col 2 — Case Details & Geotag */}
                                                                            <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                                                                                <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "0.1rem" }}>📋 Case Geotag &amp; Metadata</div>
                                                                                {[
                                                                                    { icon: "📍", label: "Location", val: c.location },
                                                                                    { icon: "📅", label: "Date Filed", val: c.date },
                                                                                    { icon: "👤", label: "Citizen Account", val: c.user },
                                                                                    { icon: "📂", label: "Department", val: c.category },
                                                                                    { icon: "⏱️", label: "Last Updated", val: c.updated_at ? new Date(c.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : c.date },
                                                                                ].map(row => (
                                                                                    <div key={row.label} style={{ display: "flex", gap: "0.5rem", fontSize: "0.83rem" }}>
                                                                                        <span style={{ color: "var(--text-muted)", flexShrink: 0 }}>{row.icon}</span>
                                                                                        <span style={{ color: "var(--text-muted)", fontWeight: "600", flexShrink: 0 }}>{row.label}:</span>
                                                                                        <span style={{ color: "var(--text-main)", wordBreak: "break-word" }}>{row.val}</span>
                                                                                    </div>
                                                                                ))}
                                                                            </div>

                                                                            {/* Col 3 — AI Triage & Chief Executive Oversight */}
                                                                            <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                                                                                <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>🤖 AI Triage &amp; Risk Assessment</div>
                                                                                <div style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "0.75rem", padding: "0.85rem 1rem", fontSize: "0.82rem", lineHeight: "1.6", color: "var(--text-main)", wordBreak: "break-word" }}>
                                                                                    {c.aiNote || "Automated triage completed. Priority and category verified by system."}
                                                                                </div>
                                                                                
                                                                                <div style={{ padding: "0.85rem 1rem", borderRadius: "0.75rem", background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)" }}>
                                                                                    <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.4rem" }}>
                                                                                        🏛️ Assigned District
                                                                                    </div>
                                                                                    <div style={{ fontSize: "0.82rem", color: "var(--text-main)", fontWeight: "600" }}>
                                                                                        Municipal Corporation / District Collectorate
                                                                                    </div>
                                                                                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                                                                                        Field execution managed by local ward authority officers.
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div>

                                                                        {/* ── Official Action Taken Report (ATR) Card when Resolved ── */}
                                                                        {atrData && (
                                                                            <div style={{
                                                                                marginTop: "1.5rem",
                                                                                padding: "1.25rem 1.5rem",
                                                                                borderRadius: "1rem",
                                                                                background: "linear-gradient(135deg, rgba(16, 185, 129, 0.08), rgba(6, 182, 212, 0.04))",
                                                                                border: "1.5px solid rgba(16, 185, 129, 0.35)",
                                                                            }}>
                                                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "0.5rem" }}>
                                                                                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                                                                        <span style={{ fontSize: "1.2rem" }}>✅</span>
                                                                                        <span style={{ fontSize: "1rem", fontWeight: "800", color: "#ffffff" }}>
                                                                                            Official Action Taken Report (ATR) — Ground Verification
                                                                                        </span>
                                                                                    </div>
                                                                                    <span style={{
                                                                                        padding: "0.2rem 0.65rem",
                                                                                        borderRadius: "99px",
                                                                                        background: "rgba(16, 185, 129, 0.2)",
                                                                                        color: "#10b981",
                                                                                        border: "1px solid rgba(16, 185, 129, 0.4)",
                                                                                        fontSize: "0.72rem",
                                                                                        fontWeight: "800",
                                                                                    }}>
                                                                                        AUDITED &amp; VERIFIED
                                                                                    </span>
                                                                                </div>

                                                                                <div style={{
                                                                                    display: "grid",
                                                                                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                                                                                    gap: "0.75rem",
                                                                                    marginBottom: "1rem",
                                                                                    padding: "0.85rem 1rem",
                                                                                    borderRadius: "0.65rem",
                                                                                    background: "rgba(0,0,0,0.3)",
                                                                                    border: "1px solid rgba(255,255,255,0.06)",
                                                                                }}>
                                                                                    <div>
                                                                                        <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
                                                                                            👷 Executing Staff / Engineer
                                                                                        </div>
                                                                                        <div style={{ fontSize: "0.9rem", fontWeight: "700", color: "#ffffff", marginTop: "0.15rem" }}>
                                                                                            {atrData.officerName || "Municipal Field Officer"}
                                                                                        </div>
                                                                                    </div>
                                                                                    <div>
                                                                                        <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
                                                                                            📅 Official Resolution Timestamp
                                                                                        </div>
                                                                                        <div style={{ fontSize: "0.9rem", fontWeight: "700", color: "#ffffff", marginTop: "0.15rem" }}>
                                                                                            {atrData.resolvedAt ? new Date(atrData.resolvedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : c.date}
                                                                                        </div>
                                                                                    </div>
                                                                                    <div>
                                                                                        <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
                                                                                            🏢 Executing Department
                                                                                        </div>
                                                                                        <div style={{ fontSize: "0.9rem", fontWeight: "700", color: "#ffffff", marginTop: "0.15rem" }}>
                                                                                            {atrData.department || c.category}
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                <div style={{ marginBottom: "1rem" }}>
                                                                                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "800", marginBottom: "0.3rem" }}>
                                                                                        📝 Action Taken &amp; Work Executed:
                                                                                    </div>
                                                                                    <div style={{
                                                                                        fontSize: "0.88rem",
                                                                                        lineHeight: "1.6",
                                                                                        color: "var(--text-main)",
                                                                                        padding: "0.75rem 1rem",
                                                                                        borderRadius: "0.65rem",
                                                                                        background: "rgba(255,255,255,0.03)",
                                                                                        border: "1px solid rgba(255,255,255,0.08)",
                                                                                        wordBreak: "break-word",
                                                                                    }}>
                                                                                        {atrData.actionDescription}
                                                                                    </div>
                                                                                </div>

                                                                                {/* Before vs After Photo Proof Comparison */}
                                                                                <div style={{ marginTop: "1rem" }}>
                                                                                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "800", marginBottom: "0.5rem" }}>
                                                                                        📸 Resolution Proof &amp; Photographic Evidence Verification
                                                                                    </div>
                                                                                    <div style={{ display: "grid", gridTemplateColumns: evidencePhoto && atrData.resolutionPhoto ? "1fr 1fr" : "1fr", gap: "1rem", maxWidth: "600px" }}>
                                                                                        {evidencePhoto && (
                                                                                            <div
                                                                                                onClick={() => setViewingPhoto({ url: evidencePhoto, title: "Citizen Evidence (Before)", location: c.location, category: c.category })}
                                                                                                style={{
                                                                                                    borderRadius: "0.65rem",
                                                                                                    overflow: "hidden",
                                                                                                    border: "1px solid rgba(239, 68, 68, 0.4)",
                                                                                                    background: "#000",
                                                                                                    cursor: "pointer",
                                                                                                }}
                                                                                            >
                                                                                                <div style={{ padding: "0.3rem 0.6rem", background: "rgba(239, 68, 68, 0.2)", fontSize: "0.68rem", fontWeight: "800", color: "#f87171" }}>
                                                                                                    BEFORE (CITIZEN EVIDENCE)
                                                                                                </div>
                                                                                                <img src={evidencePhoto} alt="Before" style={{ width: "100%", height: "130px", objectFit: "cover" }} />
                                                                                            </div>
                                                                                        )}
                                                                                        {atrData.resolutionPhoto && (
                                                                                            <div
                                                                                                onClick={() => setViewingPhoto({ url: atrData.resolutionPhoto!, title: "Official Resolution (After)", location: c.location, category: c.category })}
                                                                                                style={{
                                                                                                    borderRadius: "0.65rem",
                                                                                                    overflow: "hidden",
                                                                                                    border: "1px solid rgba(16, 185, 129, 0.5)",
                                                                                                    background: "#000",
                                                                                                    cursor: "pointer",
                                                                                                }}
                                                                                            >
                                                                                                <div style={{ padding: "0.3rem 0.6rem", background: "rgba(16, 185, 129, 0.2)", fontSize: "0.68rem", fontWeight: "800", color: "#34d399" }}>
                                                                                                    AFTER (OFFICIAL RESOLUTION PROOF)
                                                                                                </div>
                                                                                                <img src={atrData.resolutionPhoto} alt="After" style={{ width: "100%", height: "130px", objectFit: "cover" }} />
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })()}
                                                </React.Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile View (Cards list with Expandable Audit File) */}
                            <div className="chief-mobile-cards">
                                {filteredComplaints.map((c) => {
                                    const statusDotColor = STATUS_DOT[c.status] || "#f59e0b";
                                    const isExpanded = expandedId === c.id;
                                    const atrMatch = (c.description || "").match(/\[ACTION_TAKEN_REPORT:([\s\S]*?)\]/);
                                    let atrData: ActionTakenReportData | null = null;
                                    if (atrMatch) {
                                        try { atrData = JSON.parse(atrMatch[1]); } catch {}
                                    }
                                    const photoMatch = (c.description || "").match(/\[EVIDENCE_PHOTO:([^\]]+)\]/);
                                    const evidencePhoto = photoMatch ? photoMatch[1] : null;
                                    const cleanDesc = (c.description || "")
                                        .replace(/\[EVIDENCE_PHOTO:[^\]]+\]/g, "")
                                        .replace(/\[ACTION_TAKEN_REPORT:[\s\S]*?\]/g, "")
                                        .trim();

                                    return (
                                        <div
                                            key={c.id}
                                            className={`chief-mobile-card${isExpanded ? " chief-mobile-card--expanded" : ""}`}
                                            onClick={() => toggleRow(c.id)}
                                            style={{ borderTop: `4px solid ${PRIORITY_COLORS[c.priority] || "#6366f1"}`, cursor: "pointer" }}
                                        >
                                            <div className="chief-mobile-card-header">
                                                <span className="chief-mobile-card-id">{c.id}</span>
                                                <span className="chief-mobile-card-date">{c.date}</span>
                                            </div>

                                            <div className="chief-mobile-card-title">{c.subject}</div>

                                            <div className="chief-mobile-card-tags">
                                                <span style={{ fontSize: "0.68rem", padding: "0.15rem 0.5rem", borderRadius: "99px", background: `${CATEGORY_COLORS[c.category] || "#6366f1"}22`, color: CATEGORY_COLORS[c.category] || "#6366f1", fontWeight: "700" }}>
                                                    {c.category}
                                                </span>
                                                <span style={{ fontSize: "0.68rem", padding: "0.15rem 0.5rem", borderRadius: "99px", background: `${PRIORITY_COLORS[c.priority] || "#f59e0b"}22`, color: PRIORITY_COLORS[c.priority] || "#f59e0b", fontWeight: "700" }}>
                                                    {priorityLabel(c.priority)}
                                                </span>
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", padding: "0.15rem 0.5rem", borderRadius: "99px", fontSize: "0.68rem", fontWeight: "700", background: `${statusDotColor}14`, color: statusDotColor }}>
                                                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: statusDotColor }} />
                                                    {statusLabel(c.status)}
                                                </span>
                                            </div>

                                            <div className="chief-mobile-card-meta">
                                                <span>👤 {c.user.length > 28 ? c.user.substring(0, 26) + "..." : c.user}</span>
                                                <span>📍 {c.location}</span>
                                            </div>

                                            <div style={{ marginTop: "0.5rem", textAlign: "right" }}>
                                                <span style={{ fontSize: "0.75rem", color: "#a5b4fc", fontWeight: "700" }}>
                                                    {isExpanded ? "Close ▲" : "Tap to View Details ▼"}
                                                </span>
                                            </div>

                                            {/* Expand details in mobile */}
                                            {isExpanded && (
                                                <div style={{ marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid var(--border)" }}>
                                                    <div style={{ fontSize: "0.68rem", fontWeight: "800", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "0.3rem" }}>
                                                        Description
                                                    </div>
                                                    <p style={{ fontSize: "0.82rem", lineHeight: "1.5", color: "var(--text-main)", margin: "0 0 0.5rem 0", wordBreak: "break-word" }}>
                                                        {cleanDesc || "No description provided."}
                                                    </p>

                                                    {/* Evidence photo */}
                                                    {evidencePhoto && (
                                                        <div style={{ marginBottom: "0.75rem" }}>
                                                            <div style={{ fontSize: "0.68rem", fontWeight: "800", color: "#a5b4fc", marginBottom: "0.25rem" }}>
                                                                📷 Citizen Evidence
                                                            </div>
                                                            <div
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setViewingPhoto({ url: evidencePhoto, title: c.subject, location: c.location, category: c.category });
                                                                }}
                                                                style={{ borderRadius: "0.5rem", overflow: "hidden", maxHeight: "130px", cursor: "pointer", border: "1px solid rgba(99,102,241,0.3)" }}
                                                            >
                                                                <img src={evidencePhoto} alt="Evidence" style={{ width: "100%", maxHeight: "130px", objectFit: "cover" }} />
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* AI Triage Note */}
                                                    <div style={{ marginBottom: "0.75rem" }}>
                                                        <div style={{ fontSize: "0.68rem", fontWeight: "800", color: "var(--text-muted)", marginBottom: "0.25rem" }}>
                                                            🤖 AI Triage Note
                                                        </div>
                                                        <div style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.15)", borderRadius: "0.5rem", padding: "0.5rem 0.75rem", fontSize: "0.76rem", lineHeight: "1.4", color: "var(--text-main)" }}>
                                                            {c.aiNote || "Automated triage completed."}
                                                        </div>
                                                    </div>

                                                    {/* ATR Card in Mobile */}
                                                    {atrData && (
                                                        <div style={{
                                                            padding: "0.75rem",
                                                            borderRadius: "0.65rem",
                                                            background: "rgba(16, 185, 129, 0.08)",
                                                            border: "1px solid rgba(16, 185, 129, 0.35)",
                                                        }}>
                                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.4rem" }}>
                                                                <span style={{ fontSize: "0.82rem", fontWeight: "800", color: "#ffffff" }}>✅ Action Taken Report</span>
                                                                <span style={{ fontSize: "0.65rem", padding: "0.1rem 0.4rem", borderRadius: "99px", background: "rgba(16, 185, 129, 0.2)", color: "#10b981", fontWeight: "800" }}>VERIFIED</span>
                                                            </div>
                                                            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "0.2rem" }}>
                                                                👷 <strong>{atrData.officerName || "Municipal Field Officer"}</strong>
                                                            </div>
                                                            <div style={{ fontSize: "0.78rem", color: "var(--text-main)", lineHeight: "1.4", marginBottom: "0.5rem", wordBreak: "break-word" }}>
                                                                {atrData.actionDescription}
                                                            </div>
                                                            {atrData.resolutionPhoto && (
                                                                <div
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setViewingPhoto({ url: atrData.resolutionPhoto!, title: "Resolution Proof", location: c.location, category: c.category });
                                                                    }}
                                                                    style={{ borderRadius: "0.5rem", overflow: "hidden", border: "1px solid rgba(16, 185, 129, 0.4)", cursor: "pointer" }}
                                                                >
                                                                    <img src={atrData.resolutionPhoto} alt="After" style={{ width: "100%", maxHeight: "120px", objectFit: "cover" }} />
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                    </div>
                </div>

            {/* ── Official Print-Only Executive Dossier (Bulletproof Native Vector SVG & HTML) ── */}
            <ChiefPrintReport
                total={total}
                pending={pending}
                inProgress={inProgress}
                resolved={resolved}
                critical={critical}
                resolutionRate={resolutionRate}
                complaints={complaints}
                categoryCounts={categoryCounts}
                trendData={trendData}
                priorityCounts={priorityCounts}
            />

            {/* ── Sleek In-App Executive Document Viewer Modal (Option 2) ── */}
            <ExecutiveReportModal
                isOpen={isViewerOpen}
                onClose={() => setIsViewerOpen(false)}
                total={total}
                pending={pending}
                inProgress={inProgress}
                resolved={resolved}
                critical={critical}
                resolutionRate={resolutionRate}
                complaints={complaints}
                categoryCounts={categoryCounts}
                trendData={trendData}
                priorityCounts={priorityCounts}
            />

            {/* Photo Lightbox Modal */}
            {viewingPhoto && (
                <div
                    style={{
                        position: "fixed", inset: 0, zIndex: 99999,
                        background: "rgba(5, 5, 12, 0.9)", backdropFilter: "blur(12px)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        padding: "1rem"
                    }}
                    onClick={() => setViewingPhoto(null)}
                >
                    <div
                        style={{
                            maxWidth: "720px", width: "100%", background: "var(--bg-card, #1e293b)",
                            borderRadius: "1.1rem", border: "1px solid var(--border)",
                            overflow: "hidden", boxShadow: "0 25px 60px -15px rgba(0,0,0,0.8)",
                            animation: "zoomIn 0.2s ease",
                        }}
                        onClick={e => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div style={{
                            padding: "0.9rem 1.25rem", borderBottom: "1px solid var(--border)",
                            display: "flex", alignItems: "center", justifyContent: "space-between",
                            background: "rgba(255,255,255,0.02)"
                        }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: "700", color: "var(--text-main)" }}>
                                    📷 Executive Photographic Evidence Audit
                                </h3>
                                <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.75rem", color: "var(--text-muted)" }}>
                                    {viewingPhoto.title}
                                </p>
                            </div>
                            <button
                                onClick={() => setViewingPhoto(null)}
                                style={{
                                    background: "transparent", border: "none", color: "var(--text-muted)",
                                    fontSize: "1.3rem", cursor: "pointer", padding: "0.2rem 0.5rem",
                                }}
                            >
                                ✕
                            </button>
                        </div>

                        {/* Modal Body / Image */}
                        <div style={{ padding: "1.25rem", textAlign: "center", background: "#0b0f19" }}>
                            {viewingPhoto.url ? (
                                <img
                                    src={viewingPhoto.url}
                                    alt="Evidence Full View"
                                    style={{ maxWidth: "100%", maxHeight: "65vh", borderRadius: "0.5rem", objectFit: "contain", border: "1px solid rgba(255,255,255,0.1)" }}
                                />
                            ) : (
                                <div style={{ padding: "3rem 1.5rem", textAlign: "center" }}>
                                    <div style={{ fontSize: "3rem", marginBottom: "0.5rem" }}>📸</div>
                                    <h4 style={{ color: "var(--text-main)", margin: "0 0 0.5rem 0", fontSize: "1.1rem" }}>
                                        {viewingPhoto.category || "Civic"} Evidence Tagged
                                    </h4>
                                    <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", maxWidth: "420px", margin: "0 auto 1.25rem auto", lineHeight: 1.5 }}>
                                        Citizen recorded photographic evidence with this grievance. Location timestamp geotag: <strong>{viewingPhoto.location || "Recorded"}</strong>.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div style={{
                            padding: "0.85rem 1.25rem", borderTop: "1px solid var(--border)",
                            display: "flex", alignItems: "center", justifyContent: "space-between",
                            fontSize: "0.75rem", color: "var(--text-muted)", background: "rgba(255,255,255,0.02)"
                        }}>
                            <span>📍 Geotag: {viewingPhoto.location}</span>
                            <button
                                onClick={() => setViewingPhoto(null)}
                                style={{
                                    padding: "0.4rem 0.9rem", borderRadius: "0.5rem",
                                    background: "rgba(255,255,255,0.1)", border: "1px solid var(--border)",
                                    color: "var(--text-main)", fontSize: "0.78rem", cursor: "pointer", fontWeight: "600"
                                }}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </main>

            <style>{`
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50%       { opacity: 0.4; }
                }
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to   { transform: rotate(360deg); }
                }
            `}</style>
        </ProtectedRoute>
    );
}
