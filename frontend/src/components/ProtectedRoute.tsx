"use client";

import { useAuth, UserRole } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, ReactNode } from "react";
import Link from "next/link";

interface ProtectedRouteProps {
    children: ReactNode;
    allowedRoles?: UserRole[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
    const { isLoggedIn, isLoading, user } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (isLoading) return;

        if (!isLoggedIn) {
            router.replace("/login");
            return;
        }

        if (allowedRoles && user && !allowedRoles.includes(user.role)) {
            if (user.role === "authority") router.replace("/admin");
            else if (user.role === "chief") router.replace("/chief");
            else router.replace("/");
        }
    }, [isLoading, isLoggedIn, user, allowedRoles, router]);

    if (isLoading) {
        return (
            <div style={{ minHeight: "65vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
                <div style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "1.1rem",
                    padding: "2rem 2.75rem",
                    borderRadius: "1.25rem",
                    background: "rgba(15, 23, 42, 0.72)",
                    border: "1px solid rgba(99, 102, 241, 0.28)",
                    boxShadow: "0 16px 40px rgba(0, 0, 0, 0.35)",
                    backdropFilter: "blur(14px)",
                }}>
                    <div style={{ position: "relative", width: "54px", height: "54px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <svg
                            width="54"
                            height="54"
                            viewBox="0 0 54 54"
                            style={{ position: "absolute", inset: 0, animation: "spin 1.1s linear infinite" }}
                        >
                            <circle cx="27" cy="27" r="23" fill="none" stroke="rgba(99, 102, 241, 0.2)" strokeWidth="3.5" />
                            <path
                                d="M27 4 A23 23 0 0 1 50 27"
                                fill="none"
                                stroke="url(#authSpinnerGrad)"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                            />
                            <defs>
                                <linearGradient id="authSpinnerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="#6366f1" />
                                    <stop offset="100%" stopColor="#ec4899" />
                                </linearGradient>
                            </defs>
                        </svg>
                        <span style={{ fontSize: "1.25rem", color: "#e2e8f0" }}>⚖</span>
                    </div>
                    <div style={{ textAlign: "center" }}>
                        <div style={{ color: "#f8fafc", fontSize: "0.95rem", fontWeight: "800", letterSpacing: "-0.01em" }}>
                            Verifying Session
                        </div>
                        <div style={{ color: "var(--text-muted)", fontSize: "0.78rem", marginTop: "0.2rem" }}>
                            Securing your portal credentials...
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (!isLoggedIn) {
        return null;
    }

    if (allowedRoles && user && !allowedRoles.includes(user.role)) {
        return (
            <div style={{ minHeight: "60vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1rem", textAlign: "center", padding: "2rem" }}>
                <div style={{ fontSize: "2.5rem" }}>🛡️</div>
                <h3 style={{ fontSize: "1.25rem", fontWeight: "800" }}>Redirecting to Your Portal...</h3>
                <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", maxWidth: "400px" }}>
                    You are logged in as <strong>{user.username}</strong> ({user.role}). Taking you to your dashboard now.
                </p>
                <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
                    {user.role === "authority" && (
                        <Link href="/admin" className="btn btn-primary" style={{ textDecoration: "none", padding: "0.5rem 1.25rem", borderRadius: "0.5rem", fontSize: "0.85rem" }}>
                            Go to Authority Portal →
                        </Link>
                    )}
                    {user.role === "chief" && (
                        <Link href="/chief" className="btn btn-primary" style={{ textDecoration: "none", padding: "0.5rem 1.25rem", borderRadius: "0.5rem", fontSize: "0.85rem" }}>
                            Go to Chief Admin Portal →
                        </Link>
                    )}
                    {user.role === "user" && (
                        <Link href="/" className="btn btn-primary" style={{ textDecoration: "none", padding: "0.5rem 1.25rem", borderRadius: "0.5rem", fontSize: "0.85rem" }}>
                            Go to Citizen Portal →
                        </Link>
                    )}
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
