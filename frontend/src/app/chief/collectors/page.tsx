"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { IconLandmark, IconFileText, IconAward, IconSearch, IconBarChart, IconPhone } from "@/components/UiIcons";
import { getComplaintsServerAction, DbComplaintRecord } from "@/app/actions/complaintActions";
import {
    getAllCollectorsServerAction,
    getRetirementNoticesServerAction,
    processRetirementNoticeServerAction,
    issueChiefDirectiveServerAction,
    getChiefDirectivesServerAction,
    RetirementNotice,
    CollectorProfile,
    ChiefDirective,
} from "@/app/actions/authActions";
import { TAMIL_NADU_DISTRICTS } from "@/lib/indiaGeoData";

/* ── Regional Zones of Tamil Nadu (38 Districts) ─────────────────────────── */
const DISTRICT_REGIONS: Record<string, "Northern" | "Western" | "Central" | "Southern"> = {
    // Northern Region
    "Chennai": "Northern",
    "Chengalpattu": "Northern",
    "Kancheepuram": "Northern",
    "Tiruvallur": "Northern",
    "Vellore": "Northern",
    "Ranipet": "Northern",
    "Tirupathur": "Northern",
    "Tiruvannamalai": "Northern",
    "Viluppuram": "Northern",
    "Kallakurichi": "Northern",
    "Cuddalore": "Northern",

    // Western (Kongu) Region
    "Coimbatore": "Western",
    "Tiruppur": "Western",
    "Erode": "Western",
    "Salem": "Western",
    "Namakkal": "Western",
    "Dharmapuri": "Western",
    "Krishnagiri": "Western",
    "Nilgiris": "Western",
    "Karur": "Western",

    // Central (Cauvery Delta) Region
    "Tiruchirappalli": "Central",
    "Thanjavur": "Central",
    "Tiruvarur": "Central",
    "Nagapattinam": "Central",
    "Mayiladuthurai": "Central",
    "Pudukkottai": "Central",
    "Ariyalur": "Central",
    "Perambalur": "Central",

    // Southern (Pandya & Coastal) Region
    "Madurai": "Southern",
    "Dindigul": "Southern",
    "Theni": "Southern",
    "Virudhunagar": "Southern",
    "Sivaganga": "Southern",
    "Ramanathapuram": "Southern",
    "Thoothukudi": "Southern",
    "Tirunelveli": "Southern",
    "Tenkasi": "Southern",
    "Kanniyakumari": "Southern",
};

/* ── Official District Collectorate HQ & Phone Directory ─────────────────── */
const COLLECTORATE_DIRECTORY: Record<string, { office: string; phone: string; email: string; batch: string; standardOfficer: string }> = {
    "Ariyalur": { office: "District Collectorate, Jayankondam Road, Ariyalur - 621704", phone: "+91 4329 228200", email: "collrarl@nic.in", batch: "IAS (TN: 2017)", standardOfficer: "District Collector" },
    "Chengalpattu": { office: "District Collectorate Complex, GST Road, Chengalpattu - 603001", phone: "+91 44 2742 7444", email: "collrcpt@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
    "Chennai": { office: "District Collectorate, Rajaji Salai, Singaravelar Maaligai, Chennai - 600001", phone: "+91 44 2526 8338", email: "collrchn@nic.in", batch: "IAS (TN: 2014)", standardOfficer: "District Collector" },
    "Coimbatore": { office: "District Collectorate, State Bank Road, Coimbatore - 641018", phone: "+91 422 2301 114", email: "collrcbe@nic.in", batch: "IAS (TN: 2015)", standardOfficer: "District Collector" },
    "Cuddalore": { office: "District Collectorate, Beach Road, Cuddalore - 607001", phone: "+91 4142 220000", email: "collrcud@nic.in", batch: "IAS (TN: 2018)", standardOfficer: "District Collector" },
    "Dharmapuri": { office: "District Collectorate Complex, Dharmapuri - 636705", phone: "+91 4342 230500", email: "collrdpi@nic.in", batch: "IAS (TN: 2017)", standardOfficer: "District Collector" },
    "Dindigul": { office: "District Collectorate, Velu Nachiyar Valagam, Dindigul - 624004", phone: "+91 451 2461 199", email: "collrdgl@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
    "Erode": { office: "District Collectorate, Brough Road, Erode - 638011", phone: "+91 424 2260 001", email: "collrerd@nic.in", batch: "IAS (TN: 2015)", standardOfficer: "District Collector" },
    "Kallakurichi": { office: "District Collectorate Complex, Veeracholapuram, Kallakurichi - 606202", phone: "+91 4151 222000", email: "collrklk@nic.in", batch: "IAS (TN: 2019)", standardOfficer: "District Collector" },
    "Kancheepuram": { office: "District Collectorate, Vandavasi Road, Kancheepuram - 631501", phone: "+91 44 2723 7433", email: "collrkpm@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
    "Kanniyakumari": { office: "District Collectorate, Nagercoil, Kanniyakumari - 629001", phone: "+91 4652 279555", email: "collrkkm@nic.in", batch: "IAS (TN: 2017)", standardOfficer: "District Collector" },
    "Karur": { office: "District Collectorate Complex, Thanthonimalai, Karur - 639007", phone: "+91 4324 257500", email: "collrkar@nic.in", batch: "IAS (TN: 2018)", standardOfficer: "District Collector" },
    "Krishnagiri": { office: "District Collectorate, Bangalore Road, Krishnagiri - 635115", phone: "+91 4343 239500", email: "collrkgi@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
    "Madurai": { office: "District Collectorate, Gandhi Nagar, Madurai - 625020", phone: "+91 452 2531 110", email: "collrmdu@nic.in", batch: "IAS (TN: 2014)", standardOfficer: "District Collector" },
    "Mayiladuthurai": { office: "District Collectorate, Mannampandal, Mayiladuthurai - 609305", phone: "+91 4364 222100", email: "collrmyd@nic.in", batch: "IAS (TN: 2019)", standardOfficer: "District Collector" },
    "Nagapattinam": { office: "District Collectorate, Public Office Road, Nagapattinam - 611001", phone: "+91 4365 252500", email: "collrngp@nic.in", batch: "IAS (TN: 2017)", standardOfficer: "District Collector" },
    "Namakkal": { office: "District Collectorate Complex, Tiruchengode Road, Namakkal - 637003", phone: "+91 4286 281101", email: "collrnkl@nic.in", batch: "IAS (TN: 2018)", standardOfficer: "District Collector" },
    "Nilgiris": { office: "District Collectorate, Additional District Court Road, Udhagamandalam - 643001", phone: "+91 423 2442 344", email: "collrnlg@nic.in", batch: "IAS (TN: 2015)", standardOfficer: "District Collector" },
    "Perambalur": { office: "District Collectorate Complex, Perambalur - 621212", phone: "+91 4328 225500", email: "collrpbr@nic.in", batch: "IAS (TN: 2018)", standardOfficer: "District Collector" },
    "Pudukkottai": { office: "District Collectorate, Kalyana Ramapuram, Pudukkottai - 622005", phone: "+91 4322 222222", email: "collrpdk@nic.in", batch: "IAS (TN: 2017)", standardOfficer: "District Collector" },
    "Ramanathapuram": { office: "District Collectorate Complex, Master Plan Complex, Ramanathapuram - 623503", phone: "+91 4567 230001", email: "collrrmd@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
    "Ranipet": { office: "District Collectorate, BHEL Road, Ranipet - 632406", phone: "+91 4172 273100", email: "collrrpt@nic.in", batch: "IAS (TN: 2019)", standardOfficer: "District Collector" },
    "Salem": { office: "District Collectorate, Bretts Road, Salem - 636001", phone: "+91 427 2450 001", email: "collrslm@nic.in", batch: "IAS (TN: 2015)", standardOfficer: "District Collector" },
    "Sivaganga": { office: "District Collectorate Complex, Maruthupandiar Salai, Sivaganga - 630561", phone: "+91 4575 241455", email: "collrsvg@nic.in", batch: "IAS (TN: 2017)", standardOfficer: "District Collector" },
    "Tenkasi": { office: "District Collectorate Complex, Ayikudi Road, Tenkasi - 627811", phone: "+91 4633 280000", email: "collrtks@nic.in", batch: "IAS (TN: 2019)", standardOfficer: "District Collector" },
    "Thanjavur": { office: "District Collectorate, Court Road, Thanjavur - 613001", phone: "+91 4362 230101", email: "collrtnj@nic.in", batch: "IAS (TN: 2015)", standardOfficer: "District Collector" },
    "Theni": { office: "District Collectorate Complex, Theni - 625531", phone: "+91 4546 252000", email: "collrthi@nic.in", batch: "IAS (TN: 2018)", standardOfficer: "District Collector" },
    "Thoothukudi": { office: "District Collectorate, Korampallam, Thoothukudi - 628101", phone: "+91 461 2340 600", email: "collrtti@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
    "Tiruchirappalli": { office: "District Collectorate Complex, Cantonment, Tiruchirappalli - 620001", phone: "+91 431 2415 358", email: "collector.trichy@tn.gov.in", batch: "IAS (TN: 2018)", standardOfficer: "MADHAN KUMAR S, IAS" },
    "Tirunelveli": { office: "District Collectorate, Kokkirakulam, Tirunelveli - 627009", phone: "+91 462 2500 828", email: "collrtnv@nic.in", batch: "IAS (TN: 2015)", standardOfficer: "District Collector" },
    "Tirupathur": { office: "District Collectorate Complex, Tirupathur - 635601", phone: "+91 4179 220001", email: "collrtpr@nic.in", batch: "IAS (TN: 2019)", standardOfficer: "District Collector" },
    "Tiruppur": { office: "District Collectorate, Cotton Market Complex, Palladam Road, Tiruppur - 641604", phone: "+91 421 2971 100", email: "collrtup@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
    "Tiruvallur": { office: "District Collectorate, Master Plan Complex, Tiruvallur - 602001", phone: "+91 44 2766 1600", email: "collrtlr@nic.in", batch: "IAS (TN: 2017)", standardOfficer: "District Collector" },
    "Tiruvannamalai": { office: "District Collectorate, Vengikkal, Tiruvannamalai - 606604", phone: "+91 4175 233333", email: "collrtvm@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
    "Tiruvarur": { office: "District Collectorate Complex, Vilamal, Tiruvarur - 610004", phone: "+91 4366 226000", email: "collrtvr@nic.in", batch: "IAS (TN: 2018)", standardOfficer: "District Collector" },
    "Vellore": { office: "District Collectorate, Sathuvachari, Vellore - 632009", phone: "+91 416 2252 501", email: "collrvlr@nic.in", batch: "IAS (TN: 2015)", standardOfficer: "District Collector" },
    "Viluppuram": { office: "District Collectorate Complex, Master Plan Complex, Viluppuram - 605602", phone: "+91 4146 222450", email: "collrvpm@nic.in", batch: "IAS (TN: 2017)", standardOfficer: "District Collector" },
    "Virudhunagar": { office: "District Collectorate Complex, Kooraikundu, Virudhunagar - 626002", phone: "+91 4562 252500", email: "collrvdr@nic.in", batch: "IAS (TN: 2016)", standardOfficer: "District Collector" },
};

/* ── Avatar Gradient Palette ─────────────────────────────────────────────── */
const AVATAR_GRADIENTS = [
    "linear-gradient(135deg, #6366f1, #4338ca)",
    "linear-gradient(135deg, #ec4899, #be185d)",
    "linear-gradient(135deg, #10b981, #047857)",
    "linear-gradient(135deg, #f59e0b, #b45309)",
    "linear-gradient(135deg, #06b6d4, #0e7490)",
    "linear-gradient(135deg, #8b5cf6, #6d28d9)",
    "linear-gradient(135deg, #3b82f6, #1d4ed8)",
    "linear-gradient(135deg, #14b8a6, #0f766e)",
];

export default function ChiefCollectorsRosterPage() {
    const { user } = useAuth();

    const chiefAuth = (user?.authorityRole || "").toLowerCase();
    const isIasChiefSecretary =
        user?.role === "chief" && (
            chiefAuth === "" ||
            chiefAuth.includes("chief secretary") ||
            (chiefAuth.includes("ias") && !chiefAuth.includes("p&ar") && !chiefAuth.includes("personnel"))
        );
    const isCmoChief =
        user?.role === "chief" && (
            chiefAuth.includes("cmo") ||
            chiefAuth.includes("chief minister") ||
            chiefAuth.includes("special secretary")
        );
    const canAccessRoster = isIasChiefSecretary || isCmoChief;

    const [loading, setLoading] = useState(true);
    const [complaints, setComplaints] = useState<DbComplaintRecord[]>([]);
    const [registeredCollectors, setRegisteredCollectors] = useState<CollectorProfile[]>([]);
    const [retirementNotices, setRetirementNotices] = useState<RetirementNotice[]>([]);
    const [lastSync, setLastSync] = useState<Date | null>(null);

    // Filters & Search
    const [searchQuery, setSearchQuery] = useState("");
    const [regionFilter, setRegionFilter] = useState<"All" | "Northern" | "Western" | "Central" | "Southern">("All");
    const [performanceFilter, setPerformanceFilter] = useState<"All" | "Optimal" | "Moderate" | "Action" | "Retirement">("All");

    // Modals
    const [selectedDistrictModal, setSelectedDistrictModal] = useState<string | null>(null);
    const [expandedCaseloadId, setExpandedCaseloadId] = useState<string | null>(null);
    const [directiveDistrict, setDirectiveDistrict] = useState<string | null>(null);
    const [directiveSubject, setDirectiveSubject] = useState("");
    const [directiveMessage, setDirectiveMessage] = useState("");
    const [directivePriority, setDirectivePriority] = useState<"Normal" | "Important" | "Critical">("Important");
    const [directiveSending, setDirectiveSending] = useState(false);
    const [directiveSentMsg, setDirectiveSentMsg] = useState<string | null>(null);
    const [sentDirectives, setSentDirectives] = useState<ChiefDirective[]>([]);
    const [showSentDirectivesModal, setShowSentDirectivesModal] = useState(false);

    // Retirement Sanction State
    const [sanctioningNoticeId, setSanctioningNoticeId] = useState<string | null>(null);
    const [sanctionSuccessMsg, setSanctionSuccessMsg] = useState<string | null>(null);

    /* ── Fetch Data ───────────────────────────────────────────────────────── */
    const loadData = async () => {
        setLoading(true);
        try {
            // 1. Fetch complaints
            const compRes = await getComplaintsServerAction();
            if (compRes.success && compRes.complaints) {
                setComplaints(compRes.complaints);
            }

            // 2. Fetch registered collectors
            const collRes = await getAllCollectorsServerAction();
            if (collRes.success && collRes.collectors) {
                setRegisteredCollectors(collRes.collectors);
            }

            // 3. Fetch retirement notices
            const retRes = await getRetirementNoticesServerAction();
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

            const combinedNotices = [...(retRes.notices || [])];
            localNotices.forEach(ln => {
                if (!combinedNotices.some(c => c.id === ln.id)) combinedNotices.push(ln);
            });
            setRetirementNotices(combinedNotices);

            // 4. Fetch sent Fort St. George directives
            const dirRes = await getChiefDirectivesServerAction();
            const combinedDirs: ChiefDirective[] = [...(dirRes.directives || [])];
            if (typeof window !== "undefined") {
                try {
                    const localDirs: ChiefDirective[] = JSON.parse(localStorage.getItem("gs_chief_directives") || "[]");
                    localDirs.forEach(ld => {
                        if (ld && ld.id && !combinedDirs.some(c => c.id === ld.id)) {
                            combinedDirs.push(ld);
                        }
                    });
                } catch {}
            }
            setSentDirectives(combinedDirs);

            setLastSync(new Date());
        } catch (err) {
            console.error("Failed to load Collector roster data:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    /* ── Group Complaints by District ─────────────────────────────────────── */
    const districtStatsMap = useMemo(() => {
        const stats: Record<string, { total: number; resolved: number; inProgress: number; pending: number; critical: number; items: DbComplaintRecord[] }> = {};

        TAMIL_NADU_DISTRICTS.forEach(d => {
            stats[d] = { total: 0, resolved: 0, inProgress: 0, pending: 0, critical: 0, items: [] };
        });

        complaints.forEach(c => {
            const loc = (c.location || "").trim();
            // Match with standard district
            let matchedDistrict = TAMIL_NADU_DISTRICTS.find(d => loc.toLowerCase().includes(d.toLowerCase()));
            if (!matchedDistrict) {
                // Default fallback if unassigned
                matchedDistrict = "Tiruchirappalli";
            }
            if (stats[matchedDistrict]) {
                stats[matchedDistrict].total++;
                if (c.status === "Resolved") stats[matchedDistrict].resolved++;
                else if (c.status === "In Progress") stats[matchedDistrict].inProgress++;
                else stats[matchedDistrict].pending++;

                if (c.priority === "Critical" || c.priority === "High") {
                    stats[matchedDistrict].critical++;
                }
                stats[matchedDistrict].items.push(c);
            }
        });

        return stats;
    }, [complaints]);

    /* ── Aggregate Telemetry KPIs ─────────────────────────────────────────── */
    const telemetry = useMemo(() => {
        const totalDistricts = TAMIL_NADU_DISTRICTS.length; // 38
        const totalComplaints = complaints.length;
        const totalResolved = complaints.filter(c => c.status === "Resolved").length;
        const resolutionRate = totalComplaints > 0 ? Math.round((totalResolved / totalComplaints) * 100) : 100;
        const pendingRetirements = retirementNotices.filter(n => {
            const role = (n.authorityRole || "").toLowerCase();
            return n.status === "pending" && (role.includes("collector") || role.includes("magistrate"));
        }).length;

        return {
            totalDistricts,
            totalComplaints,
            resolutionRate,
            pendingRetirements,
        };
    }, [complaints, retirementNotices]);

    /* ── Build 38 District Collector Dossiers ─────────────────────────────── */
    const collectorCards = useMemo(() => {
        return TAMIL_NADU_DISTRICTS.map((district, idx) => {
            const dir = COLLECTORATE_DIRECTORY[district] || {
                office: `District Collectorate Complex, ${district}`,
                phone: "+91 44 2526 0000",
                email: `collr.${district.toLowerCase()}@tn.gov.in`,
                batch: "District Collector",
                standardOfficer: "District Collector",
            };

            // Find all registered collectors for this district (already sorted newest-first from DB)
            const districtMatches = registeredCollectors.filter(
                r => (r.district || "").toLowerCase() === district.toLowerCase()
            );

            const isCollectorLocallyRetired = (email?: string) => {
                if (!email || typeof window === "undefined") return false;
                return localStorage.getItem(`gs_officer_duty_${email.toLowerCase()}`) === "retired";
            };

            // Prioritize newest active/pending Collector over retired ones
            const activeRegistered = districtMatches.find(
                r => r.dutyStatus !== "retired" && !isCollectorLocallyRetired(r.email)
            );
            const retiredRegistered = districtMatches.find(
                r => r.dutyStatus === "retired" || isCollectorLocallyRetired(r.email)
            );
            const registered = activeRegistered || retiredRegistered;

            // Check pending retirement notice for this collector/district
            const pendingNotice = retirementNotices.find(n => {
                const matchDist = (n.district || "").toLowerCase() === district.toLowerCase();
                const isColl = (n.authorityRole || "").toLowerCase().includes("collector") || (n.authorityRole || "").toLowerCase().includes("magistrate");
                if (!matchDist || !isColl || n.status !== "pending") return false;
                // If a new active collector has already joined, don't attach an older retired collector's notice
                if (activeRegistered && n.officerEmail.toLowerCase() !== activeRegistered.email.toLowerCase()) return false;
                return true;
            });

            // Determine duty status for the selected collector
            let dutyStatus: "active" | "pending" | "retired" = "active";
            if (pendingNotice) {
                dutyStatus = "pending";
            } else if (registered) {
                dutyStatus = isCollectorLocallyRetired(registered.email) ? "retired" : registered.dutyStatus;
            } else if (typeof window !== "undefined") {
                const cachedDuty = localStorage.getItem(`gs_officer_duty_${dir.email}`);
                if (cachedDuty === "retired") dutyStatus = "retired";
                else if (cachedDuty === "pending") dutyStatus = "pending";
            }

            const stats = districtStatsMap[district] || { total: 0, resolved: 0, inProgress: 0, pending: 0, critical: 0, items: [] };
            const rate = stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 100;

            const region = DISTRICT_REGIONS[district] || "Central";
            const avatarGrad = AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];

            // Collector Name
            let collectorName = dir.standardOfficer;
            let isRealCollector = false;
            if (registered?.name) {
                collectorName = registered.name.toUpperCase();
                isRealCollector = true;
            } else if (district === "Tiruchirappalli") {
                collectorName = "MADHAN KUMAR S";
                isRealCollector = true;
            }

            return {
                district,
                region,
                collectorName,
                isRealCollector,
                retiredPredecessor: activeRegistered && retiredRegistered ? retiredRegistered.name : null,
                batch: "District Collector",
                serviceId: registered?.serviceId || `TN-COL-${2015 + (idx % 6)}-${String(100 + idx).padStart(3, "0")}`,
                office: registered?.officeLocation || dir.office,
                phone: registered?.phone || dir.phone,
                email: registered?.email || dir.email,
                avatarGrad,
                dutyStatus,
                pendingNotice,
                stats,
                resolutionRate: rate,
            };
        });
    }, [registeredCollectors, retirementNotices, districtStatsMap]);

    /* ── Filter Cards ─────────────────────────────────────────────────────── */
    const filteredCards = useMemo(() => {
        return collectorCards.filter(c => {
            // 1. Search Query
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchDistrict = c.district.toLowerCase().includes(q);
                const matchName = c.collectorName.toLowerCase().includes(q);
                const matchBatch = c.batch.toLowerCase().includes(q);
                const matchService = c.serviceId.toLowerCase().includes(q);
                if (!matchDistrict && !matchName && !matchBatch && !matchService) return false;
            }

            // 2. Region Filter
            if (regionFilter !== "All" && c.region !== regionFilter) {
                return false;
            }

            // 3. Performance / Dossier Filter
            if (performanceFilter === "Optimal" && c.resolutionRate < 80) return false;
            if (performanceFilter === "Moderate" && (c.resolutionRate < 50 || c.resolutionRate >= 80)) return false;
            if (performanceFilter === "Action" && c.resolutionRate >= 50) return false;
            if (performanceFilter === "Retirement" && c.dutyStatus !== "pending" && !c.pendingNotice) return false;

            return true;
        });
    }, [collectorCards, searchQuery, regionFilter, performanceFilter]);

    /* ── Handle Sanctioning Collector Retirement ──────────────────────────── */
    const handleSanctionRetirement = async (noticeId: string, decision: "approved" | "rejected") => {
        setSanctioningNoticeId(noticeId);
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

                if (targetNotice && decision === "approved") {
                    setRegisteredCollectors(prev =>
                        prev.map(c =>
                            c.email.toLowerCase() === targetNotice.officerEmail.toLowerCase()
                                ? { ...c, dutyStatus: "retired" }
                                : c
                        )
                    );
                }

                setSanctionSuccessMsg(
                    decision === "approved"
                        ? `Official Order: Retirement approved for District Collector ${targetNotice?.officerName || ""}. Awaiting new Collector posting for ${targetNotice?.district || "district"}.`
                        : `Executive Order: Retirement request declined. Collector ${targetNotice?.officerName || ""} retained in active service.`
                );

                // Update state
                setRetirementNotices(prev => prev.filter(n => n.id !== noticeId));
                setTimeout(() => setSanctionSuccessMsg(null), 7000);
            }
        } catch (err) {
            console.error("Retirement sanction error:", err);
        } finally {
            setSanctioningNoticeId(null);
        }
    };

    /* ── Handle Dispatching Chief Directive ──────────────────────────────── */
    const handleSendDirective = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!directiveDistrict || !directiveMessage.trim() || directiveSending) return;

        setDirectiveSending(true);
        try {
            const subjectText = directiveSubject.trim() || "State Administrative Directive";
            const messageText = directiveMessage.trim();

            const res = await issueChiefDirectiveServerAction({
                district: directiveDistrict,
                subject: subjectText,
                message: messageText,
                priority: directivePriority,
            });

            const directiveData = res.directive || {
                id: `CDIR-${Date.now()}`,
                district: directiveDistrict,
                subject: subjectText,
                message: messageText,
                priority: directivePriority,
                issuedByName: user?.username || "Chief Authority",
                issuedByRole: user?.authorityRole || "Chief Secretary to Government (IAS)",
                issuedAt: new Date().toISOString(),
            };

            if (typeof window !== "undefined") {
                const existing = JSON.parse(localStorage.getItem("gs_chief_directives") || "[]");
                existing.unshift(directiveData);
                localStorage.setItem("gs_chief_directives", JSON.stringify(existing));
            }
            setSentDirectives(prev => [directiveData, ...prev.filter(d => d.id !== directiveData.id)]);

            setDirectiveSentMsg(`Executive Directive successfully dispatched to the District Collector of ${directiveDistrict}.`);
            setDirectiveSubject("");
            setDirectiveMessage("");
            setTimeout(() => {
                setDirectiveSentMsg(null);
                setDirectiveDistrict(null);
            }, 2200);
        } finally {
            setDirectiveSending(false);
        }
    };

    const activeDistrictData = useMemo(() => {
        if (!selectedDistrictModal) return null;
        return collectorCards.find(c => c.district === selectedDistrictModal);
    }, [selectedDistrictModal, collectorCards]);

    if (user && !canAccessRoster) {
        return (
            <ProtectedRoute allowedRoles={["chief"]}>
                <main className="container section">
                    <div style={{
                        maxWidth: "620px",
                        margin: "4rem auto",
                        padding: "2.5rem",
                        borderRadius: "1.25rem",
                        background: "rgba(15, 23, 42, 0.85)",
                        border: "1px solid rgba(239, 68, 68, 0.35)",
                        textAlign: "center",
                        boxShadow: "0 12px 36px rgba(0, 0, 0, 0.4)",
                    }}>
                        <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🔒</div>
                        <h2 style={{ fontSize: "1.4rem", fontWeight: "900", color: "#ffffff", margin: "0 0 0.6rem" }}>
                            Access Restricted to Chief Secretary (IAS) &amp; CMO
                        </h2>
                        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", lineHeight: 1.55, margin: "0 0 1.5rem" }}>
                            The 38 District Collectors Directory is exclusively accessible to the <strong>Chief Secretary to Government (IAS)</strong> and the <strong>Chief Minister&apos;s Grievance Cell (CMO)</strong>.
                        </p>
                        <Link
                            href="/chief"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.5rem",
                                padding: "0.7rem 1.4rem",
                                borderRadius: "0.75rem",
                                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                                color: "#ffffff",
                                fontWeight: "800",
                                fontSize: "0.86rem",
                                textDecoration: "none",
                            }}
                        >
                            ← Return to Chief Command Center
                        </Link>
                    </div>
                </main>
            </ProtectedRoute>
        );
    }

    return (
        <ProtectedRoute allowedRoles={["chief"]}>
            <main className="container section">
                <div style={{ maxWidth: "1480px", margin: "0 auto", paddingBottom: "4rem" }}>

                    {/* ── Top Navigation Breadcrumb ── */}
                    <div style={{ marginBottom: "1.75rem", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
                        <Link
                            href="/chief"
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.6rem",
                                padding: "0.7rem 1.35rem",
                                borderRadius: "0.85rem",
                                background: "linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.04))",
                                border: "1px solid rgba(255, 255, 255, 0.22)",
                                color: "#f8fafc",
                                fontSize: "0.86rem",
                                fontWeight: "800",
                                textDecoration: "none",
                                transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                                boxShadow: "0 4px 16px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.2)",
                            }}
                            onMouseEnter={e => {
                                (e.currentTarget as HTMLElement).style.background = "linear-gradient(135deg, rgba(99, 102, 241, 0.3), rgba(139, 92, 246, 0.2))";
                                (e.currentTarget as HTMLElement).style.borderColor = "rgba(165, 180, 252, 0.5)";
                                (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
                                (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 24px rgba(99, 102, 241, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.3)";
                            }}
                            onMouseLeave={e => {
                                (e.currentTarget as HTMLElement).style.background = "linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.04))";
                                (e.currentTarget as HTMLElement).style.borderColor = "rgba(255, 255, 255, 0.22)";
                                (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                                (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 16px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.2)";
                            }}
                        >
                            <span style={{ fontSize: "1rem" }}>←</span>
                            <span>Return to State Command Center</span>
                        </Link>

                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                            <button
                                onClick={() => setShowSentDirectivesModal(true)}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "0.5rem",
                                    padding: "0.6rem 1.2rem",
                                    borderRadius: "0.75rem",
                                    background: "rgba(236, 72, 153, 0.14)",
                                    color: "#f9a8d4",
                                    border: "1px solid rgba(236, 72, 153, 0.35)",
                                    cursor: "pointer",
                                    fontWeight: "700",
                                    fontSize: "0.84rem",
                                    transition: "all 0.2s ease",
                                }}
                            >
                                <IconFileText size={15} color="#f9a8d4" />
                                <span>{`Sent Directives (${sentDirectives.length})`}</span>
                            </button>

                            <button
                                onClick={loadData}
                                disabled={loading}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "0.55rem",
                                    padding: "0.6rem 1.25rem",
                                    borderRadius: "0.75rem",
                                    background: "rgba(255, 255, 255, 0.06)",
                                    color: "#f8fafc",
                                    border: "1px solid rgba(255, 255, 255, 0.14)",
                                    cursor: loading ? "not-allowed" : "pointer",
                                    fontWeight: "700",
                                    fontSize: "0.84rem",
                                    transition: "all 0.2s ease",
                                }}
                            >
                                <svg
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    style={{
                                        animation: loading ? "spin 1s linear infinite" : "none",
                                        color: "#a5b4fc",
                                    }}
                                >
                                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                    <path d="M3 3v5h5" />
                                    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                                    <path d="M16 21h5v-5" />
                                </svg>
                                <span>
                                    {loading
                                        ? "Refreshing Roster..."
                                        : "Sync Roster"}
                                </span>
                            </button>
                        </div>
                    </div>

                    {/* ── Main Executive Header ── */}
                    <div style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "1.5rem",
                        padding: "1.75rem 2rem",
                        borderRadius: "1.25rem",
                        background: "linear-gradient(135deg, rgba(30, 41, 59, 0.5), rgba(15, 23, 42, 0.8))",
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                        boxShadow: "0 12px 36px rgba(0, 0, 0, 0.35)",
                        marginBottom: "2rem",
                    }}>
                        <style>{`
                            @media (max-width: 639px) {
                                .collectors-hero-row { gap: 0.75rem !important; }
                                .collectors-hero-icon { width: 44px !important; height: 44px !important; border-radius: 12px !important; }
                                .collectors-hero-pill { flex-wrap: wrap !important; border-radius: 12px !important; font-size: 0.68rem !important; padding: 0.3rem 0.65rem !important; width: 100% !important; box-sizing: border-box; }
                                .collectors-hero-title { font-size: 1.4rem !important; }
                            }
                        `}</style>
                        <div className="collectors-hero-row" style={{ display: "flex", alignItems: "flex-start", gap: "1.25rem", minWidth: 0 }}>
                            <div className="collectors-hero-icon" style={{
                                width: "62px",
                                height: "62px",
                                borderRadius: "16px",
                                background: "linear-gradient(135deg, rgba(236, 72, 153, 0.2), rgba(99, 102, 241, 0.2))",
                                border: "1px solid rgba(236, 72, 153, 0.4)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "2.2rem",
                                boxShadow: "0 8px 24px rgba(236, 72, 153, 0.25)",
                                flexShrink: 0,
                            }}>
                                <IconLandmark size={30} color="#f472b6" />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", minWidth: 0, flex: 1 }}>
                                <div className="collectors-hero-pill" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.25rem 0.85rem", borderRadius: "99px", background: "rgba(236, 72, 153, 0.12)", border: "1px solid rgba(236, 72, 153, 0.3)", color: "#f472b6", fontSize: "0.75rem", fontWeight: "800", width: "fit-content", maxWidth: "100%" }}>
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                                        <IconLandmark size={13} color="#f472b6" />
                                        Government of Tamil Nadu · Department of Personnel and Administrative Reforms (P&AR)
                                    </span>
                                    <span style={{ color: "rgba(236, 72, 153, 0.4)" }}>|</span>
                                    <span style={{ color: "#fca5a5" }}>
                                        Fort St. George, Chennai
                                    </span>
                                </div>
                                <h1 className="collectors-hero-title" style={{ fontSize: "2.1rem", fontWeight: "900", margin: 0, color: "#ffffff", lineHeight: 1.2 }}>
                                    Tamil Nadu 38 District Collectors Directory
                                </h1>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", fontSize: "0.86rem", marginTop: "0.15rem" }}>
                                    <span style={{ color: "var(--text-main)", fontWeight: "800", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                                        <IconAward size={15} color="#ec4899" />
                                        {user?.username || "Chief Secretary to Government"}
                                    </span>
                                    <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>·</span>
                                    <span style={{ color: "#ec4899", fontWeight: "700", fontSize: "0.8rem", background: "rgba(236,72,153,0.12)", border: "1px solid rgba(236,72,153,0.25)", padding: "0.15rem 0.6rem", borderRadius: "6px" }}>
                                        Apex IAS Controlling Authority
                                    </span>
                                    <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>·</span>
                                    <span style={{ color: "var(--text-muted)" }}>
                                        Direct Executive Governance across all 38 District Collectorates
                                    </span>
                                </div>
                                {lastSync && (
                                    <div style={{ color: "var(--text-faint)", fontSize: "0.75rem", display: "flex", alignItems: "center", gap: "0.45rem", marginTop: "0.2rem" }}>
                                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", display: "inline-block", boxShadow: "0 0 8px rgba(16,185,129,0.7)" }} />
                                        <span>
                                            Official Collectors Roster Synchronized · {lastSync.toLocaleTimeString("en-IN")}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ── Success Alert ── */}
                    {sanctionSuccessMsg && (
                        <div style={{
                            padding: "1rem 1.4rem",
                            borderRadius: "1rem",
                            background: "rgba(16, 185, 129, 0.15)",
                            border: "1px solid rgba(16, 185, 129, 0.4)",
                            color: "#34d399",
                            fontWeight: "800",
                            fontSize: "0.92rem",
                            marginBottom: "1.75rem",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.75rem",
                            boxShadow: "0 4px 16px rgba(16, 185, 129, 0.2)",
                        }}>
                            <span style={{ fontSize: "1.2rem" }}>📜</span>
                            <span>{sanctionSuccessMsg}</span>
                        </div>
                    )}

                    {/* ── Executive Telemetry Ribbon (4 KPIs) ── */}
                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                        gap: "1.25rem",
                        marginBottom: "2rem",
                    }}>
                        {/* KPI 1: Total Collectorates */}
                        <div style={{
                            padding: "1.35rem 1.5rem",
                            borderRadius: "1.15rem",
                            background: "linear-gradient(135deg, rgba(99, 102, 241, 0.12), rgba(99, 102, 241, 0.04))",
                            border: "1px solid rgba(99, 102, 241, 0.3)",
                            boxShadow: "0 4px 16px rgba(0, 0, 0, 0.2)",
                        }}>
                            <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.35rem" }}>
                                Monitored Collectorates
                            </div>
                            <div style={{ fontSize: "2.1rem", fontWeight: "900", color: "#818cf8", display: "flex", alignItems: "baseline", gap: "0.4rem" }}>
                                <span>{telemetry.totalDistricts}</span>
                                <span style={{ fontSize: "0.9rem", color: "var(--text-muted)", fontWeight: "600" }}>
                                    / 38 Districts
                                </span>
                            </div>
                            <div style={{ color: "var(--text-faint)", fontSize: "0.78rem", marginTop: "0.25rem" }}>
                                100% Administrative Coverage · Tamil Nadu
                            </div>
                        </div>

                        {/* KPI 2: Statewide Caseload */}
                        <div style={{
                            padding: "1.35rem 1.5rem",
                            borderRadius: "1.15rem",
                            background: "linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(245, 158, 11, 0.04))",
                            border: "1px solid rgba(245, 158, 11, 0.3)",
                            boxShadow: "0 4px 16px rgba(0, 0, 0, 0.2)",
                        }}>
                            <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.35rem" }}>
                                Statewide Live Caseload
                            </div>
                            <div style={{ fontSize: "2.1rem", fontWeight: "900", color: "#fbbf24" }}>
                                {telemetry.totalComplaints}
                            </div>
                            <div style={{ color: "var(--text-faint)", fontSize: "0.78rem", marginTop: "0.25rem" }}>
                                Active Citizen Grievances Tracked
                            </div>
                        </div>

                        {/* KPI 3: Resolution Velocity */}
                        <div style={{
                            padding: "1.35rem 1.5rem",
                            borderRadius: "1.15rem",
                            background: "linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(16, 185, 129, 0.04))",
                            border: "1px solid rgba(16, 185, 129, 0.3)",
                            boxShadow: "0 4px 16px rgba(0, 0, 0, 0.2)",
                        }}>
                            <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.35rem" }}>
                                Statewide Resolution Velocity
                            </div>
                            <div style={{ fontSize: "2.1rem", fontWeight: "900", color: "#34d399", display: "flex", alignItems: "baseline", gap: "0.35rem" }}>
                                <span>{telemetry.resolutionRate}%</span>
                                <span style={{ fontSize: "0.82rem", color: "#10b981", fontWeight: "700" }}>
                                    Verified
                                </span>
                            </div>
                            <div style={{ color: "var(--text-faint)", fontSize: "0.78rem", marginTop: "0.25rem" }}>
                                Cumulative Citizen Grievance Clearance
                            </div>
                        </div>

                        {/* KPI 4: Retirement Requests (Only visible to Chief Secretary IAS) */}
                        {isIasChiefSecretary && (
                        <div style={{
                            padding: "1.35rem 1.5rem",
                            borderRadius: "1.15rem",
                            background: telemetry.pendingRetirements > 0
                                ? "linear-gradient(135deg, rgba(236, 72, 153, 0.2), rgba(239, 68, 68, 0.1))"
                                : "linear-gradient(135deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.02))",
                            border: telemetry.pendingRetirements > 0 ? "1px solid rgba(236, 72, 153, 0.5)" : "1px solid rgba(255, 255, 255, 0.1)",
                            boxShadow: "0 4px 16px rgba(0, 0, 0, 0.2)",
                        }}>
                            <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.35rem" }}>
                                Retirement Requests
                            </div>
                            <div style={{ fontSize: "2.1rem", fontWeight: "900", color: telemetry.pendingRetirements > 0 ? "#f472b6" : "#cbd5e1", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                <span>{telemetry.pendingRetirements}</span>
                                {telemetry.pendingRetirements > 0 && (
                                    <span style={{ fontSize: "0.74rem", background: "rgba(236, 72, 153, 0.25)", color: "#f472b6", border: "1px solid rgba(236, 72, 153, 0.4)", padding: "0.2rem 0.55rem", borderRadius: "99px", fontWeight: "800" }}>
                                        ACTION REQUIRED
                                    </span>
                                )}
                            </div>
                            <div style={{ color: "var(--text-faint)", fontSize: "0.78rem", marginTop: "0.25rem" }}>
                                {telemetry.pendingRetirements > 0
                                    ? "Awaiting Chief Secretary Clearance"
                                    : "All District Collectors Currently Active"}
                            </div>
                        </div>
                        )}
                    </div>

                    {/* ── Search & Filter Toolset ── */}
                    <div style={{
                        padding: "1.25rem 1.5rem",
                        borderRadius: "1.15rem",
                        background: "rgba(15, 23, 42, 0.6)",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        boxShadow: "0 4px 16px rgba(0, 0, 0, 0.15)",
                        marginBottom: "2rem",
                        display: "flex",
                        flexDirection: "column",
                        gap: "1rem",
                    }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
                            {/* Search bar */}
                            <div style={{ flex: "1 1 320px", position: "relative" }}>
                                <input
                                    type="text"
                                    placeholder="Search district, Collector name, or service ID..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    style={{
                                        width: "100%",
                                        padding: "0.75rem 1rem 0.75rem 2.6rem",
                                        borderRadius: "0.75rem",
                                        background: "rgba(30, 41, 59, 0.7)",
                                        border: "1px solid rgba(255, 255, 255, 0.15)",
                                        color: "#f8fafc",
                                        fontSize: "0.88rem",
                                        outline: "none",
                                        boxSizing: "border-box",
                                    }}
                                />
                                <span style={{ position: "absolute", left: "0.95rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-faint)", display: "inline-flex" }}>
                                    <IconSearch size={15} />
                                </span>
                            </div>

                            {/* Performance filter tabs */}
                            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                                {(["All", "Optimal", "Moderate", "Action", ...(isIasChiefSecretary ? (["Retirement"] as const) : [])] as const).map(tab => (
                                    <button
                                        key={tab}
                                        onClick={() => setPerformanceFilter(tab)}
                                        style={{
                                            padding: "0.55rem 0.95rem",
                                            borderRadius: "0.65rem",
                                            background: performanceFilter === tab ? "rgba(99, 102, 241, 0.25)" : "rgba(255, 255, 255, 0.04)",
                                            border: performanceFilter === tab ? "1px solid rgba(99, 102, 241, 0.5)" : "1px solid rgba(255, 255, 255, 0.08)",
                                            color: performanceFilter === tab ? "#ffffff" : "var(--text-muted)",
                                            fontWeight: "700",
                                            fontSize: "0.78rem",
                                            cursor: "pointer",
                                            transition: "all 0.15s ease",
                                        }}
                                    >
                                        {tab === "All" && `All Districts (${collectorCards.length})`}
                                        {tab === "Optimal" && "Optimal (≥80%)"}
                                        {tab === "Moderate" && "Moderate (50-79%)"}
                                        {tab === "Action" && "Action Required (<50%)"}
                                        {tab === "Retirement" && `Retirement Requests (${telemetry.pendingRetirements})`}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Regional Zone Pills */}
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", paddingTop: "0.4rem", borderTop: "1px solid rgba(255, 255, 255, 0.06)" }}>
                            <span style={{ color: "var(--text-faint)", fontSize: "0.76rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.04em", marginRight: "0.4rem" }}>
                                Administrative Region:
                            </span>
                            {(["All", "Northern", "Western", "Central", "Southern"] as const).map(reg => (
                                <button
                                    key={reg}
                                    onClick={() => setRegionFilter(reg)}
                                    style={{
                                        padding: "0.35rem 0.75rem",
                                        borderRadius: "99px",
                                        background: regionFilter === reg ? "rgba(236, 72, 153, 0.22)" : "rgba(255, 255, 255, 0.03)",
                                        border: regionFilter === reg ? "1px solid rgba(236, 72, 153, 0.45)" : "1px solid rgba(255, 255, 255, 0.08)",
                                        color: regionFilter === reg ? "#f472b6" : "var(--text-muted)",
                                        fontWeight: "700",
                                        fontSize: "0.74rem",
                                        cursor: "pointer",
                                    }}
                                >
                                    {`${reg}${reg !== "All" ? " Region" : ""}`}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* ── Grid of 38 District Collectors ── */}
                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))",
                        gap: "1.5rem",
                    }}>
                        {filteredCards.map((card) => {
                            const isPendingRetirement = card.dutyStatus === "pending" || !!card.pendingNotice;
                            const isRetired = card.dutyStatus === "retired";

                            return (
                                <div
                                    key={card.district}
                                    style={{
                                        borderRadius: "1.25rem",
                                        background: isPendingRetirement
                                            ? "linear-gradient(135deg, rgba(236, 72, 153, 0.12), rgba(15, 23, 42, 0.85))"
                                            : "linear-gradient(135deg, rgba(30, 41, 59, 0.5), rgba(15, 23, 42, 0.75))",
                                        border: isPendingRetirement
                                            ? "1px solid rgba(236, 72, 153, 0.45)"
                                            : card.isRealCollector
                                            ? "1px solid rgba(99, 102, 241, 0.4)"
                                            : "1px solid rgba(255, 255, 255, 0.09)",
                                        boxShadow: isPendingRetirement
                                            ? "0 8px 30px rgba(236, 72, 153, 0.2)"
                                            : "0 8px 24px rgba(0, 0, 0, 0.2)",
                                        display: "flex",
                                        flexDirection: "column",
                                        justifyContent: "space-between",
                                        overflow: "hidden",
                                        transition: "transform 0.2s ease, box-shadow 0.2s ease",
                                    }}
                                >
                                    {/* Card Header & Profile */}
                                    <div style={{ padding: "1.5rem" }}>
                                        {/* District & Region Bar */}
                                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                                <IconLandmark size={18} color="#94a3b8" />
                                                <h3 style={{ margin: 0, fontSize: "1.25rem", fontWeight: "900", color: "#ffffff" }}>
                                                    {card.district}
                                                </h3>
                                            </div>
                                            <div style={{ display: "flex", gap: "0.35rem" }}>
                                                <span style={{
                                                    fontSize: "0.7rem",
                                                    fontWeight: "800",
                                                    padding: "0.2rem 0.55rem",
                                                    borderRadius: "6px",
                                                    background: "rgba(255, 255, 255, 0.06)",
                                                    border: "1px solid rgba(255, 255, 255, 0.12)",
                                                    color: "#94a3b8",
                                                }}>
                                                    {card.region}
                                                </span>
                                                {card.isRealCollector && (
                                                    <span style={{
                                                        fontSize: "0.7rem",
                                                        fontWeight: "800",
                                                        padding: "0.2rem 0.55rem",
                                                        borderRadius: "6px",
                                                        background: "rgba(99, 102, 241, 0.18)",
                                                        border: "1px solid rgba(99, 102, 241, 0.4)",
                                                        color: "#a5b4fc",
                                                    }}>
                                                        OFFICIAL
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Collector Identity Card */}
                                        <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem", marginBottom: "1.25rem" }}>
                                            <div style={{
                                                width: "50px",
                                                height: "50px",
                                                borderRadius: "14px",
                                                background: card.avatarGrad,
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                fontSize: "1.5rem",
                                                color: "#ffffff",
                                                fontWeight: "900",
                                                flexShrink: 0,
                                                boxShadow: "0 4px 14px rgba(0, 0, 0, 0.3)",
                                            }}>
                                                {card.collectorName.charAt(0)}
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: "1.02rem", fontWeight: "800", color: "#f8fafc", lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                    {card.collectorName}
                                                </div>
                                                <div style={{ color: "#a5b4fc", fontSize: "0.78rem", fontWeight: "700", marginTop: "0.2rem" }}>
                                                    {card.batch === card.serviceId ? "District Collector" : card.batch} · <span style={{ fontFamily: "monospace", color: "var(--text-muted)" }}>{card.serviceId}</span>
                                                </div>
                                                <div style={{ display: "flex", alignItems: "flex-start", gap: "0.35rem", color: "var(--text-muted)", fontSize: "0.76rem", marginTop: "0.3rem", lineHeight: 1.35 }}>
                                                    <svg
                                                        width="13"
                                                        height="13"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="#f43f5e"
                                                        strokeWidth="2.3"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        style={{ flexShrink: 0, marginTop: "0.15rem" }}
                                                    >
                                                        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                                                        <circle cx="12" cy="10" r="3" />
                                                    </svg>
                                                    <span style={{ minWidth: 0, wordBreak: "break-word" }}>{card.office}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Duty Status Badge */}
                                        <div style={{ marginBottom: "1.25rem" }}>
                                            {isPendingRetirement ? (
                                                <div style={{
                                                    padding: "0.45rem 0.85rem",
                                                    borderRadius: "0.65rem",
                                                    background: "rgba(245, 158, 11, 0.15)",
                                                    border: "1px solid rgba(245, 158, 11, 0.4)",
                                                    color: "#fbbf24",
                                                    fontSize: "0.78rem",
                                                    fontWeight: "800",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    gap: "0.45rem",
                                                }}>
                                                    <span>⏳</span>
                                                    <span>RETIREMENT REQUEST UNDER REVIEW</span>
                                                </div>
                                            ) : isRetired ? (
                                                <div style={{
                                                    padding: "0.45rem 0.85rem",
                                                    borderRadius: "0.65rem",
                                                    background: "rgba(245, 158, 11, 0.12)",
                                                    border: "1px solid rgba(245, 158, 11, 0.35)",
                                                    color: "#fbbf24",
                                                    fontSize: "0.78rem",
                                                    fontWeight: "800",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    gap: "0.45rem",
                                                }}>
                                                    <span>🎖️</span>
                                                    <span>RETIRED · AWAITING NEW COLLECTOR</span>
                                                </div>
                                            ) : (
                                                <div style={{
                                                    padding: "0.45rem 0.85rem",
                                                    borderRadius: "0.65rem",
                                                    background: "rgba(16, 185, 129, 0.12)",
                                                    border: "1px solid rgba(16, 185, 129, 0.3)",
                                                    color: "#34d399",
                                                    fontSize: "0.78rem",
                                                    fontWeight: "800",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "space-between",
                                                    gap: "0.45rem",
                                                }}>
                                                    <span style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                                                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 6px #10b981" }} />
                                                        <span>ACTIVE DUTY · IN SERVICE</span>
                                                    </span>
                                                    {card.retiredPredecessor && (
                                                        <span style={{ fontSize: "0.68rem", color: "#a5b4fc", fontWeight: "700" }}>
                                                            Succeeded: {card.retiredPredecessor}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Contact quick strip */}
                                        <div style={{
                                            padding: "0.65rem 0.85rem",
                                            borderRadius: "0.75rem",
                                            background: "rgba(0, 0, 0, 0.2)",
                                            border: "1px solid rgba(255, 255, 255, 0.05)",
                                            fontSize: "0.76rem",
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: "0.3rem",
                                            marginBottom: "1.25rem",
                                        }}>
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                                <span style={{ color: "var(--text-faint)" }}>Official Desk:</span>
                                                <a
                                                    href={`tel:${(card.phone || "").replace(/[^+\d]/g, "")}`}
                                                    style={{ color: "#93c5fd", fontWeight: "700", textDecoration: "none" }}
                                                    title={`Call ${card.district} Collectorate`}
                                                >
                                                    {card.phone}
                                                </a>
                                            </div>
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                                <span style={{ color: "var(--text-faint)" }}>Secretariat Email:</span>
                                                <span style={{ color: "#a5b4fc", fontWeight: "600", fontFamily: "monospace" }}>{card.email}</span>
                                            </div>
                                        </div>

                                        {/* District Live Telemetry Caseload Metrics */}
                                        <div>
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.4rem" }}>
                                                <span style={{ color: "var(--text-faint)", fontSize: "0.75rem", fontWeight: "700", textTransform: "uppercase" }}>
                                                    Caseload Clearance Rate
                                                </span>
                                                <span style={{
                                                    fontSize: "0.82rem",
                                                    fontWeight: "800",
                                                    color: card.resolutionRate >= 80 ? "#34d399" : card.resolutionRate >= 50 ? "#fbbf24" : "#f87171",
                                                }}>
                                                    {card.resolutionRate}% ({card.stats.resolved}/{card.stats.total || 0})
                                                </span>
                                            </div>
                                            {/* Progress Bar */}
                                            <div style={{ height: "6px", width: "100%", background: "rgba(255, 255, 255, 0.08)", borderRadius: "99px", overflow: "hidden", marginBottom: "0.85rem" }}>
                                                <div style={{
                                                    height: "100%",
                                                    width: `${Math.min(100, card.resolutionRate)}%`,
                                                    background: card.resolutionRate >= 80
                                                        ? "linear-gradient(90deg, #10b981, #34d399)"
                                                        : card.resolutionRate >= 50
                                                        ? "linear-gradient(90deg, #f59e0b, #fbbf24)"
                                                        : "linear-gradient(90deg, #ef4444, #f87171)",
                                                    borderRadius: "99px",
                                                    transition: "width 0.4s ease",
                                                }} />
                                            </div>

                                            {/* 3 mini stats */}
                                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem", textAlign: "center" }}>
                                                <div style={{ padding: "0.45rem", borderRadius: "0.5rem", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.05)" }}>
                                                    <div style={{ color: "var(--text-faint)", fontSize: "0.7rem" }}>Total</div>
                                                    <div style={{ color: "#ffffff", fontWeight: "800", fontSize: "0.92rem" }}>{card.stats.total}</div>
                                                </div>
                                                <div style={{ padding: "0.45rem", borderRadius: "0.5rem", background: "rgba(245, 158, 11, 0.06)", border: "1px solid rgba(245, 158, 11, 0.15)" }}>
                                                    <div style={{ color: "var(--text-faint)", fontSize: "0.7rem" }}>Pending</div>
                                                    <div style={{ color: "#fbbf24", fontWeight: "800", fontSize: "0.92rem" }}>{card.stats.pending}</div>
                                                </div>
                                                <div style={{ padding: "0.45rem", borderRadius: "0.5rem", background: "rgba(239, 68, 68, 0.06)", border: "1px solid rgba(239, 68, 68, 0.15)" }}>
                                                    <div style={{ color: "var(--text-faint)", fontSize: "0.7rem" }}>Critical</div>
                                                    <div style={{ color: "#f87171", fontWeight: "800", fontSize: "0.92rem" }}>{card.stats.critical}</div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Footers */}
                                    <div style={{
                                        padding: "1rem 1.5rem",
                                        background: "rgba(15, 23, 42, 0.6)",
                                        borderTop: "1px solid rgba(255, 255, 255, 0.06)",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "0.6rem",
                                    }}>
                                        {/* Pending Retirement Request Action Card (Only Chief Secretary IAS can approve/decline) */}
                                        {isIasChiefSecretary && isPendingRetirement && card.pendingNotice && (
                                            <div style={{
                                                padding: "0.75rem",
                                                borderRadius: "0.75rem",
                                                background: "rgba(236, 72, 153, 0.15)",
                                                border: "1px solid rgba(236, 72, 153, 0.4)",
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: "0.5rem",
                                            }}>
                                                <div style={{ fontSize: "0.76rem", color: "#f472b6", fontWeight: "800" }}>
                                                    🎖️ Chief Secretary Approval Required:
                                                </div>
                                                <div style={{ fontSize: "0.74rem", color: "#cbd5e1" }}>
                                                    Reason: "{card.pendingNotice.reason || "Official Retirement"}"
                                                </div>
                                                <div style={{ display: "flex", gap: "0.5rem" }}>
                                                    <button
                                                        onClick={() => handleSanctionRetirement(card.pendingNotice!.id, "approved")}
                                                        disabled={sanctioningNoticeId === card.pendingNotice.id}
                                                        style={{
                                                            flex: 1,
                                                            padding: "0.5rem",
                                                            borderRadius: "0.5rem",
                                                            background: "linear-gradient(135deg, #10b981, #059669)",
                                                            color: "white",
                                                            border: "none",
                                                            fontWeight: "800",
                                                            fontSize: "0.74rem",
                                                            cursor: "pointer",
                                                        }}
                                                    >
                                                        {sanctioningNoticeId === card.pendingNotice.id ? "Approving..." : "Approve Retirement"}
                                                    </button>
                                                    <button
                                                        onClick={() => handleSanctionRetirement(card.pendingNotice!.id, "rejected")}
                                                        disabled={sanctioningNoticeId === card.pendingNotice.id}
                                                        style={{
                                                            padding: "0.5rem 0.8rem",
                                                            borderRadius: "0.5rem",
                                                            background: "rgba(239, 68, 68, 0.2)",
                                                            color: "#f87171",
                                                            border: "1px solid rgba(239, 68, 68, 0.4)",
                                                            fontWeight: "700",
                                                            fontSize: "0.74rem",
                                                            cursor: "pointer",
                                                        }}
                                                    >
                                                        Decline
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Standard Actions */}
                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                                            <button
                                                onClick={() => setDirectiveDistrict(card.district)}
                                                style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    gap: "0.35rem",
                                                    padding: "0.6rem 0.75rem",
                                                    borderRadius: "0.65rem",
                                                    background: "rgba(236, 72, 153, 0.15)",
                                                    border: "1px solid rgba(236, 72, 153, 0.35)",
                                                    color: "#f472b6",
                                                    fontSize: "0.76rem",
                                                    fontWeight: "700",
                                                    cursor: "pointer",
                                                    transition: "all 0.15s ease",
                                                    whiteSpace: "nowrap",
                                                    width: "100%",
                                                }}
                                                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(236, 72, 153, 0.25)"; }}
                                                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(236, 72, 153, 0.15)"; }}
                                            >
                                                <IconFileText size={14} color="#f472b6" />
                                                <span>Directive</span>
                                            </button>

                                            <a
                                                href={`tel:${(card.phone || "").replace(/[^+\d]/g, "")}`}
                                                title={`Call ${card.district} District Collector (${card.phone})`}
                                                style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    gap: "0.3rem",
                                                    padding: "0.6rem 0.75rem",
                                                    borderRadius: "0.65rem",
                                                    background: "rgba(16, 185, 129, 0.14)",
                                                    border: "1px solid rgba(16, 185, 129, 0.35)",
                                                    color: "#34d399",
                                                    fontSize: "0.76rem",
                                                    fontWeight: "700",
                                                    textDecoration: "none",
                                                    transition: "all 0.15s ease",
                                                    whiteSpace: "nowrap",
                                                    width: "100%",
                                                }}
                                                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(16, 185, 129, 0.25)"; }}
                                                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(16, 185, 129, 0.14)"; }}
                                            >
                                                <IconPhone size={13} color="#34d399" />
                                                <span>Call</span>
                                            </a>

                                            <button
                                                onClick={() => setSelectedDistrictModal(card.district)}
                                                style={{
                                                    gridColumn: "1 / -1",
                                                    width: "100%",
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    gap: "0.35rem",
                                                    padding: "0.6rem 0.75rem",
                                                    borderRadius: "0.65rem",
                                                    background: "rgba(255, 255, 255, 0.05)",
                                                    border: "1px solid rgba(255, 255, 255, 0.12)",
                                                    color: "#ffffff",
                                                    fontSize: "0.76rem",
                                                    fontWeight: "700",
                                                    cursor: "pointer",
                                                    transition: "all 0.15s ease",
                                                    whiteSpace: "nowrap",
                                                }}
                                                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(99, 102, 241, 0.2)"; }}
                                                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(255, 255, 255, 0.05)"; }}
                                            >
                                                <IconBarChart size={14} color="#a5b4fc" />
                                                <span>{`Grievances (${card.stats.total})`}</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {filteredCards.length === 0 && (
                        <div style={{
                            padding: "3.5rem 2rem",
                            textAlign: "center",
                            background: "rgba(15, 23, 42, 0.5)",
                            borderRadius: "1.25rem",
                            border: "1px solid rgba(255, 255, 255, 0.08)",
                        }}>
                            <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🔍</div>
                            <h3 style={{ fontSize: "1.2rem", color: "#ffffff", margin: "0 0 0.5rem" }}>No District Collectorates Matched</h3>
                            <p style={{ color: "var(--text-muted)", fontSize: "0.86rem", margin: 0 }}>
                                Try broadening your search or resetting the administrative region / performance filters.
                            </p>
                        </div>
                    )}
                </div>

                {/* ── Modal 1: District Grievances Inspector Modal ── */}
                {selectedDistrictModal && activeDistrictData && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            zIndex: 9999,
                            background: "rgba(0, 0, 0, 0.75)",
                            backdropFilter: "blur(8px)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "1.5rem",
                        }}
                        onClick={() => setSelectedDistrictModal(null)}
                    >
                        <div
                            style={{
                                width: "100%",
                                maxWidth: "880px",
                                maxHeight: "88vh",
                                background: "linear-gradient(135deg, #0f172a, #1e293b)",
                                borderRadius: "1.25rem",
                                border: "1px solid rgba(255, 255, 255, 0.15)",
                                boxShadow: "0 20px 60px rgba(0, 0, 0, 0.6)",
                                display: "flex",
                                flexDirection: "column",
                                overflow: "hidden",
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div style={{
                                padding: "1.5rem 1.75rem",
                                borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                            }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0, flex: 1 }}>
                                    <div style={{
                                        width: "42px",
                                        height: "42px",
                                        minWidth: "42px",
                                        flexShrink: 0,
                                        borderRadius: "12px",
                                        background: activeDistrictData.avatarGrad,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        fontSize: "1.35rem",
                                    }}>
                                        🏛️
                                    </div>
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <h2 style={{ fontSize: "1.1rem", fontWeight: "900", color: "#ffffff", margin: 0, lineHeight: 1.25 }}>
                                            {activeDistrictData.district} District Collectorate Caseload
                                        </h2>
                                        <div style={{ color: "#a5b4fc", fontSize: "0.78rem", fontWeight: "700", marginTop: "0.15rem" }}>
                                            {activeDistrictData.collectorName} · {activeDistrictData.batch}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={() => { setSelectedDistrictModal(null); setExpandedCaseloadId(null); }}
                                    style={{
                                        flexShrink: 0,
                                        marginLeft: "0.5rem",
                                        background: "rgba(255, 255, 255, 0.08)",
                                        border: "none",
                                        color: "#cbd5e1",
                                        padding: "0.45rem 0.75rem",
                                        borderRadius: "0.5rem",
                                        cursor: "pointer",
                                        fontWeight: "800",
                                    }}
                                >
                                    ✕
                                </button>
                            </div>

                            {/* Modal Body / Complaints list */}
                            <div style={{ padding: "1.5rem 1.75rem", overflowY: "auto", flex: 1 }}>
                                {activeDistrictData.stats.items.length === 0 ? (
                                    <div style={{ padding: "3rem 1rem", textAlign: "center", color: "var(--text-muted)" }}>
                                        <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>✅</div>
                                        <div style={{ fontSize: "1.05rem", fontWeight: "700", color: "#ffffff" }}>Zero Active Grievances</div>
                                        <div style={{ fontSize: "0.84rem", marginTop: "0.25rem" }}>
                                            No complaints currently registered under {activeDistrictData.district} district.
                                        </div>
                                    </div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                                        {activeDistrictData.stats.items.map(item => {
                                            const isExpanded = expandedCaseloadId === item.id;
                                            return (
                                            <div
                                                key={item.id}
                                                onClick={() => setExpandedCaseloadId(prev => prev === item.id ? null : item.id)}
                                                style={{
                                                    padding: "1rem 1.25rem",
                                                    borderRadius: "0.85rem",
                                                    background: isExpanded ? "rgba(99, 102, 241, 0.08)" : "rgba(255, 255, 255, 0.03)",
                                                    border: isExpanded ? "1px solid rgba(99, 102, 241, 0.4)" : "1px solid rgba(255, 255, 255, 0.08)",
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    gap: "0.5rem",
                                                    cursor: "pointer",
                                                    transition: "all 0.15s ease",
                                                }}
                                            >
                                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                                                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                                        <span style={{
                                                            fontSize: "0.72rem",
                                                            fontWeight: "800",
                                                            padding: "0.2rem 0.55rem",
                                                            borderRadius: "4px",
                                                            background: item.priority === "Critical" ? "rgba(239, 68, 68, 0.2)" : "rgba(245, 158, 11, 0.2)",
                                                            color: item.priority === "Critical" ? "#f87171" : "#fbbf24",
                                                            border: item.priority === "Critical" ? "1px solid rgba(239, 68, 68, 0.4)" : "1px solid rgba(245, 158, 11, 0.4)",
                                                        }}>
                                                            {item.priority}
                                                        </span>
                                                        <span style={{
                                                            fontSize: "0.72rem",
                                                            fontWeight: "800",
                                                            padding: "0.2rem 0.55rem",
                                                            borderRadius: "4px",
                                                            background: item.status === "Resolved" ? "rgba(16, 185, 129, 0.2)" : "rgba(99, 102, 241, 0.2)",
                                                            color: item.status === "Resolved" ? "#34d399" : "#a5b4fc",
                                                            border: item.status === "Resolved" ? "1px solid rgba(16, 185, 129, 0.4)" : "1px solid rgba(99, 102, 241, 0.4)",
                                                            whiteSpace: "nowrap",
                                                        }}>
                                                            {item.status}
                                                        </span>
                                                        <span style={{ color: "var(--text-faint)", fontSize: "0.75rem" }}>
                                                            {item.category}
                                                        </span>
                                                    </div>
                                                    <span style={{ color: "var(--text-faint)", fontSize: "0.75rem", fontFamily: "monospace" }}>
                                                        {item.created_at ? new Date(item.created_at).toLocaleDateString("en-IN") : "Recent"}
                                                    </span>
                                                </div>

                                                <div style={{ fontWeight: "800", color: "#f8fafc", fontSize: "0.95rem" }}>
                                                    {item.subject}
                                                </div>
                                                {item.description && (() => {
                                                    const cleanDesc = item.description
                                                        .replace(/\[(?:EVIDENCE_PHOTO|CLAIMED_BY|ATR_REPORT|DIRECTIVE|TRANSFER|SYSTEM_AUDIT)[\s\S]*?\]/g, "")
                                                        .trim();
                                                    if (!cleanDesc) return null;
                                                    return (
                                                        <div style={{ color: "var(--text-muted)", fontSize: "0.82rem", lineHeight: 1.45, wordBreak: "break-word" }}>
                                                            {isExpanded ? cleanDesc : (cleanDesc.length > 220 ? `${cleanDesc.slice(0, 220)}...` : cleanDesc)}
                                                        </div>
                                                    );
                                                })()}
                                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.4rem", color: "var(--text-faint)", fontSize: "0.75rem" }}>
                                                    <span>📍 Location: {item.location || activeDistrictData.district}</span>
                                                    <span style={{ color: "#a5b4fc", fontWeight: "700", fontSize: "0.72rem" }}>
                                                        {isExpanded ? "▲ Hide Details" : "▼ Tap for Full Details"}
                                                    </span>
                                                </div>
                                                {isExpanded && (
                                                    <div style={{
                                                        marginTop: "0.4rem",
                                                        paddingTop: "0.65rem",
                                                        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                                                        display: "flex",
                                                        flexDirection: "column",
                                                        gap: "0.35rem",
                                                        fontSize: "0.76rem",
                                                        color: "var(--text-muted)",
                                                    }}>
                                                        <div><strong style={{ color: "#e2e8f0" }}>Grievance ID:</strong> <span style={{ fontFamily: "monospace", color: "#a5b4fc" }}>{item.id}</span></div>
                                                        {item.ai_reasoning && (
                                                            <div><strong style={{ color: "#e2e8f0" }}>AI Triage Note:</strong> {item.ai_reasoning}</div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div style={{
                                padding: "1.25rem 1.75rem",
                                borderTop: "1px solid rgba(255, 255, 255, 0.1)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "flex-end",
                                gap: "0.75rem",
                            }}>
                                <button
                                    onClick={() => setSelectedDistrictModal(null)}
                                    style={{
                                        padding: "0.6rem 1.25rem",
                                        borderRadius: "0.65rem",
                                        background: "rgba(255, 255, 255, 0.08)",
                                        color: "#cbd5e1",
                                        border: "1px solid rgba(255, 255, 255, 0.12)",
                                        fontWeight: "700",
                                        fontSize: "0.84rem",
                                        cursor: "pointer",
                                    }}
                                >
                                    Close Inspector
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Modal 2: Chief Secretary Executive Directive Modal ── */}
                {directiveDistrict && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            zIndex: 9999,
                            background: "rgba(0, 0, 0, 0.75)",
                            backdropFilter: "blur(8px)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "1.5rem",
                        }}
                        onClick={() => setDirectiveDistrict(null)}
                    >
                        <div
                            style={{
                                width: "100%",
                                maxWidth: "620px",
                                background: "linear-gradient(135deg, #0f172a, #1e293b)",
                                borderRadius: "1.25rem",
                                border: "1px solid rgba(236, 72, 153, 0.35)",
                                boxShadow: "0 20px 60px rgba(0, 0, 0, 0.6)",
                                display: "flex",
                                flexDirection: "column",
                                overflow: "hidden",
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            <form onSubmit={handleSendDirective}>
                                <div style={{
                                    padding: "1.5rem 1.75rem",
                                    borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                }}>
                                    <div>
                                        <div style={{ color: "#ec4899", fontSize: "0.75rem", fontWeight: "800", textTransform: "uppercase" }}>
                                            Secretariat Executive Dispatch
                                        </div>
                                        <h2 style={{ fontSize: "1.3rem", fontWeight: "900", color: "#ffffff", margin: "0.2rem 0 0" }}>
                                            {isCmoChief ? "Issue CMO Directive" : "Issue Chief Secretary Directive"}
                                        </h2>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDirectiveDistrict(null)}
                                        style={{
                                            background: "rgba(255, 255, 255, 0.08)",
                                            border: "none",
                                            color: "#cbd5e1",
                                            padding: "0.45rem 0.75rem",
                                            borderRadius: "0.5rem",
                                            cursor: "pointer",
                                            fontWeight: "800",
                                        }}
                                    >
                                        ✕
                                    </button>
                                </div>

                                <div style={{ padding: "1.5rem 1.75rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
                                    {directiveSentMsg && (
                                        <div style={{
                                            padding: "0.85rem 1rem",
                                            borderRadius: "0.75rem",
                                            background: "rgba(16, 185, 129, 0.15)",
                                            border: "1px solid rgba(16, 185, 129, 0.4)",
                                            color: "#34d399",
                                            fontSize: "0.86rem",
                                            fontWeight: "800",
                                        }}>
                                            ✅ {directiveSentMsg}
                                        </div>
                                    )}

                                    <div>
                                        <label style={{ display: "block", fontSize: "0.76rem", fontWeight: "700", color: "var(--text-muted)", marginBottom: "0.35rem" }}>
                                            Target District Collectorate
                                        </label>
                                        <input
                                            type="text"
                                            disabled
                                            value={`District Collector, ${directiveDistrict}`}
                                            style={{
                                                width: "100%",
                                                padding: "0.75rem 1rem",
                                                borderRadius: "0.75rem",
                                                background: "rgba(255, 255, 255, 0.05)",
                                                border: "1px solid rgba(255, 255, 255, 0.1)",
                                                color: "#cbd5e1",
                                                fontWeight: "700",
                                                boxSizing: "border-box",
                                            }}
                                        />
                                    </div>

                                    <div>
                                        <label style={{ display: "block", fontSize: "0.76rem", fontWeight: "700", color: "var(--text-muted)", marginBottom: "0.35rem" }}>
                                            Priority Level
                                        </label>
                                        <div style={{ display: "flex", gap: "0.5rem" }}>
                                            {([
                                                { value: "Normal", label: "🟢 Normal", color: "#10b981", bg: "rgba(16, 185, 129, 0.2)", border: "#10b981" },
                                                { value: "Important", label: "🟠 Important", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.22)", border: "#f59e0b" },
                                                { value: "Critical", label: "🔴 Critical", color: "#ef4444", bg: "rgba(239, 68, 68, 0.22)", border: "#ef4444" },
                                            ] as const).map(opt => (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => setDirectivePriority(opt.value)}
                                                    style={{
                                                        flex: 1,
                                                        padding: "0.55rem",
                                                        borderRadius: "0.5rem",
                                                        background: directivePriority === opt.value ? opt.bg : "rgba(255, 255, 255, 0.05)",
                                                        border: directivePriority === opt.value ? `1px solid ${opt.border}` : "1px solid rgba(255, 255, 255, 0.1)",
                                                        color: directivePriority === opt.value ? "#ffffff" : "var(--text-muted)",
                                                        fontWeight: "800",
                                                        fontSize: "0.8rem",
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label style={{ display: "block", fontSize: "0.76rem", fontWeight: "700", color: "var(--text-muted)", marginBottom: "0.35rem" }}>
                                            Directive Subject / Mandate
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            placeholder="e.g. Expedite Flood Preparedness in Low-Lying Taluks"
                                            value={directiveSubject}
                                            onChange={e => setDirectiveSubject(e.target.value)}
                                            style={{
                                                width: "100%",
                                                padding: "0.75rem 1rem",
                                                borderRadius: "0.75rem",
                                                background: "rgba(30, 41, 59, 0.7)",
                                                border: "1px solid rgba(255, 255, 255, 0.15)",
                                                color: "#ffffff",
                                                fontSize: "0.88rem",
                                                outline: "none",
                                                boxSizing: "border-box",
                                            }}
                                        />
                                    </div>

                                    <div>
                                        <label style={{ display: "block", fontSize: "0.76rem", fontWeight: "700", color: "var(--text-muted)", marginBottom: "0.35rem" }}>
                                            Executive Instructions & Timeframe
                                        </label>
                                        <textarea
                                            required
                                            rows={4}
                                            placeholder="Specify actionable requirements, assigned departmental tasks, and expected compliance deadline..."
                                            value={directiveMessage}
                                            onChange={e => setDirectiveMessage(e.target.value)}
                                            style={{
                                                width: "100%",
                                                padding: "0.75rem 1rem",
                                                borderRadius: "0.75rem",
                                                background: "rgba(30, 41, 59, 0.7)",
                                                border: "1px solid rgba(255, 255, 255, 0.15)",
                                                color: "#ffffff",
                                                fontSize: "0.88rem",
                                                outline: "none",
                                                resize: "vertical",
                                                boxSizing: "border-box",
                                            }}
                                        />
                                    </div>
                                </div>

                                <div style={{
                                    padding: "1.25rem 1.75rem",
                                    borderTop: "1px solid rgba(255, 255, 255, 0.1)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "flex-end",
                                    gap: "0.75rem",
                                }}>
                                    <button
                                        type="button"
                                        onClick={() => setDirectiveDistrict(null)}
                                        style={{
                                            padding: "0.65rem 1.25rem",
                                            borderRadius: "0.65rem",
                                            background: "rgba(255, 255, 255, 0.08)",
                                            color: "#cbd5e1",
                                            border: "1px solid rgba(255, 255, 255, 0.12)",
                                            fontWeight: "700",
                                            fontSize: "0.84rem",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={directiveSending}
                                        style={{
                                            padding: "0.65rem 1.45rem",
                                            borderRadius: "0.65rem",
                                            background: "linear-gradient(135deg, #ec4899, #be185d)",
                                            color: "#ffffff",
                                            border: "none",
                                            fontWeight: "800",
                                            fontSize: "0.84rem",
                                            cursor: directiveSending ? "not-allowed" : "pointer",
                                            opacity: directiveSending ? 0.7 : 1,
                                            boxShadow: "0 4px 14px rgba(236, 72, 153, 0.4)",
                                        }}
                                    >
                                        {directiveSending ? "Dispatching..." : "Dispatch Official Directive"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* ── Modal 3: Sent Directives Log Modal ── */}
                {showSentDirectivesModal && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            zIndex: 9999,
                            background: "rgba(0, 0, 0, 0.75)",
                            backdropFilter: "blur(8px)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "1.5rem",
                        }}
                        onClick={() => setShowSentDirectivesModal(false)}
                    >
                        <div
                            style={{
                                width: "100%",
                                maxWidth: "780px",
                                maxHeight: "86vh",
                                background: "linear-gradient(135deg, #0f172a, #1e293b)",
                                borderRadius: "1.25rem",
                                border: "1px solid rgba(236, 72, 153, 0.35)",
                                boxShadow: "0 20px 60px rgba(0, 0, 0, 0.6)",
                                display: "flex",
                                flexDirection: "column",
                                overflow: "hidden",
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            <div style={{
                                padding: "1.4rem 1.75rem",
                                borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                            }}>
                                <div>
                                    <div style={{ color: "#f472b6", fontSize: "0.74rem", fontWeight: "800", textTransform: "uppercase" }}>
                                        Fort St. George Dispatch Log
                                    </div>
                                    <h2 style={{ fontSize: "1.3rem", fontWeight: "900", color: "#ffffff", margin: "0.2rem 0 0" }}>
                                        📜 Sent Directives ({sentDirectives.length})
                                    </h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowSentDirectivesModal(false)}
                                    style={{
                                        background: "rgba(255, 255, 255, 0.08)",
                                        border: "none",
                                        color: "#cbd5e1",
                                        padding: "0.45rem 0.75rem",
                                        borderRadius: "0.5rem",
                                        cursor: "pointer",
                                        fontWeight: "800",
                                    }}
                                >
                                    ✕
                                </button>
                            </div>

                            <div style={{ padding: "1.4rem 1.75rem", overflowY: "auto", flex: 1 }}>
                                {sentDirectives.length === 0 ? (
                                    <div style={{ padding: "3rem 1rem", textAlign: "center", color: "var(--text-muted)" }}>
                                        <div style={{ fontSize: "2.2rem", marginBottom: "0.6rem" }}>📜</div>
                                        <div style={{ fontSize: "1.05rem", fontWeight: "800", color: "#ffffff", marginBottom: "0.3rem" }}>
                                            No Directives Dispatched Yet
                                        </div>
                                        <div style={{ fontSize: "0.84rem" }}>
                                            Use the &ldquo;Issue Directive&rdquo; button on any District Collector card to send an official order.
                                        </div>
                                    </div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
                                        {sentDirectives.map(dir => {
                                            const isFromCmo = (dir.issuedByRole || "").toLowerCase().includes("cmo") ||
                                                (dir.issuedByRole || "").toLowerCase().includes("chief minister") ||
                                                (dir.issuedByRole || "").toLowerCase().includes("special secretary");
                                            const priorityStyle =
                                                dir.priority === "Critical"
                                                    ? { label: "🔴 Critical", bg: "rgba(239, 68, 68, 0.2)", color: "#fca5a5", border: "rgba(239, 68, 68, 0.45)" }
                                                    : dir.priority === "Important"
                                                    ? { label: "🟠 Important", bg: "rgba(245, 158, 11, 0.2)", color: "#fcd34d", border: "rgba(245, 158, 11, 0.45)" }
                                                    : { label: "🟢 Normal", bg: "rgba(16, 185, 129, 0.18)", color: "#6ee7b7", border: "rgba(16, 185, 129, 0.4)" };

                                            return (
                                                <div
                                                    key={dir.id}
                                                    style={{
                                                        padding: "1rem 1.2rem",
                                                        borderRadius: "0.9rem",
                                                        background: "rgba(255, 255, 255, 0.03)",
                                                        border: "1px solid rgba(255, 255, 255, 0.09)",
                                                        display: "flex",
                                                        flexDirection: "column",
                                                        gap: "0.5rem",
                                                    }}
                                                >
                                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                                                            <span style={{
                                                                fontSize: "0.74rem",
                                                                fontWeight: "800",
                                                                padding: "0.22rem 0.6rem",
                                                                borderRadius: "6px",
                                                                background: "rgba(99, 102, 241, 0.2)",
                                                                color: "#c7d2fe",
                                                                border: "1px solid rgba(99, 102, 241, 0.4)",
                                                            }}>
                                                                🏛️ {dir.district}
                                                            </span>
                                                            <span style={{
                                                                fontSize: "0.72rem",
                                                                fontWeight: "800",
                                                                padding: "0.22rem 0.6rem",
                                                                borderRadius: "99px",
                                                                background: isFromCmo ? "rgba(236, 72, 153, 0.18)" : "rgba(139, 92, 246, 0.2)",
                                                                color: isFromCmo ? "#f9a8d4" : "#ddd6fe",
                                                                border: isFromCmo ? "1px solid rgba(236, 72, 153, 0.4)" : "1px solid rgba(139, 92, 246, 0.4)",
                                                            }}>
                                                                {isFromCmo ? "⭐ CMO Grievance Cell" : "🏛️ Chief Secretary (IAS)"}
                                                            </span>
                                                            <span style={{
                                                                fontSize: "0.72rem",
                                                                fontWeight: "800",
                                                                padding: "0.22rem 0.6rem",
                                                                borderRadius: "99px",
                                                                background: priorityStyle.bg,
                                                                color: priorityStyle.color,
                                                                border: `1px solid ${priorityStyle.border}`,
                                                            }}>
                                                                {priorityStyle.label}
                                                            </span>
                                                        </div>
                                                        <span style={{ fontSize: "0.73rem", color: "var(--text-faint)" }}>
                                                            {dir.issuedAt ? new Date(dir.issuedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Recent"}
                                                        </span>
                                                    </div>

                                                    <div style={{ fontWeight: "800", color: "#f8fafc", fontSize: "0.95rem" }}>
                                                        {dir.subject}
                                                    </div>
                                                    <div style={{ color: "#cbd5e1", fontSize: "0.84rem", lineHeight: 1.5 }}>
                                                        {dir.message}
                                                    </div>
                                                    <div style={{ fontSize: "0.72rem", color: "var(--text-faint)" }}>
                                                        Dispatched by: {dir.issuedByName}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div style={{
                                padding: "1.1rem 1.75rem",
                                borderTop: "1px solid rgba(255, 255, 255, 0.1)",
                                display: "flex",
                                justifyContent: "flex-end",
                            }}>
                                <button
                                    type="button"
                                    onClick={() => setShowSentDirectivesModal(false)}
                                    style={{
                                        padding: "0.6rem 1.25rem",
                                        borderRadius: "0.65rem",
                                        background: "rgba(255, 255, 255, 0.08)",
                                        color: "#cbd5e1",
                                        border: "1px solid rgba(255, 255, 255, 0.12)",
                                        fontWeight: "700",
                                        fontSize: "0.84rem",
                                        cursor: "pointer",
                                    }}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </ProtectedRoute>
    );
}
