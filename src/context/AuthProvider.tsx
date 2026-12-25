import { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { DEFAULT_FAMILY_NAME } from '../config';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

WebBrowser.maybeCompleteAuthSession();

type Result = { error?: string; info?: string };

type AuthState = {
  session: Session | null;
  loading: boolean;
  recovery: boolean;
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (name: string, email: string, password: string, family: string) => Promise<Result>;
  signInWithGoogle: () => Promise<Result>;
  sendPasswordReset: (email: string) => Promise<Result>;
  updatePassword: (password: string) => Promise<Result>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Incorrect email or password.';
  if (m.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link.';
  if (m.includes('already registered')) return 'An account with this email already exists. Try signing in instead.';
  if (m.includes('rate limit')) return 'Too many attempts. Please wait a minute and try again.';
  if (m.includes('fetch')) return 'Could not reach the server. Check your connection and try again.';
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') setRecovery(false);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<Result> => {
    if (!isSupabaseConfigured) return { error: 'The app is not connected to Supabase yet (missing .env).' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { error: friendly(error.message) } : {};
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string, family: string): Promise<Result> => {
      if (!isSupabaseConfigured) return { error: 'The app is not connected to Supabase yet (missing .env).' };
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: name, family_name: family || DEFAULT_FAMILY_NAME },
          emailRedirectTo: Linking.createURL('/'),
        },
      });
      if (error) return { error: friendly(error.message) };
      // Supabase returns an obfuscated user with no identities for an existing email.
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        return { error: 'An account with this email already exists. Try signing in instead.' };
      }
      if (!data.session) return { info: 'Almost done! We sent a confirmation link to your email. Open it, then sign in.' };
      return {};
    },
    [],
  );

  const signInWithGoogle = useCallback(async (): Promise<Result> => {
    if (!isSupabaseConfigured) return { error: 'The app is not connected to Supabase yet (missing .env).' };
    const redirectTo = Linking.createURL('/');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
    });
    if (error) return { error: friendly(error.message) };
    if (Platform.OS === 'web') return {}; // the browser is redirected to Google
    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type !== 'success') return {};
    const code = Linking.parse(res.url).queryParams?.code;
    if (typeof code !== 'string') return { error: 'Google sign-in did not finish. Please try again.' };
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    return exchangeError ? { error: friendly(exchangeError.message) } : {};
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<Result> => {
    if (!isSupabaseConfigured) return { error: 'The app is not connected to Supabase yet (missing .env).' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: Linking.createURL('/reset-password'),
    });
    if (error) return { error: friendly(error.message) };
    return { info: 'If that email has an account, a reset link is on its way.' };
  }, []);

  const updatePassword = useCallback(async (password: string): Promise<Result> => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { error: friendly(error.message) };
    setRecovery(false);
    return {};
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ session, loading, recovery, signIn, signUp, signInWithGoogle, sendPasswordReset, updatePassword, signOut }),
    [session, loading, recovery, signIn, signUp, signInWithGoogle, sendPasswordReset, updatePassword, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
