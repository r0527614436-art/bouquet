
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Loader2 } from 'lucide-react';

interface AdminAuthProps {
  onLogin: () => void;
}

const AdminAuth = ({ onLogin }: AdminAuthProps) => {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    const checkSetupStatus = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('bootstrap-admin', {
          body: { action: 'status' },
        });
        if (!cancelled) {
          setNeedsSetup(!error && Boolean(data?.needsSetup));
        }
      } catch {
        if (!cancelled) setNeedsSetup(false);
      }
    };
    checkSetupStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const signInAndVerifyAdmin = async (userEmail: string, userPassword: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: userEmail.trim().toLowerCase(),
      password: userPassword,
    });

    if (error || !data.user) {
      toast({
        title: 'שגיאה',
        description: 'אימייל או סיסמה שגויים',
        variant: 'destructive',
      });
      return;
    }

    const { data: isAdmin, error: roleError } = await supabase.rpc('has_role', {
      _user_id: data.user.id,
      _role: 'admin',
    });

    if (roleError || !isAdmin) {
      await supabase.auth.signOut();
      toast({
        title: 'שגיאה',
        description: 'אין לחשבון זה הרשאות ניהול',
        variant: 'destructive',
      });
      return;
    }

    setPassword('');
    setCurrentPassword('');
    setConfirmPassword('');
    onLogin();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast({
        title: 'שגיאה',
        description: 'אנא הכניסי אימייל וסיסמה',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      await signInAndVerifyAdmin(email, password);
    } catch (error) {
      console.error('Login error:', error);
      toast({
        title: 'שגיאה',
        description: 'אירעה שגיאה באימות. נסי שוב.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword.trim() || !email.trim() || !password || !confirmPassword) {
      toast({ title: 'שגיאה', description: 'אנא מלאי את כל השדות', variant: 'destructive' });
      return;
    }
    if (password.length < 6) {
      toast({ title: 'שגיאה', description: 'הסיסמה החדשה חייבת להכיל לפחות 6 תווים', variant: 'destructive' });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: 'שגיאה', description: 'הסיסמאות החדשות לא תואמות', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('bootstrap-admin', {
        body: {
          action: 'bootstrap',
          currentPassword,
          email: email.trim().toLowerCase(),
          password,
        },
      });

      if (error || !data?.success) {
        const serverMessage = data?.error || 'אירעה שגיאה ביצירת חשבון המנהלת';
        toast({
          title: 'שגיאה',
          description: serverMessage,
          variant: 'destructive',
        });
        return;
      }

      setNeedsSetup(false);
      await signInAndVerifyAdmin(email, password);
    } catch (error) {
      console.error('Bootstrap error:', error);
      toast({
        title: 'שגיאה',
        description: 'אירעה שגיאה בהגדרת החשבון. נסי שוב.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-pink-50 to-white flex items-center justify-center" dir="rtl">
      <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full mx-4">
        <div className="text-center mb-6">
          <img
            src="/lovable-uploads/a426acbf-1250-4310-96a5-a86f391bac0f.png"
            alt="בוקט לוגו"
            width="476"
            height="726"
            loading="lazy"
            decoding="async"
            className="h-16 w-auto mx-auto mb-4"
          />
          <h2 className="text-2xl font-bold text-pink-800">
            {needsSetup ? 'הגדרת חשבון מנהלת' : 'פאנל ניהול'}
          </h2>
          {needsSetup && (
            <p className="text-sm text-pink-700/80 mt-2">
              הגדרה חד־פעמית למעבר לכניסה מאובטחת באימייל וסיסמה
            </p>
          )}
        </div>

        {needsSetup === null ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-6 w-6 animate-spin text-pink-600" />
          </div>
        ) : needsSetup ? (
          <form onSubmit={handleBootstrap} className="space-y-4">
            <Input
              type="password"
              placeholder="סיסמת הפאנל הנוכחית"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="text-center"
              disabled={isLoading}
              autoComplete="current-password"
            />
            <Input
              type="email"
              placeholder="אימייל לכניסה"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="text-center"
              disabled={isLoading}
              autoComplete="email"
            />
            <Input
              type="password"
              placeholder="סיסמה חדשה (לפחות 6 תווים)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="text-center"
              disabled={isLoading}
              autoComplete="new-password"
            />
            <Input
              type="password"
              placeholder="אימות סיסמה חדשה"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="text-center"
              disabled={isLoading}
              autoComplete="new-password"
            />
            <Button type="submit" className="w-full bg-pink-600 hover:bg-pink-700" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                  מגדיר חשבון...
                </>
              ) : (
                'יצירת חשבון מנהלת וכניסה'
              )}
            </Button>
            <Link to="/" className="block text-center text-pink-600 hover:text-pink-700">
              חזרה לעמוד הראשי
            </Link>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              type="email"
              placeholder="אימייל"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="text-center"
              disabled={isLoading}
              autoComplete="email"
            />
            <Input
              type="password"
              placeholder="סיסמה"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="text-center"
              disabled={isLoading}
              autoComplete="current-password"
            />
            <Button type="submit" className="w-full bg-pink-600 hover:bg-pink-700" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                  מאמת...
                </>
              ) : (
                'כניסה'
              )}
            </Button>
            <Link to="/" className="block text-center text-pink-600 hover:text-pink-700">
              חזרה לעמוד הראשי
            </Link>
          </form>
        )}
      </div>
    </div>
  );
};

export default AdminAuth;
