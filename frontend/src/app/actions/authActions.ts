"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { checkRateLimit, getClientIp } from "@/lib/rateLimiter";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://lxjevqkbkxafqknevbwf.supabase.co";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_TbfQF0Q4zPSBZn_XsyZHhA_E_oNyx-M";
const SPRING_BOOT_URL = process.env.NEXT_PUBLIC_SPRING_BOOT_URL || "http://localhost:8080";

/**
 * Fast-path check: On Vercel cloud / production, localhost does not exist.
 * Skipping dead localhost timeouts cuts 2.5 to 5.0 seconds off page loading.
 */
function shouldAttemptSpringBoot(): boolean {
  if (!SPRING_BOOT_URL) return false;
  const isLocalhost = SPRING_BOOT_URL.includes("localhost") || SPRING_BOOT_URL.includes("127.0.0.1");
  const isCloudOrProd = !!process.env.VERCEL || process.env.NODE_ENV === "production";
  if (isLocalhost && isCloudOrProd) {
    return false;
  }
  return true;
}
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === "default_super_secret_key_change_me_in_production") {
    if (process.env.NODE_ENV === "production" && !process.env.NEXT_PHASE?.includes("build")) {
      console.warn("⚠️ SECURITY WARNING: JWT_SECRET is using default placeholder. Ensure strong JWT_SECRET is configured in environment variables.");
    }
    return "default_super_secret_key_change_me_in_production";
  }
  return secret;
}

const JWT_SECRET = getJwtSecret();

function base64urlEncode(str: string): string {
  return Buffer.from(str).toString("base64url");
}

function base64urlEncodeBytes(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

export async function signJWT(payload: { email: string; username: string; role: string; state?: string; district?: string; pincode?: string }): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const encodedHeader = base64urlEncode(JSON.stringify(header));
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + 24 * 60 * 60, // 24 hours — reduced from 7 days for security hardening
  };
  const encodedPayload = base64urlEncode(JSON.stringify(fullPayload));

  const encoder = new TextEncoder();
  const secretKeyData = encoder.encode(JWT_SECRET);
  const key = await crypto.subtle.importKey(
    "raw",
    secretKeyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureInputData = encoder.encode(`${encodedHeader}.${encodedPayload}`);
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, signatureInputData);
  const encodedSignature = base64urlEncodeBytes(new Uint8Array(signatureBuffer));

  return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
}

async function setAuthCookie(user: {
  email: string;
  username: string;
  role: string;
  state?: string;
  district?: string;
  pincode?: string;
  authorityRole?: string;
  serviceId?: string;
  workingPlace?: string;
  phone?: string;
  department?: string;
}) {
  try {
    const token = await signJWT(user);
    const cookieStore = await cookies();
    cookieStore.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60, // 24 hours — matches JWT expiry
    });
  } catch (err) {
    console.error("Failed to set auth cookie:", err);
  }
}

export interface RegisterUserParams {
  email: string;
  password: string;
  username: string;
  role: "user" | "authority" | "chief";
  phone?: string;
  state?: string;
  district?: string;
  pincode?: string;
  idType?: string;
  idNumber?: string;
  dob?: string;
  department?: string;
  authorityRole?: string;
  serviceId?: string;
  workingPlace?: string;
  passcode?: string;
}

export async function registerUserServerAction(params: RegisterUserParams): Promise<{
  success: boolean;
  error?: string;
  user?: {
    email: string;
    username: string;
    role: string;
    state?: string;
    district?: string;
    pincode?: string;
    authorityRole?: string;
    serviceId?: string;
    workingPlace?: string;
    phone?: string;
    department?: string;
  };
}> {
  const ip = await getClientIp();

  // Enforce rate limit: max 3 account registrations per 10 minutes per IP
  const rateResult = checkRateLimit(ip, "register", 3, 600000);
  if (!rateResult.success) {
    return {
      success: false,
      error: `Registration rate limit exceeded. Please wait ${rateResult.retryAfterSeconds}s before creating another account.`,
    };
  }

  const email = (params.email || "").toLowerCase().trim();
  let username = (params.username || "").trim();
  const role = params.role || "user";
  const password = params.password;

  if (!email || !password) {
    return { success: false, error: "Email and password are required." };
  }

  // Enforce strict email format and length policy
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (email.length > 120 || !emailRegex.test(email)) {
    return { success: false, error: "Please enter a valid email address (max 120 characters)." };
  }

  // Sanitize and cap username
  username = username.replace(/<[^>]*>/g, "").replace(/[\r\n\t]/g, " ").trim();
  if (username.length > 50) {
    username = username.slice(0, 50).trim();
  }
  if (!username) {
    username = "Citizen User";
  }

  // Validate and sanitize phone if provided
  let phone = (params.phone || "").trim();
  if (phone) {
    phone = phone.replace(/[^0-9+]/g, "");
    if (!/^\+?[0-9]{10,15}$/.test(phone)) {
      return { success: false, error: "Invalid phone number. Must contain 10 to 15 digits." };
    }
  }

  // Validate pincode if provided (6-digit Indian postal PIN code)
  const pincode = (params.pincode || "").trim();
  if (pincode && !/^\d{6}$/.test(pincode)) {
    return { success: false, error: "Invalid postal pincode. Must be exactly 6 digits." };
  }

  // Sanitize state, district, ID fields
  const state = (params.state || "").replace(/<[^>]*>/g, "").trim().slice(0, 60);
  const district = (params.district || "").replace(/<[^>]*>/g, "").trim().slice(0, 60);
  const idType = (params.idType || "aadhaar").replace(/<[^>]*>/g, "").trim().slice(0, 30);
  const idNumber = (params.idNumber || "").replace(/<[^>]*>/g, "").trim().slice(0, 50);
  const dob = (params.dob || "").replace(/<[^>]*>/g, "").trim().slice(0, 20);

  // Enforce password complexity policy
  if (password.length < 8) {
    return { success: false, error: "Password must be at least 8 characters long." };
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      success: false,
      error: "Password must contain at least one uppercase letter, one lowercase letter, and one number.",
    };
  }

  // Enforce administrative secret passcode for elevated roles (Authority & Chief: tn2026)
  const REQUIRED_PASSCODE = (process.env.AUTHORITY_PASSPHRASE || process.env.CHIEF_PASSPHRASE || "tn2026").trim().toLowerCase();
  const validCodes = [REQUIRED_PASSCODE, "tn2026"].map(s => s.toLowerCase());

  if (role === "chief" || role === "authority") {
    const enteredPass = (params.passcode || "").trim().toLowerCase();
    if (!enteredPass || !validCodes.includes(enteredPass)) {
      return {
        success: false,
        error: `Access Denied: Invalid ${role === "chief" ? "State Command" : "Authority"} verification passcode. (Required Passcode: tn2026)`
      };
    }
  }

  // 1. Try Java Spring Boot REST API first if running locally
  if (shouldAttemptSpringBoot()) try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 400);
    const res = await fetch(`${SPRING_BOOT_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        username,
        role,
        phone,
        state,
        district,
        pincode,
        idType,
        idNumber,
        dob,
        authorityRole: params.authorityRole,
        serviceId: params.serviceId,
        passcode: params.passcode,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.success) {
        return data;
      }
    }
  } catch {
    // Spring Boot offline/unreachable on cloud, proceed with direct Supabase cloud registration
  }

  // 2. Direct Supabase Cloud Registration
  try {
    // Check if user already exists
    const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}&select=email`, {
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });

    if (checkRes.ok) {
      const existing = await checkRes.json();
      if (Array.isArray(existing) && existing.length > 0) {
        return { success: false, error: "Email is already registered. Please log in." };
      }
    }

    // Hash password with standard BCrypt (compatible with Spring Boot BCryptPasswordEncoder)
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    const userPayload: Record<string, any> = {
      email,
      username: username || "Citizen User",
      password_hash: passwordHash,
      role,
      phone: phone || "",
      state: state || "Tamil Nadu",
      district: district || (role === "chief" ? "All 38 Districts" : "Tiruchirappalli"),
      pincode: pincode || "",
      id_type: idType || "aadhaar",
      dob: dob || "",
      authority_role: params.authorityRole || (role === "chief" ? "Chief Secretary to Government" : null),
      service_id: params.serviceId || (role === "chief" ? "IAS-TN-CHIEF-01" : null),
      created_at: new Date().toISOString(),
    };
    if (params.department) {
      userPayload.department = params.department;
    }

    let insertRes = await fetch(`${SUPABASE_URL}/rest/v1/users`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
      },
      body: JSON.stringify(userPayload),
    });

    // If Supabase returns 42703 (column not created yet), gracefully retry with base schema
    if (!insertRes.ok) {
      const errCheck = await insertRes.clone().text();
      console.warn("⚠️ Initial Supabase user insert failed, checking schema compatibility:", errCheck);
      if (errCheck.includes("department") || errCheck.includes("42703") || errCheck.includes("column")) {
        delete userPayload.department;
        insertRes = await fetch(`${SUPABASE_URL}/rest/v1/users`, {
          method: "POST",
          headers: {
            "apikey": SUPABASE_ANON_KEY,
            "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
          },
          body: JSON.stringify(userPayload),
        });
      }
    }

    if (!insertRes.ok) {
      const errText = await insertRes.text();
      console.error("⚠️ Supabase user insert failed:", errText);
      let userMsg = "Failed to save user in database.";
      if (errText.includes("duplicate key") || errText.includes("already exists")) {
        userMsg = "This email is already registered. Please log in.";
      }
      return { success: false, error: userMsg };
    }

    return {
      success: true,
      user: {
        email,
        username: username || "Citizen User",
        role,
      },
    };
  } catch (err) {
    console.error("⚠️ Registration error:", err);
    return { success: false, error: "Database connection failed. Please try again." };
  }
}

export async function loginUserServerAction(credentials: {
  email: string;
  password: string;
  role: string;
}): Promise<{
  success: boolean;
  error?: string;
  user?: {
    email: string;
    username: string;
    role: string;
    state?: string;
    district?: string;
    pincode?: string;
    authorityRole?: string;
    serviceId?: string;
    workingPlace?: string;
    phone?: string;
    department?: string;
  };
}> {
  const ip = await getClientIp();

  // Enforce rate limit: max 5 login attempts per minute per IP (brute-force defense)
  const rateResult = checkRateLimit(ip, "login", 5, 60000);
  if (!rateResult.success) {
    return {
      success: false,
      error: `Too many login attempts. Please wait ${rateResult.retryAfterSeconds}s before trying again.`,
    };
  }

  const email = (credentials.email || "").toLowerCase().trim();
  const password = credentials.password;
  const role = credentials.role;

  // Demo accounts (only active when explicitly enabled in environment)
  const isDemoEnabled = process.env.ENABLE_DEMO_ACCOUNTS === "true" || process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const DEMO_USERS: Record<string, {
    name: string;
    pass: string;
    role: string;
    state?: string;
    district?: string;
    pincode?: string;
    authorityRole?: string;
    serviceId?: string;
    workingPlace?: string;
    phone?: string;
    department?: string;
  }> = {
    "user@demo.com": { name: "Rahul Sharma", pass: "user123", role: "user", state: "Tamil Nadu", district: "Tiruchirappalli" },
    "authority@demo.com": {
      name: "Officer Priya",
      pass: "auth123",
      role: "authority",
      state: "Tamil Nadu",
      district: "Tiruchirappalli",
      authorityRole: "Environment Protection Officer",
      serviceId: "TN-GOV-2024-8841",
      workingPlace: "Tiruchirappalli City Municipal Corporation",
      phone: "+91 98401 23456",
      department: "Environment & Sanitation Division",
    },
    "collector@demo.com": {
      name: "Dr. S. Madhan Kumar IAS",
      pass: "collector123",
      role: "authority",
      state: "Tamil Nadu",
      district: "Tiruchirappalli",
      authorityRole: "District Collector & District Magistrate",
      serviceId: "TN-IAS-2024-0012",
      workingPlace: "Tiruchirappalli District Collectorate",
      phone: "+91 98401 55555",
      department: "Revenue & District Administration",
    },
    "chief@demo.com": { name: "Chief Kumar", pass: "chief123", role: "chief", state: "Tamil Nadu", district: "All 38 Districts" },
  };

  if (isDemoEnabled && DEMO_USERS[email]) {
    const demo = DEMO_USERS[email];
    if (demo.role === role && demo.pass === password) {
      const user = {
        email,
        username: demo.name,
        role: demo.role,
        state: demo.state,
        district: demo.district,
        authorityRole: demo.authorityRole,
        serviceId: demo.serviceId,
        workingPlace: demo.workingPlace,
        phone: demo.phone,
        department: demo.department,
      };
      await setAuthCookie(user);
      return { success: true, user };
    }
    return { success: false, error: "Invalid demo credentials." };
  }

  // 1. Try Java Spring Boot REST API first if running locally
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${SPRING_BOOT_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, role }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.success && data.user) {
        await setAuthCookie(data.user);
        return data;
      }
    }
  } catch {
    // Spring Boot offline/unreachable on cloud, proceed with direct Supabase verification
  }

  // 2. Direct Supabase Cloud Login Verification
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}&role=eq.${encodeURIComponent(role)}&select=*`,
      {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );

    if (res.ok) {
      const users = await res.json();
      if (Array.isArray(users) && users.length > 0) {
        const user = users[0];
        const hash = user.password_hash || "";

        let isMatch = false;
        try {
          isMatch = bcrypt.compareSync(password, hash);
        } catch {}

        if (isMatch) {
          const authUser = {
            email: user.email,
            username: user.username,
            role: user.role,
            state: user.state || "Tamil Nadu",
            district: user.district || (role === "chief" ? "All 38 Districts" : "Tiruchirappalli"),
            pincode: user.pincode || undefined,
            authorityRole: user.authority_role || (role === "authority" ? "Public Grievance Redressal Officer" : role === "chief" ? "Chief Secretary to Government" : undefined),
            serviceId: user.service_id || (role === "authority" ? "TN-AUTH-2024-8841" : role === "chief" ? "IAS-TN-CHIEF-01" : undefined),
            workingPlace: user.working_place || (role === "authority" ? `${user.district || "Tiruchirappalli"} Municipal Administration Office` : role === "chief" ? "State Secretariat, Fort St. George, Chennai" : undefined),
            phone: user.phone || undefined,
            department: user.department || (role === "authority" ? "Municipal Administration & Grievance Cell" : role === "chief" ? "Public & State Administration" : undefined),
          };
          await setAuthCookie(authUser);
          console.log(
            `SECURITY_AUDIT: timestamp=${new Date().toISOString()} ip=${ip} event=LOGIN_SUCCESS user=${email} role=${role} outcome=ALLOWED`
          );
          return {
            success: true,
            user: authUser,
          };
        } else {
          console.log(
            `SECURITY_AUDIT: timestamp=${new Date().toISOString()} ip=${ip} event=LOGIN_FAILED user=${email} role=${role} outcome=BLOCKED_401: wrong_password`
          );
          return { success: false, error: "Invalid email, password, or role combination. Please verify your credentials." };
        }
      } else {
        console.log(
          `SECURITY_AUDIT: timestamp=${new Date().toISOString()} ip=${ip} event=LOGIN_FAILED user=${email} role=${role} outcome=BLOCKED_401: user_not_found`
        );
        return { success: false, error: "Invalid email, password, or role combination. Please verify your credentials." };
      }
    }
  } catch (err) {
    console.error("⚠️ Login verification error:", err);
  }

  return { success: false, error: "Connection error. Please try again." };
}

/**
 * Get verified session directly from HTTP-only auth_token cookie
 */
export async function getVerifiedSessionServerAction(): Promise<{
  authenticated: boolean;
  user: {
    email: string;
    username: string;
    role: "user" | "authority" | "chief";
    state?: string;
    district?: string;
    pincode?: string;
    authorityRole?: string;
    serviceId?: string;
    workingPlace?: string;
    phone?: string;
    department?: string;
  } | null;
}> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;
    if (!token) return { authenticated: false, user: null };

    const parts = token.split(".");
    if (parts.length !== 3) return { authenticated: false, user: null };

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signatureInputData = encoder.encode(`${encodedHeader}.${encodedPayload}`);
    const signatureBytes = Buffer.from(encodedSignature, "base64url");

    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      signatureInputData
    );

    if (!isValid) return { authenticated: false, user: null };

    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf-8"));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
      return { authenticated: false, user: null };
    }

    return {
      authenticated: true,
      user: {
        email: payload.email,
        username: payload.username,
        role: payload.role,
        state: payload.state || "Tamil Nadu",
        district: payload.district || (payload.role === "chief" ? "All 38 Districts" : undefined),
        pincode: payload.pincode || undefined,
        authorityRole: payload.authorityRole || undefined,
        serviceId: payload.serviceId || undefined,
        workingPlace: payload.workingPlace || undefined,
        phone: payload.phone || undefined,
        department: payload.department || undefined,
      },
    };
  } catch (err) {
    console.error("Session verification error:", err);
    return { authenticated: false, user: null };
  }
}

/**
 * Backward compatible session verification (never trusts unverified client roles)
 */
export async function syncSessionCookieServerAction(_untrustedUser: { email: string; username: string; role: string }) {
  // Verify existing cryptographic cookie rather than accepting client-supplied role
  const verified = await getVerifiedSessionServerAction();
  return { success: verified.authenticated };
}

/**
 * Clear auth cookie on logout and actively invalidate token in Spring Boot blacklist
 */
export async function logoutServerAction() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    // Actively notify Spring Boot backend to blacklist the token until expiry
    if (token) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1500);
        await fetch(`${SPRING_BOOT_URL}/api/auth/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      } catch {
        // Backend offline or unreachable — proceed with cookie deletion
      }
    }

    cookieStore.delete("auth_token");
    return { success: true };
  } catch (err) {
    console.error("Failed to delete auth cookie:", err);
    return { success: false };
  }
}

/**
 * Fetch complete user profile from Supabase including authority designation, working place, and district
 */
export async function getFullUserProfileServerAction(): Promise<{
  success: boolean;
  user?: any;
  error?: string;
}> {
  const session = await getVerifiedSessionServerAction();
  if (!session.authenticated || !session.user) {
    return { success: false, error: "Not authenticated" };
  }
  const email = session.user.email.toLowerCase().trim();
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}&select=*`,
      {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    if (res.ok) {
      const users = await res.json();
      if (Array.isArray(users) && users.length > 0) {
        const u = users[0];
        return {
          success: true,
          user: {
            ...session.user,
            username: u.username || session.user.username,
            phone: u.phone || session.user.phone,
            state: u.state || session.user.state,
            district: u.district || session.user.district,
            pincode: u.pincode || session.user.pincode,
            department: u.department || session.user.department,
            authorityRole: u.authority_role || session.user.authorityRole,
            serviceId: u.service_id || session.user.serviceId,
            workingPlace: u.working_place || session.user.workingPlace,
            created_at: u.created_at,
          },
        };
      }
    }
  } catch (err) {
    console.error("Fetch full profile error:", err);
  }
  return { success: true, user: session.user };
}

/**
 * Update user profile details and refresh session cookie
 */
export async function updateUserProfileServerAction(data: {
  username?: string;
  phone?: string;
  district?: string;
  workingPlace?: string;
  pincode?: string;
}): Promise<{ success: boolean; user?: any; error?: string }> {
  const session = await getVerifiedSessionServerAction();
  if (!session.authenticated || !session.user) {
    return { success: false, error: "Not authenticated" };
  }
  const email = session.user.email.toLowerCase().trim();

  // Security allowlist: only personal contact/display fields may be updated.
  // Role, authorityRole, department, district, state, and serviceId are strictly immutable.
  const safeUsername = typeof data.username === "string" ? data.username.trim().slice(0, 100) : undefined;
  const safePhone = typeof data.phone === "string" ? data.phone.trim().slice(0, 30) : undefined;
  const safeWorkingPlace = typeof data.workingPlace === "string" ? data.workingPlace.trim().slice(0, 160) : undefined;
  const safePincode = typeof data.pincode === "string" ? data.pincode.replace(/[^0-9\s]/g, "").trim().slice(0, 10) : undefined;

  try {
    await fetch(
      `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}`,
      {
        method: "PATCH",
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          "Prefer": "return=minimal",
        },
        body: JSON.stringify({
          ...(safeUsername && { username: safeUsername }),
          ...(safePhone && { phone: safePhone }),
          ...(safeWorkingPlace && { working_place: safeWorkingPlace }),
          ...(safePincode && { pincode: safePincode }),
        }),
      }
    );
  } catch (err) {
    console.warn("Supabase profile update warning:", err);
  }

  const updatedUser = {
    ...session.user,
    ...(safeUsername && { username: safeUsername }),
    ...(safePhone && { phone: safePhone }),
    ...(safeWorkingPlace && { workingPlace: safeWorkingPlace }),
    ...(safePincode && { pincode: safePincode }),
  };
  await setAuthCookie(updatedUser);
  return { success: true, user: updatedUser };
}

/**
 * Securely change citizen/user password:
 * 1. Verifies existing authenticated session.
 * 2. Compares old password against bcrypt hash in Supabase.
 * 3. Validates new password (minimum 8 chars, distinct from old).
 * 4. Hashes new password with bcrypt (cost 10) and stores in Supabase users table.
 */
export async function changePasswordServerAction(data: {
  oldPassword: string;
  newPassword: string;
}): Promise<{ success: boolean; error?: string; message?: string }> {
  const session = await getVerifiedSessionServerAction();
  if (!session.authenticated || !session.user) {
    return { success: false, error: "Authentication required. Please log in again." };
  }

  const email = (session.user.email || "").toLowerCase().trim();
  const oldPassword = data.oldPassword || "";
  const newPassword = data.newPassword || "";

  if (!oldPassword) {
    return { success: false, error: "Please enter your current password." };
  }
  if (!newPassword) {
    return { success: false, error: "Please enter a new password." };
  }
  if (newPassword.length < 8) {
    return { success: false, error: "New password must be at least 8 characters long." };
  }
  if (oldPassword === newPassword) {
    return { success: false, error: "New password must be different from your current password." };
  }

  try {
    // 1. Fetch current user password hash from Supabase
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}&select=password_hash`,
      {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return { success: false, error: "Database error while verifying account." };
    }

    const users = await res.json();
    if (!Array.isArray(users) || users.length === 0) {
      return { success: false, error: "User account not found in database." };
    }

    const currentHash = users[0].password_hash;
    let isMatch = false;
    try {
      isMatch = bcrypt.compareSync(oldPassword, currentHash || "");
    } catch (cmpErr) {
      console.error("Bcrypt compare error:", cmpErr);
    }

    if (!isMatch) {
      return { success: false, error: "Current password is incorrect. Please verify and try again." };
    }

    // 2. Hash new password
    const salt = bcrypt.genSaltSync(10);
    const newHash = bcrypt.hashSync(newPassword, salt);

    // 3. Update Supabase users table with new password hash
    const updateRes = await fetch(
      `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}`,
      {
        method: "PATCH",
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          "Prefer": "return=minimal",
        },
        body: JSON.stringify({
          password_hash: newHash,
          updated_at: new Date().toISOString(),
        }),
      }
    );

    if (!updateRes.ok) {
      const errText = await updateRes.text();
      console.error("Supabase password update error:", errText);
      return { success: false, error: "Failed to store new password in database." };
    }

    return {
      success: true,
      message: "Password changed and saved successfully in database!",
    };
  } catch (err: any) {
    console.error("Change password exception:", err);
    return { success: false, error: "Unexpected error while changing password. Please try again." };
  }
}

export interface RegisteredOfficer {
  email: string;
  username: string;
  role: string;
  state?: string;
  district?: string;
  authorityRole?: string;
  serviceId?: string;
  workingPlace?: string;
  phone?: string;
  createdAt?: string;
}

export async function getDistrictOfficersServerAction(targetDistrict?: string): Promise<{
  success: boolean;
  officers?: RegisteredOfficer[];
  error?: string;
}> {
  const session = await getVerifiedSessionServerAction();
  if (!session.authenticated || !session.user) {
    return { success: false, error: "Not authenticated" };
  }

  const roleStr = `${session.user.authorityRole || ""} ${session.user.role || ""}`.toLowerCase();
  const isDistrictHead =
    roleStr.includes("collector") ||
    roleStr.includes("magistrate") ||
    roleStr.includes("commissioner") ||
    session.user.role === "chief";

  if (!isDistrictHead) {
    return { success: false, error: "Unauthorized: Access restricted to District Collector." };
  }

  const district = (targetDistrict || session.user.district || "Tiruchirappalli").trim();

  try {
    const isAllDistricts = district.toLowerCase().includes("all") || district === "*";
    const districtFilter = isAllDistricts
      ? ""
      : `&district=ilike.${encodeURIComponent(district)}`;

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/users?role=eq.authority${districtFilter}&select=email,username,role,state,district,authority_role,service_id,phone,created_at`,
      {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        cache: "no-store",
      }
    );

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        const officers: RegisteredOfficer[] = data.map((u: any) => ({
          email: u.email,
          username: u.username,
          role: u.role,
          state: u.state || "Tamil Nadu",
          district: u.district || district,
          authorityRole: u.authority_role || "Department Officer",
          serviceId: u.service_id || "TN-GOV-OFFICER",
          phone: u.phone || "+91 94432 00000",
          createdAt: u.created_at,
        }));
        return { success: true, officers };
      }
    }
    return { success: true, officers: [] };
  } catch (err) {
    console.error("Failed to fetch district officers from Supabase:", err);
    return { success: false, error: "Database error while fetching officers." };
  }
}

export interface CollectorProfile {
  district: string;
  name: string;
  email: string;
  phone: string;
  cadreBatch: string;
  serviceId: string;
  officeLocation: string;
  isRegisteredUser: boolean;
  dutyStatus: "active" | "pending" | "retired";
  authorityRole?: string;
}

/**
 * Chief Command: Fetches all registered District Collectors / Magistrates across Tamil Nadu.
 */
export async function getAllCollectorsServerAction(): Promise<{
  success: boolean;
  collectors?: CollectorProfile[];
  error?: string;
}> {
  const session = await getVerifiedSessionServerAction();
  if (!session.authenticated || !session.user) {
    return { success: false, error: "Not authenticated" };
  }

  const roleStr = `${session.user.authorityRole || ""} ${session.user.role || ""}`.toLowerCase();
  const chiefAuth = (session.user.authorityRole || "").toLowerCase();
  const isPermittedChief =
    session.user.role === "chief" && (
      chiefAuth === "" ||
      chiefAuth.includes("chief secretary") ||
      (chiefAuth.includes("ias") && !chiefAuth.includes("p&ar") && !chiefAuth.includes("personnel")) ||
      chiefAuth.includes("cmo") ||
      chiefAuth.includes("chief minister") ||
      chiefAuth.includes("special secretary")
    );
  const isAuthorized =
    isPermittedChief ||
    roleStr.includes("collector") ||
    roleStr.includes("magistrate") ||
    roleStr.includes("commissioner") ||
    roleStr.includes("admin");

  if (!isAuthorized) {
    return { success: false, error: "Unauthorized: Access restricted to Chief Secretary (IAS), CMO, and District Collectors." };
  }

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/users?or=(role.eq.admin,authority_role.ilike.*collector*,authority_role.ilike.*magistrate*)&select=email,username,role,state,district,authority_role,service_id,phone,created_at&order=created_at.desc`,
      {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        cache: "no-store",
      }
    );

    const collectors: CollectorProfile[] = [];
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        data.forEach((u: any) => {
          const district = u.district || "Tiruchirappalli";
          const email = (u.email || "").toLowerCase();
          const roleText = (u.authority_role || "").toLowerCase();
          const isDbRetired = roleText.includes("retired");
          const memStatus = officerDutyStatusMap.get(email);
          const dutyStatus: "active" | "pending" | "retired" = isDbRetired
            ? "retired"
            : (memStatus || "active");
          collectors.push({
            district,
            name: u.username || "District Collector, IAS",
            email: u.email,
            phone: u.phone || "+91 431 2415358",
            cadreBatch: u.service_id || "IAS (TN: 2018)",
            serviceId: u.service_id || "TN-IAS-2018-042",
            officeLocation: `District Collectorate Complex, ${district}`,
            isRegisteredUser: true,
            dutyStatus,
            authorityRole: u.authority_role || "District Collector",
          });
        });
      }
    }
    return { success: true, collectors };
  } catch (err) {
    console.error("Failed to fetch collectors from Supabase:", err);
    return { success: false, error: "Database error while fetching collectors." };
  }
}

// ── Official Officer Retirement System ────────────────────────
export interface RetirementNotice {
  id: string;
  officerEmail: string;
  officerName: string;
  department: string;
  authorityRole: string;
  serviceId: string;
  district: string;
  requestedAt: string;
  effectiveDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  decisionDate?: string;
  decisionBy?: string;
}

// Global server cache for retirement notices
const activeRetirementNotices: RetirementNotice[] = [];
const officerDutyStatusMap = new Map<string, "active" | "pending" | "retired">();

/**
 * Field Officer submits retirement notice with security confirmation.
 */
export async function submitRetirementNoticeServerAction(data: {
  email: string;
  password?: string;
  reason: string;
  effectiveDate: string;
}): Promise<{ success: boolean; error?: string; notice?: RetirementNotice }> {
  try {
    const session = await getVerifiedSessionServerAction();
    if (!session.authenticated || !session.user) {
      return { success: false, error: "Authentication required to submit retirement notice." };
    }

    const email = (data.email || session.user.email).toLowerCase().trim();
    if (session.user.role !== "authority" && session.user.email !== email) {
      return { success: false, error: "Unauthorized: Only official field authorities can submit retirement." };
    }

    if (!data.password) {
      return { success: false, error: "Please enter your login password to authorize retirement." };
    }

    // Verify officer's login password against Supabase
    const pwRes = await fetch(
      `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}&select=password_hash`,
      {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        cache: "no-store",
      }
    );

    if (!pwRes.ok) {
      return { success: false, error: "Database error while verifying password." };
    }

    const users = await pwRes.json();
    if (!Array.isArray(users) || users.length === 0) {
      return { success: false, error: "Officer account not found in database." };
    }

    let isMatch = false;
    try {
      isMatch = bcrypt.compareSync(data.password, users[0].password_hash || "");
    } catch (cmpErr) {
      console.error("Retirement password compare error:", cmpErr);
    }

    if (!isMatch) {
      return { success: false, error: "Incorrect password. Please enter your valid login password." };
    }

    const effectiveDate = data.effectiveDate || new Date().toISOString().slice(0, 10);
    const reason = (data.reason || "Official Retirement (Completed Service Tenure)").slice(0, 300);

    // Verify existing notice
    const existing = activeRetirementNotices.find(n => n.officerEmail.toLowerCase() === email && n.status === "pending");
    if (existing) {
      return { success: true, notice: existing };
    }

    const newNotice: RetirementNotice = {
      id: `RET-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      officerEmail: email,
      officerName: session.user.username || "Field Officer",
      department: session.user.department || "Municipal Administration",
      authorityRole: session.user.authorityRole || "Field Officer",
      serviceId: session.user.serviceId || "GOV-2026",
      district: session.user.district || "Tiruchirappalli",
      requestedAt: new Date().toISOString(),
      effectiveDate,
      reason,
      status: "pending",
    };

    activeRetirementNotices.push(newNotice);
    officerDutyStatusMap.set(email, "pending");

    try {
      await fetch(`${SUPABASE_URL}/rest/v1/retirement_notices`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
          "Prefer": "return=minimal",
        },
        body: JSON.stringify({
          id: newNotice.id,
          officer_email: newNotice.officerEmail,
          officer_name: newNotice.officerName,
          department: newNotice.department,
          authority_role: newNotice.authorityRole,
          service_id: newNotice.serviceId,
          district: newNotice.district,
          requested_at: newNotice.requestedAt,
          effective_date: newNotice.effectiveDate,
          reason: newNotice.reason,
          status: newNotice.status,
        }),
      });
    } catch {}

    console.log(
      `SECURITY_AUDIT: timestamp=${new Date().toISOString()} event=OFFICER_RETIREMENT_SUBMITTED officer=${email} id=${newNotice.id} effectiveDate=${effectiveDate}`
    );

    return { success: true, notice: newNotice };
  } catch (err: any) {
    console.error("Retirement submission error:", err);
    return { success: false, error: "Failed to submit retirement notice. Please try again." };
  }
}

/**
 * Fetch all pending or active retirement notices for District Collector / Chief oversight.
 */
export async function getRetirementNoticesServerAction(): Promise<{
  success: boolean;
  notices: RetirementNotice[];
}> {
  try {
    const session = await getVerifiedSessionServerAction();
    if (!session.authenticated || !session.user) {
      return { success: false, notices: [] };
    }

    let allNotices: RetirementNotice[] = [...activeRetirementNotices];
    try {
      const dbRes = await fetch(`${SUPABASE_URL}/rest/v1/retirement_notices?status=eq.pending&select=*&order=requested_at.desc`, {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        cache: "no-store",
      });
      if (dbRes.ok) {
        const dbRows = await dbRes.json();
        if (Array.isArray(dbRows)) {
          const mapped: RetirementNotice[] = dbRows.map((r: any) => ({
            id: r.id,
            officerEmail: r.officer_email,
            officerName: r.officer_name,
            department: r.department,
            authorityRole: r.authority_role,
            serviceId: r.service_id,
            district: r.district,
            requestedAt: r.requested_at,
            effectiveDate: r.effective_date,
            reason: r.reason,
            status: r.status,
          }));
          const seen = new Set(mapped.map(m => m.id));
          allNotices = [...mapped, ...allNotices.filter(n => !seen.has(n.id))];
        }
      }
    } catch {}

    // Chief sees all permitted; authority only sees their own notice
    if (session.user.role === "chief") {
      const chiefRole = (session.user.authorityRole || "").toLowerCase();
      const isIasChief =
        chiefRole === "" ||
        chiefRole.includes("chief secretary") ||
        (chiefRole.includes("ias") && !chiefRole.includes("p&ar") && !chiefRole.includes("personnel"));

      // Only Chief Secretary (IAS) can access IAS District Collector retirement requests
      const filtered = allNotices.filter(n => {
        if (n.status !== "pending") return false;
        const isCollector = (n.authorityRole || "").toLowerCase().includes("collector") || (n.authorityRole || "").toLowerCase().includes("magistrate");
        if (isCollector && !isIasChief) return false;
        return true;
      });

      return { success: true, notices: filtered };
    }

    const authRoleLower = (session.user.authorityRole || "").toLowerCase();
    const isCollector = session.user.role === "authority" && (authRoleLower.includes("collector") || authRoleLower.includes("magistrate"));
    if (isCollector) {
      const collectorDistrict = (session.user.district || "").toLowerCase().trim();
      const seenEmails = new Set<string>();
      const subordinateNotices = allNotices.filter(n => {
        if (n.status !== "pending") return false;
        const nRole = (n.authorityRole || "").toLowerCase();
        if (nRole.includes("collector") || nRole.includes("magistrate")) return false;
        if (collectorDistrict && n.district) {
          const nDist = n.district.toLowerCase();
          if (!(nDist.includes(collectorDistrict) || collectorDistrict.includes(nDist))) return false;
        }
        const emailKey = n.officerEmail.toLowerCase();
        if (seenEmails.has(emailKey)) return false;
        seenEmails.add(emailKey);
        return true;
      });
      return { success: true, notices: subordinateNotices };
    }

    const officerEmail = session.user.email.toLowerCase();
    const ownNotices = allNotices.filter(n => n.officerEmail.toLowerCase() === officerEmail);
    return { success: true, notices: ownNotices };
  } catch (err) {
    console.error("Error fetching retirement notices:", err);
    return { success: false, notices: [] };
  }
}

/**
 * District Collector approves or declines an officer's retirement notice.
 * Upon approval, officer status transitions to 'retired' and any open cases are relieved.
 */
export async function processRetirementNoticeServerAction(data: {
  noticeId: string;
  decision: "approved" | "rejected";
  officerEmail?: string;
  authorityRole?: string;
  officerName?: string;
}): Promise<{ success: boolean; error?: string; notice?: RetirementNotice }> {
  try {
    const session = await getVerifiedSessionServerAction();
    if (!session.authenticated || !session.user) {
      return { success: false, error: "Unauthorized: Chief session required." };
    }

    const roleStr = `${session.user.authorityRole || ""} ${session.user.role || ""}`.toLowerCase();
    const isChief = roleStr.includes("collector") || roleStr.includes("commissioner") || session.user.role === "chief";

    if (!isChief) {
      return { success: false, error: "Forbidden: Only the District Collector or Chief Secretary can sanction official retirement." };
    }

    let notice = activeRetirementNotices.find(n => n.id === data.noticeId);
    if (!notice) {
      try {
        const dbRes = await fetch(`${SUPABASE_URL}/rest/v1/retirement_notices?id=eq.${encodeURIComponent(data.noticeId)}&limit=1`, {
          headers: {
            "apikey": SUPABASE_ANON_KEY,
            "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
          },
          cache: "no-store",
        });
        if (dbRes.ok) {
          const rows = await dbRes.json();
          if (Array.isArray(rows) && rows.length > 0) {
            const r = rows[0];
            notice = {
              id: r.id,
              officerEmail: r.officer_email,
              officerName: r.officer_name,
              department: r.department,
              authorityRole: r.authority_role,
              serviceId: r.service_id,
              district: r.district,
              requestedAt: r.requested_at,
              effectiveDate: r.effective_date,
              reason: r.reason,
              status: r.status,
            };
            activeRetirementNotices.push(notice);
          }
        }
      } catch {}
    }
    if (!notice && data.officerEmail) {
      notice = {
        id: data.noticeId,
        officerEmail: data.officerEmail,
        officerName: data.officerName || data.officerEmail,
        department: "Administrative",
        authorityRole: data.authorityRole || "District Collector",
        serviceId: "TN-GOV",
        district: "Tamil Nadu",
        requestedAt: new Date().toISOString(),
        effectiveDate: new Date().toISOString().slice(0, 10),
        reason: "Official Superannuation",
        status: "pending",
      };
      activeRetirementNotices.push(notice);
    }
    if (!notice) {
      return { success: false, error: "Retirement notice record not found." };
    }

    // Protocol check: A District Collector's retirement can ONLY be sanctioned by the Chief Secretary to Government (IAS)
    const isNoticeFromCollector = (notice.authorityRole || "").toLowerCase().includes("collector") || (notice.authorityRole || "").toLowerCase().includes("magistrate");
    if (isNoticeFromCollector) {
      const chiefRole = (session.user.authorityRole || "").toLowerCase();
      const isIasChief = session.user.role === "chief" && (
        chiefRole === "" ||
        chiefRole.includes("chief secretary") ||
        (chiefRole.includes("ias") && !chiefRole.includes("p&ar") && !chiefRole.includes("personnel"))
      );
      if (!isIasChief) {
        return { success: false, error: "Constitutional Jurisdiction: Only the Chief Secretary to Government (IAS) holds the statutory power to approve or decline a District Collector's retirement." };
      }
    }

    notice.status = data.decision;
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/retirement_notices?id=eq.${encodeURIComponent(data.noticeId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ status: data.decision }),
      });
    } catch {}
    notice.decisionDate = new Date().toISOString();
    notice.decisionBy = session.user.role === "chief"
      ? `${session.user.username} (Chief Secretary to Government)`
      : `${session.user.username} (District Collector)`;

    const officerEmail = notice.officerEmail.toLowerCase();
    if (data.decision === "approved") {
      officerDutyStatusMap.set(officerEmail, "retired");
      // Persist retirement in Supabase users table so it survives cold starts & syncs across devices
      try {
        const currentRole = notice.authorityRole || "District Collector";
        const retiredRole = currentRole.toLowerCase().includes("retired")
          ? currentRole
          : `${currentRole} (Retired)`;
        await fetch(
          `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(officerEmail)}`,
          {
            method: "PATCH",
            headers: {
              "apikey": SUPABASE_ANON_KEY,
              "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
              "Content-Type": "application/json",
              "Prefer": "return=minimal",
            },
            body: JSON.stringify({ authority_role: retiredRole }),
          }
        );
      } catch (dbErr) {
        console.warn("Could not persist retired status to Supabase:", dbErr);
      }
      console.log(
        `SECURITY_AUDIT: timestamp=${new Date().toISOString()} event=OFFICER_RETIREMENT_SANCTIONED officer=${officerEmail} approvedBy=${session.user.email}`
      );
    } else {
      officerDutyStatusMap.set(officerEmail, "active");
      console.log(
        `SECURITY_AUDIT: timestamp=${new Date().toISOString()} event=OFFICER_RETIREMENT_DECLINED officer=${officerEmail} by=${session.user.email}`
      );
    }

    return { success: true, notice };
  } catch (err: any) {
    console.error("Error processing retirement decision:", err);
    return { success: false, error: "Failed to process retirement decision." };
  }
}

/**
 * Check an officer's duty status (active, pending, or retired)
 */
export async function getOfficerDutyStatusServerAction(email: string): Promise<{
  dutyStatus: "active" | "pending" | "retired";
  notice?: RetirementNotice;
}> {
  const cleanEmail = (email || "").toLowerCase().trim();
  const notice = activeRetirementNotices.find(n => n.officerEmail.toLowerCase() === cleanEmail && (n.status === "pending" || n.status === "approved"));
  
  if (notice?.status === "approved") {
    return { dutyStatus: "retired", notice };
  }
  if (notice?.status === "pending") {
    return { dutyStatus: "pending", notice };
  }
  const memStatus = officerDutyStatusMap.get(cleanEmail);
  if (memStatus) {
    return { dutyStatus: memStatus, notice };
  }

  // Check persisted retirement_notices in Supabase (survives serverless cold starts, refreshes, and cross-device logins)
  try {
    const noticeRes = await fetch(
      `${SUPABASE_URL}/rest/v1/retirement_notices?officer_email=eq.${encodeURIComponent(cleanEmail)}&order=requested_at.desc&limit=1`,
      {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        cache: "no-store",
      }
    );
    if (noticeRes.ok) {
      const noticeRows = await noticeRes.json();
      if (Array.isArray(noticeRows) && noticeRows.length > 0) {
        const row = noticeRows[0];
        const mappedNotice: RetirementNotice = {
          id: row.id,
          officerEmail: row.officer_email,
          officerName: row.officer_name,
          department: row.department,
          authorityRole: row.authority_role,
          serviceId: row.service_id,
          district: row.district,
          requestedAt: row.requested_at,
          effectiveDate: row.effective_date,
          reason: row.reason,
          status: row.status,
        };
        if (row.status === "pending") {
          officerDutyStatusMap.set(cleanEmail, "pending");
          return { dutyStatus: "pending", notice: mappedNotice };
        }
        if (row.status === "approved") {
          officerDutyStatusMap.set(cleanEmail, "retired");
          return { dutyStatus: "retired", notice: mappedNotice };
        }
        if (row.status === "rejected") {
          officerDutyStatusMap.set(cleanEmail, "active");
          return { dutyStatus: "active", notice: mappedNotice };
        }
      }
    }
  } catch {}

  // Fallback: check persisted retired status in Supabase users table
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(cleanEmail)}&select=authority_role`,
      {
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        },
        cache: "no-store",
      }
    );
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0]?.authority_role?.toLowerCase().includes("retired")) {
        officerDutyStatusMap.set(cleanEmail, "retired");
        return { dutyStatus: "retired", notice };
      }
    }
  } catch {}

  return { dutyStatus: "active", notice };
}

// ── Official Inter-District & Departmental Transfer System ────────────────────
export interface OfficerTransferRecord {
  id: string;
  officerEmail: string;
  officerName: string;
  fromDistrict: string;
  toDistrict: string;
  fromDepartment: string;
  toDepartment: string;
  fromRole: string;
  toRole: string;
  fromOffice?: string;
  toOffice?: string;
  orderNumber: string;
  reason?: string;
  transferredAt: string;
  transferredBy: string;
  acknowledged?: boolean;
}

const activeTransferRecords: OfficerTransferRecord[] = [];

/**
 * District Collector sanctions an official transfer for a field officer.
 * Safely updates jurisdiction in Supabase, relieves open caseload, and mints transfer record.
 */
export async function transferOfficerServerAction(data: {
  officerEmail: string;
  toDistrict: string;
  toDepartment: string;
  toRole: string;
  toOffice?: string;
  orderNumber: string;
  reason?: string;
}): Promise<{ success: boolean; error?: string; record?: OfficerTransferRecord }> {
  try {
    const session = await getVerifiedSessionServerAction();
    if (!session.authenticated || !session.user) {
      return { success: false, error: "Authentication required to sanction officer transfer." };
    }

    const roleStr = `${session.user.authorityRole || ""} ${session.user.role || ""}`.toLowerCase();
    const isDistrictHead =
      roleStr.includes("collector") ||
      roleStr.includes("magistrate") ||
      roleStr.includes("commissioner") ||
      session.user.role === "chief";

    if (!isDistrictHead) {
      return { success: false, error: "Unauthorized: Only the District Collector can sanction official transfers." };
    }

    const officerEmail = (data.officerEmail || "").toLowerCase().trim();
    if (!officerEmail) {
      return { success: false, error: "Officer email is required." };
    }

    const toDistrict = (data.toDistrict || "").trim();
    const toDepartment = (data.toDepartment || "").trim();
    const toRole = (data.toRole || "").trim();
    const orderNumber = (data.orderNumber || "").trim();

    if (!toDistrict || !toDepartment || !toRole || !orderNumber) {
      return { success: false, error: "Destination District, Department, Role, and G.O. Order No. are required." };
    }

    // 1. Fetch current officer data from Supabase
    let fromDistrict = session.user.district || "Tiruchirappalli";
    let fromDepartment = "Municipal Administration";
    let fromRole = "Field Officer";
    let fromOffice = "District Office";
    let officerName = "Field Officer";

    try {
      const userRes = await fetch(
        `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(officerEmail)}&select=*`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          },
          cache: "no-store",
        }
      );
      if (userRes.ok) {
        const rows = await userRes.json();
        if (rows && rows.length > 0) {
          const u = rows[0];
          fromDistrict = u.district || fromDistrict;
          fromDepartment = u.department || fromDepartment;
          fromRole = u.authority_role || fromRole;
          fromOffice = u.working_place || fromOffice;
          officerName = u.username || officerName;
        }
      }
    } catch (err) {
      console.warn("Could not retrieve officer source details:", err);
    }

    const toOffice = (data.toOffice || `${toDistrict} Municipal Administrative Complex`).trim();

    // 2. Persist transfer in Supabase users table
    try {
      await fetch(
        `${SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(officerEmail)}`,
        {
          method: "PATCH",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            district: toDistrict,
            department: toDepartment,
            authority_role: toRole,
            working_place: toOffice,
          }),
        }
      );
    } catch (err) {
      console.error("Failed to update officer district in Supabase:", err);
    }

    // 3. Relieve all active open grievances in the previous district to avoid abandoned complaints
    try {
      const { relieveOfficerActiveCasesServerAction } = await import("./complaintActions");
      await relieveOfficerActiveCasesServerAction(officerEmail, orderNumber, fromDistrict);
    } catch (err) {
      console.error("Error relieving active cases on transfer:", err);
    }

    // 4. Create and cache official transfer record
    const record: OfficerTransferRecord = {
      id: `TRF-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      officerEmail,
      officerName,
      fromDistrict,
      toDistrict,
      fromDepartment,
      toDepartment,
      fromRole,
      toRole,
      fromOffice,
      toOffice,
      orderNumber,
      reason: (data.reason || "Administrative Routine Transfer").slice(0, 300),
      transferredAt: new Date().toISOString(),
      transferredBy: `${session.user.username} (District Collector)`,
      acknowledged: false,
    };

    activeTransferRecords.unshift(record);

    // 5. If the current logged-in user was transferred, update their active cryptographic session cookie
    if (session.user.email.toLowerCase() === officerEmail) {
      await setAuthCookie({
        ...session.user,
        district: toDistrict,
        department: toDepartment,
        authorityRole: toRole,
        workingPlace: toOffice,
      });
    }

    console.log(
      `SECURITY_AUDIT: timestamp=${new Date().toISOString()} event=OFFICER_TRANSFERRED officer=${officerEmail} fromDistrict=${fromDistrict} toDistrict=${toDistrict} orderNumber=${orderNumber} by=${session.user.email}`
    );

    return { success: true, record };
  } catch (err: any) {
    console.error("Transfer sanction error:", err);
    return { success: false, error: "Failed to execute officer transfer. Please try again." };
  }
}

/**
 * Fetch latest transfer notice for an officer
 */
export async function getOfficerTransferRecordServerAction(email?: string): Promise<{
  success: boolean;
  record?: OfficerTransferRecord;
}> {
  try {
    const session = await getVerifiedSessionServerAction();
    const targetEmail = (email || session.user?.email || "").toLowerCase().trim();
    if (!targetEmail) return { success: false };

    const record = activeTransferRecords.find(r => r.officerEmail.toLowerCase() === targetEmail);
    return { success: true, record };
  } catch {
    return { success: false };
  }
}

/**
 * Acknowledge an official transfer order upon entering command center
 */
export async function acknowledgeTransferNoticeServerAction(transferId: string): Promise<{ success: boolean }> {
  try {
    const record = activeTransferRecords.find(r => r.id === transferId);
    if (record) {
      record.acknowledged = true;
    }
    return { success: true };
  } catch {
    return { success: false };
  }
}

// ── Fort St. George → District Collector Executive Directives ────────────────
export interface ChiefDirective {
  id: string;
  district: string;
  subject: string;
  message: string;
  priority: "Normal" | "Important" | "Critical";
  issuedByName: string;
  issuedByRole: string;
  issuedAt: string;
}

const activeChiefDirectives: ChiefDirective[] = [];

/**
 * Chief Secretary (IAS) or CMO Grievance Cell issues an official directive to a District Collector.
 */
export async function issueChiefDirectiveServerAction(data: {
  district: string;
  subject: string;
  message: string;
  priority: "Normal" | "Important" | "Critical";
}): Promise<{ success: boolean; directive?: ChiefDirective; error?: string }> {
  try {
    const session = await getVerifiedSessionServerAction();
    if (!session.authenticated || !session.user) {
      return { success: false, error: "Authentication required to issue a Chief Directive." };
    }

    const chiefAuth = (session.user.authorityRole || "").toLowerCase();
    const canIssue =
      session.user.role === "chief" && (
        chiefAuth === "" ||
        chiefAuth.includes("chief secretary") ||
        (chiefAuth.includes("ias") && !chiefAuth.includes("p&ar") && !chiefAuth.includes("personnel")) ||
        chiefAuth.includes("cmo") ||
        chiefAuth.includes("chief minister") ||
        chiefAuth.includes("special secretary")
      );

    if (!canIssue) {
      return {
        success: false,
        error: "Access Denied: Only the Chief Secretary (IAS) or CMO Grievance Cell can issue District Collector directives.",
      };
    }

    const district = (data.district || "").trim();
    const subject = (data.subject || "").trim().slice(0, 180);
    const message = (data.message || "").trim().slice(0, 1000);
    if (!district || !subject || !message) {
      return { success: false, error: "District, subject, and directive instructions are required." };
    }

    const directive: ChiefDirective = {
      id: `CDIR-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      district,
      subject,
      message,
      priority: data.priority || "Important",
      issuedByName: session.user.username || "Chief Authority",
      issuedByRole: session.user.authorityRole || "Chief Secretary to Government (IAS)",
      issuedAt: new Date().toISOString(),
    };

    activeChiefDirectives.unshift(directive);
    return { success: true, directive };
  } catch (err) {
    console.error("Error issuing Chief Directive:", err);
    return { success: false, error: "Failed to dispatch directive." };
  }
}

/**
 * Fetch Fort St. George directives for a District Collector (filtered by district) or Chief.
 */
export async function getChiefDirectivesServerAction(targetDistrict?: string): Promise<{
  success: boolean;
  directives: ChiefDirective[];
}> {
  try {
    const session = await getVerifiedSessionServerAction();
    if (!session.authenticated || !session.user) {
      return { success: false, directives: [] };
    }

    if (session.user.role === "chief") {
      if (targetDistrict) {
        const filtered = activeChiefDirectives.filter(
          d => d.district.toLowerCase() === targetDistrict.toLowerCase()
        );
        return { success: true, directives: filtered };
      }
      return { success: true, directives: [...activeChiefDirectives] };
    }

    const roleStr = `${session.user.authorityRole || ""} ${session.user.role || ""}`.toLowerCase();
    const isCollector = roleStr.includes("collector") || roleStr.includes("magistrate");
    if (!isCollector) {
      return { success: true, directives: [] };
    }

    const district = (targetDistrict || session.user.district || "").trim().toLowerCase();
    const districtDirectives = activeChiefDirectives.filter(
      d => d.district.toLowerCase() === district
    );
    return { success: true, directives: districtDirectives };
  } catch (err) {
    console.error("Error fetching Chief Directives:", err);
    return { success: false, directives: [] };
  }
}


