import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { supabase } from "../lib/supabase";
import { applyBranding } from "../lib/tenant";

const AuthContext = createContext(null);

const DEBUG_AUTH = true;

function log(...args) {
  if (DEBUG_AUTH) console.log("[auth]", ...args);
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [tenant, setTenant] = useState(null);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);

  const initialLoadDone = useRef(false);
  const graceTimer = useRef(null);

  const loadUserContext = useCallback(async (userId) => {
    if (!userId) {
      log("loadUserContext: no user id, clearing");
      setProfile(null);
      setTenant(null);
      setRoles([]);
      return;
    }

    log("loadUserContext: fetching profile for user", userId);

    const { data: profileRow, error: profileErr } = await supabase
      .from("profiles")
      .select("id, tenant_id, full_name, mobile")
      .eq("id", userId)
      .maybeSingle();

    if (profileErr) {
      console.error("[auth] profile load error:", profileErr);
      setProfile(null);
      setTenant(null);
      setRoles([]);
      return;
    }

    log("loadUserContext: profile =", profileRow);
    setProfile(profileRow);

    if (!profileRow) {
      log("loadUserContext: NO PROFILE ROW.");
      setTenant(null);
      setRoles([]);
      return;
    }

    const [
      { data: tenantRow, error: tenantErr },
      { data: roleRows, error: rolesErr },
    ] = await Promise.all([
      supabase
        .from("tenants")
        .select("id, name, slug, branding_config")
        .eq("id", profileRow.tenant_id)
        .maybeSingle(),
      supabase
        .from("user_roles")
        .select("id, user_id, tenant_id, role, department")
        .eq("user_id", userId),
    ]);

    if (tenantErr) console.error("[auth] tenant load error:", tenantErr);
    if (rolesErr) console.error("[auth] roles load error:", rolesErr);

    log("loadUserContext: tenant =", tenantRow);
    log("loadUserContext: roles =", roleRows);

    setTenant(tenantRow ?? null);
    setRoles(roleRows ?? []);

    if (tenantRow?.branding_config) applyBranding(tenantRow.branding_config);
  }, []);

  // Process an auth event: update session + user context, then stop loading.
  const handleAuthEvent = useCallback(
    async (s) => {
      setLoading(true);
      setSession(s);
      await loadUserContext(s?.user?.id);
      setLoading(false);
    },
    [loadUserContext],
  );

  useEffect(() => {
    let mounted = true;

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, s) => {
        if (!mounted) return;

        log(
          "onAuthStateChange:",
          event,
          s ? `user=${s.user.id}` : "no session",
        );

        // --- INITIAL LOAD PHASE ---
        // Supabase sometimes fires INITIAL_SESSION(null) followed immediately
        // by SIGNED_IN(session). We handle this by waiting briefly before
        // concluding there's truly no session.
        if (!initialLoadDone.current) {
          if (event === "INITIAL_SESSION" && !s) {
            log("Initial load: no session yet, waiting 500ms for SIGNED_IN...");
            graceTimer.current = setTimeout(async () => {
              if (!mounted || initialLoadDone.current) return;
              log(
                "Initial load: no SIGNED_IN arrived — confirming no session.",
              );
              initialLoadDone.current = true;
              await handleAuthEvent(null);
            }, 500);
            return;
          }

          // Session found (either INITIAL_SESSION with session, or SIGNED_IN
          // arriving during the grace window). Cancel the timer and resolve.
          if (graceTimer.current) {
            clearTimeout(graceTimer.current);
            graceTimer.current = null;
          }

          log("Initial load: session found via", event);
          initialLoadDone.current = true;
          await handleAuthEvent(s);
          return;
        }

        // --- POST-INITIAL-LOAD PHASE ---
        // All events after the initial load are processed immediately.
        if (event === "SIGNED_IN") {
          log("Post-init SIGNED_IN — loading user context.");
          await handleAuthEvent(s);
          return;
        }

        if (event === "SIGNED_OUT") {
          log("SIGNED_OUT — clearing.");
          setSession(null);
          setProfile(null);
          setTenant(null);
          setRoles([]);
          // Don't set loading=true; the login page handles its own state.
          return;
        }

        if (event === "TOKEN_REFRESHED") {
          log("TOKEN_REFRESHED — updating session only.");
          setSession(s);
          return;
        }

        // Fallback for any other event.
        log("Unhandled event:", event);
        setSession(s);
      },
    );

    // Ultimate safety net: if nothing resolves in 4s, stop loading.
    const safetyTimeout = setTimeout(() => {
      if (mounted && !initialLoadDone.current) {
        log("Safety timeout — forcing loading=false.");
        initialLoadDone.current = true;
        setLoading(false);
      }
    }, 4000);

    return () => {
      mounted = false;
      clearTimeout(safetyTimeout);
      if (graceTimer.current) clearTimeout(graceTimer.current);
      listener?.subscription?.unsubscribe();
    };
  }, [handleAuthEvent]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const refresh = useCallback(async () => {
    if (session?.user?.id) await loadUserContext(session.user.id);
  }, [session, loadUserContext]);

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    tenant,
    roles,
    loading,
    signOut,
    refresh,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
