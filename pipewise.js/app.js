
/* =========================================================
   PIPEWISE APP.JS — CLEAN RECODE
   PART 1: CONFIG + AUTH + ROLES + ACCESS + PLAN LIMITS
   ========================================================= */

/* =========================================================
   1. CONFIGURATION
   ========================================================= */

const SUPABASE_URL =
  "https://cgeqmyeridxutpsimhym.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_QIU2m6XCLptlzqCERsQcBw_7iaUOBec".trim();

const STORAGE_BUCKET = "Helfola";

const MAX_KNOWLEDGE_PHOTO_SIZE = 8 * 1024 * 1024;
const MAX_KNOWLEDGE_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_INSPECTION_PHOTO_SIZE = 8 * 1024 * 1024;

const PIPEWISE_PLAN_LIMITS = {
  basic: {
    name: "Basic",
    price: 99,
    users: 3,
    managers: 1,
    customers: 200,
    inspections: 100,
    photos_per_inspection: 10,
    pdfs: 100,
    history_months: 12,
    custom_logo_in_pdf: false
  },
  essential: {
    name: "Essential",
    price: 199,
    users: 10,
    managers: 3,
    customers: 1000,
    inspections: 500,
    photos_per_inspection: 20,
    pdfs: 500,
    history_months: 36,
    custom_logo_in_pdf: true
  },
  pro: {
    name: "Pro",
    price: 299,
    users: 25,
    managers: 5,
    customers: 10000,
    inspections: 2000,
    photos_per_inspection: 30,
    pdfs: 2000,
    history_months: null,
    custom_logo_in_pdf: true
  }
};


const PIPEWISE_SETUP_OPTIONS = {
  basic: {
    name: "Basic Setup",
    fee: 499,
    allowedPlans: ["basic"]
  },
  essential: {
    name: "Essential Setup",
    fee: 499,
    allowedPlans: ["essential"]
  },
  pro: {
    name: "Pro Setup",
    fee: 999,
    allowedPlans: ["pro"]
  }
};



const PIPEWISE_PUBLIC_PAGES = new Set([
  "",
  "index.html",
  "owner-login.html",
  "employee-login.html",
  "forgot-password.html",
  "signup.html",
  "reset-password.html",
  "accept-invitation.html",
  "terms.html",
  "privacy.html",
  "refund.html"
]);


const PIPEWISE_PAGE_PERMISSIONS = {
  "dashboard.html": null,

  // ADD THESE TWO LINES
  "customer.html": "view_customers",
   "add-customer.html": "add_customer",
"onboarding.html": "view_team",
  "team.html": "view_team",
  "team-progress.html": "view_team",
  "inspection.html": "view_inspections",
  "inspection-history.html": "view_inspections",
  "knowledge.html": "view_knowledge",
  "add-knowledge.html": "add_knowledge",
  "knowledge-details.html": "view_knowledge",
  "guidance.html": "view_guidance",
  "apprentice.html": "view_apprentice",
  "settings.html": "view_settings"
};
const PIPEWISE_ACTION_PERMISSIONS = {
  view_customers: "view_customers",
  add_customer: "add_customer",
  delete_customer: "delete_customer",
  view_inspections: "view_inspections",
  add_inspection: "add_inspection",
  update_inspection: "update_inspection",
  delete_inspection: "delete_inspection",
  view_knowledge: "view_knowledge",
  add_knowledge: "add_knowledge", 
  knowledge_details: "view_knowledge",
  delete_knowledge: "delete_knowledge",
  view_team: "view_team",
  invite_team: "invite_team",
  manage_team: "manage_team",
  view_settings: "view_settings",
  manage_settings: "manage_settings",
  view_guidance: "view_guidance",
  view_apprentice: "view_apprentice",
  view_reports: "view_reports",
  generate_pdf: "generate_pdf"
};


/* =========================================================
   2. GLOBAL STATE
   ========================================================= */

let supabaseClient = null;
let authListenerRegistered = false;
let accessCheckRunning = false;

let membershipCache = null;
let permissionCache = null;
let companyCache = null;

let membershipCacheUserId = null;
let permissionCacheUserId = null;
let companyCacheId = null;

window.PipewiseAuthState = {
  userId: null,
  role: null,
  companyId: null,
  authenticated: false
};

window.pipewiseSetupFeeStatus = null;


/* =========================================================
   3. DATABASE INITIALIZATION
   ========================================================= */

if (
  window.pipewiseDB &&
  typeof window.pipewiseDB.auth?.getSession === "function"
) {
  supabaseClient = window.pipewiseDB;
} else if (
  window.supabase &&
  typeof window.supabase.createClient === "function" &&
  SUPABASE_URL &&
  SUPABASE_PUBLISHABLE_KEY
) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );

  window.pipewiseDB = supabaseClient;
}

function getSupabase() {
  const client = window.pipewiseDB || supabaseClient;

  if (
    !client ||
    typeof client.from !== "function" ||
    !client.auth
  ) {
    throw new Error(
      "Pipewise database is not initialized. Check Supabase configuration."
    );
  }

  return client;
}


/* =========================================================
   4. GENERAL HELPERS
   ========================================================= */

function $(id) {
  return document.getElementById(id);
}

function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function normalizePlan(plan) {
  const value = normalizeRole(plan);

  if (["starter", "basic"].includes(value)) return "basic";

  if (
    ["essential", "standard", "growth"].includes(value)
  ) {
    return "essential";
  }

  if (["pro", "professional"].includes(value)) {
    return "pro";
  }

  return value;
}

f
function getPageName() {
  let name =
    window.location.pathname
      .split("/")
      .filter(Boolean)
      .pop() || "index.html";

  name = name.toLowerCase();

  // Restore .html for Cloudflare clean URLs
  if (!name.includes(".")) {
    name += ".html";
  }

  return name;
}


function redirectTo(page) {
  if (!page) return;

  const target = "/" + String(page).replace(/^\/+/, "");

  window.location.replace(target);
}


function getLoginPageForCurrentPage() {
  const role = normalizeRole(
    window.PipewiseAuthState?.role
  );

  return role === "owner"
    ? "owner-login.html"
    : "employee-login.html";
}

function makeSafeFileName(fileName) {
  return String(fileName || "file")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
}

function normalizeFiles(files) {
  if (!files) return [];
  if (files instanceof File) return [files];
  return Array.from(files);
}

function isCompanyOwner(membership) {
  return normalizeRole(membership?.role) === "owner";
}

function requireMembership(membership) {
  if (!membership?.companyId) {
    throw new Error(
      "Your account is not linked to a company."
    );
  }

  return membership;
}

function showPipewiseMessage(
  message,
  type = "success"
) {
  if (typeof window.pipewiseToast === "function") {
    window.pipewiseToast(message, type);
  } else {
    console.log(`[Pipewise ${type}]`, message);
  }
}

function friendlyError(
  error,
  fallback = "Something went wrong. Please try again."
) {
  const message = String(
    error?.message || ""
  ).toLowerCase();

  if (
    message.includes("invalid login credentials") ||
    message.includes("invalid credentials")
  ) {
    return "Email or password is incorrect.";
  }

  if (message.includes("email not confirmed")) {
    return "Please confirm your email address before signing in.";
  }

  if (message.includes("password should be")) {
    return "Please choose a stronger password.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("network")
  ) {
    return "Connection problem. Check your internet and try again.";
  }

  if (
    message.includes("row-level security") ||
    message.includes("permission denied") ||
    message.includes("not authorized") ||
    message.includes("not allowed")
  ) {
    return "You do not have permission to perform this action.";
  }

  if (message.includes("duplicate key")) {
    return "This record already exists.";
  }

  return fallback;
}

function updatePipewiseAuthState(user, membership) {
  window.PipewiseAuthState = {
    userId: user?.id || null,
    role: membership?.role || null,
    companyId: membership?.companyId || null,
    authenticated: Boolean(
      user?.id && membership?.companyId
    )
  };
}

function invalidateCompanyCache() {
  membershipCache = null;
  permissionCache = null;
  companyCache = null;

  membershipCacheUserId = null;
  permissionCacheUserId = null;
  companyCacheId = null;

  window.pipewiseSetupFeeStatus = null;
}

function clearPipewiseAuthCache() {
  invalidateCompanyCache();

  window.PipewiseAuthState = {
    userId: null,
    role: null,
    companyId: null,
    authenticated: false
  };

  const keyPattern =
    /^(pipewise:|pipewise_|pw_|helfola:)/i;

  for (const storage of [
    window.localStorage,
    window.sessionStorage
  ]) {
    try {
      const keys = [];

      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && keyPattern.test(key)) keys.push(key);
      }

      keys.forEach(key => {
        if (key !== "pipewise:auth-event") {
          storage.removeItem(key);
        }
      });
    } catch (error) {
      console.warn("Unable to clear app cache:", error);
    }
  }
}


/* =========================================================
   5. AUTHENTICATION
   ========================================================= */


async function getCurrentUser() {
  try {
    const { data, error } =
      await getSupabase().auth.getUser();

    if (error) {
      console.error(
        "[PIPEWISE AUTH ERROR] getUser failed:",
        error
      );
      throw error;
    }

    if (!data?.user) {
      console.error(
        "[PIPEWISE AUTH ERROR] Supabase returned no user."
      );
    }

    return data?.user || null;

  } catch (error) {
    console.error(
      "[PIPEWISE AUTH FATAL ERROR]",
      error
    );
    throw error;
  }
}

async function getCurrentSession() {
  const { data, error } =
    await getSupabase().auth.getSession();

  if (error) throw error;
  return data?.session || null;
}

async function loginUser(email, password) {
  if (!email?.trim() || !password) {
    throw new Error(
      "Enter your email address and password."
    );
  }

  const { data, error } =
    await getSupabase().auth.signInWithPassword({
      email: email.trim(),
      password
    });

  if (error) throw error;

  invalidateCompanyCache();
  return data;
}

async function signupUser(email, password) {
  if (!email?.trim() || !password) {
    throw new Error(
      "Enter your email address and password."
    );
  }

  if (password.length < 8) {
    throw new Error(
      "Password must contain at least 8 characters."
    );
  }

  const { data, error } =
    await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: new URL(
          "owner-login.html",
          window.location.href
        ).href
      }
    });

  if (error) throw error;
  return data;
}

async function loginWithGoogle() {
  invalidateCompanyCache();

  const { data, error } =
    await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: new URL(
          "owner-login.html",
          window.location.href
        ).href,
        queryParams: {
          prompt: "select_account"
        }
      }
    });

  if (error) throw error;
  return data;
}

async function resetPassword(email) {
  if (!email?.trim()) {
    throw new Error("Enter your email address first.");
  }

  const { data, error } =
    await getSupabase().auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: new URL(
          "reset-password.html",
          window.location.href
        ).href
      }
    );

  if (error) throw error;
  return data;
}

async function updateUserPassword(newPassword) {
  if (!newPassword || newPassword.length < 8) {
    throw new Error(
      "Your new password must contain at least 8 characters."
    );
  }

  const { data, error } =
    await getSupabase().auth.updateUser({
      password: newPassword
    });

  if (error) throw error;
  return data;
}


/* =========================================================
   6. COMPANY MEMBERSHIP
   ========================================================= */

async function getCurrentMembership(forceRefresh = false) {
  const client = getSupabase();
  const user = await getCurrentUser();

  if (!user) {
    invalidateCompanyCache();
    return null;
  }

  if (
    membershipCache &&
    membershipCacheUserId === user.id &&
    !forceRefresh
  ) {
    return membershipCache;
  }

  const { data, error } = await client
    .from("company_members")
    .select("user_id, company_id, role")
    .eq("user_id", user.id);

  if (error) throw error;

  const memberships = data || [];

  if (!memberships.length) {
    invalidateCompanyCache();
    return null;
  }

  if (memberships.length !== 1) {
    invalidateCompanyCache();
    throw new Error(
      "Your account is linked to multiple companies. Please contact support."
    );
  }

  const row = memberships[0];

  if (!row.company_id || !row.role) {
    invalidateCompanyCache();
    throw new Error(
      "Your company membership is incomplete."
    );
  }

  membershipCache = {
    user,
    userId: user.id,
    companyId: row.company_id,
    role: normalizeRole(row.role)
  };

  membershipCacheUserId = user.id;

  updatePipewiseAuthState(user, membershipCache);

  return membershipCache;
}

async function getCurrentCompany(forceRefresh = false) {
  const membership = requireMembership(
    await getCurrentMembership(forceRefresh)
  );

  if (
    companyCache &&
    companyCacheId === membership.companyId &&
    !forceRefresh
  ) {
    return companyCache;
  }

  const { data, error } = await getSupabase()
    .from("companies")
    .select("*")
    .eq("id", membership.companyId)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error(
      "Company workspace could not be found."
    );
  }

  companyCache = data;
  companyCacheId = membership.companyId;

  return data;
}


/* =========================================================
   7. CUSTOM ROLE PERMISSIONS
   ========================================================= */

async function getCurrentRolePermissions(
  forceRefresh = false
) {
  const membership = requireMembership(
    await getCurrentMembership(forceRefresh)
  );

  if (isCompanyOwner(membership)) {
    permissionCache = {};
    permissionCacheUserId = membership.userId;
    return permissionCache;
  }

  if (
    permissionCache &&
    permissionCacheUserId === membership.userId &&
    !forceRefresh
  ) {
    return permissionCache;
  }

  const { data, error } = await getSupabase()
    .from("company_roles")
    .select("role_name, permissions")
    .eq("company_id", membership.companyId);

  if (error) throw error;

  const matchedRole = (data || []).find(role =>
    normalizeRole(role.role_name) === membership.role
  );

  if (!matchedRole) {
    permissionCache = {};
    permissionCacheUserId = membership.userId;
    return permissionCache;
  }

  const value = matchedRole.permissions;

  permissionCache =
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
      ? value
      : Array.isArray(value)
        ? value
        : {};

  permissionCacheUserId = membership.userId;

  return permissionCache;
}

function permissionValue(permissions, permissionName) {
  if (!permissions || !permissionName) return false;

  if (Array.isArray(permissions)) {
    return permissions.includes(permissionName);
  }

  if (typeof permissions !== "object") return false;

  if (permissions[permissionName] === true) {
    return true;
  }

  if (
    permissions.permissions &&
    permissions.permissions !== permissions
  ) {
    return permissionValue(
      permissions.permissions,
      permissionName
    );
  }

  return false;
}

async function hasPermission(permissionName) {
  if (!permissionName) return false;

  const membership = await getCurrentMembership();
  if (!membership) return false;

  if (isCompanyOwner(membership)) return true;

  const permissions =
    await getCurrentRolePermissions();

  return permissionValue(
    permissions,
    permissionName
  );
}

async function assertPermission(permissionName) {
  if (!permissionName) {
    throw new Error("Permission name is required.");
  }

  const membership = requireMembership(
    await getCurrentMembership()
  );

  if (isCompanyOwner(membership)) return true;

  const permissions =
    await getCurrentRolePermissions();

  if (
    !permissionValue(permissions, permissionName)
  ) {
    throw new Error(
      "You do not have permission to perform this action."
    );
  }

  return true;
}

async function assertCompanyAction(permissionName) {
  const membership = requireMembership(
    await getCurrentMembership()
  );

  await assertPermission(permissionName);
  return membership;
}


/* =========================================================
   8. PAGE ACCESS PROTECTION
   ========================================================= */


async function checkPageAccess() {
  if (accessCheckRunning) {
    console.warn("[Pipewise Debug] Access check already running");
    return false;
  }

  accessCheckRunning = true;

  try {
    const page = getPageName();
    console.log("[Pipewise Debug] Current page:", page);

    if (PIPEWISE_PUBLIC_PAGES.has(page)) {
      console.log("[Pipewise Debug] Public page: allowed");
      return true;
    }

    console.log("[Pipewise Debug] Checking Supabase session...");

    const session = await getCurrentSession();

    console.log("[Pipewise Debug] Session exists:", !!session);
    console.log("[Pipewise Debug] Session user exists:", !!session?.user);

    if (!session?.user) {
      console.error("[Pipewise Debug] No active session");
      redirectTo("owner-login.html");
      return false;
    }

    console.log("[Pipewise Debug] Checking company membership...");

    const membership = await getCurrentMembership(true);

    console.log("[Pipewise Debug] Membership exists:", !!membership);
    console.log("[Pipewise Debug] Company ID exists:", !!membership?.companyId);
    console.log("[Pipewise Debug] Role:", membership?.role || "none");

    if (!membership) {
      console.error("[Pipewise Debug] No company membership");
      redirectTo("employee-login.html");
      return false;
    }

    if (page === "dashboard.html") {
      console.log("[Pipewise Debug] Dashboard access allowed");
      return true;
    }

    const requiredPermission =
      PIPEWISE_PAGE_PERMISSIONS[page];

    if (
      !Object.prototype.hasOwnProperty.call(
        PIPEWISE_PAGE_PERMISSIONS,
        page
      )
    ) {
      console.error("[Pipewise Debug] Page permission not configured:", page);
      redirectTo("dashboard.html");
      return false;
    }

    if (!requiredPermission) {
      console.log("[Pipewise Debug] No additional permission required");
      return true;
    }

    console.log("[Pipewise Debug] Checking permission:", requiredPermission);

    const allowed = await hasPermission(requiredPermission);

    console.log("[Pipewise Debug] Permission allowed:", allowed);

    if (!allowed) {
      console.error("[Pipewise Debug] Permission denied");
      redirectTo("dashboard.html");
      return false;
    }

    console.log("[Pipewise Debug] Page access allowed");
    return true;

  } catch (error) {
    console.error("[Pipewise Debug] ACCESS CHECK ERROR:", error);
    throw error;

  } finally {
    accessCheckRunning = false;
  }
}


async function protectDashboard() {
  return checkPageAccess();
}

async function applyPipewiseNavigationPermissions() {
  const elements = document.querySelectorAll(
    "[data-permission], [data-requires-permission]"
  );

  for (const element of elements) {
    const permission =
      element.dataset.permission ||
      element.dataset.requiresPermission;

    if (!permission) continue;

    const allowed = await hasPermission(permission);

    element.hidden = !allowed;
    element.setAttribute(
      "aria-hidden",
      allowed ? "false" : "true"
    );
  }
}


/* =========================================================
   9. PLAN HELPERS
   ========================================================= */

function getCompanyPlan(company) {
  const plan = normalizePlan(company?.plan);

  if (!PIPEWISE_PLAN_LIMITS[plan]) {
    throw new Error(
      "Company plan is missing or invalid. Please contact support."
    );
  }

  return plan;
}

function getPlanLimit(limitName, company = companyCache) {
  if (!company) {
    throw new Error(
      "Company plan has not been loaded."
    );
  }

  const plan = getCompanyPlan(company);
  const value = PIPEWISE_PLAN_LIMITS[plan][limitName];

  if (value === undefined) {
    throw new Error(
      `Unknown plan limit: ${limitName}`
    );
  }

  return value;
}

async function assertWithinPlanLimit(
  limitName,
  currentUsage,
  additional = 1
) {
  const company = await getCurrentCompany();
  const limit = getPlanLimit(limitName, company);

  if (limit === null) return true;

  if (
    !Number.isFinite(Number(currentUsage)) ||
    !Number.isFinite(Number(additional))
  ) {
    throw new Error(
      "Unable to verify current plan usage."
    );
  }

  if (
    Number(currentUsage) + Number(additional) >
    Number(limit)
  ) {
    throw new Error(
      `Your ${getCompanyPlan(company)} plan limit for ${limitName.replaceAll("_", " ")} has been reached.`
    );
  }

  return true;
}

/* =========================================================
   PIPEWISE 30-DAY FREE TRIAL
   ========================================================= */

const PIPEWISE_TRIAL_LIMITS = {
  customers: 5,
  inspections: 5,
  knowledge: 5,
  employees: 2,
  days: 30
};

let pipewiseTrialCache = null;
let pipewiseTrialCacheCompanyId = null;


/* LOAD TRIAL STATUS */

async function getPipewiseTrialStatus(forceRefresh = false) {
  const membership = requireMembership(
    await getCurrentMembership()
  );

  if (
    pipewiseTrialCache &&
    pipewiseTrialCacheCompanyId === membership.companyId &&
    !forceRefresh
  ) {
    return pipewiseTrialCache;
  }

  const company = await getCurrentCompany(forceRefresh);

  const usageResult = await getSupabase()
    .from("company_trial_usage")
    .select("*")
    .eq("company_id", membership.companyId)
    .maybeSingle();

  if (usageResult.error) throw usageResult.error;

  const now = Date.now();
const members = await getCompanyMembers();
  const startedAt = company.trial_started_at
    ? new Date(company.trial_started_at).getTime()
    : null;

  const endsAt = company.trial_ends_at
    ? new Date(company.trial_ends_at).getTime()
    : null;

  let status = normalizeRole(company.trial_status);

  if (
    status === "active" &&
    endsAt &&
    now >= endsAt
  ) {
    status = "expired";
  }

  const result = {
    status,
    startedAt: company.trial_started_at || null,
    endsAt: company.trial_ends_at || null,

    isActive: status === "active",
    isExpired: status === "expired",

    usage: {
      customers: Number(
        usageResult.data?.customers_used || 0
      ),
      inspections: Number(
        usageResult.data?.inspections_used || 0
      ),
      knowledge: Number(
        usageResult.data?.knowledge_used || 0
      ),
      employees: members.filter(
  member => normalizeRole(member.role) !== "owner"
).length
      
    },

    limits: PIPEWISE_TRIAL_LIMITS
  };

  pipewiseTrialCache = result;
  pipewiseTrialCacheCompanyId = membership.companyId;

  return result;
}


/* ACTIVATE TRIAL */

async function activatePipewiseTrial() {
  const membership = requireMembership(
    await getCurrentMembership(true)
  );

  if (!isCompanyOwner(membership)) {
    throw new Error(
      "Only the company owner can activate the free trial."
    );
  }

  const current = await getPipewiseTrialStatus(true);

  if (current.isActive || current.isExpired) {
    throw new Error(
      "This company's free trial has already started or expired."
    );
  }

  const { data, error } = await getSupabase().rpc(
    "activate_pipewise_trial",
    {
      p_company_id: membership.companyId
    }
  );

  if (error) throw error;

  pipewiseTrialCache = null;

  const updated = await getPipewiseTrialStatus(true);

  showPipewiseMessage(
    "Your 30-day Pipewise free trial is now active.",
    "success"
  );

  return {
    response: data,
    trial: updated
  };
}


/* CHECK TRIAL ACCESS */

async function assertPipewiseTrialAccess(
  resource = null
) {
  const membership = requireMembership(
    await getCurrentMembership()
  );

  const trial = await getPipewiseTrialStatus();

  // Paid/non-trial account: use existing plan rules.
  if (
    trial.status !== "active" &&
    trial.status !== "expired"
  ) {
    return true;
  }

  if (trial.isExpired) {
    throw new Error(
      "Your 30-day free trial has expired. Upgrade your plan to continue creating new records."
    );
  }

  if (!resource) return true;

  if (
    !Object.prototype.hasOwnProperty.call(
      PIPEWISE_TRIAL_LIMITS,
      resource
    )
  ) {
    throw new Error("Invalid trial resource.");
  }

  const { data, error } = await getSupabase().rpc(
    "check_pipewise_trial_limit",
    {
      p_company_id: membership.companyId,
      p_resource: resource
    }
  );

  if (error) throw error;

  const result = Array.isArray(data) ? data[0] : data;

  if (!result || result.allowed !== true) {
    throw new Error(
      `Your free trial limit for ${resource} has been reached. Upgrade your plan to continue.`
    );
  }

  return true;
}


/* TRIAL STATUS DISPLAY DATA */

async function getPipewiseTrialSummary() {
  const trial = await getPipewiseTrialStatus();

  const remainingDays = trial.endsAt
    ? Math.max(
        0,
        Math.ceil(
          (new Date(trial.endsAt).getTime() - Date.now()) /
          (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  return {
    ...trial,
    remainingDays
  };
}
/* =========================================================
   10. COMPANY USAGE + CAPACITY
   ========================================================= */

async function countRows(query) {
  const { count, error } = await query;

  if (error) throw error;

  return Number(count || 0);
}

async function getCompanyMembers() {
  const membership = requireMembership(
    await getCurrentMembership()
  );

  const { data, error } = await getSupabase()
    .from("company_members")
    .select("user_id, company_id, role, created_at")
    .eq("company_id", membership.companyId);

  if (error) throw error;

  return data || [];
}

async function getCompanyUsage() {
  const membership = requireMembership(
    await getCurrentMembership()
  );

  const client = getSupabase();

  const [members, customersCount] = await Promise.all([
    getCompanyMembers(),

    countRows(
      client
        .from("customers")
        .select("id", { count: "exact", head: true })
        .eq("company_id", membership.companyId)
    )
  ]);

  const firstDay = new Date();
  firstDay.setDate(1);
  firstDay.setHours(0, 0, 0, 0);

  const customerResult = await client
    .from("customers")
    .select("id")
    .eq("company_id", membership.companyId);

  if (customerResult.error) throw customerResult.error;

  const customerIds =
    (customerResult.data || []).map(row => row.id);

  let inspectionsCount = 0;

  if (customerIds.length) {
    inspectionsCount = await countRows(
      client
        .from("inspections")
        .select("id", { count: "exact", head: true })
        .in("customer_id", customerIds)
        .gte("created_at", firstDay.toISOString())
    );
  }

  return {
    users: members.length,
    managers: members.filter(
      member =>
        normalizeRole(member.role) === "manager"
    ).length,
    customers: customersCount,
    inspections: inspectionsCount
  };
}

async function assertUserCapacity(additional = 1) {
  // Check trial expiry. Employee limit is enforced by the database trigger.
  await assertPipewiseTrialAccess();

  const usage = await getCompanyUsage();

  return assertWithinPlanLimit(
    "users",
    usage.users,
    additional
  );
}

async function assertManagerCapacity(additional = 1) {
  const usage = await getCompanyUsage();

  return assertWithinPlanLimit(
    "managers",
    usage.managers,
    additional
  );
}

async function assertCustomerCapacity(additional = 1) {
  const usage = await getCompanyUsage();

  return assertWithinPlanLimit(
    "customers",
    usage.customers,
    additional
  );
}

async function assertInspectionCapacity(additional = 1) {
  const usage = await getCompanyUsage();

  return assertWithinPlanLimit(
    "inspections",
    usage.inspections,
    additional
  );
}

async function assertInspectionPhotoCapacity(
  inspectionId,
  additional = 1
) {
  if (!inspectionId) {
    throw new Error("Inspection ID is required.");
  }

  const client = getSupabase();

  const { count, error } = await client
    .from("inspection_photos")
    .select("id", { count: "exact", head: true })
    .eq("inspection_id", inspectionId);

  if (error) throw error;

  return assertWithinPlanLimit(
    "photos_per_inspection",
    Number(count || 0),
    additional
  );
}


/* =========================================================
   11. SETUP FEE VALIDATION
   ========================================================= */

function getSetupOption(optionName) {
  const option =
    PIPEWISE_SETUP_OPTIONS[
      normalizeRole(optionName)
    ];

  if (!option) {
    throw new Error("Invalid setup option.");
  }

  return option;
}

function getSetupFeeAmount(company) {
  const amount = Number(
    company?.setup_fee_amount ?? 0
  );

  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(
      "Company setup fee amount is invalid."
    );
  }

  return amount;
}

function validateSetupOption(optionName, planName) {
  const option = getSetupOption(optionName);
  const plan = normalizePlan(planName);

  if (!option.allowedPlans.includes(plan)) {
    throw new Error(
      `${option.name} is not available for the ${plan} plan.`
    );
  }

  return option;
}

async function loadPipewiseSetupFeeStatus(
  forceRefresh = false
) {
  const company = await getCurrentCompany(forceRefresh);

  const amount = getSetupFeeAmount(company);
  const status = normalizeRole(
    company.setup_fee_status
  );

  const paidAt = company.setup_fee_paid_at || null;

  const isPaid =
    amount === 0 ||
    (
      status === "paid" &&
      Boolean(paidAt)
    );

  const result = {
    amount,
    status,
    paidAt,
    isPaid,
    isPending: amount > 0 && !isPaid
  };

  window.pipewiseSetupFeeStatus = result;

  return result;
}

function isPipewiseSetupFeePending() {
  return Boolean(
    window.pipewiseSetupFeeStatus?.isPending
  );
}

async function assertPipewiseSetupFeePaid() {
  // An active 30-day trial is not blocked by a paid-plan setup fee.
  // Trial resource limits are still enforced separately by assertPipewiseTrialAccess().
  const trial = await getPipewiseTrialStatus();
  if (trial.isActive) return true;

  const result =
    await loadPipewiseSetupFeeStatus();

  if (!result.isPaid) {
    throw new Error(
      "Your one-time setup fee is pending. Complete setup payment to continue."
    );
  }

  return true;
}

async function applyPipewiseSetupFeeRestrictions() {
  const result =
    await loadPipewiseSetupFeeStatus();

  const writeActions = document.querySelectorAll(
    "[data-setup-required]"
  );

  writeActions.forEach(element => {
    element.disabled = !result.isPaid;
    element.setAttribute(
      "aria-disabled",
      result.isPaid ? "false" : "true"
    );
  });

  return result;
}


/* =========================================================
   12. AUTH ROUTING + LOGOUT
   ========================================================= */

async function routeAuthenticatedUser() {
  const session = await getCurrentSession();

  if (!session?.user) {
    updatePipewiseAuthState(null, null);
    return false;
  }

  const membership =
    await getCurrentMembership(true);

  if (!membership) {
    updatePipewiseAuthState(session.user, null);
    return false;
  }

  redirectTo("dashboard.html");
  return true;
}

async function validateLoginPageRole() {
  const page = getPageName();

  if (
    page !== "owner-login.html" &&
    page !== "employee-login.html"
  ) {
    return false;
  }

  const session = await getCurrentSession();

  if (!session?.user) return false;

  const membership =
    await getCurrentMembership(true);

  if (!membership) {
    updatePipewiseAuthState(session.user, null);

    showPipewiseMessage(
      "Your account is not linked to a company. Accept your invitation or contact the company owner.",
      "warning"
    );

    return false;
  }

  redirectTo("dashboard.html");
  return true;
}

function notifyPipewiseOtherTabs(
  eventName,
  loginPage = "owner-login.html"
) {
  const payload = {
    type: eventName,
    loginPage,
    at: Date.now()
  };

  try {
    if ("BroadcastChannel" in window) {
      const channel =
        new BroadcastChannel("pipewise-auth");

      channel.postMessage(payload);
      channel.close();
    }
  } catch (error) {
    console.warn(
      "BroadcastChannel notification failed:",
      error
    );
  }

  try {
    localStorage.setItem(
      "pipewise:auth-event",
      JSON.stringify(payload)
    );
  } catch (error) {
    console.warn(
      "Storage notification failed:",
      error
    );
  }
}

function handleRemoteSignOut(payload = {}) {
  const loginPage =
    payload.loginPage === "employee-login.html"
      ? "employee-login.html"
      : "owner-login.html";

  clearPipewiseAuthCache();

  if (!PIPEWISE_PUBLIC_PAGES.has(getPageName())) {
    redirectTo(loginPage);
  }
}

async function logoutUser() {
  const client = getSupabase();

  let loginPage = "owner-login.html";

  try {
    const membership =
      await getCurrentMembership(true);

    if (membership) {
      loginPage = isCompanyOwner(membership)
        ? "owner-login.html"
        : "employee-login.html";
    }
  } catch (error) {
    console.warn(
      "Unable to detect logout role:",
      error
    );
  }

  // Notify other tabs before local cache is cleared.
  notifyPipewiseOtherTabs(
    "SIGNED_OUT",
    loginPage
  );

  const { error } = await client.auth.signOut({
    scope: "global"
  });

  if (error) throw error;

  clearPipewiseAuthCache();
  redirectTo(loginPage);
}
 

/* =========================================================
   13. CUSTOMER MANAGEMENT
   ========================================================= */

async function getCustomers() {
  const membership =
    await assertCompanyAction("view_customers");

  const { data, error } = await getSupabase()
    .from("customers")
    .select("*")
    .eq("company_id", membership.companyId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

async function addCustomer(customer) {
  const client = getSupabase();
  const user = await getCurrentUser();

  const membership =
    await assertCompanyAction("add_customer");

  await assertPipewiseSetupFeePaid();
await assertPipewiseTrialAccess("customers");
  if (!user) throw new Error("Please sign in first.");

  if (!customer?.name?.trim()) {
    throw new Error("Enter the customer's name.");
  }

  await assertCustomerCapacity();

  const { data, error } = await client
    .from("customers")
    .insert({
      company_id: membership.companyId,
      user_id: user.id,
      name: customer.name.trim(),
      phone: customer.phone?.trim() || null,
      email: customer.email?.trim() || null,
      address: customer.address?.trim() || null
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function deleteCustomer(customerId) {
  const client = getSupabase();

  const membership =
    await assertCompanyAction("delete_customer");

  await assertPipewiseSetupFeePaid();

  if (!customerId) {
    throw new Error("Select a customer first.");
  }

  const { error } = await client
    .from("customers")
    .delete()
    .eq("id", customerId)
    .eq("company_id", membership.companyId);

  if (error) throw error;
  return true;
}


/* =========================================================
   14. INSPECTION CUSTOMER DROPDOWN
   ========================================================= */

async function loadInspectionCustomers() {
  const select = $("customer");
  const emptyState = $("customerEmpty");
  const errorState = $("customerError");

  if (!select) return;

  if (emptyState) emptyState.style.display = "none";
  if (errorState) errorState.style.display = "none";

  try {
    const customers = await getCustomers();

    select.replaceChildren();

    const placeholder =
      document.createElement("option");

    placeholder.value = "";
    placeholder.textContent = "Select customer";

    select.appendChild(placeholder);

    if (!customers.length && emptyState) {
      emptyState.style.display = "block";
    }

    customers.forEach(customer => {
      const option =
        document.createElement("option");

      option.value = customer.id;
      option.textContent =
        customer.name || "Customer";

      select.appendChild(option);
    });
  } catch (error) {
    console.error(
      "Customer list loading failed:",
      error
    );

    if (errorState) {
      errorState.style.display = "block";
      errorState.textContent =
        "Unable to load customers. Please try again.";
    }
  }
}

async function initializeInspectionPage() {
  const content = $("inspectionContent");
  const loading = $("loadingCard");

  if (!content) return;

  try {
    const allowed = await checkPageAccess();
    if (!allowed) return;

    await loadInspectionCustomers();

    if (loading) loading.style.display = "none";
    content.style.display = "block";
  } catch (error) {
    console.error(
      "Inspection page initialization failed:",
      error
    );

    if (loading) loading.style.display = "none";

    showPipewiseMessage(
      friendlyError(
        error,
        "Unable to load the inspection page."
      ),
      "error"
    );
  }
}


/* =========================================================
   15. INSPECTIONS
   ========================================================= */

async function verifyCustomerInCompany(
  customerId,
  companyId
) {
  if (!customerId || !companyId) {
    throw new Error("Customer and company are required.");
  }

  const { data, error } = await getSupabase()
    .from("customers")
    .select("id")
    .eq("id", customerId)
    .eq("company_id", companyId)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error(
      "Customer not found in this company."
    );
  }

  return data;
}

async function addInspection(inspection) {
  const client = getSupabase();
  const user = await getCurrentUser();

  const membership =
    await assertCompanyAction("add_inspection");

  await assertPipewiseSetupFeePaid();
  await assertPipewiseTrialAccess("inspections");

  if (!user) throw new Error("Please sign in first.");

  if (!inspection?.customerId) {
    throw new Error("Select a customer first.");
  }

  await verifyCustomerInCompany(
    inspection.customerId,
    membership.companyId
  );

const trial = await getPipewiseTrialStatus();

// Active trials are checked by the trial RPC above; paid accounts use plan quotas.
if (!trial.isActive) {
  await assertInspectionCapacity();
}

  const { data, error } = await client
    .from("inspections")
    .insert({
      user_id: user.id,
      customer_id: inspection.customerId,
      inspection_type:
        inspection.inspectionType || null,
      inspection_date:
        inspection.inspectionDate || null,
      location: inspection.location || null,
      findings: inspection.findings || null,
      notes: inspection.notes || null,
      status: "pending",
      ai_result: null,
      ai_confirmed: false,
      ai_feedback: null
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function getInspectionsByCustomer(customerId) {
  const membership =
    await assertCompanyAction("view_inspections");

  if (!customerId) {
    throw new Error("Select a customer first.");
  }

  await verifyCustomerInCompany(
    customerId,
    membership.companyId
  );

  const { data, error } = await getSupabase()
    .from("inspections")
    .select(`
      id,
      user_id,
      customer_id,
      inspection_type,
      inspection_date,
      location,
      findings,
      notes,
      status,
      ai_result,
      ai_confirmed,
      ai_feedback,
      created_at,
      updated_at
    `)
    .eq("customer_id", customerId)
    .order("inspection_date", { ascending: false });

  if (error) throw error;
  return data || [];
}

async function verifyInspectionInCompany(
  inspectionId,
  companyId
) {
  const client = getSupabase();

  const { data: inspection, error } = await client
    .from("inspections")
    .select("id, customer_id")
    .eq("id", inspectionId)
    .maybeSingle();

  if (error) throw error;
  if (!inspection) {
    throw new Error("Inspection not found.");
  }

  await verifyCustomerInCompany(
    inspection.customer_id,
    companyId
  );

  return inspection;
}

async function uploadInspectionPhotos(
  inspectionId,
  files
) {
  const client = getSupabase();
  const user = await getCurrentUser();

  const membership =
    await assertCompanyAction("add_inspection");

  await assertPipewiseSetupFeePaid();

  if (!user) throw new Error("Please sign in first.");

  if (!inspectionId) {
    throw new Error("Select an inspection first.");
  }

  await verifyInspectionInCompany(
    inspectionId,
    membership.companyId
  );

  const photoFiles = normalizeFiles(files);

  if (!photoFiles.length) return [];

  for (const file of photoFiles) {
    if (!file.type?.startsWith("image/")) {
      throw new Error("Please select image files only.");
    }

    if (file.size > MAX_INSPECTION_PHOTO_SIZE) {
      throw new Error(
        "Each inspection photo must be 8 MB or less."
      );
    }
  }

  await assertInspectionPhotoCapacity(
    inspectionId,
    photoFiles.length
  );

  const uploaded = [];

  try {
    for (const file of photoFiles) {
      const storagePath =
        `${membership.companyId}/${inspectionId}/${crypto.randomUUID()}-${makeSafeFileName(file.name)}`;

      const { error: uploadError } =
        await client.storage
          .from(STORAGE_BUCKET)
          .upload(storagePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type
          });

      if (uploadError) throw uploadError;

      const { data, error: insertError } =
        await client
          .from("inspection_photos")
          .insert({
            user_id: user.id,
            inspection_id: inspectionId,
            storage_path: storagePath,
            file_name: file.name
          })
          .select()
          .single();

      if (insertError) {
        await client.storage
          .from(STORAGE_BUCKET)
          .remove([storagePath]);

        throw insertError;
      }

      uploaded.push(data);
    }

    return uploaded;
  } catch (error) {
    // Remove only rows/files created by this upload attempt.
    for (const photo of uploaded) {
      await client.storage
        .from(STORAGE_BUCKET)
        .remove([photo.storage_path]);

      await client
        .from("inspection_photos")
        .delete()
        .eq("id", photo.id);
    }

    throw error;
  }
}


/* =========================================================
   16. KNOWLEDGE MEDIA VALIDATION
   ========================================================= */

function getKnowledgeMediaType(file) {
  if (!file?.type) {
    throw new Error(
      "Unable to identify the selected file."
    );
  }

  if (file.type.startsWith("image/")) return "photo";
  if (file.type.startsWith("video/")) return "video";

  throw new Error(
    "Please select a supported photo or video."
  );
}

function validateKnowledgeMediaFile(file) {
  const mediaType = getKnowledgeMediaType(file);

  if (mediaType === "photo") {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (file.size > MAX_KNOWLEDGE_PHOTO_SIZE) {
      throw new Error(
        `${file.name} exceeds the 8 MB photo limit.`
      );
    }

    if (!allowedTypes.includes(file.type)) {
      throw new Error(
        "Photos must be JPG, PNG, or WebP."
      );
    }
  }

  if (mediaType === "video") {
    const allowedTypes = [
      "video/mp4",
      "video/webm",
      "video/quicktime"
    ];

    if (file.size > MAX_KNOWLEDGE_VIDEO_SIZE) {
      throw new Error(
        `${file.name} exceeds the 50 MB video limit.`
      );
    }

    if (!allowedTypes.includes(file.type)) {
      throw new Error(
        "Videos must be MP4, WebM, or MOV."
      );
    }
  }

  return mediaType;
}


/* =========================================================
   17. KNOWLEDGE MEDIA UPLOAD
   ========================================================= */

async function uploadOneKnowledgeMedia(
  user,
  knowledgeId,
  file,
  companyId
) {
  const client = getSupabase();

  validateKnowledgeMediaFile(file);

  const mediaType = getKnowledgeMediaType(file);

  const storagePath =
    `${companyId}/knowledge/${knowledgeId}/${crypto.randomUUID()}-${makeSafeFileName(file.name)}`;

  const { error: uploadError } =
    await client.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type
      });

  if (uploadError) throw uploadError;

  const { data, error: insertError } =
    await client
      .from("knowledge_media")
      .insert({ 
     
        user_id: user.id,
        knowledge_id: knowledgeId,
        media_type: mediaType,
        storage_path: storagePath,
        file_name: file.name
      })
      .select()
      .single();

  if (insertError) {
    await client.storage
      .from(STORAGE_BUCKET)
      .remove([storagePath]);

    throw insertError;
  }

  return data;
}


/* =========================================================
   18. KNOWLEDGE CARDS + MEDIA
   ========================================================= */

async function addKnowledge(knowledge) {
  const client = getSupabase();
  const user = await getCurrentUser();

  const membership =
    await assertCompanyAction("add_knowledge");

  await assertPipewiseSetupFeePaid();
await assertPipewiseTrialAccess("knowledge");
  if (!user) throw new Error("Please sign in first.");

  if (!knowledge?.title?.trim()) {
    throw new Error(
      "Enter a title for this knowledge card."
    );
  }

  const { data: card, error } = await client
    .from("knowledge")
    .insert({ 
      company_id: membership.companyId,
      user_id: user.id,
      title: knowledge.title.trim(),
      category: knowledge.category || null,
      what_noticed: knowledge.whatNoticed || null,
      how_solved: knowledge.howSolved || null,
      important_things:
        knowledge.importantThings || null
    })
    .select()
    .single();

  if (error) throw error;

  const files = [
    ...normalizeFiles(knowledge.mediaFiles),
    ...normalizeFiles(knowledge.photoFiles),
    ...normalizeFiles(knowledge.videoFiles)
  ];

  if (knowledge.photoFile) {
    files.push(knowledge.photoFile);
  }

  if (knowledge.videoFile) {
    files.push(knowledge.videoFile);
  }

  const uniqueFiles = [...new Set(files)];
  const uploaded = [];

  try {
    for (const file of uniqueFiles) {
      uploaded.push(
        await uploadOneKnowledgeMedia(
          user,
          card.id,
          file,
          membership.companyId
        )
      );
    }

    return {
      ...card,
      media: uploaded
    };
  } catch (uploadError) {
    for (const media of uploaded) {
      await client.storage
        .from(STORAGE_BUCKET)
        .remove([media.storage_path]);

      await client
        .from("knowledge_media")
        .delete()
        .eq("id", media.id);
    }

    await client
      .from("knowledge")
      .delete()
      .eq("id", card.id);

    throw uploadError;
  }
}

async function getKnowledge() {
  const client = getSupabase();

  await assertCompanyAction("view_knowledge");

  const { data: cards, error } = await client
    .from("knowledge")
    .select(`
      id,
      user_id,
      title,
      category,
      what_noticed,
      how_solved,
      important_things,
      created_at
    `)
    .order("created_at", { ascending: false });

  if (error) throw error;
  if (!cards?.length) return [];

  const cardIds = cards.map(card => card.id);

  const { data: media, error: mediaError } =
    await client
      .from("knowledge_media")
      .select(`
        id,
        user_id,
        knowledge_id,
        media_type,
        storage_path,
        file_name,
        created_at
      `)
      .in("knowledge_id", cardIds)
      .order("created_at", { ascending: true });

  if (mediaError) throw mediaError;

  return cards.map(card => ({
    ...card,
    media: (media || []).filter(
      item => item.knowledge_id === card.id
    )
  }));
}

async function getKnowledgeMedia(knowledgeId) {
  const client = getSupabase();

  await assertCompanyAction("view_knowledge");

  if (!knowledgeId) {
    throw new Error("Knowledge card not found.");
  }

  const { data: card, error: cardError } =
    await client
      .from("knowledge")
      .select("id")
      .eq("id", knowledgeId)
      .maybeSingle();

  if (cardError) throw cardError;
  if (!card) {
    throw new Error("Knowledge card not found.");
  }

  const { data, error } = await client
    .from("knowledge_media")
    .select(`
      id,
      user_id,
      knowledge_id,
      media_type,
      storage_path,
      file_name,
      created_at
    `)
    .eq("knowledge_id", knowledgeId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data || [];
}

async function addKnowledgeMedia(
  knowledgeId,
  files
) {
  const client = getSupabase();
  const user = await getCurrentUser();

  const membership =
    await assertCompanyAction("add_knowledge");

  await assertPipewiseSetupFeePaid();

  if (!user) throw new Error("Please sign in first.");

  if (!knowledgeId) {
    throw new Error("Select a knowledge card first.");
  }

  const selectedFiles = normalizeFiles(files);
  if (!selectedFiles.length) return [];

  const { data: card, error } = await client
    .from("knowledge")
    .select("id")
    .eq("id", knowledgeId)
    .maybeSingle();

  if (error) throw error;
  if (!card) {
    throw new Error("Knowledge card not found.");
  }

  const uploaded = [];

  try {
    for (const file of selectedFiles) {
      uploaded.push(
        await uploadOneKnowledgeMedia(
          user,
          card.id,
          file,
          membership.companyId
        )
      );
    }

    return uploaded;
  } catch (uploadError) {
    for (const media of uploaded) {
      await client.storage
        .from(STORAGE_BUCKET)
        .remove([media.storage_path]);

      await client
        .from("knowledge_media")
        .delete()
        .eq("id", media.id);
    }

    throw uploadError;
  }
}

async function deleteKnowledgeMedia(mediaId) {
  const client = getSupabase();

  await assertCompanyAction("delete_knowledge");
  await assertPipewiseSetupFeePaid();

  if (!mediaId) {
    throw new Error("Select media first.");
  }

  const { data: media, error } = await client
    .from("knowledge_media")
    .select("id, storage_path")
    .eq("id", mediaId)
    .maybeSingle();

  if (error) throw error;
  if (!media) {
    throw new Error("Media not found.");
  }

  const { error: storageError } =
    await client.storage
      .from(STORAGE_BUCKET)
      .remove([media.storage_path]);

  if (storageError) throw storageError;

  const { error: deleteError } = await client
    .from("knowledge_media")
    .delete()
    .eq("id", mediaId);

  if (deleteError) throw deleteError;
  return true;
}

async function getKnowledgeMediaUrl(storagePath) {
  const client = getSupabase();

  await assertCompanyAction("view_knowledge");

  if (!storagePath) return null;

  const { data, error } = await client.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);

  if (error) {
    console.error(
      "Unable to prepare media URL:",
      error.message
    );
    return null;
  }

  return data?.signedUrl || null;
}


/* =========================================================
   19. KNOWLEDGE COMPLETION TRACKING
   ========================================================= */

async function setKnowledgeProgress(cardId, status) {
  const allowedStatuses = [
    "not_started",
    "in_progress",
    "completed"
  ];

  if (!cardId) {
    throw new Error("Select a knowledge card first.");
  }

  if (!allowedStatuses.includes(status)) {
    throw new Error(
      "Select a valid completion status."
    );
  }

  const client = getSupabase();
  const user = await getCurrentUser();

  const membership =
    await assertCompanyAction("view_knowledge");

  if (!user) throw new Error("Please sign in first.");

  const { data: card, error: cardError } =
    await client
      .from("knowledge")
      .select("id")
      .eq("id", cardId)
      .maybeSingle();

  if (cardError) throw cardError;
  if (!card) {
    throw new Error("Knowledge card not found.");
  }

  const now = new Date().toISOString();

  const { data, error } = await client
    .from("knowledge_progress")
    .upsert({
      company_id: membership.companyId,
      user_id: user.id,
      card_id: cardId,
      status,
      completed_at:
        status === "completed" ? now : null,
      updated_at: now
    }, {
      onConflict: "user_id,card_id"
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

async function markKnowledgeInProgress(cardId) {
  return setKnowledgeProgress(
    cardId,
    "in_progress"
  );
}

async function markKnowledgeCompleted(cardId) {
  return setKnowledgeProgress(
    cardId,
    "completed"
  );
}

async function getMyKnowledgeProgress() {
  const client = getSupabase();
  const user = await getCurrentUser();

  if (!user) throw new Error("Please sign in first.");

  const membership = requireMembership(
    await getCurrentMembership()
  );

  const { data, error } = await client
    .from("knowledge_progress")
    .select(`
      id,
      company_id,
      user_id,
      card_id,
      status,
      completed_at,
      updated_at
    `)
    .eq("company_id", membership.companyId)
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

async function getTeamKnowledgeProgress() {
  const client = getSupabase();

  const membership =
    await assertCompanyAction("view_team");

  const { data, error } = await client
    .from("knowledge_progress")
    .select(`
      id,
      company_id,
      user_id,
      card_id,
      status,
      completed_at,
      updated_at
    `)
    .eq("company_id", membership.companyId)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data || [];
}



/* =========================================================
   20. PDF MONTHLY QUOTA + BRANDING
   ========================================================= */

async function getPdfBrandingPermission() {
  const company = await getCurrentCompany();
  const plan = getCompanyPlan(company);
  const limits = PIPEWISE_PLAN_LIMITS[plan];

  return {
    plan,
    customLogoAllowed:
      limits.custom_logo_in_pdf === true
  };
}

function applyPipewisePdfBrandingSync(
  customLogoAllowed
) {
  const selectors = [
    "[data-company-logo]",
    "#rCompanyLogo",
    "#reportCompanyLogo",
    ".report-company-logo",
    ".company-report-logo"
  ];

  document.querySelectorAll(
    selectors.join(",")
  ).forEach(element => {
    element.hidden = !customLogoAllowed;

    if (customLogoAllowed) {
      element.style.display = "";
      element.removeAttribute(
        "data-pipewise-logo-hidden"
      );
    } else {
      element.style.display = "none";
      element.setAttribute(
        "data-pipewise-logo-hidden",
        "true"
      );
    }
  });

  const report = $("report");

  if (report) {
    report.dataset.pipewiseLogoAllowed =
      customLogoAllowed ? "true" : "false";
  }
}

async function applyPipewisePdfBranding() {
  const branding =
    await getPdfBrandingPermission();

  applyPipewisePdfBrandingSync(
    branding.customLogoAllowed
  );

  return branding;
}

/*
 * IMPORTANT:
 * This calls consume_pdf_quota exactly once per invocation.
 * The SQL RPC must enforce membership, plan and monthly quota
 * atomically. Do not call this twice for one PDF export.
 */

async function assertPdfQuota() {
  const client = getSupabase();

  const membership =
    await assertCompanyAction("generate_pdf");

  await assertPipewiseSetupFeePaid();
  await applyPipewisePdfBranding();

  const { data, error } = await client.rpc(
    "consume_pdf_quota",
    {
      p_company_id: membership.companyId
    }
  );

  if (error) {
    console.error("PDF quota RPC failed:", error);

    throw new Error(
      friendlyError(
        error,
        "Unable to verify your monthly PDF quota."
      )
    );
  }

  const result =
    Array.isArray(data) ? data[0] : data;

  if (!result) {
    throw new Error(
      "PDF quota response is empty."
    );
  }

  return result;
}

async function preparePipewisePdf() {
  await assertCompanyAction("generate_pdf");
  await assertPipewiseSetupFeePaid();

  const branding =
    await applyPipewisePdfBranding();

  // Consumes one quota unit. Call once per actual export.
  const quota = await assertPdfQuota();

  return {
    ...branding,
    quota
  };
}


/* =========================================================
   21. INSPECTION HISTORY RETENTION
   ========================================================= */

async function getInspectionHistoryStartDate() {
  const company = await getCurrentCompany();
  const plan = getCompanyPlan(company);

  const months =
    PIPEWISE_PLAN_LIMITS[plan].history_months;

  if (months === null) return null;

  if (!Number.isFinite(months) || months < 1) {
    throw new Error(
      "Inspection history limit could not be verified."
    );
  }

  const date = new Date();
  date.setMonth(date.getMonth() - months);

  return date.toISOString();
}

async function getInspectionHistoryByCustomer(
  customerId
) {
  const client = getSupabase();

  const membership =
    await assertCompanyAction("view_inspections");

  if (!customerId) {
    throw new Error("Select a customer first.");
  }

  await verifyCustomerInCompany(
    customerId,
    membership.companyId
  );

  let query = client
    .from("inspections")
    .select("*")
    .eq("customer_id", customerId)
    .order("inspection_date", {
      ascending: false
    });

  const startDate =
    await getInspectionHistoryStartDate();

  if (startDate) {
    query = query.gte("created_at", startDate);
  }

  const { data, error } = await query;

  if (error) throw error;
  return data || [];
}


/* =========================================================
   22. REPORT HELPERS
   ========================================================= */

function setReportText(id, value) {
  const element = $(id);
  if (!element) return;

  element.textContent =
    value === null ||
    value === undefined ||
    String(value).trim() === ""
      ? "—"
      : String(value);
}

function createReport(
  record,
  customer,
  photoURLs = []
) {
  if (!record || !customer) {
    throw new Error(
      "Inspection and customer information are required."
    );
  }

  if (companyCache) {
    const plan = getCompanyPlan(companyCache);

    const logoAllowed =
      PIPEWISE_PLAN_LIMITS[plan]
        .custom_logo_in_pdf === true;

    applyPipewisePdfBrandingSync(logoAllowed);
  }

  const inspectionDate = record.inspection_date
    ? new Date(
        record.inspection_date + "T00:00:00"
      ).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
      })
    : "—";

  const generatedDate =
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric"
    });

  const reportId = String(
    record.id || "—"
  ).slice(0, 12);

  const location =
    record.job_location ||
    record.location ||
    "—";

  const findings = String(
    record.findings || ""
  ).trim();

  const notes = String(
    record.notes || ""
  ).trim();

  setReportText("rCoverCustomer", customer.name);
  setReportText("rCoverLocation", location);
  setReportText("rCoverDate", inspectionDate);
  setReportText("rCoverId", reportId);
  setReportText("rCoverType", record.inspection_type);

  setReportText("rCustomer", customer.name);
  setReportText("rEmail", customer.email);
  setReportText("rPhone", customer.phone);
  setReportText("rLocation", location);

  setReportText("rType", record.inspection_type);
  setReportText("rInspectionDate", inspectionDate);
  setReportText("rInspectionStatus", record.status);
  setReportText("rDate", generatedDate);
  setReportText("rFooterId", reportId);

  setReportText(
    "rReportId",
    "Report reference: " + reportId
  );

  const summaryStatus = $("rSummaryStatus");

  if (summaryStatus) {
    const status = String(record.status || "Draft");

    summaryStatus.textContent = "● " + status;
    summaryStatus.className = "report-badge neutral";

    if (/completed/i.test(status)) {
      summaryStatus.className = "report-badge good";
    } else if (/follow-up/i.test(status)) {
      summaryStatus.className =
        "report-badge warning";
    }
  }

  setReportText("rIssueCount", "—");
  setReportText("rUrgentCount", "—");
  setReportText("rPassedCount", "—");

  setReportText(
    "rSummaryText",
    findings
      ? findings.slice(0, 450)
      : "No inspection findings were entered."
  );

  const findingContainer = $("rFindingCards");

  if (findingContainer) {
    findingContainer.replaceChildren();

    const card = document.createElement("article");
    card.className = "report-finding";

    const top = document.createElement("div");
    top.className = "report-finding-top";

    const number = document.createElement("div");
    number.className = "report-finding-number";

    const marker = document.createElement("span");
    marker.textContent = "01";

    const label = document.createElement("span");
    label.textContent = "Inspection observation";

    number.append(marker, label);

    const badge = document.createElement("span");
    badge.className = "report-badge neutral";
    badge.textContent = "● Review required";

    top.append(number, badge);

    const title = document.createElement("h4");
    title.textContent =
      "Recorded inspection findings";

    const locationChip =
      document.createElement("span");

    locationChip.className =
      "report-finding-location";

    locationChip.textContent = location;

    const description =
      document.createElement("p");

    description.textContent =
      findings || "No findings recorded.";

    const action = document.createElement("div");
    action.className = "report-action-block";

    const actionLabel =
      document.createElement("strong");

    actionLabel.textContent =
      "Technician recommendation";

    const actionText =
      document.createElement("p");

    actionText.textContent =
      notes || "No additional recommendation recorded.";

    action.append(actionLabel, actionText);

    card.append(
      top,
      title,
      locationChip,
      description,
      action
    );

    findingContainer.appendChild(card);
  }

  setReportText(
    "rFindings",
    findings || "No findings recorded."
  );

  setReportText(
    "rNotes",
    notes || "No additional notes recorded."
  );

  const gallery = $("reportImages");

  if (gallery) {
    gallery.replaceChildren();

    if (!photoURLs.length) {
      const empty = document.createElement("p");
      empty.className = "report-subheading";
      empty.textContent =
        "No inspection photos were attached.";

      gallery.appendChild(empty);
    } else {
      photoURLs.forEach((url, index) => {
        const card = document.createElement("div");
        card.className = "report-photo";

        const image = document.createElement("img");
        image.src = url;
        image.alt =
          "Inspection evidence " + (index + 1);

        const caption =
          document.createElement("small");

        caption.textContent =
          String(index + 1).padStart(2, "0") +
          " · Inspection photo evidence";

        card.append(image, caption);
        gallery.appendChild(card);
      });

      const cover = $("rCoverImage");

      if (cover && photoURLs[0]) {
        cover.src = photoURLs[0];
        cover.hidden = false;
      }
    }
  }

  const report = $("report");

  if (report) {
    report.style.display = "block";
  }
}


/* =========================================================
   23. AUTH STATE + CROSS-TAB SYNCHRONIZATION
   ========================================================= */

function handleSessionExpiredMessage() {
  const params = new URLSearchParams(
    window.location.search
  );

  if (params.get("session") !== "expired") return;

  showPipewiseMessage(
    "Your session has expired. Please sign in again.",
    "warning"
  );

  params.delete("session");

  const query = params.toString();

  window.history.replaceState(
    {},
    document.title,
    window.location.pathname +
      (query ? "?" + query : "")
  );
}

function initializeAuthListener() {
  const client = getSupabase();

  if (authListenerRegistered) return;
  authListenerRegistered = true;

  client.auth.onAuthStateChange(
    (event, session) => {
      // Do not run Supabase queries directly inside callback.
      Promise.resolve().then(async () => {
        const page = getPageName();

        if (event === "SIGNED_OUT") {
  const loginPage = getLoginPageForCurrentPage();

  clearPipewiseAuthCache();

  if (!PIPEWISE_PUBLIC_PAGES.has(page)) {
    redirectTo(loginPage);
  }

  return;
}

        const validEvents = [
          "SIGNED_IN",
          "INITIAL_SESSION",
          "TOKEN_REFRESHED",
          "USER_UPDATED"
        ];

        if (!validEvents.includes(event)) return;

        invalidateCompanyCache();

        if (
          page === "owner-login.html" ||
          page === "employee-login.html"
        ) {
          await validateLoginPageRole();
          return;
        }

        if (page === "index.html" || page === "") {
          await routeAuthenticatedUser();
          return;
        }

        if (!PIPEWISE_PUBLIC_PAGES.has(page)) {
          await checkPageAccess();
        }
      }).catch(error => {
        console.error(
          "Auth state handling failed:",
          error
        );

        if (!PIPEWISE_PUBLIC_PAGES.has(getPageName())) {
          redirectTo("owner-login.html");
        }
      });
    }
  );

  if ("BroadcastChannel" in window) {
    try {
      const channel =
        new BroadcastChannel("pipewise-auth");

      channel.addEventListener("message", event => {
        if (event.data?.type === "SIGNED_OUT") {
          handleRemoteSignOut(event.data);
        }
      });
    } catch (error) {
      console.warn(
        "Unable to initialize auth channel:",
        error
      );
    }
  }

  window.addEventListener("storage", event => {
    if (
      event.key !== "pipewise:auth-event" ||
      !event.newValue
    ) {
      return;
    }

    try {
      const payload = JSON.parse(event.newValue);

      if (payload?.type === "SIGNED_OUT") {
        handleRemoteSignOut(payload);
      }
    } catch (error) {
      console.warn(
        "Invalid cross-tab auth event:",
        error
      );
    }
  });
}


/* =========================================================
   24. LOGOUT BUTTONS
   ========================================================= */

function initializeLogoutButtons() {
  const buttons = [
    $("signOutBtn"),
    $("dashboardSignOutBtn")
  ].filter(Boolean);

  buttons.forEach(button => {
    if (button.dataset.logoutReady === "true") {
      return;
    }

    button.dataset.logoutReady = "true";

    button.addEventListener("click", async () => {
      const originalText = button.textContent;

      try {
        button.disabled = true;
        button.textContent = "Signing out...";

        await logoutUser();
      } catch (error) {
        console.error("Sign out error:", error);

        showPipewiseMessage(
          friendlyError(
            error,
            "Unable to sign out. Please try again."
          ),
          "error"
        );

        button.disabled = false;
        button.textContent = originalText;
      }
    });
  });
}


/* =========================================================
   25. GLOBAL TOAST MESSAGES
   ========================================================= */

window.pipewiseToast = function(
  message,
  type = "success"
) {
  let toast = $("pipewiseToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "pipewiseToast";

    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");

    toast.style.cssText = `
      position:fixed;
      top:20px;
      right:20px;
      z-index:99999;
      max-width:min(360px,calc(100vw - 40px));
      padding:14px 18px;
      border-radius:12px;
      color:#fff;
      font:500 14px/1.5 Arial,sans-serif;
      box-shadow:0 8px 24px rgba(0,0,0,.16);
      opacity:0;
      transform:translateY(-8px);
      transition:opacity .2s ease,transform .2s ease;
      pointer-events:none;
    `;

    document.body.appendChild(toast);
  }

  if (window.pipewiseToastTimer) {
    clearTimeout(window.pipewiseToastTimer);
  }

  toast.textContent = String(message || "");

  toast.style.background =
    type === "error"
      ? "#dc2626"
      : type === "warning"
        ? "#d97706"
        : "#15803d";

  toast.style.opacity = "1";
  toast.style.transform = "translateY(0)";

  window.pipewiseToastTimer = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-8px)";
  }, 3500);
};


/* =========================================================
   26. BUTTON LOADING SYSTEM
   ========================================================= */

window.PipewiseButtons = {
  async run(button, action, options = {}) {
    if (!button || button.disabled) return;

    const originalHTML = button.innerHTML;
    const loadingText =
      options.loadingText || "Loading...";

    button.disabled = true;
    button.classList.add("is-loading");

    button.innerHTML = `
      <span class="pw-btn-spinner"></span>
      <span>${loadingText}</span>
    `;

    try {
      const result = await action();

      if (options.successMessage) {
        showPipewiseMessage(
          options.successMessage,
          "success"
        );
      }

      return result;
    } catch (error) {
      console.error(
        "Pipewise action failed:",
        error
      );

      showPipewiseMessage(
        options.errorMessage ||
          friendlyError(error),
        "error"
      );

      throw error;
    } finally {
      button.disabled = false;
      button.classList.remove("is-loading");
      button.innerHTML = originalHTML;
    }
  }
};


/* =========================================================
   27. APP INITIALIZATION
   ========================================================= */

async function initializePipewiseApp() {
  initializeAuthListener();
  initializeLogoutButtons();
  handleSessionExpiredMessage();

  const page = getPageName();

  try {
    const isLoginPage =
      page === "owner-login.html" ||
      page === "employee-login.html";

    if (isLoginPage) {
      await validateLoginPageRole();
      return;
    }

    if (page === "index.html" || page === "") {
      const session = await getCurrentSession();

      if (session?.user) {
        const membership =
          await getCurrentMembership(true);

        if (membership) {
          redirectTo("dashboard.html");
        }
      }

      return;
    }

    if (PIPEWISE_PUBLIC_PAGES.has(page)) {
      return;
    }

    const allowed = await checkPageAccess();
    if (!allowed) return;

    await applyPipewiseNavigationPermissions();

    await loadPipewiseSetupFeeStatus(true);
    await applyPipewiseSetupFeeRestrictions();

    if (page === "inspection.html") {
      await initializeInspectionPage();
    }

    // Load company for synchronous report rendering.
    await getCurrentCompany(true);
  } catch (error) {
    console.error(
      "Pipewise initialization failed:",
      error
    );

    showPipewiseMessage(
      friendlyError(
        error,
        "Unable to initialize Pipewise. Please try again."
      ),
      "error"
    );

    if (!PIPEWISE_PUBLIC_PAGES.has(page)) {
      redirectTo(getLoginPageForCurrentPage());
    }
  }
}

document.addEventListener(
  "DOMContentLoaded",
  initializePipewiseApp
);

window.addEventListener("pageshow", event => {
  if (!event.persisted) return;

  if (!PIPEWISE_PUBLIC_PAGES.has(getPageName())) {
    invalidateCompanyCache();

    checkPageAccess()
      .then(async allowed => {
        if (!allowed) return;

        await applyPipewiseNavigationPermissions();
        await loadPipewiseSetupFeeStatus(true);
        await applyPipewiseSetupFeeRestrictions();
      })
      .catch(error => {
        console.error(
          "Page revalidation failed:",
          error
        );

        redirectTo(getLoginPageForCurrentPage());
      });
  }
});


/* =========================================================
   28. GLOBAL PUBLIC FUNCTIONS
   ========================================================= */

Object.assign(window, {
  // Database and helpers
  getSupabase,
  friendlyError,
  showPipewiseMessage,

  // Authentication
  getCurrentUser,
  getCurrentSession,
  getCurrentMembership,
  getCurrentCompany,
  getLoginPageForCurrentPage,
  validateLoginPageRole,
  routeAuthenticatedUser,
  loginUser,
  signupUser,
  loginWithGoogle,
  logoutUser,
  resetPassword,
  updateUserPassword,
  pipewiseSignOut: logoutUser,

  // Permissions
  getCurrentRolePermissions,
  hasPermission,
  assertPermission,
  assertCompanyAction,

  // Page protection
  checkPageAccess,
  protectDashboard,
  applyPipewiseNavigationPermissions,

  // Plans and quotas
  PIPEWISE_PLAN_LIMITS,
  getCompanyPlan,
  getPlanLimit,
  assertWithinPlanLimit,
  getCompanyUsage,
  getCompanyMembers,
  assertUserCapacity,
  assertManagerCapacity,
  assertCustomerCapacity,
  assertInspectionCapacity,
  assertInspectionPhotoCapacity,
  assertPdfQuota,
  getInspectionHistoryStartDate,
  getInspectionHistoryByCustomer,

  // Setup fee
  PIPEWISE_SETUP_OPTIONS,
  getSetupOption,
  getSetupFeeAmount,
  validateSetupOption,
  loadPipewiseSetupFeeStatus,
  isPipewiseSetupFeePending,
  assertPipewiseSetupFeePaid,
  applyPipewiseSetupFeeRestrictions,

  // PDF
  getPdfBrandingPermission,
  applyPipewisePdfBranding,
  preparePipewisePdf,

  // Customers
  getCustomers,
  addCustomer,
  deleteCustomer,
  loadInspectionCustomers,

  // Inspections
  initializeInspectionPage,
  addInspection,
  getInspectionsByCustomer,
  uploadInspectionPhotos,

  // Knowledge
  getKnowledgeMediaType,
  validateKnowledgeMediaFile,
  uploadOneKnowledgeMedia,
  addKnowledge,
  getKnowledge,
  getKnowledgeMedia,
  addKnowledgeMedia,
  deleteKnowledgeMedia,
  getKnowledgeMediaUrl,

  // Knowledge progress
  setKnowledgeProgress,
  markKnowledgeInProgress,
  markKnowledgeCompleted,
  getMyKnowledgeProgress,
  getTeamKnowledgeProgress,
  // Free Trial
  PIPEWISE_TRIAL_LIMITS,
  getPipewiseTrialStatus,
  getPipewiseTrialSummary,
  activatePipewiseTrial,
  assertPipewiseTrialAccess,
  // Reports
  setReportText,
  createReport
});

console.log("Pipewise app initialized.");
