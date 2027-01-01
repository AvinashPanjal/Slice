'use client';

import { Brand } from './Brand';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Sun, Moon, LogOut, Calendar as CalendarIcon, Maximize, Minimize } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatMonthDisplay, getCurrentMonthStr } from '@/lib/utils/date';
import { createClient } from '@/lib/supabase/client';

interface HeaderProps {
  title: string;
  onOpenQuickAdd?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenQuickAdd }) => {
  const router = useRouter();
  const [darkMode, setDarkMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const currentMonth = formatMonthDisplay(getCurrentMonthStr());
  const supabase = createClient();

  useEffect(() => {
    // Sync dark mode from document class
    if (typeof window !== 'undefined') {
      const isDark = document.documentElement.classList.contains('dark');
      setDarkMode(isDark);
      setIsFullscreen(!!document.fullscreenElement);
    }

    const handleFSChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFSChange);
    document.addEventListener('webkitfullscreenchange', handleFSChange);

    const fetchUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        setUserEmail(data.user.email || 'User');
      }
    };
    fetchUser();

    return () => {
      document.removeEventListener('fullscreenchange', handleFSChange);
      document.removeEventListener('webkitfullscreenchange', handleFSChange);
    };
  }, [supabase]);

  const toggleDarkMode = () => {
    if (darkMode) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setDarkMode(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      setDarkMode(true);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && !(document as any).webkitFullscreenElement) {
      const elem = document.documentElement as any;
      if (elem.requestFullscreen) {
        elem.requestFullscreen();
      } else if (elem.webkitRequestFullscreen) {
        elem.webkitRequestFullscreen();
      } else if (elem.msRequestFullscreen) {
        elem.msRequestFullscreen();
      }
    } else {
      const doc = document as any;
      if (doc.exitFullscreen) {
        doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      } else if (doc.msExitFullscreen) {
        doc.msExitFullscreen();
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <header className="tools">
      <div className="md:hidden"><Brand/></div>
      <div className="hidden md:flex items-center gap-2 text-sm">
        <CalendarIcon size={17}/>{currentMonth}
      </div>
      <div className="flex items-center gap-1 sm:gap-3">
        <button onClick={toggleFullscreen} title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}>
          {isFullscreen ? <Minimize size={18}/> : <Maximize size={18}/>}
        </button>
        <button onClick={toggleDarkMode} title={darkMode ? 'Light mode' : 'Dark mode'}>
          {darkMode ? <Sun size={19}/> : <Moon size={19}/>}
        </button>
        <Button onClick={onOpenQuickAdd} aria-label="Quick add">
          <Plus size={18}/><span className="hidden sm:inline ml-2">Quick add</span>
        </Button>
        <button onClick={handleLogout} title={userEmail ? 'Sign out of ' + userEmail : 'Sign out'}>
          <LogOut size={18}/>
        </button>
      </div>
    </header>
  );
};
