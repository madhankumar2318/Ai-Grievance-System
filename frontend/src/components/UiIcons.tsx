"use client";

import React from "react";

interface UiIconProps {
    size?: number;
    color?: string;
    className?: string;
    style?: React.CSSProperties;
}

const baseProps = (size: number, color: string, className?: string, style?: React.CSSProperties) => ({
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    style: { display: "inline-block", verticalAlign: "middle", flexShrink: 0, ...style },
    "aria-hidden": true as const,
});

export function IconMail({ size = 16, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <rect width="20" height="16" x="2" y="4" rx="2" />
            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
    );
}

export function IconMapPin({ size = 16, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
        </svg>
    );
}

export function IconPaperclip({ size = 18, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
        </svg>
    );
}

export function IconCamera({ size = 16, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
            <circle cx="12" cy="13" r="3" />
        </svg>
    );
}

export function IconGlobe({ size = 15, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
            <path d="M2 12h20" />
        </svg>
    );
}

export function IconBarChart({ size = 18, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <line x1="18" x2="18" y1="20" y2="10" />
            <line x1="12" x2="12" y1="20" y2="4" />
            <line x1="6" x2="6" y1="20" y2="14" />
        </svg>
    );
}

export function IconTrendingUp({ size = 18, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
            <polyline points="16 7 22 7 22 13" />
        </svg>
    );
}

export function IconPieChart({ size = 18, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
            <path d="M22 12A10 10 0 0 0 12 2v10z" />
        </svg>
    );
}

export function IconMap({ size = 18, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
            <line x1="9" x2="9" y1="3" y2="18" />
            <line x1="15" x2="15" y1="6" y2="21" />
        </svg>
    );
}

export function IconSearch({ size = 16, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
        </svg>
    );
}

export function IconLandmark({ size = 18, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <line x1="3" x2="21" y1="22" y2="22" />
            <line x1="6" x2="6" y1="18" y2="11" />
            <line x1="10" x2="10" y1="18" y2="11" />
            <line x1="14" x2="14" y1="18" y2="11" />
            <line x1="18" x2="18" y1="18" y2="11" />
            <polygon points="12 2 20 7 4 7" />
        </svg>
    );
}

export function IconPhone({ size = 15, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
    );
}

export function IconFileText({ size = 16, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
            <path d="M14 2v4a2 2 0 0 0 2 2h4" />
            <path d="M10 9H8" />
            <path d="M16 13H8" />
            <path d="M16 17H8" />
        </svg>
    );
}

export function IconBell({ size = 17, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
    );
}

export function IconAward({ size = 16, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <circle cx="12" cy="8" r="6" />
            <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
        </svg>
    );
}

export function IconInbox({ size = 24, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
            <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        </svg>
    );
}

export function IconCalendar({ size = 14, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
            <line x1="16" x2="16" y1="2" y2="6" />
            <line x1="8" x2="8" y1="2" y2="6" />
            <line x1="3" x2="21" y1="10" y2="10" />
        </svg>
    );
}

export function IconShield({ size = 16, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
        </svg>
    );
}

export function IconUsers({ size = 16, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
    );
}

export function IconScale({ size = 18, color = "currentColor", className, style }: UiIconProps) {
    return (
        <svg {...baseProps(size, color, className, style)}>
            <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
            <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
            <path d="M7 21h10" />
            <path d="M12 3v18" />
            <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
        </svg>
    );
}
