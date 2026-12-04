"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import ComplaintMap from "@/components/ComplaintMap";
import ChiefPrintReport from "@/components/ChiefPrintReport";
import ExecutiveReportModal from "@/components/ExecutiveReportModal";
import { CitizenReviewPill, CitizenReviewBox } from "@/components/CitizenReviewDisplay";
import { IconTotal, IconPending, IconInProgress, IconResolved, IconCritical, IconRate } from "@/components/KpiVectorIcons";
import { IconBarChart, IconTrendingUp, IconPieChart, IconMap, IconInbox, IconSearch, IconAward, IconShield } from "@/components/UiIcons";
import { useLang } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { getComplaintsServerAction, ActionTakenReportData } from "@/app/actions/complaintActions";
import {
    getRetirementNoticesServerAction,
    processRetirementNoticeServerAction,
    issueChiefDirectiveServerAction,
    RetirementNotice,
} from "@/app/actions/authActions";
import {
    stripEmbeddedTags,
    parseEmbeddedTag,
    EmbeddedClaim,
    EmbeddedDirective,
    CitizenFeedbackData,
} from "@/lib/grievanceUtils";
import { getTamilNaduRegionForLocation, getTamilNaduDistrictForLocation, TamilNaduZone } from "@/lib/indiaGeoData";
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
    icon: React.ReactNode; label: string; value: number | string; color: string; sub?: string;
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
    const { t } = useLang();
    const { user } = useAuth();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [tableTab, setTableTab] = useState<"all" | "action" | "critical" | "resolved" | "unclaimed" | "disputed">("all");
    const [tableSearch, setTableSearch] = useState("");
    const [tableSort, setTableSort] = useState<"urgency" | "newest" | "oldest_unresolved">("urgency");
    const [dispatchingId, setDispatchingId] = useState<string | null>(null);
    const [dispatchedIds, setDispatchedIds] = useState<Record<string, boolean>>({});
    const roleDefaultAppliedRef = useRef<string | null>(null);
    const [viewingPhoto, setViewingPhoto] = useState<{ url: string | null; title: string; location: string; category?: string; } | null>(null);

    type ChiefRoleKind = "cs" | "cmo" | "dgp" | "vig";
    const chiefRoleKind: ChiefRoleKind = useMemo(() => {
        const r = (user?.authorityRole || "").toLowerCase();
        if (r.includes("dgp") || r.includes("police")) return "dgp";
        if (r.includes("vigilance") || r.includes("ombudsman")) return "vig";
        if (r.includes("cmo") || r.includes("chief minister")) return "cmo";
        return "cs";
    }, [user?.authorityRole]);

    useEffect(() => {
        if (!user?.authorityRole || roleDefaultAppliedRef.current === chiefRoleKind) return;
        roleDefaultAppliedRef.current = chiefRoleKind;
        if (chiefRoleKind === "vig") {
            setTableTab("all");
            setTableSort("oldest_unresolved");
        } else if (chiefRoleKind === "cmo") {
            setTableTab("action");
            setTableSort("urgency");
        } else if (chiefRoleKind === "dgp") {
            setTableTab("all");
            setTableSort("urgency");
        }
    }, [chiefRoleKind, user?.authorityRole]);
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

            const roleStr = (user?.authorityRole || "").toLowerCase();
            const isIasCadreHead =
                roleStr === "" ||
                roleStr.includes("chief secretary") ||
                (roleStr.includes("ias") && !roleStr.includes("p&ar") && !roleStr.includes("personnel"));

            const filterAllowed = (list: RetirementNotice[]) => list.filter(n => {
                if (n.status !== "pending") return false;
                const isCollector = (n.authorityRole || "").toLowerCase().includes("collector") || (n.authorityRole || "").toLowerCase().includes("magistrate");
                if (isCollector && !isIasCadreHead) return false;
                return true;
            });

            const res = await getRetirementNoticesServerAction();
            if (res.success && res.notices) {
                const combined = [...res.notices];
                localNotices.forEach(ln => {
                    if (!combined.some(c => c.id === ln.id)) combined.push(ln);
                });
                setRetirementNotices(filterAllowed(combined));
            } else if (localNotices.length > 0) {
                setRetirementNotices(filterAllowed(localNotices));
            }
        } catch (err) {
            console.error("Retirement notices fetch error:", err);
        }
    };

    const handleProcessRetirement = async (noticeId: string, decision: "approved" | "rejected") => {
        setProcessingNoticeId(noticeId);
        try {
            const targetNotice = retirementNotices.find(n => n.id === noticeId);
            const res = await processRetirementNoticeServerAction({
                noticeId,
                decision,
                officerEmail: targetNotice?.officerEmail,
                authorityRole: targetNotice?.authorityRole,
                officerName: targetNotice?.officerName,
            });
            if (res.success) {
                if (typeof window !== "undefined" && targetNotice) {
                    localStorage.setItem(`gs_officer_duty_${targetNotice.officerEmail.toLowerCase()}`, decision === "approved" ? "retired" : "active");
                    const updatedNotice = { ...targetNotice, status: decision };
                    localStorage.setItem(`gs_retirement_notice_${targetNotice.officerEmail}`, JSON.stringify(updatedNotice));
                }
                setRetirementNotices(prev => prev.filter(n => n.id !== noticeId));
                setSanctionSuccessMsg(decision === "approved"
                    ? `Executive Sanction Granted: Officer ${targetNotice?.officerName || "Field Officer"} has been honorably relieved. Active caseload transferred.`
                    : `Retirement notice for Officer ${targetNotice?.officerName || "Field Officer"} was declined.`);
                setTimeout(() => setSanctionSuccessMsg(null), 5000);
            } else {
                setSanctionSuccessMsg(`⚠️ ${res.error || "Action restricted: Insufficient constitutional clearance."}`);
                setTimeout(() => setSanctionSuccessMsg(null), 6000);
            }
        } catch (err) {
            console.error("Retirement sanction error:", err);
        } finally {
            setProcessingNoticeId(null);
        }
    };

    const handleDgpEmergencyDispatch = async (e: React.MouseEvent, c: ChiefComplaint) => {
        e.stopPropagation();
        if (dispatchingId || dispatchedIds[c.id]) return;
        setDispatchingId(c.id);
        try {
            const targetDistrict = getTamilNaduDistrictForLocation(c.location) || c.location || "Tamil Nadu";
            const res = await issueChiefDirectiveServerAction({
                district: targetDistrict,
                subject: `[DGP EMERGENCY DISPATCH] ${c.id}: ${c.subject}`,
                message: `Immediate Law & Order / Safety response ordered by DGP State Command for ${c.priority} priority ${c.category} incident at ${c.location}.`,
                priority: "Critical",
            });
            if (res.success) {
                setDispatchedIds(prev => ({ ...prev, [c.id]: true }));
                setSanctionSuccessMsg(`Emergency Dispatch Order sent for ${c.id} (${targetDistrict}) to District Collector & Safety Command.`);
                setTimeout(() => setSanctionSuccessMsg(null), 5000);
            } else {
                setSanctionSuccessMsg(res.error || "Failed to send emergency dispatch order.");
                setTimeout(() => setSanctionSuccessMsg(null), 4500);
            }
        } catch (err) {
            console.error("Emergency dispatch error:", err);
        } finally {
            setDispatchingId(null);
        }
    };

    useEffect(() => {
        fetchComplaints();
        fetchRetirementNotices();
    }, []);

    const isActiveStatus = (s: string) => s === "Pending" || s === "In Progress";

    const roleScopedComplaints = useMemo(() => {
        if (chiefRoleKind === "dgp") {
            return complaints.filter(c => c.category === "Safety" || c.priority === "Critical");
        }
        return complaints;
    }, [complaints, chiefRoleKind]);

    const dgpDistrictAlerts = useMemo(() => {
        if (chiefRoleKind !== "dgp") return [];
        const map: Record<string, { area: string; active: number; critical: number; resolved: number }> = {};
        roleScopedComplaints.forEach(c => {
            const district = getTamilNaduDistrictForLocation(c.location);
            if (!district) return;
            if (!map[district]) map[district] = { area: district, active: 0, critical: 0, resolved: 0 };
            if (isActiveStatus(c.status)) {
                map[district].active += 1;
                if (c.priority === "Critical") map[district].critical += 1;
            } else if (c.status === "Resolved") {
                map[district].resolved += 1;
            }
        });
        return Object.values(map)
            .sort((a, b) => (b.active - a.active) || (b.critical - a.critical))
            .slice(0, 6);
    }, [chiefRoleKind, roleScopedComplaints]);

    /* ── Derived Stats ──────────────────────────────────────────────────── */
    const total       = roleScopedComplaints.length;
    const pending     = roleScopedComplaints.filter(c => c.status === "Pending").length;
    const resolved    = roleScopedComplaints.filter(c => c.status === "Resolved").length;
    const inProgress  = roleScopedComplaints.filter(c => c.status === "In Progress").length;
    const critical    = roleScopedComplaints.filter(c => c.priority === "Critical").length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    const categoryCounts = useMemo(() =>
        roleScopedComplaints.reduce<Record<string, number>>((acc, c) => {
            acc[c.category] = (acc[c.category] || 0) + 1; return acc;
        }, {}),
    [roleScopedComplaints]);

    const pieData = useMemo(() =>
        Object.entries(categoryCounts).map(([name, value]) => ({ name, value })),
    [categoryCounts]);

    const priorityBarData = useMemo(() =>
        Object.entries(PRIORITY_COLORS).map(([name]) => ({
            name,
            count: roleScopedComplaints.filter(c => c.priority === name).length,
        })),
    [roleScopedComplaints]);

    const priorityCounts = useMemo(() =>
        roleScopedComplaints.reduce<Record<string, number>>((acc, c) => {
            acc[c.priority] = (acc[c.priority] || 0) + 1; return acc;
        }, {}),
    [roleScopedComplaints]);

    const regionalBreakdown = useMemo(() => {
        const zones: Record<TamilNaduZone, { total: number; resolved: number; open: number }> = {
            Northern: { total: 0, resolved: 0, open: 0 },
            Western: { total: 0, resolved: 0, open: 0 },
            Central: { total: 0, resolved: 0, open: 0 },
            Southern: { total: 0, resolved: 0, open: 0 },
        };
        complaints.forEach(c => {
            const z = getTamilNaduRegionForLocation(c.location);
            zones[z].total++;
            if (c.status === "Resolved") zones[z].resolved++;
            else zones[z].open++;
        });
        return [
            { zone: "Northern" as TamilNaduZone, subtitle: "Chennai & North TN (11 Districts)", color: "#6366f1", ...zones.Northern },
            { zone: "Western" as TamilNaduZone, subtitle: "Coimbatore & Kongu Belt (9 Districts)", color: "#10b981", ...zones.Western },
            { zone: "Central" as TamilNaduZone, subtitle: "Trichy & Cauvery Delta (8 Districts)", color: "#f59e0b", ...zones.Central },
            { zone: "Southern" as TamilNaduZone, subtitle: "Madurai & South TN (10 Districts)", color: "#ec4899", ...zones.Southern },
        ];
    }, [complaints]);

    /* ── Build real 7-day trend from actual complaint timestamps ───────── */
    const trendData = useMemo(() => {
        const days = lastNDays(7);
        const filedMap: Record<string, number> = {};
        const resolvedMap: Record<string, number> = {};
        days.forEach(d => { filedMap[d] = 0; resolvedMap[d] = 0; });

        complaints.forEach(c => {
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
    }, [complaints]);

    /* ── Render ─────────────────────────────────────────────────────────── */
    const statusLabel = (s: string) =>
        s === "Pending" ? t("status_pending") : s === "In Progress" ? t("status_in_progress") : s === "Resolved" ? t("status_resolved") : s;
    const priorityLabel = (p: string) =>
        p === "Critical" ? t("priority_critical") : p === "High" ? t("priority_high") : p === "Medium" ? t("priority_medium") : t("priority_low");

    const PRIORITY_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    const getClaimInfo = (c: ChiefComplaint) => parseEmbeddedTag<EmbeddedClaim>(c.description || "", "CLAIMED_BY");
    const getFeedbackInfo = (c: ChiefComplaint) => parseEmbeddedTag<CitizenFeedbackData>(c.description || "", "CITIZEN_FEEDBACK");

    const actionNeededCount = useMemo(() => roleScopedComplaints.filter(c => isActiveStatus(c.status)).length, [roleScopedComplaints]);
    const unclaimedCount = useMemo(() => roleScopedComplaints.filter(c => isActiveStatus(c.status) && !getClaimInfo(c)).length, [roleScopedComplaints]);
    const disputedCount = useMemo(() => roleScopedComplaints.filter(c => c.status === "Resolved" && getFeedbackInfo(c)?.satisfied === false).length, [roleScopedComplaints]);

    const filteredComplaints = useMemo(() => {
        const q = tableSearch.trim().toLowerCase();
        const list = roleScopedComplaints.filter(c => {
            if (tableTab === "action" && !isActiveStatus(c.status)) return false;
            if (tableTab === "critical" && c.priority !== "Critical") return false;
            if (tableTab === "resolved" && c.status !== "Resolved") return false;
            if (tableTab === "unclaimed" && !(isActiveStatus(c.status) && !getClaimInfo(c))) return false;
            if (tableTab === "disputed" && !(c.status === "Resolved" && getFeedbackInfo(c)?.satisfied === false)) return false;
            if (!q) return true;
            return (
                c.id.toLowerCase().includes(q) ||
                c.subject.toLowerCase().includes(q) ||
                c.category.toLowerCase().includes(q) ||
                c.location.toLowerCase().includes(q) ||
                c.user.toLowerCase().includes(q)
            );
        });
        if (tableSort === "newest") {
            return [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        }
        if (tableSort === "oldest_unresolved") {
            return [...list].sort((a, b) => {
                const aActive = isActiveStatus(a.status) ? 0 : 1;
                const bActive = isActiveStatus(b.status) ? 0 : 1;
                if (aActive !== bActive) return aActive - bActive;
                return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
            });
        }
        return [...list].sort((a, b) => {
            const aActive = isActiveStatus(a.status) ? 0 : 1;
            const bActive = isActiveStatus(b.status) ? 0 : 1;
            if (aActive !== bActive) return aActive - bActive;
            const aPri = PRIORITY_RANK[a.priority] ?? 4;
            const bPri = PRIORITY_RANK[b.priority] ?? 4;
            if (aPri !== bPri) return aPri - bPri;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
    }, [roleScopedComplaints, tableTab, tableSearch, tableSort]);

    return (
        <ProtectedRoute allowedRoles={["chief"]}>
            <main className="container section">
                <div className="chief-screen-content">

                {/* ── Header ── */}
                <div className="no-print" style={{ marginBottom: "2.5rem", display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>

                    <div style={{ display: "flex", alignItems: "flex-start", gap: "1.15rem" }}>
                        <div style={{
                            width: "54px",
                            height: "54px",
                            borderRadius: "14px",
                            background: "linear-gradient(135deg, rgba(236, 72, 153, 0.18), rgba(99, 102, 241, 0.18))",
                            border: "1px solid rgba(236, 72, 153, 0.35)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "2rem",
                            boxShadow: "0 8px 24px rgba(236, 72, 153, 0.2)",
                            flexShrink: 0,
                            marginTop: "0.2rem",
                        }}>
                            ⭐
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                            <div>
                                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.25rem 0.75rem", borderRadius: "99px", background: "rgba(236,72,153,0.12)", border: "1px solid rgba(236,72,153,0.3)", color: "#ec4899", fontSize: "0.74rem", fontWeight: "800" }}>
                                    <span>
                                        {chiefRoleKind === "dgp"
                                            ? "Government of Tamil Nadu · DGP Law & Order Command"
                                            : chiefRoleKind === "vig"
                                            ? "Government of Tamil Nadu · Vigilance & Redressal Audit"
                                            : chiefRoleKind === "cmo"
                                            ? "Government of Tamil Nadu · CMO Grievance Cell"
                                            : "Government of Tamil Nadu · State Command"}
                                    </span>
                                    <span style={{ color: "rgba(236,72,153,0.5)" }}>|</span>
                                    <span style={{ color: "#fca5a5" }}>Fort St. George, Chennai</span>
                                </div>
                            </div>
                            <h1 className="gradient-text" style={{ fontSize: "2.35rem", margin: 0, lineHeight: 1.15, fontWeight: "900" }}>
                                {chiefRoleKind === "dgp"
                                    ? "Police & Public Safety Command"
                                    : chiefRoleKind === "vig"
                                    ? "Vigilance & Redressal Audit"
                                    : t("chief_title")}
                            </h1>

                            {/* Executive Identity Sub-bar */}
                            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", fontSize: "0.85rem", marginTop: "0.15rem" }}>
                                <span style={{ color: "var(--text-main)", fontWeight: "800", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                                    <IconAward size={15} color="#ec4899" />
                                    {user?.username || "Chief Secretary to Government"}
                                </span>
                                <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>·</span>
                                <span style={{ color: "#f43f5e", fontWeight: "700", fontSize: "0.8rem", background: "rgba(244,63,94,0.12)", border: "1px solid rgba(244,63,94,0.25)", padding: "0.15rem 0.55rem", borderRadius: "6px" }}>
                                    {user?.authorityRole || "Chief Secretary to Government (IAS)"}
                                </span>
                                {user?.serviceId && (
                                    <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontFamily: "monospace" }}>
                                        ({user.serviceId})
                                    </span>
                                )}
                            </div>
                            <p style={{ color: "var(--text-muted)", fontSize: "0.84rem", margin: 0, lineHeight: 1.5 }}>
                                {chiefRoleKind === "dgp"
                                    ? "Focused on Safety, Law & Order, and Critical emergency grievances across Tamil Nadu"
                                    : chiefRoleKind === "vig"
                                    ? "Monitoring longest-delayed complaints and citizen dissatisfaction across Tamil Nadu"
                                    : "Statewide grievance surveillance and administrative oversight across all 38 districts of Tamil Nadu"}
                            </p>
                            {lastRefresh && (
                                <p style={{ color: "var(--text-faint)", fontSize: "0.75rem", margin: 0, display: "flex", alignItems: "center", gap: "0.45rem" }}>
                                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", display: "inline-block", boxShadow: "0 0 8px rgba(16,185,129,0.7)" }} />
                                    <span>Live Data Feed · Last synced {lastRefresh.toLocaleTimeString("en-IN")}</span>
                                </p>
                            )}
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                        {/* Refresh button */}
                        <button
                            onClick={fetchComplaints}
                            disabled={loading}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.55rem",
                                padding: "0.75rem 1.35rem",
                                borderRadius: "0.75rem",
                                background: "linear-gradient(135deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.02))",
                                color: "#f8fafc",
                                border: "1px solid rgba(255, 255, 255, 0.14)",
                                cursor: loading ? "not-allowed" : "pointer",
                                fontWeight: "700",
                                fontSize: "0.85rem",
                                transition: "all 0.2s ease",
                                opacity: loading ? 0.7 : 1,
                                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
                            }}
                            onMouseEnter={e => {
                                if (!loading) {
                                    (e.currentTarget as HTMLElement).style.background = "linear-gradient(135deg, rgba(99, 102, 241, 0.18), rgba(139, 92, 246, 0.12))";
                                    (e.currentTarget as HTMLElement).style.borderColor = "rgba(99, 102, 241, 0.45)";
                                    (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
                                }
                            }}
                            onMouseLeave={e => {
                                if (!loading) {
                                    (e.currentTarget as HTMLElement).style.background = "linear-gradient(135deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.02))";
                                    (e.currentTarget as HTMLElement).style.borderColor = "rgba(255, 255, 255, 0.14)";
                                    (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                                }
                            }}
                        >
                            <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                style={{
                                    animation: loading ? "spin 1s linear infinite" : "none",
                                    color: "#a5b4fc",
                                    flexShrink: 0,
                                }}
                            >
                                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                <path d="M3 3v5h5" />
                                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                                <path d="M16 21h5v-5" />
                            </svg>
                            <span>{loading ? "Syncing..." : "Refresh"}</span>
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

                {retirementNotices.map((notice) => {
                    const isCollectorNotice = (notice.authorityRole || "").toLowerCase().includes("collector") || (notice.authorityRole || "").toLowerCase().includes("magistrate");
                    return (
                        <div key={notice.id} style={{
                            background: isCollectorNotice
                                ? "linear-gradient(135deg, rgba(245, 158, 11, 0.18), rgba(236, 72, 153, 0.08))"
                                : "linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(239, 68, 68, 0.08))",
                            border: isCollectorNotice
                                ? "1.5px solid rgba(245, 158, 11, 0.6)"
                                : "1px solid rgba(245, 158, 11, 0.4)",
                            borderRadius: "1rem",
                            padding: "1.25rem 1.5rem",
                            marginBottom: "1.75rem",
                            boxShadow: isCollectorNotice
                                ? "0 8px 30px rgba(245, 158, 11, 0.22)"
                                : "0 8px 24px rgba(245, 158, 11, 0.12)",
                        }}>
                            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
                                <div>
                                    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.2rem 0.65rem", borderRadius: "99px", background: isCollectorNotice ? "rgba(245, 158, 11, 0.25)" : "rgba(245, 158, 11, 0.2)", color: "#f59e0b", fontSize: "0.72rem", fontWeight: "800", marginBottom: "0.35rem" }}>
                                        {isCollectorNotice
                                            ? "🏛️ IAS DISTRICT COLLECTOR RETIREMENT REQUEST · STATE EXECUTIVE APPROVAL REQUIRED"
                                            : "🔔 EXECUTIVE SANCTION REQUIRED · OFFICER RETIREMENT NOTICE"}
                                    </div>
                                    <div style={{ fontSize: "1.15rem", fontWeight: "800", color: "var(--text-main)" }}>
                                        {notice.officerName} <span style={{ fontSize: "0.85rem", color: "#f97316", fontWeight: "700" }}>({notice.authorityRole} · {notice.serviceId})</span>
                                    </div>
                                    <div style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.35rem", lineHeight: "1.5" }}>
                                        Department: <strong style={{ color: "var(--text-main)" }}>{notice.department}</strong> · 
                                        Collectorate Jurisdiction: <strong style={{ color: "var(--text-main)" }}>{notice.district} District</strong> · 
                                        Requested Relieve Date: <strong style={{ color: "var(--text-main)" }}>{notice.effectiveDate}</strong>
                                        <br />
                                        Grounds / Submission Note: <em style={{ color: "#f59e0b" }}>&ldquo;{notice.reason}&rdquo;</em>
                                    </div>
                                </div>
                                <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
                                    <button
                                        onClick={() => handleProcessRetirement(notice.id, "approved")}
                                        disabled={processingNoticeId === notice.id}
                                        className="btn btn-primary"
                                        style={{
                                            background: isCollectorNotice ? "linear-gradient(135deg, #f59e0b, #d97706)" : "linear-gradient(135deg, #10b981, #059669)",
                                            border: "none",
                                            padding: "0.65rem 1.25rem",
                                            fontSize: "0.82rem",
                                            fontWeight: "800",
                                            color: "white",
                                            boxShadow: isCollectorNotice ? "0 4px 16px rgba(245, 158, 11, 0.45)" : "0 4px 14px rgba(16, 185, 129, 0.35)",
                                        }}
                                    >
                                        {processingNoticeId === notice.id
                                            ? "Processing..."
                                            : isCollectorNotice
                                                ? "🎖️ Sanction IAS Relieve & Relieve Collectorate"
                                                : "✅ Sanction Retirement & Relieve Cases"}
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
                    );
                })}

                {/* ── Stat Cards ── */}
                <div className="chief-stats-grid">
                    {loading ? (
                        Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
                    ) : (
                        <>
                            <StatCard icon={<IconTotal />} label={t("chief_total")} value={total} color="#6366f1" />
                            <StatCard icon={<IconPending />} label={t("chief_pending")} value={pending} color="#f59e0b" />
                            <StatCard icon={<IconInProgress />} label={t("chief_in_progress")} value={inProgress} color="#6366f1" />
                            <StatCard icon={<IconResolved />} label={t("chief_resolved")} value={resolved} color="#10b981" />
                            <StatCard icon={<IconCritical />} label={t("chief_critical")} value={critical} color="#ef4444" />
                            <StatCard icon={<IconRate />} label={t("chief_resolution_rate")} value={`${resolutionRate}%`} color="#06b6d4"
                                sub={total > 0 ? `${resolved} of ${total} resolved` : "No data yet"} />
                        </>
                    )}
                </div>

                {/* ── DGP Live Emergency Hotspot Map + District Threat Ranking ── */}
                {!loading && chiefRoleKind === "dgp" && total > 0 && (
                    <div className="no-print" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1.5rem", marginBottom: "3rem", alignItems: "stretch" }}>
                        {/* Left: Safety & Critical Hotspot Map */}
                        <div className="glass" style={{ padding: "1.5rem", borderRadius: "1.5rem", border: "1px solid rgba(239, 68, 68, 0.25)" }}>
                            <ComplaintMap
                                title="Live Law & Order Hotspot Map"
                                subtitle={`Plotting ${roleScopedComplaints.length} Safety & Critical emergency incidents across Tamil Nadu`}
                                initialComplaints={roleScopedComplaints}
                            />
                        </div>

                        {/* Right: District Emergency Alert Ranking */}
                        <div className="glass" style={{ padding: "1.75rem", borderRadius: "1.5rem", border: "1px solid rgba(245, 158, 11, 0.3)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                            <div>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.4rem", gap: "0.5rem" }}>
                                    <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "800", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                        <IconShield size={18} color="#f59e0b" />
                                        <span>District Emergency Alert Ranking</span>
                                    </h3>
                                    <span style={{ fontSize: "0.72rem", fontWeight: "800", padding: "0.2rem 0.6rem", borderRadius: "99px", background: "rgba(239,68,68,0.16)", color: "#fca5a5" }}>
                                        {dgpDistrictAlerts.reduce((sum, item) => sum + item.active, 0)} active
                                    </span>
                                </div>
                                <p style={{ color: "var(--text-muted)", fontSize: "0.78rem", margin: "0 0 1.15rem 0" }}>
                                    Tamil Nadu districts ranked by unresolved Safety &amp; Critical emergencies (click to filter table)
                                </p>

                                <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                                    {dgpDistrictAlerts.length === 0 ? (
                                        <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
                                            No verified Tamil Nadu district emergencies reported yet.
                                        </p>
                                    ) : dgpDistrictAlerts.map((item, idx) => (
                                        <button
                                            key={item.area}
                                            type="button"
                                            onClick={() => setTableSearch(item.area)}
                                            style={{
                                                width: "100%",
                                                textAlign: "left",
                                                padding: "0.75rem 0.95rem",
                                                borderRadius: "0.85rem",
                                                border: item.active > 0 ? "1px solid rgba(239,68,68,0.3)" : "1px solid var(--border)",
                                                background: item.active > 0 ? "rgba(239,68,68,0.06)" : "rgba(255,255,255,0.02)",
                                                cursor: "pointer",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                gap: "0.75rem",
                                            }}
                                        >
                                            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", minWidth: 0 }}>
                                                <span style={{
                                                    width: "24px", height: "24px", borderRadius: "50%",
                                                    background: item.active > 0 ? "rgba(239,68,68,0.2)" : "rgba(16,185,129,0.18)",
                                                    color: item.active > 0 ? "#fca5a5" : "#34d399",
                                                    fontSize: "0.72rem", fontWeight: "800",
                                                    display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                                                }}>
                                                    {idx + 1}
                                                </span>
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ fontSize: "0.86rem", fontWeight: "700", color: "var(--text-main)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                        {item.area}
                                                    </div>
                                                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                                                        {item.critical} critical · {item.resolved} resolved
                                                    </div>
                                                </div>
                                            </div>
                                            <span style={{
                                                fontSize: "0.76rem",
                                                fontWeight: "800",
                                                padding: "0.22rem 0.6rem",
                                                borderRadius: "99px",
                                                background: item.active > 0 ? "rgba(245,158,11,0.18)" : "rgba(16,185,129,0.15)",
                                                color: item.active > 0 ? "#fbbf24" : "#34d399",
                                                whiteSpace: "nowrap",
                                            }}>
                                                {item.active > 0 ? `${item.active} active` : "Cleared"}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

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
                ) : total > 0 && chiefRoleKind !== "dgp" ? (
                    <div className="chief-analytics-section" style={{ marginBottom: "3rem" }}>
                        <h2 className="no-print" style={{ fontSize: "1.5rem", fontWeight: "800", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.55rem" }}>
                            <IconBarChart size={20} color="#818cf8" />
                            <span className="gradient-text">Analytics Overview</span>
                        </h2>

                        {/* Area Chart — Real 7-day Trend (Full Width in Print) */}
                        <div className="glass card-hover chief-trend-card" style={{ padding: isPrinting ? "0.6rem 0.85rem" : "1.75rem", borderRadius: "1.25rem", marginBottom: "1.5rem" }}>
                            <div style={{ fontWeight: "700", marginBottom: "0.2rem", fontSize: isPrinting ? "0.82rem" : "1rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
                                <IconTrendingUp size={16} color="#6366f1" />
                                <span>Complaints Over Time</span>
                            </div>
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
                                    <div style={{ fontWeight: "700", marginBottom: "0.2rem", fontSize: isPrinting ? "0.82rem" : "1rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
                                        <IconBarChart size={16} color="#f59e0b" />
                                        <span>Priority Distribution</span>
                                    </div>
                                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: isPrinting ? "0.35rem" : "1.25rem" }}>
                                        Complaints grouped by urgency level (live)
                                    </div>
                                </div>
                                <div style={{ width: "100%", height: isPrinting ? 115 : 210 }}>
                                    <ResponsiveContainer key={isPrinting ? "p-bar" : "s-bar"} width="100%" height="100%">
                                        <BarChart data={priorityBarData} margin={{ top: 8, right: 12, left: -22, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                            <XAxis dataKey="name" tickFormatter={(v) => priorityLabel(String(v))} tick={{ fontSize: isPrinting ? 9 : 11, fill: "#64748b" }} interval={0} axisLine={false} tickLine={false} />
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
                                    <div style={{ fontWeight: "700", marginBottom: "0.2rem", fontSize: isPrinting ? "0.82rem" : "1rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
                                        <IconPieChart size={16} color="#ec4899" />
                                        <span>{t("chief_category_breakdown")}</span>
                                    </div>
                                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: isPrinting ? "0.35rem" : "1rem" }}>
                                        Distribution by complaint type
                                    </div>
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
                        <div style={{ marginBottom: "1rem", display: "flex", justifyContent: "center" }}><IconInbox size={44} color="#64748b" /></div>
                        <h2 style={{ marginBottom: "0.75rem" }}>No Complaints Yet</h2>
                        <p style={{ color: "var(--text-muted)" }}>When citizens submit grievances, live stats and charts will appear here.</p>
                    </div>
                )}

                {/* ── Interactive Complaint Map ── */}
                {chiefRoleKind !== "dgp" && (
                <div className="glass no-print" style={{ padding: "2rem", borderRadius: "1.5rem", marginBottom: "3rem" }}>
                    {loading && complaints.length === 0 ? (
                        <div style={{ height: "460px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "rgba(99,102,241,0.02)", borderRadius: "1rem" }}>
                            <div style={{ marginBottom: "0.75rem", animation: "bounce 1.5s infinite", display: "flex", justifyContent: "center" }}><IconMap size={36} color="#818cf8" /></div>
                            <div style={{ fontWeight: "700", color: "#a5b4fc", fontSize: "1rem" }}>Initializing Geographic Surveillance Map...</div>
                            <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginTop: "0.25rem" }}>Plotting verified complaint locations across Tamil Nadu</div>
                        </div>
                    ) : (
                        <ComplaintMap title={t("map_title")} subtitle={t("map_subtitle")} initialComplaints={complaints} />
                    )}
                </div>
                )}

                {/* ── Category Breakdown + Regional Breakdown (50/50 Grid) ── */}
                {total > 0 && chiefRoleKind !== "dgp" && (
                    <div className="chief-info-grid">
                        {/* Category Breakdown progress bars */}
                        <div className="glass" style={{ padding: "2rem", borderRadius: "var(--radius)" }}>
                            <h3 style={{ marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                <IconBarChart size={18} color="#ec4899" />
                                <span>{t("chief_category_breakdown")}</span>
                            </h3>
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

                        {/* Regional Breakdown (4 Zones of Tamil Nadu) */}
                        <div className="glass" style={{ padding: "2rem", borderRadius: "var(--radius)" }}>
                            <h3 style={{ marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                <IconMap size={18} color="#818cf8" />
                                <span>Regional Breakdown</span>
                            </h3>
                            <p style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginBottom: "1.35rem" }}>
                                Live caseload across the 4 administrative zones of Tamil Nadu
                            </p>
                            <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
                                {regionalBreakdown.map(reg => {
                                    const pct = total > 0 ? Math.round((reg.total / total) * 100) : 0;
                                    return (
                                        <div key={reg.zone}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.4rem", gap: "0.5rem" }}>
                                                <div>
                                                    <span style={{ fontWeight: "700", fontSize: "0.875rem", color: "var(--text-main)" }}>
                                                        {`${reg.zone} Region`}
                                                    </span>
                                                    <span style={{ color: "var(--text-faint)", fontSize: "0.72rem", marginLeft: "0.45rem" }}>
                                                        {reg.subtitle}
                                                    </span>
                                                </div>
                                                <span style={{ fontWeight: "700", color: reg.color, whiteSpace: "nowrap", fontSize: "0.875rem" }}>
                                                    {reg.total} <span style={{ color: "var(--text-faint)", fontWeight: "400", fontSize: "0.75rem" }}>({pct}%)</span>
                                                </span>
                                            </div>
                                            <div style={{ height: "6px", borderRadius: "99px", background: "var(--border)" }}>
                                                <div style={{
                                                    height: "100%", borderRadius: "99px",
                                                    background: reg.color,
                                                    width: `${pct}%`,
                                                    transition: "width 0.8s ease",
                                                }} />
                                            </div>
                                            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.28rem", fontSize: "0.7rem", color: "var(--text-faint)" }}>
                                                <span>{reg.open} open</span>
                                                <span style={{ color: "#10b981" }}>{reg.resolved} resolved</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── All Complaints Table ── */}
                <div className="glass chief-table-card" style={{ borderRadius: "1.5rem", overflow: "hidden", border: "1px solid var(--border)" }}>
                    <div className="chief-table-header-block" style={{ padding: "1.25rem 2rem", borderBottom: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: "1rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
                            <div>
                                <h3 style={{ margin: 0 }}>🗂️ All System Grievances</h3>
                                <p style={{ margin: "0.3rem 0 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                    Click any grievance row to view full case details &amp; Action Taken Reports
                                </p>
                            </div>
                            <span style={{ fontSize: "0.85rem", color: "var(--text-muted)", fontWeight: "600" }}>
                                {loading
                                    ? "Loading..."
                                    : filteredComplaints.length === roleScopedComplaints.length
                                    ? `${roleScopedComplaints.length} complaints`
                                    : `Showing ${filteredComplaints.length} of ${roleScopedComplaints.length} complaints`}
                            </span>
                        </div>

                        {!loading && total > 0 && (
                            <div className="no-print" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
                                {/* Quick Focus Tabs */}
                                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                                    {([
                                        { key: "all", label: `All (${roleScopedComplaints.length})`, accent: "#6366f1", show: true },
                                        { key: "unclaimed", label: `Unclaimed (${unclaimedCount})`, accent: "#f59e0b", show: unclaimedCount > 0 },
                                        { key: "action", label: `Action Needed (${actionNeededCount})`, accent: "#f59e0b", show: true },
                                        { key: "critical", label: `Critical (${roleScopedComplaints.filter(c => c.priority === "Critical").length})`, accent: "#ef4444", show: true },
                                        { key: "disputed", label: `Unhappy / Disputed (${disputedCount})`, accent: "#ef4444", show: chiefRoleKind === "vig" || disputedCount > 0 },
                                        { key: "resolved", label: `Resolved (${roleScopedComplaints.filter(c => c.status === "Resolved").length})`, accent: "#10b981", show: true },
                                    ] as const).filter(t => t.show).map(tab => {
                                        const active = tableTab === tab.key;
                                        return (
                                            <button
                                                key={tab.key}
                                                type="button"
                                                onClick={() => setTableTab(tab.key)}
                                                style={{
                                                    padding: "0.42rem 0.85rem",
                                                    borderRadius: "99px",
                                                    fontSize: "0.76rem",
                                                    fontWeight: "700",
                                                    cursor: "pointer",
                                                    transition: "all 0.15s ease",
                                                    border: active ? `1px solid ${tab.accent}` : "1px solid var(--border)",
                                                    background: active ? `${tab.accent}22` : "rgba(255,255,255,0.03)",
                                                    color: active ? "#ffffff" : "var(--text-muted)",
                                                    whiteSpace: "nowrap",
                                                }}
                                            >
                                                {tab.label}
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Search & Sort */}
                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", flex: "1 1 280px", justifyContent: "flex-end" }}>
                                    <div style={{ position: "relative", minWidth: "210px", flex: "1 1 220px", maxWidth: "320px" }}>
                                        <span style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-faint)", display: "inline-flex", pointerEvents: "none" }}>
                                            <IconSearch size={14} />
                                        </span>
                                        <input
                                            type="text"
                                            value={tableSearch}
                                            onChange={e => setTableSearch(e.target.value)}
                                            placeholder="Search ID, subject, location..."
                                            style={{
                                                width: "100%",
                                                padding: "0.45rem 0.75rem 0.45rem 2.15rem",
                                                borderRadius: "0.6rem",
                                                border: "1px solid var(--border)",
                                                background: "rgba(15, 23, 42, 0.55)",
                                                color: "var(--text-main)",
                                                fontSize: "0.78rem",
                                                boxSizing: "border-box",
                                            }}
                                        />
                                    </div>
                                    <select
                                        value={tableSort}
                                        onChange={e => setTableSort(e.target.value as "urgency" | "newest" | "oldest_unresolved")}
                                        aria-label="Sort complaints"
                                        style={{
                                            padding: "0.45rem 0.75rem",
                                            borderRadius: "0.6rem",
                                            border: "1px solid var(--border)",
                                            background: "rgba(15, 23, 42, 0.75)",
                                            color: "var(--text-main)",
                                            fontSize: "0.78rem",
                                            fontWeight: "600",
                                            cursor: "pointer",
                                        }}
                                    >
                                        <option value="urgency">Sort: Urgency First</option>
                                        <option value="newest">Sort: Newest First</option>
                                        <option value="oldest_unresolved">Sort: Oldest Unresolved</option>
                                    </select>
                                </div>
                            </div>
                        )}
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

                    {!loading && total > 0 && filteredComplaints.length === 0 && (
                        <div style={{ padding: "3rem 2rem", textAlign: "center" }}>
                            <p style={{ color: "var(--text-muted)", fontWeight: "600", marginBottom: "0.85rem" }}>
                                No complaints match your current filter.
                            </p>
                            <button
                                type="button"
                                onClick={() => { setTableTab("all"); setTableSearch(""); }}
                                style={{
                                    padding: "0.45rem 1rem",
                                    borderRadius: "0.6rem",
                                    border: "1px solid var(--border)",
                                    background: "rgba(99, 102, 241, 0.15)",
                                    color: "#a5b4fc",
                                    fontSize: "0.8rem",
                                    fontWeight: "700",
                                    cursor: "pointer",
                                }}
                            >
                                Reset Filters
                            </button>
                        </div>
                    )}

                    {!loading && total > 0 && filteredComplaints.length > 0 && (
                        <>
                            {/* Desktop View (Table) */}
                            <div className="chief-desktop-table" style={{ overflowX: "auto" }}>
                                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                                    <thead style={{ background: "rgba(99,102,241,0.05)", borderBottom: "1px solid var(--border)" }}>
                                        <tr>
                                            {[
                                                "ID", "Subject & Category", "Citizen",
                                                "Location", "Priority", "Status", "Date"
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
                                                                {c.priority}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: "1rem 1.25rem" }}>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                                                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: STATUS_DOT[c.status] || "#f59e0b", flexShrink: 0 }} />
                                                                <span style={{ fontSize: "0.85rem", whiteSpace: "nowrap" }}>{c.status}</span>
                                                            </div>
                                                            {c.status === "Resolved" && (
                                                                <div style={{ marginTop: "0.28rem" }}>
                                                                    <CitizenReviewPill description={c.description} status={c.status} />
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td style={{ padding: "1rem 1.25rem", fontSize: "0.8rem", color: "var(--text-muted)", whiteSpace: "nowrap" }}>{c.date}</td>
                                                    </tr>

                                                    {/* ── Executive Audit & Case File Drawer ── */}
                                                    {isExpanded && (() => {
                                                        const cleanDesc = stripEmbeddedTags(c.description || "");
                                                        const claimData = parseEmbeddedTag<EmbeddedClaim>(c.description || "", "CLAIMED_BY");
                                                        const directiveData = parseEmbeddedTag<EmbeddedDirective>(c.description || "", "COLLECTOR_DIRECTIVE");
                                                        const atrMatch = (c.description || "").match(/\[ACTION_TAKEN_REPORT:([\s\S]*?)\]/);
                                                        let atrData: ActionTakenReportData | null = null;
                                                        if (atrMatch) {
                                                            try { atrData = JSON.parse(atrMatch[1]); } catch (e) { console.error(e); }
                                                        }
                                                        const photoMatch = (c.description || "").match(/\[EVIDENCE_PHOTO:([^\]]+)\]/);
                                                        const evidencePhoto = photoMatch ? photoMatch[1] : null;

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
                                                                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                                                                                {chiefRoleKind === "dgp" && isActiveStatus(c.status) && (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={(e) => handleDgpEmergencyDispatch(e, c)}
                                                                                        disabled={dispatchingId === c.id || !!dispatchedIds[c.id]}
                                                                                        style={{
                                                                                            padding: "0.35rem 0.85rem",
                                                                                            borderRadius: "99px",
                                                                                            fontSize: "0.72rem",
                                                                                            fontWeight: "800",
                                                                                            border: dispatchedIds[c.id] ? "1px solid rgba(16,185,129,0.45)" : "1px solid rgba(239,68,68,0.5)",
                                                                                            background: dispatchedIds[c.id] ? "rgba(16,185,129,0.18)" : "linear-gradient(135deg, rgba(239,68,68,0.25), rgba(245,158,11,0.2))",
                                                                                            color: dispatchedIds[c.id] ? "#34d399" : "#fca5a5",
                                                                                            cursor: dispatchedIds[c.id] ? "default" : "pointer",
                                                                                            display: "inline-flex",
                                                                                            alignItems: "center",
                                                                                            gap: "0.35rem",
                                                                                        }}
                                                                                    >
                                                                                        <IconShield size={13} color={dispatchedIds[c.id] ? "#34d399" : "#fca5a5"} />
                                                                                        <span>
                                                                                            {dispatchedIds[c.id]
                                                                                                ? "Emergency Order Dispatched ✓"
                                                                                                : dispatchingId === c.id
                                                                                                ? "Dispatching..."
                                                                                                : "Issue Emergency Dispatch Order"}
                                                                                        </span>
                                                                                    </button>
                                                                                )}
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
                                                                                
                                                                                {claimData ? (
                                                                                    <div style={{
                                                                                        padding: "0.85rem 1rem",
                                                                                        borderRadius: "0.75rem",
                                                                                        background: "rgba(16, 185, 129, 0.08)",
                                                                                        border: "1px solid rgba(16, 185, 129, 0.3)",
                                                                                        display: "flex",
                                                                                        flexDirection: "column",
                                                                                        gap: "0.35rem"
                                                                                    }}>
                                                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                                                            <span style={{ fontSize: "0.7rem", fontWeight: "800", color: "#34d399", textTransform: "uppercase", letterSpacing: "0.06em", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                                                                                                <span>👮</span>
                                                                                                <span>Officer In-Charge</span>
                                                                                            </span>
                                                                                            <span style={{ fontSize: "0.65rem", fontWeight: "800", padding: "0.15rem 0.5rem", borderRadius: "99px", background: "rgba(16, 185, 129, 0.2)", color: "#6ee7b7", border: "1px solid rgba(16, 185, 129, 0.3)" }}>
                                                                                                ASSIGNED
                                                                                            </span>
                                                                                        </div>
                                                                                        <div style={{ fontSize: "0.92rem", fontWeight: "800", color: "#f8fafc" }}>
                                                                                            {claimData.officerName}
                                                                                        </div>
                                                                                        <div style={{ fontSize: "0.76rem", color: "#a7f3d0", fontWeight: "600" }}>
                                                                                            {claimData.officerRole || "Field Officer"}
                                                                                        </div>
                                                                                        <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.35rem", wordBreak: "break-all" }}>
                                                                                            <span>✉️</span>
                                                                                            <span>{claimData.officerEmail}</span>
                                                                                        </div>
                                                                                        {claimData.claimedAt && (
                                                                                            <div style={{ fontSize: "0.7rem", color: "var(--text-faint)", marginTop: "0.15rem" }}>
                                                                                                Dispatched: {new Date(claimData.claimedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                ) : (
                                                                                    <div style={{ padding: "0.85rem 1rem", borderRadius: "0.75rem", background: "rgba(255,255,255,0.02)", border: "1px solid var(--border)" }}>
                                                                                        <div style={{ fontSize: "0.7rem", fontWeight: "800", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.4rem" }}>
                                                                                            🏛️ Assigned District
                                                                                        </div>
                                                                                        <div style={{ fontSize: "0.82rem", color: "var(--text-main)", fontWeight: "600" }}>
                                                                                            Municipal Corporation / District Collectorate
                                                                                        </div>
                                                                                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                                                                                            Field execution awaiting local ward authority officer.
                                                                                        </div>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </div>

                                                                        {/* ── Official District Collector Directive ── */}
                                                                        {directiveData && (
                                                                            <div style={{
                                                                                marginTop: "1.25rem",
                                                                                padding: "1rem 1.25rem",
                                                                                borderRadius: "0.85rem",
                                                                                background: "linear-gradient(135deg, rgba(245, 158, 11, 0.08), rgba(217, 119, 6, 0.04))",
                                                                                border: "1px solid rgba(245, 158, 11, 0.35)",
                                                                                display: "flex",
                                                                                flexDirection: "column",
                                                                                gap: "0.45rem",
                                                                            }}>
                                                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                                                                                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                                                                                        <span style={{ fontSize: "1.1rem" }}>🏛️</span>
                                                                                        <span style={{ fontSize: "0.82rem", fontWeight: "900", color: "#fbbf24", letterSpacing: "0.03em" }}>
                                                                                            DISTRICT COLLECTOR EXECUTIVE DIRECTIVE
                                                                                        </span>
                                                                                    </div>
                                                                                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                                                                                        {directiveData.orderId && (
                                                                                            <span style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "#fef08a", background: "rgba(245, 158, 11, 0.2)", padding: "0.2rem 0.6rem", borderRadius: "99px", fontWeight: "800" }}>
                                                                                                #{directiveData.orderId}
                                                                                            </span>
                                                                                        )}
                                                                                        {directiveData.priorityTarget && (
                                                                                            <span style={{ fontSize: "0.74rem", color: "#fef3c7", background: "rgba(239, 68, 68, 0.2)", border: "1px solid rgba(239, 68, 68, 0.3)", padding: "0.2rem 0.6rem", borderRadius: "99px", fontWeight: "800" }}>
                                                                                                {directiveData.priorityTarget}
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                </div>

                                                                                <div style={{ fontSize: "0.88rem", color: "#fef3c7", fontWeight: "600", fontStyle: "italic", background: "rgba(0,0,0,0.25)", padding: "0.6rem 0.85rem", borderRadius: "0.5rem", borderLeft: "3px solid #f59e0b" }}>
                                                                                    &ldquo;{directiveData.directiveNote}&rdquo;
                                                                                </div>

                                                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.75rem", color: "#fde68a", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.15rem" }}>
                                                                                    <span>
                                                                                        Authority: <strong>{directiveData.officerTitle || "District Collector"} ({directiveData.officerName || directiveData.issuedBy || "Headquarters"})</strong>
                                                                                    </span>
                                                                                    {directiveData.issuedAt && (
                                                                                        <span>
                                                                                            Issued: {new Date(directiveData.issuedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        )}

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
                                                                                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                                                                                {chiefRoleKind === "dgp" && isActiveStatus(c.status) && (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={(e) => handleDgpEmergencyDispatch(e, c)}
                                                                                        disabled={dispatchingId === c.id || !!dispatchedIds[c.id]}
                                                                                        style={{
                                                                                            padding: "0.35rem 0.85rem",
                                                                                            borderRadius: "99px",
                                                                                            fontSize: "0.72rem",
                                                                                            fontWeight: "800",
                                                                                            border: dispatchedIds[c.id] ? "1px solid rgba(16,185,129,0.45)" : "1px solid rgba(239,68,68,0.5)",
                                                                                            background: dispatchedIds[c.id] ? "rgba(16,185,129,0.18)" : "linear-gradient(135deg, rgba(239,68,68,0.25), rgba(245,158,11,0.2))",
                                                                                            color: dispatchedIds[c.id] ? "#34d399" : "#fca5a5",
                                                                                            cursor: dispatchedIds[c.id] ? "default" : "pointer",
                                                                                            display: "inline-flex",
                                                                                            alignItems: "center",
                                                                                            gap: "0.35rem",
                                                                                        }}
                                                                                    >
                                                                                        <IconShield size={13} color={dispatchedIds[c.id] ? "#34d399" : "#fca5a5"} />
                                                                                        <span>
                                                                                            {dispatchedIds[c.id]
                                                                                                ? "Emergency Order Dispatched ✓"
                                                                                                : dispatchingId === c.id
                                                                                                ? "Dispatching..."
                                                                                                : "Issue Emergency Dispatch Order"}
                                                                                        </span>
                                                                                    </button>
                                                                                )}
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

                                                                        {c.status === "Resolved" && (
                                                                            <CitizenReviewBox description={c.description} />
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
                                    const cleanDesc = stripEmbeddedTags(c.description || "");
                                    const claimData = parseEmbeddedTag<EmbeddedClaim>(c.description || "", "CLAIMED_BY");
                                    const directiveData = parseEmbeddedTag<EmbeddedDirective>(c.description || "", "COLLECTOR_DIRECTIVE");
                                    const atrMatch = (c.description || "").match(/\[ACTION_TAKEN_REPORT:([\s\S]*?)\]/);
                                    let atrData: ActionTakenReportData | null = null;
                                    if (atrMatch) {
                                        try { atrData = JSON.parse(atrMatch[1]); } catch {}
                                    }
                                    const photoMatch = (c.description || "").match(/\[EVIDENCE_PHOTO:([^\]]+)\]/);
                                    const evidencePhoto = photoMatch ? photoMatch[1] : null;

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
                                                    {c.priority}
                                                </span>
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", padding: "0.15rem 0.5rem", borderRadius: "99px", fontSize: "0.68rem", fontWeight: "700", background: `${statusDotColor}14`, color: statusDotColor }}>
                                                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: statusDotColor }} />
                                                    {c.status}
                                                </span>
                                                <CitizenReviewPill description={c.description} status={c.status} />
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
                                                    {chiefRoleKind === "dgp" && isActiveStatus(c.status) && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => handleDgpEmergencyDispatch(e, c)}
                                                            disabled={dispatchingId === c.id || !!dispatchedIds[c.id]}
                                                            style={{
                                                                marginBottom: "0.65rem",
                                                                width: "100%",
                                                                padding: "0.5rem 0.85rem",
                                                                borderRadius: "0.65rem",
                                                                fontSize: "0.76rem",
                                                                fontWeight: "800",
                                                                border: dispatchedIds[c.id] ? "1px solid rgba(16,185,129,0.45)" : "1px solid rgba(239,68,68,0.5)",
                                                                background: dispatchedIds[c.id] ? "rgba(16,185,129,0.18)" : "linear-gradient(135deg, rgba(239,68,68,0.25), rgba(245,158,11,0.2))",
                                                                color: dispatchedIds[c.id] ? "#34d399" : "#fca5a5",
                                                                cursor: dispatchedIds[c.id] ? "default" : "pointer",
                                                                display: "inline-flex",
                                                                alignItems: "center",
                                                                justifyContent: "center",
                                                                gap: "0.4rem",
                                                            }}
                                                        >
                                                            <IconShield size={14} color={dispatchedIds[c.id] ? "#34d399" : "#fca5a5"} />
                                                            <span>
                                                                {dispatchedIds[c.id]
                                                                    ? "Emergency Order Dispatched ✓"
                                                                    : dispatchingId === c.id
                                                                    ? "Dispatching..."
                                                                    : "Issue Emergency Dispatch Order"}
                                                            </span>
                                                        </button>
                                                    )}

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

                                                    {/* Assigned Officer (Mobile) */}
                                                    {claimData && (
                                                        <div style={{
                                                            marginBottom: "0.75rem",
                                                            padding: "0.6rem 0.75rem",
                                                            borderRadius: "0.5rem",
                                                            background: "rgba(16, 185, 129, 0.08)",
                                                            border: "1px solid rgba(16, 185, 129, 0.3)",
                                                        }}>
                                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.2rem" }}>
                                                                <span style={{ fontSize: "0.68rem", fontWeight: "800", color: "#34d399", textTransform: "uppercase" }}>👮 Officer In-Charge</span>
                                                                <span style={{ fontSize: "0.62rem", fontWeight: "800", padding: "0.1rem 0.4rem", borderRadius: "99px", background: "rgba(16, 185, 129, 0.2)", color: "#6ee7b7" }}>ASSIGNED</span>
                                                            </div>
                                                            <div style={{ fontSize: "0.82rem", fontWeight: "800", color: "#f8fafc" }}>{claimData.officerName}</div>
                                                            <div style={{ fontSize: "0.72rem", color: "#a7f3d0" }}>{claimData.officerRole || "Field Officer"}</div>
                                                            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.1rem" }}>✉️ {claimData.officerEmail}</div>
                                                        </div>
                                                    )}

                                                    {/* Collector Directive (Mobile) */}
                                                    {directiveData && (
                                                        <div style={{
                                                            marginBottom: "0.75rem",
                                                            padding: "0.65rem 0.8rem",
                                                            borderRadius: "0.5rem",
                                                            background: "rgba(245, 158, 11, 0.08)",
                                                            border: "1px solid rgba(245, 158, 11, 0.35)",
                                                        }}>
                                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem", flexWrap: "wrap", gap: "0.3rem" }}>
                                                                <span style={{ fontSize: "0.68rem", fontWeight: "800", color: "#fbbf24", textTransform: "uppercase" }}>🏛️ Collector Directive</span>
                                                                {directiveData.orderId && (
                                                                    <span style={{ fontFamily: "monospace", fontSize: "0.65rem", color: "#fef08a", background: "rgba(245, 158, 11, 0.2)", padding: "0.1rem 0.4rem", borderRadius: "99px" }}>
                                                                        #{directiveData.orderId}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div style={{ fontSize: "0.78rem", color: "#fef3c7", fontStyle: "italic", marginBottom: "0.25rem" }}>
                                                                &ldquo;{directiveData.directiveNote}&rdquo;
                                                            </div>
                                                            <div style={{ fontSize: "0.68rem", color: "#fde68a" }}>
                                                                Authority: {directiveData.officerTitle || "District Collector"} ({directiveData.officerName || directiveData.issuedBy || "Headquarters"})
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
