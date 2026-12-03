"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { usePathname } from "next/navigation";

export type Language = "en" | "ta";

export const LANGUAGE_NAMES: Record<Language, string> = {
    en: "English",
    ta: "தமிழ்",
};

export type TranslationKey =
    | "nav_home" | "nav_track" | "nav_admin" | "nav_chief" | "nav_login" | "nav_logout"
    | "home_title" | "home_subtitle" | "home_form_title"
    | "form_subject" | "form_subject_placeholder"
    | "form_description" | "form_description_placeholder"
    | "form_location" | "form_location_placeholder"
    | "form_submit" | "form_submitting"
    | "form_voice_start" | "form_voice_stop" | "form_voice_listening"
    | "form_photo_analyze" | "form_photo_analyzing"
    | "track_title" | "track_subtitle" | "track_placeholder" | "track_btn"
    | "track_not_found" | "track_not_found_desc" | "track_timeline"
    | "track_progress" | "track_submit_another" | "track_priority"
    | "chat_placeholder" | "chat_title" | "chat_greeting"
    | "map_title" | "map_subtitle"
    | "feature_triage_title" | "feature_triage_desc"
    | "feature_priority_title" | "feature_priority_desc"
    | "feature_gps_title" | "feature_gps_desc"
    | "success_registered" | "success_tracking_id" | "success_category"
    | "btn_track_status" | "btn_new_complaint" | "btn_file_complaint"
    | "notif_title" | "notif_enable" | "notif_enabled"
    | "admin_title" | "admin_subtitle" | "admin_active_officers"
    | "admin_total" | "admin_pending" | "admin_in_progress" | "admin_resolved" | "admin_rejected"
    | "admin_col_id" | "admin_col_subject" | "admin_col_citizen" | "admin_col_priority"
    | "admin_col_status" | "admin_col_attachments" | "admin_col_actions"
    | "admin_resolve" | "admin_done"
    | "login_welcome" | "login_select_role" | "login_email" | "login_password"
    | "login_signing_in" | "login_sign_in_as" | "login_error_role" | "login_error_creds"
    | "login_citizen_label" | "login_citizen_desc"
    | "login_authority_label" | "login_authority_desc"
    | "login_chief_label" | "login_chief_desc"
    | "chief_title" | "chief_subtitle" | "chief_export_pdf"
    | "chief_total" | "chief_pending" | "chief_in_progress" | "chief_resolved" | "chief_critical" | "chief_resolution_rate"
    | "chief_category_breakdown" | "chief_authority_status"
    | "chief_all_grievances" | "chief_complaints_total"
    | "chief_col_id" | "chief_col_subject" | "chief_col_citizen" | "chief_col_location"
    | "chief_col_priority" | "chief_col_status" | "chief_col_date"
    | "chief_active" | "chief_busy" | "chief_available" | "chief_active_cases"
    | "status_pending" | "status_in_progress" | "status_resolved" | "status_rejected"
    | "priority_critical" | "priority_high" | "priority_medium" | "priority_low"
    | "nav_my_grievances" | "nav_my_profile" | "nav_authority_portal" | "nav_district_officers"
    | "nav_notifications" | "nav_no_notifications" | "nav_mark_all_read" | "nav_new"
    | "role_citizen" | "role_authority" | "role_chief" | "role_verified"
    | "profile_back_citizen" | "profile_back_authority" | "profile_back_chief"
    | "profile_edit_btn" | "profile_email" | "profile_location" | "profile_role"
    | "profile_account_status" | "profile_active_citizen" | "profile_assigned_office"
    | "profile_service_id" | "profile_phone" | "profile_department" | "profile_clearance"
    | "profile_clearance_val" | "profile_duty_status" | "profile_duty_status_val"
    | "profile_citizen_role" | "profile_citizen_id" | "profile_civic_body"
    | "profile_civic_tier" | "profile_civic_tier_val" | "profile_resident_title"
    | "profile_state_label" | "profile_pincode_label"
    | "tab_profile" | "tab_grievances" | "filter_all"
    | "profile_total_filed" | "profile_resolved" | "profile_pending"
    | "profile_recent_complaints" | "profile_loading_complaints" | "profile_no_complaints"
    | "profile_file_first" | "profile_track_btn" | "profile_modal_title" | "profile_fullname"
    | "profile_phone_label" | "profile_workplace_label" | "profile_email_locked"
    | "profile_dept_locked" | "profile_cancel" | "profile_save" | "profile_saving" | "profile_success"
    | "profile_change_pw" | "profile_change_pw_desc" | "profile_old_pw" | "profile_new_pw"
    | "profile_confirm_pw" | "profile_pw_mismatch" | "profile_pw_min" | "profile_pw_success" | "profile_update_pw"
    // Officers Page & Accountability Index
    | "officers_return_portal" | "officers_roster_title"
    | "officers_main_heading" | "officers_collectorate_badge"
    | "officers_supervised_by" | "officers_live_sync"
    | "officers_stat_total" | "officers_stat_total_sub"
    | "officers_stat_free" | "officers_stat_free_sub"
    | "officers_stat_active" | "officers_stat_active_sub"
    | "officers_stat_busy" | "officers_stat_busy_sub"
    | "officers_filter_duty" | "officers_filter_all"
    | "officers_filter_free" | "officers_filter_active" | "officers_filter_busy"
    | "officers_filter_dept" | "officers_filter_dept_all"
    | "officers_search_placeholder"
    | "officers_badge_registered" | "officers_badge_free" | "officers_badge_in_action" | "officers_badge_busy"
    | "officers_workload_title" | "officers_workload_free" | "officers_workload_active_singular" | "officers_workload_active_plural"
    | "officers_ready_desc"
    | "officers_active_cases_title" | "officers_resolved_count" | "officers_more_cases"
    | "officers_btn_inspect" | "officers_btn_call" | "officers_btn_transfer" | "officers_btn_call_officer"
    // Transfer Modal
    | "transfer_modal_title" | "transfer_modal_gov_mandate"
    | "transfer_designated_officer" | "transfer_current_post"
    | "transfer_dest_district" | "transfer_dest_dept"
    | "transfer_handover_protocol" | "transfer_zero_abandoned_title" | "transfer_zero_abandoned_desc"
    | "transfer_go_number" | "transfer_go_placeholder"
    | "transfer_reason_label" | "transfer_submit_btn" | "transfer_cancel_btn"
    // Accountability Index
    | "accountability_title" | "accountability_command_badge" | "accountability_subtitle"
    | "accountability_clearance" | "accountability_all_depts" | "accountability_reset_depts"
    | "accountability_active_filter" | "accountability_pending" | "accountability_resolved"
    | "status_on_track" | "status_directive_active" | "status_critical_risk" | "status_action_needed" | "status_cleared"
    // Admin filter bar
    | "admin_filter_status" | "admin_filter_collector" | "admin_filter_all_priorities"
    | "admin_search_in" | "admin_click_row_hint" | "admin_showing_count"
    | "admin_btn_view_details" | "admin_btn_inspect_review" | "admin_btn_close_details";

type Translations = Record<TranslationKey, string>;

const translations: Record<Language, Translations> = {
    en: {
        nav_home: "File Complaint",
        nav_track: "Track",
        nav_admin: "Admin",
        nav_chief: "Chief",
        nav_login: "Login",
        nav_logout: "Logout",
        home_title: "Voice Your Concerns, Empowered by AI",
        home_subtitle: "Our AI-driven system ensures your complaints are heard, categorized, and prioritized with precision.",
        home_form_title: "File a Grievance",
        form_subject: "Subject",
        form_subject_placeholder: "What is this regarding?",
        form_description: "Detailed Description",
        form_description_placeholder: "Explain the issue in detail...",
        form_location: "📍 Location & Photo Evidence",
        form_location_placeholder: "City, District, or Landmark",
        form_submit: "Submit Grievance",
        form_submitting: "Processing with AI…",
        form_voice_start: "🎙️ Voice Input",
        form_voice_stop: "⏹️ Stop Recording",
        form_voice_listening: "🔴 Listening...",
        form_photo_analyze: "🔍 AI Analyze Photo",
        form_photo_analyzing: "⏳ Analyzing...",
        track_title: "Track Your Grievance",
        track_subtitle: "Enter your Tracking ID to view the real-time status and progress of your complaint.",
        track_placeholder: "e.g. GRV-49033",
        track_btn: "Track →",
        track_not_found: "Complaint Not Found",
        track_timeline: "📅 Complaint Timeline",
        chat_placeholder: "Ask anything about filing a complaint...",
        chat_title: "Smart Civic Guide",
        chat_greeting: "👋 **Welcome to the Civic Support Desk!**\nI'm here to help you navigate the portal. You can ask me:\n• How to file a complaint using voice or photos\n• How to track your complaint with your ID\n• Resolution deadlines & emergency helplines\n\n💬 *Type your question below to get started!*",
        map_title: "🗺️ Live Complaint Map",
        map_subtitle: "View all active complaints across the city in real time.",
        feature_triage_title: "Instant Triage",
        feature_triage_desc: "AI analyzes your text to identify the right department and urgency level automatically.",
        feature_priority_title: "Fair Prioritization",
        feature_priority_desc: "Critical issues like health and safety are flagged instantly for immediate action.",
        feature_gps_title: "GPS Photo Evidence",
        feature_gps_desc: "Capture photos stamped with GPS coordinates and timestamp — undeniable evidence.",
        success_registered: "Complaint Registered",
        success_tracking_id: "Tracking ID:",
        success_category: "Category:",
        btn_track_status: "🔍 Track Status",
        btn_new_complaint: "+ New Complaint",
        btn_file_complaint: "File a New Complaint",
        notif_title: "Status Update",
        notif_enable: "🔔 Enable Notifications",
        notif_enabled: "🔔 Notifications On",
        track_not_found_desc: "No complaint found for this ID. Please double-check your Tracking ID.",
        track_progress: "Resolution Progress",
        track_submit_another: "Submit Another Complaint",
        track_priority: "Priority",
        admin_title: "Admin Command Center",
        admin_subtitle: "Overseeing AI-Triaged Grievances & Resolution Workflows",
        admin_active_officers: "🟢 4 Active Officers",
        admin_total: "Total",
        admin_pending: "Pending",
        admin_in_progress: "In Progress",
        admin_resolved: "Resolved",
        admin_rejected: "Rejected",
        admin_col_id: "ID",
        admin_col_subject: "Subject & Category",
        admin_col_citizen: "Citizen",
        admin_col_priority: "Priority",
        admin_col_status: "Status",
        admin_col_attachments: "Attachments",
        admin_col_actions: "Actions",
        admin_resolve: "✓ Resolve",
        admin_done: "✓ Done",
        login_welcome: "Welcome to",
        login_select_role: "Select your role to continue",
        login_email: "Email",
        login_password: "Password",
        login_signing_in: "Signing in...",
        login_sign_in_as: "Sign in as",
        login_error_role: "Please select a role first.",
        login_error_creds: "Invalid credentials. Check the hint below each role card.",
        login_citizen_label: "Citizen User",
        login_citizen_desc: "File & track your grievances",
        login_authority_label: "Authority Officer",
        login_authority_desc: "Manage & resolve complaints",
        login_chief_label: "Chief Admin",
        login_chief_desc: "System-wide oversight & analytics",
        chief_title: "Chief Command Center",
        chief_subtitle: "System-wide analytics, grievance oversight, and authority management",
        chief_export_pdf: "📄 Export PDF Report",
        chief_total: "Total Grievances",
        chief_pending: "Pending",
        chief_in_progress: "In Progress",
        chief_resolved: "Resolved",
        chief_critical: "Critical",
        chief_resolution_rate: "Resolution Rate",
        chief_category_breakdown: "📊 Category Breakdown",
        chief_authority_status: "🏗️ Authority Status",
        chief_all_grievances: "🗂️ All System Grievances",
        chief_complaints_total: "complaints total",
        chief_col_id: "ID",
        chief_col_subject: "Subject & Category",
        chief_col_citizen: "Citizen",
        chief_col_location: "Location",
        chief_col_priority: "Priority",
        chief_col_status: "Status",
        chief_col_date: "Date",
        chief_active: "Active",
        chief_busy: "Busy",
        chief_available: "Available",
        chief_active_cases: "active",
        status_pending: "Pending",
        status_in_progress: "In Progress",
        status_resolved: "Resolved",
        status_rejected: "Rejected",
        priority_critical: "Critical",
        priority_high: "High",
        priority_medium: "Medium",
        priority_low: "Low",
        nav_my_grievances: "My Grievances",
        nav_my_profile: "My Profile",
        nav_authority_portal: "Authority Portal",
        nav_district_officers: "District Officers",
        nav_notifications: "Notifications",
        nav_no_notifications: "No new notifications",
        nav_mark_all_read: "Mark all read",
        nav_new: "New",
        role_citizen: "Citizen",
        role_authority: "Authority",
        role_chief: "Chief",
        role_verified: "Verified Officer",
        profile_back_citizen: "← Back to Citizen Portal",
        profile_back_authority: "← Back to Authority Portal",
        profile_back_chief: "← Back to Chief Command Center",
        profile_edit_btn: "Edit Profile Details",
        profile_email: "EMAIL",
        profile_location: "LOCATION / DISTRICT",
        profile_role: "OFFICIAL ROLE / DESIGNATION",
        profile_account_status: "ACCOUNT STATUS",
        profile_active_citizen: "Active Citizen",
        profile_assigned_office: "ASSIGNED OFFICE / WORKING PLACE",
        profile_service_id: "GOVERNMENT SERVICE / EMPLOYEE ID",
        profile_phone: "OFFICIAL CONTACT PHONE",
        profile_department: "DEPARTMENT",
        profile_clearance: "PORTAL CLEARANCE",
        profile_clearance_val: "Level 2 Redressal Officer",
        profile_duty_status: "🟢 OFFICER DUTY STATUS",
        profile_duty_status_val: "Active on Field Duty ✅",
        profile_citizen_role: "Citizen (General Public)",
        profile_citizen_id: "CITIZEN PORTAL ID",
        profile_civic_body: "LOCAL CIVIC BODY / TALUK",
        profile_civic_tier: "CIVIC VERIFICATION TIER",
        profile_civic_tier_val: "Tier 1 Verified Resident ✅",
        profile_resident_title: "Verified Resident · Civic Portal",
        profile_state_label: "STATE",
        profile_pincode_label: "PINCODE",
        tab_profile: "Profile Details",
        tab_grievances: "My Grievances",
        filter_all: "All",
        profile_total_filed: "Total Filed",
        profile_resolved: "Resolved",
        profile_pending: "Pending",
        profile_recent_complaints: "Recent Complaints",
        profile_loading_complaints: "Loading your grievances...",
        profile_no_complaints: "No complaints filed yet.",
        profile_file_first: "File your first complaint →",
        profile_track_btn: "Track →",
        profile_modal_title: "Edit Profile Information",
        profile_fullname: "Full Official Name",
        profile_phone_label: "Contact Phone Number",
        profile_workplace_label: "Official Office / Posting Location",
        profile_email_locked: "Registered Email Address (Locked)",
        profile_dept_locked: "Official Department Jurisdiction (Locked)",
        profile_cancel: "Cancel",
        profile_save: "Save Changes",
        profile_saving: "Saving...",
        profile_success: "Profile Updated Successfully!",
        profile_change_pw: "Change Password",
        profile_change_pw_desc: "Verify your current password to set a new secure password.",
        profile_old_pw: "Current Password",
        profile_new_pw: "New Password",
        profile_confirm_pw: "Confirm New Password",
        profile_pw_mismatch: "New passwords do not match.",
        profile_pw_min: "Password must be at least 8 characters long.",
        profile_pw_success: "Password updated successfully in database!",
        profile_update_pw: "Update Password",
        // Officers Page & Accountability Index
        officers_return_portal: "Return to Complaints Portal",
        officers_roster_title: "District Officers Roster",
        officers_main_heading: "District Field Officers & Workload Command",
        officers_collectorate_badge: "District Collectorate",
        officers_supervised_by: "Supervised by",
        officers_live_sync: "Live Supabase Sync Active",
        officers_stat_total: "Total Field Officers",
        officers_stat_total_sub: "Covering all vital sectors in",
        officers_stat_free: "Free & Available",
        officers_stat_free_sub: "0 active cases · Ready for urgent dispatch",
        officers_stat_active: "Active On Duty",
        officers_stat_active_sub: "Resolving 1–2 field grievances",
        officers_stat_busy: "High Workload",
        officers_stat_busy_sub: "3+ complaints pending resolution",
        officers_filter_duty: "Duty Status:",
        officers_filter_all: "All Officers",
        officers_filter_free: "Free",
        officers_filter_active: "Active",
        officers_filter_busy: "Busy",
        officers_filter_dept: "Department:",
        officers_filter_dept_all: "All Departments",
        officers_search_placeholder: "Search by name, role, email...",
        officers_badge_registered: "Registered",
        officers_badge_free: "Free",
        officers_badge_in_action: "In Action",
        officers_badge_busy: "Busy",
        officers_workload_title: "Live Active Workload:",
        officers_workload_free: "0 pending (Free to assign)",
        officers_workload_active_singular: "active complaint",
        officers_workload_active_plural: "active complaints",
        officers_ready_desc: "Ready for new assignments. No unresolved complaints pending in this sector.",
        officers_active_cases_title: "Active Case List:",
        officers_resolved_count: "resolved",
        officers_more_cases: "more active cases...",
        officers_btn_inspect: "Inspect Grievances",
        officers_btn_call: "Call",
        officers_btn_transfer: "Transfer",
        officers_btn_call_officer: "Call Officer",
        // Transfer Modal
        transfer_modal_title: "Sanction Official Service Transfer",
        transfer_modal_gov_mandate: "GOVERNMENT OF TAMIL NADU · PUBLIC SERVICE MANDATE",
        transfer_designated_officer: "Designated Officer:",
        transfer_current_post: "Current Post & Department:",
        transfer_dest_district: "Select Destination District:",
        transfer_dest_dept: "Select Transfer Department:",
        transfer_handover_protocol: "Handover / Active Grievance Protocol:",
        transfer_zero_abandoned_title: "Zero Abandoned Cases Policy Active",
        transfer_zero_abandoned_desc: "All currently assigned pending/active grievances will be automatically relieved back to the district grievance pool.",
        transfer_go_number: "Government Order (G.O.) Reference Number:",
        transfer_go_placeholder: "e.g. TN-GO-REV-2026-",
        transfer_reason_label: "Official Transfer Reason & Service Justification:",
        transfer_submit_btn: "Sanction & Issue Transfer Order",
        transfer_cancel_btn: "Cancel & Dismiss",
        // Accountability Index
        accountability_title: "District Department Accountability Index",
        accountability_command_badge: "District Magistrate Command",
        accountability_subtitle: "Live resolution velocity & executive compliance tracking across all 5 municipal wings. Click any row to filter complaints.",
        accountability_clearance: "District Clearance:",
        accountability_all_depts: "✓ All (5 Departments)",
        accountability_reset_depts: "Reset to All Departments",
        accountability_active_filter: "● Active Filter",
        accountability_pending: "pending",
        accountability_resolved: "resolved",
        status_on_track: "🟢 On Track",
        status_directive_active: "🏛️ Directive Active",
        status_critical_risk: "🚨 Critical Risk",
        status_action_needed: "🔴 Action Needed",
        status_cleared: "✓ 100% Cleared",
        // Admin filter bar
        admin_filter_status: "Status:",
        admin_filter_collector: "Collector:",
        admin_filter_all_priorities: "All Priorities",
        admin_search_in: "Search in",
        admin_click_row_hint: "Click any row to view full complaint details",
        admin_showing_count: "grievances in",
        admin_btn_view_details: "View Details",
        admin_btn_inspect_review: "Inspect & Review",
        admin_btn_close_details: "Close Details",
    },
    ta: {
        nav_home: "புகார் பதிவு",
        nav_track: "கண்காணி",
        nav_admin: "நிர்வாகி",
        nav_chief: "தலைமை",
        nav_login: "உள்நுழை",
        nav_logout: "வெளியேறு",
        home_title: "உங்கள் குரலை எழுப்புங்கள், AI ஆற்றலுடன்",
        home_subtitle: "எங்கள் AI அமைப்பு உங்கள் புகார்களை கேட்டு, வகைப்படுத்தி, முன்னுரிமை அளிக்கிறது.",
        home_form_title: "புகார் தாக்கல் செய்யுங்கள்",
        form_subject: "தலைப்பு",
        form_subject_placeholder: "இது எதைப் பற்றியது?",
        form_description: "விரிவான விவரம்",
        form_description_placeholder: "பிரச்சினையை விரிவாக விளக்குங்கள்...",
        form_location: "📍 இடம் மற்றும் புகைப்பட சான்று",
        form_location_placeholder: "நகரம், மாவட்டம் அல்லது இடம்",
        form_submit: "புகாரை சமர்ப்பிக்க",
        form_submitting: "AI செயல்படுகிறது…",
        form_voice_start: "🎙️ குரல் உள்ளீடு",
        form_voice_stop: "⏹️ பதிவை நிறுத்து",
        form_voice_listening: "🔴 கேட்கிறது...",
        form_photo_analyze: "🔍 AI புகைப்பட பகுப்பாய்வு",
        form_photo_analyzing: "⏳ பகுப்பாய்வு செய்கிறது...",
        track_title: "உங்கள் புகாரை கண்காணிக்கவும்",
        track_subtitle: "உங்கள் புகாரின் நிலையை பார்க்க கண்காணிப்பு ID ஐ உள்ளிடுங்கள்.",
        track_placeholder: "எ.கா. GRV-49033",
        track_btn: "கண்காணி →",
        track_not_found: "புகார் கிடைக்கவில்லை",
        track_timeline: "📅 புகார் காலவரிசை",
        chat_placeholder: "புகார் பதிவு பற்றி எதையும் கேளுங்கள்...",
        chat_title: "ஸ்மார்ட் குடிமக்கள் வழிகாட்டி",
        chat_greeting: "👋 **குடிமக்கள் உதவி மையத்திற்கு வரவேற்கிறோம்!**\nஇந்த இணையதளத்தைப் பயன்படுத்த உங்களுக்கு வழிகாட்ட நான் இங்கே உள்ளேன். நீங்கள் கேட்கலாம்:\n• குரல் அல்லது புகைப்படத்தைப் பயன்படுத்தி புகார் செய்வது எப்படி\n• உங்கள் ஐடி மூலம் புகாரைக் கண்காணிப்பது எப்படி\n• தீர்வு காலக்கெடு & அவசர உதவி எண்கள்\n\n💬 *தொடங்க கீழே உங்கள் கேள்வியை தட்டச்சு செய்யவும்!*",
        map_title: "🗺️ நேரடி புகார் வரைபடம்",
        map_subtitle: "நகரம் முழுவதும் உள்ள சுறுசுறுப்பான புகார்களை நேரடியாக பார்க்கவும்.",
        feature_triage_title: "உடனடி வகைப்பாடு",
        feature_triage_desc: "AI உங்கள் உரையை பகுப்பாய்வு செய்து சரியான துறை மற்றும் அவசரநிலையை தீர்மானிக்கிறது.",
        feature_priority_title: "நியாயமான முன்னுரிமை",
        feature_priority_desc: "சுகாதாரம் மற்றும் பாதுகாப்பு போன்ற முக்கியமான சிக்கல்கள் உடனடியாக கொடியிடப்படும்.",
        feature_gps_title: "GPS புகைப்பட சான்று",
        feature_gps_desc: "GPS ஆயத்தொகுப்புகள் மற்றும் நேரமுத்திரையுடன் புகைப்படங்களை பதிவுசெய்யுங்கள்.",
        success_registered: "புகார் பதிவு செய்யப்பட்டது",
        success_tracking_id: "கண்காணிப்பு ID:",
        success_category: "வகை:",
        btn_track_status: "🔍 நிலையை கண்காணி",
        btn_new_complaint: "+ புதிய புகார்",
        btn_file_complaint: "புதிய புகார் பதிவு",
        notif_title: "நிலை புதுப்பிப்பு",
        notif_enable: "🔔 அறிவிப்புகளை இயக்கு",
        notif_enabled: "🔔 அறிவிப்புகள் இயக்கப்பட்டுள்ளன",
        track_not_found_desc: "இந்த ID இல் புகார் எதுவும் காணவில்லை. கண்காணிப்பு IDஐ மீண்டும் சரிபார்க்கவும்.",
        track_progress: "தீர்வு முன்னேற்றம்",
        track_submit_another: "மற்றொரு புகாரை சமர்ப்பிக்கவும்",
        track_priority: "முன்னுரிமை",
        admin_title: "நிர்வாக கட்டளை மையம்",
        admin_subtitle: "AI வகைப்படுத்தல் மற்றும் தீர்வு பணிப்பாய்வுகளை மேற்பார்வை",
        admin_active_officers: "🟢 4 செயலில் உள்ள அதிகாரிகள்",
        admin_total: "மொத்தம்",
        admin_pending: "நிலுவையில்",
        admin_in_progress: "நடைபெறுகிறது",
        admin_resolved: "தீர்க்கப்பட்டது",
        admin_rejected: "நிராகரிக்கப்பட்டது",
        admin_col_id: "ஐடி",
        admin_col_subject: "தலைப்பு & வகை",
        admin_col_citizen: "குடிமகன்",
        admin_col_priority: "முன்னுரிமை",
        admin_col_status: "நிலை",
        admin_col_attachments: "இணைப்புகள்",
        admin_col_actions: "செயல்கள்",
        admin_resolve: "✓ தீர்க்க",
        admin_done: "✓ முடிந்தது",
        login_welcome: "வரவேற்கிறோம்",
        login_select_role: "தொடர உங்கள் பங்கை தேர்ந்தெடுங்கள்",
        login_email: "மின்னஞ்சல்",
        login_password: "கடவுச்சொல்",
        login_signing_in: "உள்நுழைகிறது...",
        login_sign_in_as: "உள்நுழை",
        login_error_role: "முதலில் ஒரு பங்கை தேர்ந்தெடுக்கவும்.",
        login_error_creds: "தவறான நற்சான்றிதழ்கள். குறிப்பை சரிபார்க்கவும்.",
        login_citizen_label: "குடிமக்கள் பயனர்",
        login_citizen_desc: "புகார்களை பதிவு செய்து கண்காணிக்கவும்",
        login_authority_label: "அதிகாரி அலுவலர்",
        login_authority_desc: "புகார்களை நிர்வகிக்கவும் மற்றும் தீர்க்கவும்",
        login_chief_label: "தலைமை நிர்வாகி",
        login_chief_desc: "அமைப்பு அளவிலான கண்காணிப்பு & பகுப்பாய்வு",
        chief_title: "தலைமை கட்டளை மையம்",
        chief_subtitle: "அமைப்பு அளவிலான பகுப்பாய்வு, புகார் மேற்பார்வை மற்றும் அதிகார நிர்வகம்",
        chief_export_pdf: "📄 PDF முதல் ஏற்றுமதி செய்",
        chief_total: "மொத்த புகார்கள்",
        chief_pending: "நிலுவையில்",
        chief_in_progress: "நடைபெறுகிறது",
        chief_resolved: "தீர்க்கப்பட்டது",
        chief_critical: "குரிப்பிட்டம்",
        chief_resolution_rate: "தீர்வு விகிதம்",
        chief_category_breakdown: "📊 வகை பகுப்பு",
        chief_authority_status: "🏗️ அதிகார நிலை",
        chief_all_grievances: "🗂️ அனைத்து புகார்கள்",
        chief_complaints_total: "மொத்த புகார்கள்",
        chief_col_id: "ஐடி",
        chief_col_subject: "தலைப்பு & வகை",
        chief_col_citizen: "குடிமகன்",
        chief_col_location: "இடம்",
        chief_col_priority: "முன்னுரிமை",
        chief_col_status: "நிலை",
        chief_col_date: "தேதி",
        chief_active: "செயலில்",
        chief_busy: "முடிப்பு",
        chief_available: "கிடைக்கிறது",
        chief_active_cases: "செயலில்",
        status_pending: "நிலுவையில்",
        status_in_progress: "நடைபெறுகிறது",
        status_resolved: "தீர்க்கப்பட்டது",
        status_rejected: "நிராகரிக்கப்பட்டது",
        priority_critical: "அவசரம்",
        priority_high: "உயர்வு",
        priority_medium: "மத்திமம்",
        priority_low: "தாழ்வு",
        nav_my_grievances: "எனது புகார்கள்",
        nav_my_profile: "எனது விவரக்குறிப்பு",
        nav_authority_portal: "துறை அதிகாரி போர்ட்டல்",
        nav_district_officers: "மாவட்ட அதிகாரிகள்",
        nav_notifications: "அறிவிப்புகள்",
        nav_no_notifications: "புதிய அறிவிப்புகள் இல்லை",
        nav_mark_all_read: "அனைத்தையும் படித்ததாகக் குறி",
        nav_new: "புதியது",
        role_citizen: "குடிமகன்",
        role_authority: "துறை அதிகாரி",
        role_chief: "தலைமை அதிகாரி",
        role_verified: "சரிபார்க்கப்பட்ட அதிகாரி",
        profile_back_citizen: "← குடிமக்கள் போர்ட்டலுக்குத் திரும்பு",
        profile_back_authority: "← துறை அதிகாரி போர்ட்டலுக்குத் திரும்பு",
        profile_back_chief: "← தலைமை கட்டளை மையத்திற்குத் திரும்பு",
        profile_edit_btn: "சுயவிவர விவரங்களைத் திருத்து",
        profile_email: "மின்னஞ்சல்",
        profile_location: "இடம் / மாவட்டம்",
        profile_role: "பணிப் பொறுப்பு / பதவி",
        profile_account_status: "கணக்கு நிலை",
        profile_active_citizen: "செயலில் உள்ள குடிமகன்",
        profile_assigned_office: "ஒதுக்கப்பட்ட அலுவலகம் / பணியிடம்",
        profile_service_id: "அரசு சேவை / பணியாளர் அடையாள எண்",
        profile_phone: "அதிகாரப்பூர்வ தொலைபேசி எண்",
        profile_department: "துறை",
        profile_clearance: "போர்ட்டல் அனுமதி",
        profile_clearance_val: "நிலை 2 குறைதீர்க்கும் அதிகாரி",
        profile_duty_status: "🟢 அதிகாரி பணி நிலை",
        profile_duty_status_val: "களப்பணியில் உள்ளார் ✅",
        profile_citizen_role: "குடிமகன் (பொது மக்கள்)",
        profile_citizen_id: "குடிமக்கள் போர்டல் எண்",
        profile_civic_body: "உள்ளாட்சி அமைப்பு / வட்டம்",
        profile_civic_tier: "சரிபார்ப்பு நிலை",
        profile_civic_tier_val: "நிலை 1 சரிபார்க்கப்பட்ட குடியிருப்புவாசி ✅",
        profile_resident_title: "சரிபார்க்கப்பட்ட குடியிருப்புவாசி",
        profile_state_label: "மாநிலம்",
        profile_pincode_label: "அஞ்சல் குறியீடு",
        tab_profile: "சுயவிவர விவரங்கள்",
        tab_grievances: "என் புகார்கள்",
        filter_all: "அனைத்தும்",
        profile_total_filed: "மொத்தம் பதிவு செய்தவை",
        profile_resolved: "தீர்க்கப்பட்டது",
        profile_pending: "நிலுவையில்",
        profile_recent_complaints: "சமீபத்திய புகார்கள்",
        profile_loading_complaints: "உங்கள் புகார்கள் ஏற்றப்படுகின்றன...",
        profile_no_complaints: "இதுவரை புகார்கள் எதுவும் பதிவு செய்யப்படவில்லை.",
        profile_file_first: "உங்கள் முதல் புகாரைப் பதிவு செய்யுங்கள் →",
        profile_track_btn: "கண்காணி →",
        profile_modal_title: "சுயவிவரத் தகவலைத் திருத்தவும்",
        profile_fullname: "முழு பெயர்",
        profile_phone_label: "தொடர்பு தொலைபேசி எண்",
        profile_workplace_label: "அலுவலகம் / பணிபுரியும் இடம்",
        profile_email_locked: "பதிவுசெய்யப்பட்ட மின்னஞ்சல் முகவரி (மாற்ற முடியாது)",
        profile_dept_locked: "அதிகாரப்பூர்வ துறை வரம்பு (மாற்ற முடியாது)",
        profile_cancel: "ரத்துசெய்",
        profile_save: "மாற்றங்களைச் சேமி",
        profile_saving: "சேமிக்கப்படுகிறது...",
        profile_success: "சுயவிவரம் வெற்றிகரமாக புதுப்பிக்கப்பட்டது!",
        profile_change_pw: "கடவுச்சொல் மாற்றம்",
        profile_change_pw_desc: "புதிய பாதுகாப்பான கடவுச்சொல்லை அமைக்க உங்கள் தற்போதைய கடவுச்சொல்லை சரிபார்க்கவும்.",
        profile_old_pw: "தற்போதைய பழைய கடவுச்சொல்",
        profile_new_pw: "புதிய கடவுச்சொல்",
        profile_confirm_pw: "புதிய கடவுச்சொல்லை உறுதிசெய்க",
        profile_pw_mismatch: "புதிய கடவுச்சொற்கள் பொருந்தவில்லை.",
        profile_pw_min: "கடவுச்சொல் குறைந்தது 8 எழுத்துக்கள் இருக்க வேண்டும்.",
        profile_pw_success: "கடவுச்சொல் வெற்றிகரமாக புதுப்பிக்கப்பட்டது!",
        profile_update_pw: "கடவுச்சொல்லை புதுப்பி",
        // Officers Page & Accountability Index
        officers_return_portal: "புகார்கள் போர்ட்டலுக்குத் திரும்பு",
        officers_roster_title: "மாவட்ட அதிகாரிகள் பட்டியல்",
        officers_main_heading: "மாவட்ட கள அதிகாரிகள் & பணிச்சுமை கட்டளை மையம்",
        officers_collectorate_badge: "மாவட்ட ஆட்சியர் அலுவலகம்",
        officers_supervised_by: "மேற்பார்வை:",
        officers_live_sync: "நேரடி தரவுத்தள இணைப்பு செயலில் உள்ளது",
        officers_stat_total: "மொத்த கள அதிகாரிகள்",
        officers_stat_total_sub: "அனைத்து முக்கிய துறைகளையும் உள்ளடக்கியது",
        officers_stat_free: "பணிக்கு தயார் / ஓய்வு",
        officers_stat_free_sub: "0 தீவிர வழக்குகள் · உடனடி ஒதுக்கீட்டிற்கு தயார்",
        officers_stat_active: "பணியில் உள்ளார்",
        officers_stat_active_sub: "1–2 களப் புகார்களைத் தீர்க்கிறார்",
        officers_stat_busy: "அதிக பணிச்சுமை",
        officers_stat_busy_sub: "3+ புகார்கள் நிலுவையில் உள்ளன",
        officers_filter_duty: "பணி நிலை:",
        officers_filter_all: "அனைத்து அதிகாரிகள்",
        officers_filter_free: "தயார்",
        officers_filter_active: "செயலில்",
        officers_filter_busy: "அதிக பணி",
        officers_filter_dept: "துறை:",
        officers_filter_dept_all: "அனைத்து துறைகள்",
        officers_search_placeholder: "பெயர், பதவி, மின்னஞ்சல் மூலம் தேடவும்...",
        officers_badge_registered: "பதிவு செய்யப்பட்டது",
        officers_badge_free: "தயார்",
        officers_badge_in_action: "செயலில்",
        officers_badge_busy: "அதிக பணி",
        officers_workload_title: "நேரடி பணிச்சுமை:",
        officers_workload_free: "0 நிலுவை (ஒதுக்கீட்டிற்கு தயார்)",
        officers_workload_active_singular: "செயலில் உள்ள புகார்",
        officers_workload_active_plural: "செயலில் உள்ள புகார்கள்",
        officers_ready_desc: "புதிய பணிகளுக்கு தயார். இத்துறையில் தீர்க்கப்படாத புகார்கள் எதுவும் இல்லை.",
        officers_active_cases_title: "தீர்க்கப்படும் வழக்குகள்:",
        officers_resolved_count: "தீர்க்கப்பட்டது",
        officers_more_cases: "கூடுதல் வழக்குகள்...",
        officers_btn_inspect: "புகார்களை ஆய்வு செய்",
        officers_btn_call: "அழைக்க",
        officers_btn_transfer: "பணியிட மாற்றம்",
        officers_btn_call_officer: "அதிகாரியை அழைக்க",
        // Transfer Modal
        transfer_modal_title: "அதிகாரப்பூர்வ பணியிட மாறுதல் ஆணை",
        transfer_modal_gov_mandate: "தமிழ்நாடு அரசு · பொது சேவை ஆணை",
        transfer_designated_officer: "நியமிக்கப்பட்ட அதிகாரி:",
        transfer_current_post: "தற்போதைய பதவி & துறை:",
        transfer_dest_district: "இடமாற்றம் செய்யப்படும் மாவட்டம்:",
        transfer_dest_dept: "இடமாற்றம் செய்யப்படும் துறை:",
        transfer_handover_protocol: "செயலில் உள்ள வழக்குகள் நெறிமுறை:",
        transfer_zero_abandoned_title: "வழக்குகள் கைவிடப்படாமை கொள்கை செயலில் உள்ளது",
        transfer_zero_abandoned_desc: "தற்போது ஒதுக்கப்பட்டுள்ள நிலுவை/செயலில் உள்ள புகார்கள் உடனடியாக பொது ஒதுக்கீட்டிற்கு விடுவிக்கப்படும்.",
        transfer_go_number: "அரசாணை (G.O.) குறிப்பு எண்:",
        transfer_go_placeholder: "எ.கா. TN-GO-REV-2026-",
        transfer_reason_label: "பணியிட மாறுதலுக்கான காரணம் & விளக்கம்:",
        transfer_submit_btn: "இடமாற்ற ஆணையை பிறப்பிக்கவும்",
        transfer_cancel_btn: "ரத்து செய்க",
        // Accountability Index
        accountability_title: "மாவட்ட துறை பொறுப்புக்கூறல் குறியீடு",
        accountability_command_badge: "மாவட்ட ஆட்சியர் கட்டளை",
        accountability_subtitle: "அனைத்து 5 நகராட்சி பிரிவுகளிலும் நிகழ்நேர தீர்வு வேகம் மற்றும் நிர்வாக கண்காணிப்பு. புகார்களை வடிகட்ட ஏதேனும் வரிசையைக் கிளிக் செய்யவும்.",
        accountability_clearance: "மாவட்ட தீர்வு விகிதம்:",
        accountability_all_depts: "✓ அனைத்தும் (5 துறைகள்)",
        accountability_reset_depts: "அனைத்து துறைகளுக்கும் மீட்டமைக்க",
        accountability_active_filter: "● செயலில் உள்ள வடிகட்டி",
        accountability_pending: "நிலுவை",
        accountability_resolved: "தீர்வு",
        status_on_track: "🟢 சீரானது",
        status_directive_active: "🏛️ ஆணை செயலில்",
        status_critical_risk: "🚨 தீவிர ஆபத்து",
        status_action_needed: "🔴 நடவடிக்கை தேவை",
        status_cleared: "✓ 100% தீர்வு",
        // Admin filter bar
        admin_filter_status: "நிலை:",
        admin_filter_collector: "ஆட்சியர்:",
        admin_filter_all_priorities: "அனைத்து முன்னுரிமைகள்",
        admin_search_in: "தேடவும்...",
        admin_click_row_hint: "முழு புகார் விவரங்களைக் காண ஏதேனும் ஒரு வரிசையைக் கிளிக் செய்யவும்",
        admin_showing_count: "புகார்கள் காட்டப்படுகின்றன",
        admin_btn_view_details: "விவரங்களைக் காண்க",
        admin_btn_inspect_review: "ஆய்வு செய்து தீர்க்க",
        admin_btn_close_details: "விவரங்களை மூடுக",
    },
};

interface LanguageContextType {
    lang: Language;
    setLang: (lang: Language) => void;
    t: (key: TranslationKey) => string;
    isExecutiveRoute: boolean;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const isExecutiveRoute = Boolean(pathname?.startsWith("/chief") || pathname?.startsWith("/admin"));
    const [lang, setLangState] = useState<Language>("en");

    useEffect(() => {
        try {
            const saved = localStorage.getItem("grievance_lang") as Language;
            if (saved === "en" || saved === "ta") {
                setLangState(saved);
            }
        } catch {}
    }, []);

    const setLang = (nextLang: Language) => {
        setLangState(nextLang);
        try {
            localStorage.setItem("grievance_lang", nextLang);
        } catch {}
    };

    // Executive/Admin portals (/chief*, /admin*) always use Official English to avoid mixed-script UI;
    // the user's saved citizen language preference is preserved when returning to citizen routes.
    const effectiveLang: Language = isExecutiveRoute ? "en" : lang;
    const t = (key: TranslationKey) => translations[effectiveLang][key] ?? key;
    return (
        <LanguageContext.Provider value={{ lang: effectiveLang, setLang, t, isExecutiveRoute }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLang() {
    const ctx = useContext(LanguageContext);
    if (!ctx) throw new Error("useLang must be used within LanguageProvider");
    return ctx;
}

export function translateDepartment(dept: string, lang: Language): string {
    if (lang !== "ta") return dept;
    const map: Record<string, string> = {
        "All": "அனைத்து துறைகள்",
        "All Departments": "அனைத்து துறைகள்",
        "Environment": "சுற்றுச்சூழல்",
        "Infrastructure": "உள்கட்டமைப்பு",
        "Infrastructure & Utilities": "உள்கட்டமைப்பு & பயன்பாடுகள்",
        "Public Health": "பொது சுகாதாரம்",
        "Safety": "காவல்துறை & பாதுகாப்பு",
        "Police & Public Safety": "காவல்துறை & பொது பாதுகாப்பு",
        "Administrative": "மாவட்ட நிர்வாகம்",
        "District Administration": "மாவட்ட நிர்வாகம்",
    };
    return map[dept] || dept;
}

export function translateDistrict(district: string, lang: Language): string {
    if (lang !== "ta") return district;
    const map: Record<string, string> = {
        "Ariyalur": "அரியலூர்",
        "Chengalpattu": "செங்கல்பட்டு",
        "Chennai": "சென்னை",
        "Coimbatore": "கோயம்புத்தூர்",
        "Cuddalore": "கடலூர்",
        "Dharmapuri": "தர்மபுரி",
        "Dindigul": "திண்டுக்கல்",
        "Erode": "ஈரோடு",
        "Kallakurichi": "கள்ளக்குறிச்சி",
        "Kancheepuram": "காஞ்சிபுரம்",
        "Kanchipuram": "காஞ்சிபுரம்",
        "Kanniyakumari": "கன்னியாகுமரி",
        "Kanyakumari": "கன்னியாகுமரி",
        "Karur": "கரூர்",
        "Krishnagiri": "கிருஷ்ணகிரி",
        "Madurai": "மதுரை",
        "Mayiladuthurai": "மயிலாடுதுறை",
        "Nagapattinam": "நாகப்பட்டினம்",
        "Namakkal": "நாமக்கல்",
        "Nilgiris": "நீலகிரி",
        "Perambalur": "பெரம்பலூர்",
        "Pudukkottai": "புதுக்கோட்டை",
        "Ramanathapuram": "இராமநாதபுரம்",
        "Ranipet": "இராணிப்பேட்டை",
        "Salem": "சேலம்",
        "Sivaganga": "சிவகங்கை",
        "Tenkasi": "தென்காசி",
        "Thanjavur": "தஞ்சாவூர்",
        "Theni": "தேனி",
        "Thoothukudi": "தூத்துக்குடி",
        "Tiruchirappalli": "திருச்சிராப்பள்ளி",
        "Trichy": "திருச்சிராப்பள்ளி",
        "Tirunelveli": "திருநெல்வேலி",
        "Tirupathur": "திருப்பத்தூர்",
        "Tiruppur": "திருப்பூர்",
        "Tiruvallur": "திருவள்ளூர்",
        "Tiruvannamalai": "திருவண்ணாமலை",
        "Tiruvarur": "திருவாரூர்",
        "Vellore": "வேலூர்",
        "Viluppuram": "விழுப்புரம்",
        "Virudhunagar": "விருதுநகர்",
    };
    return map[district] || district;
}

export function translateRole(role: string, lang: Language): string {
    if (lang !== "ta") return role;
    const map: Record<string, string> = {
        "Environment Protection Officer": "சுற்றுச்சூழல் பாதுகாப்பு அதிகாரி",
        "Pollution Control Inspector": "மாசு கட்டுப்பாட்டு ஆய்வாளர்",
        "Green Zone Compliance Lead": "பசுமை மண்டல இணக்கத் தலைவர்",
        "Infrastructure & Utilities Field Officer": "உள்கட்டமைப்பு & பயன்பாடுகள் கள அதிகாரி",
        "Infrastructure & PWD Engineer": "உள்கட்டமைப்பு & பொதுப்பணித்துறை பொறியாளர்",
        "Roads & Highways Supervisor": "சாலைகள் & நெடுஞ்சாலைகள் மேற்பார்வையாளர்",
        "Civic Drainage & Water Works Lead": "நகராட்சி வடிகால் & குடிநீர் பணித் தலைவர்",
        "Public Health Field Officer": "பொது சுகாதார கள அதிகாரி",
        "Health & Sanitation Inspector": "சுகாதாரம் & துப்புரவு ஆய்வாளர்",
        "Epidemic & Vector Control Lead": "தொற்றுநோய் தடுப்புப் பணித் தலைவர்",
        "Hospital & Clinic Liaison": "மருத்துவமனை தொடர்பு அதிகாரி",
        "Police & Public Safety Field Officer": "காவல்துறை & பொதுப் பாதுகாப்பு கள அதிகாரி",
        "Traffic Management Officer": "போக்குவரத்து மேலாண்மை அதிகாரி",
        "Law & Order Field Lead": "சட்டம் & ஒழுங்கு களத் தலைவர்",
        "Emergency Response Coordinator": "அவசரக்கால நடவடிக்கை ஒருங்கிணைப்பாளர்",
        "District Administration Field Officer": "மாவட்ட நிர்வாக கள அதிகாரி",
        "Tahsildar (Revenue Administration)": "வட்டாட்சியர் (வருவாய் நிர்வாகம்)",
        "Zonal Revenue Officer": "மண்டல வருவாய் அதிகாரி",
        "Public Grievance Redressal Officer": "பொது மக்கள் குறைதீர்க்கும் அதிகாரி",
        "District Collector & Magistrate": "மாவட்ட ஆட்சியர் & குற்றவியல் நடுவர்",
        "District Magistrate / Collector": "மாவட்ட ஆட்சியர் / நடுவர்",
        "Collector": "மாவட்ட ஆட்சியர்",
        "District Collector": "மாவட்ட ஆட்சியர்",
    };
    return map[role] || role;
}

export function translateHealthStatus(status: string, lang: Language): string {
    if (lang !== "ta") return status;
    if (status.includes("On Track")) return "🟢 சீரானது";
    if (status.includes("Directive Active")) return "🏛️ ஆணை செயலில்";
    if (status.includes("Critical Risk")) return "🚨 தீவிர ஆபத்து";
    if (status.includes("Action Needed")) return "🔴 நடவடிக்கை தேவை";
    if (status.includes("100% Cleared")) return "✓ 100% தீர்வு";
    return status;
}

export function translateDutyStatus(status: string, lang: Language): string {
    if (lang !== "ta") return status;
    const map: Record<string, string> = {
        "Available": "தயார் / ஓய்வு",
        "Active": "செயலில்",
        "Busy": "அதிக பணிச்சுமை",
    };
    return map[status] || status;
}
