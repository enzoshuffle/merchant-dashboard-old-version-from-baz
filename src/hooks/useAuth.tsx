
import { useState, useEffect, createContext, useContext } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAdmin: false,
  loading: true,
  signIn: async () => {},
  signOut: async () => {},
});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const checkAdminStatus = async (userId: string) => {
    console.log('Checking admin status for user:', userId);
    try {
      console.log('About to query admin_users table...');
      
      // Add timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Query timeout')), 10000)
      );
      
      const queryPromise = supabase
        .from('admin_users')
        .select('role')
        .eq('id', userId);
      
      const { data: adminData, error } = await Promise.race([queryPromise, timeoutPromise]) as any;
      
      console.log('Admin check completed:', { adminData, error });
      
      if (error) {
        console.log('Admin check error:', error.message, 'Code:', error.code);
        // If user doesn't exist in admin_users, try to create the record
        if (error.code === 'PGRST116' || !adminData || adminData.length === 0) {
          console.log('Creating admin user record...');
          const { error: insertError } = await supabase
            .from('admin_users')
            .insert({
              id: userId,
              email: user?.email || 'unknown@example.com',
              role: 'admin'
            });
          
          if (insertError) {
            console.log('Failed to create admin user:', insertError);
            setIsAdmin(false);
          } else {
            console.log('Admin user created successfully');
            setIsAdmin(true);
          }
        } else {
          setIsAdmin(false);
        }
      } else if (adminData && adminData.length > 0) {
        console.log('User is admin:', adminData[0]);
        setIsAdmin(true);
      } else {
        console.log('No admin record found for user, creating one...');
        // Create admin record for this user
        const { error: insertError } = await supabase
          .from('admin_users')
          .insert({
            id: userId,
            email: user?.email || 'unknown@example.com',
            role: 'admin'
          });
        
        if (insertError) {
          console.log('Failed to create admin user:', insertError);
          setIsAdmin(false);
        } else {
          console.log('Admin user created successfully');
          setIsAdmin(true);
        }
      }
    } catch (err) {
      console.error('Error checking admin status:', err);
      setIsAdmin(false);
    }
  };

  useEffect(() => {
    const getSession = async () => {
      console.log('Getting initial session...');
      try {
        const { data: { session } } = await supabase.auth.getSession();
        console.log('Initial session:', session);
        
        setUser(session?.user ?? null);
        
        if (session?.user) {
          await checkAdminStatus(session.user.id);
        } else {
          setIsAdmin(false);
        }
      } catch (error) {
        console.error('Error getting session:', error);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state change:', event, session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          await checkAdminStatus(session.user.id);
        } else {
          setIsAdmin(false);
        }
        
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, isAdmin, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
