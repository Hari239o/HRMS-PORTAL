"use client";

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Menu, QrCode, HelpCircle, Star } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import BottomNav from '@/components/BottomNav';
import OrgStructureModal from '@/components/OrgStructureModal';
import NotificationBell from '@/components/NotificationBell';

export default function ProtectedLayout({ children }) {
  const { user, loading } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isOrgModalOpen, setIsOrgModalOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const adminOnlyRoutes = ['/reports'];
  if (adminOnlyRoutes.some(route => pathname?.startsWith(route)) && user.role !== 'admin' && user.role !== 'hr') {
    router.replace('/dashboard');
    return null;
  }


  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#f8fafc]">
      <Sidebar isOpen={isMobileMenuOpen} setIsOpen={setIsMobileMenuOpen} />
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden relative">
        {/* Mobile Header */}
        <header className="md:hidden bg-white border-b border-slate-200 flex items-center justify-between px-3 py-2.5 z-50 sticky top-0 w-full shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <img src="/logo-only.png" alt="Geonixa" className="h-10 w-auto object-contain" />
          </div>
          
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center hover:shadow-sm transition-all">
              <NotificationBell />
            </div>
            <button 
              onClick={() => setIsOrgModalOpen(true)}
              className="w-10 h-10 rounded-full overflow-hidden border-2 border-slate-200 shadow-sm bg-slate-100 hover:ring-2 hover:ring-[#ff5a1f] transition-all cursor-pointer"
            >
              <img src={user?.avatar || `https://ui-avatars.com/api/?name=${user?.name || 'User'}&background=ff5a1f&color=fff`} alt="Profile" className="w-full h-full object-cover" />
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-6 lg:p-8 pb-28 md:pb-8">
          <div className="w-full max-w-[1600px] mx-auto min-w-0">
            {children}
          </div>
        </main>
      </div>
      <BottomNav />
      <OrgStructureModal isOpen={isOrgModalOpen} onClose={() => setIsOrgModalOpen(false)} user={user} />
    </div>
  );
}
