import { useState, useEffect, createContext, useContext, ReactNode, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isSuperAdmin: boolean;
  roleLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleLoading, setRoleLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const lastCheckedUserId = useRef<string | null>(null);

  const checkSuperAdmin = async (userId: string, background = false) => {
    if (!background) {
      setRoleLoading(true);
    }

    try {
      // Check both user_roles and profiles table for super_admin status
      // Try RPC function first (more reliable, bypasses RLS), then fallback to direct queries
      let isAdmin = false;

      try {
        // Try using the RPC function first (more reliable, SECURITY DEFINER bypasses RLS)
        const { data: rpcResult, error: rpcError } = await supabase.rpc('is_super_admin', {
          _user_id: userId
        });
        
        if (!rpcError && rpcResult === true) {
          isAdmin = true;
          console.log(`[useAuth] Super admin check via RPC for ${userId}: true`);
        } else if (rpcError) {
          console.warn('[useAuth] RPC is_super_admin failed, using fallback:', rpcError);
          // Fallback to direct queries
          const [roleCheck, profileCheck] = await Promise.all([
            supabase
              .from('user_roles')
              .select('role')
              .eq('user_id', userId)
              .eq('role', 'super_admin')
              .maybeSingle(),
            supabase
              .from('profiles')
              .select('is_super_admin')
              .eq('id', userId)
              .maybeSingle()
          ]);

          isAdmin = !!roleCheck.data || !!profileCheck.data?.is_super_admin;
          console.log(`[useAuth] Super admin check via fallback for ${userId}:`, {
            roleCheck: !!roleCheck.data,
            profileCheck: !!profileCheck.data?.is_super_admin,
            isAdmin
          });
        }
      } catch (fallbackError) {
        console.error('[useAuth] Error in super admin check:', fallbackError);
        // Final fallback: direct queries
        const [roleCheck, profileCheck] = await Promise.all([
          supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', userId)
            .eq('role', 'super_admin')
            .maybeSingle(),
          supabase
            .from('profiles')
            .select('is_super_admin')
            .eq('id', userId)
            .maybeSingle()
        ]);

        isAdmin = !!roleCheck.data || !!profileCheck.data?.is_super_admin;
        console.log(`[useAuth] Super admin check via final fallback for ${userId}:`, isAdmin);
      }

      setIsSuperAdmin(isAdmin);
    } catch (error) {
      console.error('[useAuth] Critical error checking super admin role:', error);
      setIsSuperAdmin(false);
    } finally {
      if (!background) {
        setRoleLoading(false);
      }
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);

        if (session?.user) {
          // Use setTimeout to avoid potential deadlock
          setTimeout(() => {
            const isNewUser = lastCheckedUserId.current !== session.user.id;
            lastCheckedUserId.current = session.user.id;
            // Only show loader if it's a new user (navigation/login), not for token refresh
            checkSuperAdmin(session.user.id, !isNewUser);
          }, 0);
        } else {
          lastCheckedUserId.current = null;
          setIsSuperAdmin(false);
          setRoleLoading(false);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);

      if (session?.user) {
        lastCheckedUserId.current = session.user.id;
        // Initial load should definitely show loader
        checkSuperAdmin(session.user.id, false);
      } else {
        setRoleLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    setRoleLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as Error | null };
  };

  const signInWithGoogle = async () => {
    setRoleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    return { error: error as Error | null };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const redirectUrl = `${window.location.origin}/`;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { full_name: fullName }
      }
    });
    return { error };
  };

  const signOut = async () => {
    try {
      // Clear Supabase session first
      await supabase.auth.signOut();

      // Explicitly clear local state immediately to avoid redirection loops
      setUser(null);
      setSession(null);
      setIsSuperAdmin(false);
      setRoleLoading(false);
      lastCheckedUserId.current = null;

      // Clear any potential session-related items from localStorage
      // This helps with Google Auth auto-login loops in some browsers
      const projectUrl = (supabase as any).supabaseUrl;
      const supabaseProject = projectUrl?.split('//')[1]?.split('.')[0];
      if (supabaseProject) {
        Object.keys(localStorage).forEach(key => {
          if (key.includes(supabaseProject)) {
            localStorage.removeItem(key);
          }
        });
      }
    } catch (error) {
      console.error('Error during sign out:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, isSuperAdmin, roleLoading, signIn, signInWithGoogle, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
