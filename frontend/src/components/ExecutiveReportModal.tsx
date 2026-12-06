"use client";

import React, { useState, useEffect, useRef } from "react";
import ChiefPrintReport, { ChiefComplaint, TrendDay } from "./ChiefPrintReport";

interface ExecutiveReportModalProps {
    isOpen: boolean;
    onClose: () => void;
    total: number;
    pending: number;
    inProgress: number;
    resolved: number;
    critical: number;
    resolutionRate: number;
    complaints: ChiefComplaint[];
    categoryCounts: Record<string, number>;
    trendData: TrendDay[];
    priorityCounts: Record<string, number>;
}

export default function ExecutiveReportModal({
    isOpen,
    onClose,
    total,
    pending,
    inProgress,
    resolved,
    critical,
    resolutionRate,
    complaints,
    categoryCounts,
    trendData,
    priorityCounts,
}: ExecutiveReportModalProps) {
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    // Hidden refs strictly for high-resolution 1:1 direct PDF generation
    const exportPage1Ref = useRef<HTMLDivElement>(null);
    const exportPage2Ref = useRef<HTMLDivElement>(null);

    // Keyboard listener (Escape key closes viewer)
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                onClose();
            }
        };

        // Push state for safe browser "Back" navigation
        try {
            window.history.pushState({ executiveModalOpen: true }, "", window.location.href);
        } catch {
            // fallback
        }

        const handlePopState = () => {
            onClose();
        };

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("popstate", handlePopState);

        // Prevent background body scroll while modal is open
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("popstate", handlePopState);
            document.body.style.overflow = originalOverflow;
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    /* ── Direct 1-Click PDF Download (No Print Dialog) ── */
    const handleDownloadPDF = async () => {
        if (!exportPage1Ref.current || !exportPage2Ref.current) return;
        setIsExporting(true);
        setToastMessage("Generating direct PDF file... Please wait a moment.");

        try {
            const { jsPDF } = await import("jspdf");
            const html2canvas = (await import("html2canvas")).default;

            const pdf = new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4",
                compress: true,
            });

            // Capture Page 1 at 2x retina DPI
            const canvas1 = await html2canvas(exportPage1Ref.current, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: "#ffffff",
            });
            const imgData1 = canvas1.toDataURL("image/jpeg", 0.95);
            pdf.addImage(imgData1, "JPEG", 0, 0, 210, 297, undefined, "FAST");

            // Capture Page 2 at 2x retina DPI
            const canvas2 = await html2canvas(exportPage2Ref.current, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: "#ffffff",
            });
            const imgData2 = canvas2.toDataURL("image/jpeg", 0.95);
            pdf.addPage("a4", "portrait");
            pdf.addImage(imgData2, "JPEG", 0, 0, 210, 297, undefined, "FAST");

            // Direct native file download — saves straight to user's computer!
            pdf.save("Chief_Executive_Report.pdf");

            setToastMessage("✓ PDF downloaded directly to your downloads!");
            setTimeout(() => setToastMessage(null), 3500);
        } catch (err) {
            console.error("Direct PDF generation error:", err);
            setToastMessage("Opening print dialog as fallback...");
            setTimeout(() => {
                window.print();
                setToastMessage(null);
            }, 600);
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="executive-modal-backdrop no-print">
            {/* ── Hidden Off-Screen Container for 100% Crisp 1:1 PDF Rasterization ── */}
            <div
                style={{
                    position: "fixed",
                    top: "-12000px",
                    left: "-12000px",
                    width: "794px", // Exact 210mm at 96 DPI
                    pointerEvents: "none",
                    zIndex: -9999,
                    background: "#ffffff",
                }}
            >
                <div ref={exportPage1Ref} className="executive-a4-sheet" style={{ margin: 0, boxShadow: "none" }}>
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
                        renderMode="page1-only"
                    />
                </div>
                <div ref={exportPage2Ref} className="executive-a4-sheet" style={{ margin: 0, boxShadow: "none" }}>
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
                        renderMode="page2-only"
                    />
                </div>
            </div>

            {/* Mobile-only responsive styles for PDF preview modal */}
            <style>{`
                @media (max-width: 767px) {
                    .executive-modal-toolbar {
                        flex-wrap: wrap !important;
                        gap: 0.5rem !important;
                        padding: 0.65rem 0.85rem !important;
                        height: auto !important;
                    }
                    .executive-modal-viewport {
                        padding: 0.75rem 0.4rem !important;
                        overflow-x: auto !important;
                    }
                    .executive-canvas-scaler {
                        zoom: 0.62;
                    }
                }
                @media (max-width: 480px) {
                    .executive-canvas-scaler {
                        zoom: 0.44;
                    }
                }
            `}</style>

            {/* ── Top Floating Command Bar ── */}
            <header className="executive-modal-toolbar">
                {/* Left: Branding & Status */}
                <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                    <div className="modal-toolbar-emblem">🏛️</div>
                    <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            <span style={{ color: "#ffffff", fontWeight: 800, fontSize: "0.95rem", letterSpacing: "-0.01em" }}>
                                Chief Executive Report
                            </span>
                        </div>
                        <div style={{ color: "#94a3b8", fontSize: "0.72rem" }}>
                            City-wide grievance overview & analytics
                        </div>
                    </div>
                </div>

                {/* Right: Action Buttons */}
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    {/* Primary: Direct Download PDF */}
                    <button
                        onClick={handleDownloadPDF}
                        disabled={isExporting}
                        className="modal-btn-download"
                    >
                        <span>📥</span>
                        <span>{isExporting ? "Downloading PDF..." : "Download PDF"}</span>
                    </button>

                    {/* Close Button */}
                    <button
                        onClick={onClose}
                        className="modal-btn-close"
                        title="Close viewer (Esc)"
                    >
                        ✕
                    </button>
                </div>
            </header>

            {/* Toast guidance banner */}
            {toastMessage && (
                <div className="modal-toast-banner">
                    <span>✨ {toastMessage}</span>
                </div>
            )}

            {/* ── Main Viewport (Dark Canvas) ── */}
            <main className="executive-modal-viewport">
                <div className="executive-canvas-scaler">
                    {/* PAGE 1 */}
                    <div className="executive-sheet-container">
                        <div className="executive-sheet-tag">
                            <span>PAGE 1 OF 2 · EXECUTIVE OVERVIEW & CHARTS</span>
                        </div>
                        <div className="executive-a4-sheet">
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
                                renderMode="page1-only"
                            />
                        </div>
                    </div>

                    {/* PAGE 2 */}
                    <div className="executive-sheet-container">
                        <div className="executive-sheet-tag">
                            <span>PAGE 2 OF 2 · GRIEVANCE AUDIT LEDGER & SIGN-OFF</span>
                        </div>
                        <div className="executive-a4-sheet">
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
                                renderMode="page2-only"
                            />
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
