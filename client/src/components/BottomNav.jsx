"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { isSuperAdmin, getHrMode } from '@/utils/rbac';
import {
  Home,
  CalendarCheck,
  FileText,
  User,
  Plus,
  X,
  ClipboardList,
  TrendingUp,
  Users,
  Calendar,
  FileSpreadsheet,
  UserPlus,
  UserMinus,
  AlertCircle,
  MessageSquare,
  Folder,
  ShieldCheck,
  Settings,
} from 'lucide-react';
import { useState, useEffect } from 'react';

export default function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [hrMode, setHrMode] = useState('employees');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setHrMode(getHrMode());
    const syncMode = () => setHrMode(getHrMode());
    window.addEventListener('geonixa-hr-mode', syncMode);
    return () => window.removeEventListener('geonixa-hr-mode', syncMode);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Don't show bottom nav if not logged in
  if (!user) return null;

  const isHrUser = user?.role === 'hr';
  const adminUser = isSuperAdmin(user);
  const viewSuffix = isHrUser ? `?view=${hrMode}` : '';

  const quickActions = adminUser
    ? [
        { label: 'Task Box', icon: ClipboardList, href: '/taskbox' },
        { label: 'Employees', icon: Users, href: '/employees' },
        { label: 'Performance', icon: TrendingUp, href: '/performance' },
        { label: 'Approvals', icon: AlertCircle, href: '/approvals' },
        { label: 'Reports', icon: FileSpreadsheet, href: '/reports' },
        { label: 'Payroll', icon: ShieldCheck, href: '/salary' },
        { label: 'Holidays', icon: Calendar, href: '/holidays' },
        { label: 'Chat', icon: MessageSquare, href: '/chat' },
        { label: 'Settings', icon: Settings, href: '/settings' },
      ]
    : isHrUser && hrMode === 'employees'
      ? [
          { label: 'Task Box', icon: ClipboardList, href: '/taskbox?view=employees' },
          { label: 'Onboard', icon: UserPlus, href: '/employees?view=employees' },
          { label: 'Performance', icon: TrendingUp, href: '/performance?view=employees' },
          { label: 'Issues', icon: AlertCircle, href: '/approvals?view=employees' },
          { label: 'Separation', icon: UserMinus, href: '/resignations?view=employees' },
          { label: 'Reports', icon: FileSpreadsheet, href: '/reports?view=employees' },
          { label: 'Payroll', icon: ShieldCheck, href: '/salary' },
          { label: 'Holidays', icon: Calendar, href: '/holidays?view=employees' },
          { label: 'Chat', icon: MessageSquare, href: '/chat' },
        ]
      : [
          { label: 'Task Box', icon: ClipboardList, href: `/taskbox${viewSuffix}` },
          { label: 'Performance', icon: TrendingUp, href: `/performance${viewSuffix}` },
          { label: 'Holidays', icon: Calendar, href: `/holidays${viewSuffix}` },
          { label: 'Separation', icon: UserMinus, href: `/resignations${viewSuffix}` },
          { label: 'Documents', icon: Folder, href: '/documents' },
          { label: 'Chat', icon: MessageSquare, href: '/chat' },
        ];

  const leftItems = [
    { name: 'Home', icon: Home, path: '/dashboard' },
    { name: 'Attendance', icon: CalendarCheck, path: `/attendance${viewSuffix}` },
  ];

  const rightItems = [
    { name: 'Leave', icon: FileText, path: `/leaves${viewSuffix}` },
    { name: 'Profile', icon: User, path: '/profile' },
  ];

  const renderNavLink = (item) => {
    const basePath = item.path.split('?')[0];
    const isActive = pathname === basePath;

    return (
      <Link
        key={item.name}
        href={item.path}
        className={`flex flex-col items-center justify-center flex-1 py-1 gap-1 transition-all ${
          isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <div
          className={`w-9 h-8 rounded-xl flex items-center justify-center transition-all ${
            isActive ? 'bg-[#ff5a1f] text-white shadow-sm' : 'bg-transparent'
          }`}
        >
          {item.name === 'Profile' ? (
            <div
              className={`w-5 h-5 rounded-full overflow-hidden flex items-center justify-center ${
                isActive ? 'ring-1 ring-white' : 'ring-1 ring-slate-600'
              }`}
            >
              <img
                src={
                  user?.avatar ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    user?.name || 'User'
                  )}&background=ff5a1f&color=fff`
                }
                alt="Profile"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <item.icon size={18} strokeWidth={isActive ? 2.4 : 1.9} />
          )}
        </div>
        <span
          className={`text-[10px] leading-none tracking-tight ${
            isActive ? 'font-bold text-white' : 'font-medium text-slate-400'
          }`}
        >
          {item.name}
        </span>
      </Link>
    );
  };

  return (
    <>
      {/* Quick Action Drawer Backdrop & Sheet */}
      {menuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-40"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="absolute bottom-24 left-4 right-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {isHrUser && hrMode === 'employees'
                  ? 'HR Desk Quick Actions'
                  : 'Quick Actions'}
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
                aria-label="Close quick actions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {quickActions.map((act) => {
                const Icon = act.icon;
                const isCurr = pathname === act.href.split('?')[0];
                return (
                  <Link
                    key={act.label}
                    href={act.href}
                    onClick={() => setMenuOpen(false)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-center transition ${
                      isCurr
                        ? 'bg-orange-50 border-[#ff5a1f]/40 text-[#ff5a1f]'
                        : 'bg-slate-50 border-slate-200/80 text-slate-700 hover:bg-orange-50/50 hover:border-orange-200'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[11px] font-semibold leading-tight">
                      {act.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Curved Dock Bottom Navigation Bar (Matching Reference Pattern in Geonixa Theme) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 pb-safe pointer-events-none">
        <div className="bg-slate-900 text-white rounded-t-[26px] border-t border-slate-800 shadow-[0_-8px_28px_rgba(15,23,42,0.22)] px-2 pt-2 pb-2.5 pointer-events-auto relative">
          <div className="flex items-end justify-between gap-1">
            {/* Left 2 Items */}
            <div className="flex flex-1 items-center justify-around">
              {leftItems.map(renderNavLink)}
            </div>

            {/* Center Elevated Circular Action Button */}
            <div className="px-2 flex flex-col items-center justify-center -mt-7">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Quick actions"
                className={`w-[52px] h-[52px] rounded-full flex items-center justify-center border-2 transition-all shadow-lg ${
                  menuOpen
                    ? 'bg-[#ff5a1f] border-white text-white rotate-45'
                    : 'bg-slate-800 border-slate-400/50 hover:border-[#ff5a1f] text-white'
                }`}
              >
                <Plus size={24} strokeWidth={2.2} />
              </button>
            </div>

            {/* Right 2 Items */}
            <div className="flex flex-1 items-center justify-around">
              {rightItems.map(renderNavLink)}
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}
