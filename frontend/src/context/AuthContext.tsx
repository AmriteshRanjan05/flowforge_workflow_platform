import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authApi } from "../api/endpoints";
import type { OrganizationSummary, UserProfile } from "../types/api";

const ACTIVE_ORG_STORAGE_KEY = "flowforge_active_org_id";

interface AuthContextValue {
  user: UserProfile | null;
  organizations: OrganizationSummary[];
  activeOrg: OrganizationSummary | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  selectOrg: (orgId: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function pickActiveOrg(
  orgs: OrganizationSummary[],
  preferredId: string | null,
): OrganizationSummary | null {
  if (orgs.length === 0) return null;
  if (preferredId) {
    const found = orgs.find((o) => o.id === preferredId);
    if (found) return found;
  }
  return orgs[0] ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(() =>
    sessionStorage.getItem(ACTIVE_ORG_STORAGE_KEY),
  );
  const [loading, setLoading] = useState(true);

  const applyProfile = useCallback(
    (nextUser: UserProfile | null, nextOrgs: OrganizationSummary[]) => {
      setUser(nextUser);
      setOrganizations(nextOrgs);
      const picked = pickActiveOrg(nextOrgs, sessionStorage.getItem(ACTIVE_ORG_STORAGE_KEY));
      if (picked) {
        sessionStorage.setItem(ACTIVE_ORG_STORAGE_KEY, picked.id);
        setSelectedOrgId(picked.id);
      } else {
        sessionStorage.removeItem(ACTIVE_ORG_STORAGE_KEY);
        setSelectedOrgId(null);
      }
    },
    [],
  );

  const refreshProfile = useCallback(async () => {
    try {
      const res = await authApi.me();
      applyProfile(res.data.user, res.data.organizations);
    } catch {
      applyProfile(null, []);
    } finally {
      setLoading(false);
    }
  }, [applyProfile]);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((res) => {
        if (active) {
          applyProfile(res.data.user, res.data.organizations);
        }
      })
      .catch(() => {
        if (active) {
          applyProfile(null, []);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [applyProfile]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.login({ email, password });
      applyProfile(res.data.user, res.data.organizations);
    },
    [applyProfile],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await authApi.register({ name, email, password });
      applyProfile(res.data.user, res.data.organizations);
    },
    [applyProfile],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      applyProfile(null, []);
    }
  }, [applyProfile]);

  const selectOrg = useCallback((orgId: string) => {
    sessionStorage.setItem(ACTIVE_ORG_STORAGE_KEY, orgId);
    setSelectedOrgId(orgId);
  }, []);

  const activeOrg = useMemo(
    () => pickActiveOrg(organizations, selectedOrgId),
    [organizations, selectedOrgId],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      organizations,
      activeOrg,
      loading,
      login,
      register,
      logout,
      refreshProfile,
      selectOrg,
    }),
    [user, organizations, activeOrg, loading, login, register, logout, refreshProfile, selectOrg],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
