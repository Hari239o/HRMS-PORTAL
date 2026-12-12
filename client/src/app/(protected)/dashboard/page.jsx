"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';
import api from '@/utils/api';
import { useAuth } from '@/context/AuthContext';
import {
  Users,
  UserCheck,
  UserX,
  Calendar,
  TrendingUp,
  Clock,
  ArrowUpRight,
  Briefcase,
  ChevronRight,
  Activity,
  Server,
  FileText,
  Download,
  Star,
  X,
  Search,
  ClipboardList,
  CalendarDays,
  Receipt,
  Building2,
  FileSpreadsheet,
  Flame,
  MessageSquare,
  Check,
  AlertCircle,
  Layers,
  Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';
import { hasAdminAccess } from '@/utils/rbac';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from 'recharts';

const COLOR_MAP = {
  blue: "bg-blue-50 text-blue-600 group-hover:bg-blue-100",
  emerald: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100",
  amber: "bg-amber-50 text-amber-600 group-hover:bg-amber-100",
  purple: "bg-purple-50 text-purple-600 group-hover:bg-purple-100",
  rose: "bg-rose-50 text-rose-600 group-hover:bg-rose-100",
  indigo: "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100",
  cyan: "bg-cyan-50 text-cyan-600 group-hover:bg-cyan-100",
  fuchsia: "bg-fuchsia-50 text-fuchsia-600 group-hover:bg-fuchsia-100",
  orange: "bg-orange-50 text-orange-600 group-hover:bg-orange-100",
  teal: "bg-teal-50 text-teal-600 group-hover:bg-teal-100",
};

function StatCard({ title, value, icon: Icon, color, trend, onClick }) {
  const textColor = color ? color.replace('bg-', 'text-') : 'text-blue-600';
  const bgColor = color ? color.replace('bg-', 'bg-').replace('600', '50').replace('500', '50') : 'bg-blue-50';

  return (
    <div
      onClick={onClick}
      className={`group relative rounded-3xl bg-white border border-slate-200 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-1 overflow-hidden ${onClick ? 'cursor-pointer hover:ring-2 hover:ring-blue-400' : ''}`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
      <div className="p-5 sm:p-6 flex flex-col justify-between h-full relative z-10">
        <div className="flex justify-between items-start mb-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${bgColor} ${textColor} group-hover:scale-110 transition-transform duration-300`}>
            <Icon size={24} />
          </div>
          {trend && <span className="px-2.5 py-1 bg-slate-50 rounded-full text-[10px] font-bold text-slate-500 border border-slate-100">{trend}</span>}
        </div>
        <div>
          <h4 className="text-3xl font-black tracking-tight text-slate-800 mb-1">{value}</h4>
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">{title}</p>
        </div>
      </div>
    </div>
  );
}

function AppGridItem({ title, icon: Icon, link, color = "blue" }) {
  return (
    <Link href={link} className="bg-white rounded-2xl p-4 flex flex-col items-center justify-center gap-3 shadow-[0_2px_10px_rgb(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:-translate-y-1 transition-all border border-slate-100 group">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center group-hover:scale-110 transition-all ${COLOR_MAP[color] || COLOR_MAP.blue}`}>
        <Icon size={24} className="transition-colors" />
      </div>
      <span className="text-xs font-bold text-slate-700 text-center">{title}</span>
    </Link>
  );
}

function WallOfFameCard({ starPerformers, user, onToggleReaction }) {
  if (!starPerformers || starPerformers.length === 0) return null;

  return (
    <div className="bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-3xl p-6 sm:p-8 border border-slate-100 relative overflow-hidden group">
      <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 rounded-full bg-yellow-400/10 blur-3xl group-hover:bg-yellow-400/20 transition-all duration-700"></div>

      <h3 className="font-black text-xl text-slate-800 flex items-center gap-3 mb-6 relative z-10 tracking-tight">
        <Star size={24} className="text-yellow-500 drop-shadow-[0_0_15px_rgba(250,204,21,0.4)] fill-yellow-500" />
        Wall of Fame
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10">
        {starPerformers.map(star => {
          const [badgeType, theme] = star.starPerformer.includes('_')
            ? star.starPerformer.split('_')
            : [star.starPerformer, 'star'];
          const isFire = theme === 'fire';
          const isMonth = badgeType === 'month';

          const cardBg = isMonth
            ? 'bg-gradient-to-r from-amber-50 to-orange-50/50 border-amber-200 shadow-sm text-slate-800'
            : 'bg-gradient-to-r from-blue-50 to-indigo-50/50 border-blue-200 shadow-sm text-slate-800';

          const hoverShadow = isFire
            ? 'hover:shadow-orange-500/20'
            : (isMonth ? 'hover:shadow-amber-500/20' : 'hover:shadow-blue-500/20');

          return (
            <div key={star.id} className={`${cardBg} backdrop-blur-sm border rounded-2xl p-4 flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-xl group/card relative overflow-hidden ${hoverShadow}`}>
              <div className={`absolute -right-6 -bottom-6 opacity-[0.05] transition-transform group-hover/card:scale-125 group-hover/card:rotate-12 duration-500 ${isFire ? 'text-orange-500' : (isMonth ? 'text-amber-500' : 'text-blue-500')}`}>
                {isFire ? <Flame size={100} /> : <Star size={100} className="fill-current" />}
              </div>

              <div className="flex items-center gap-4 relative z-10">
                <div className={`w-14 h-14 rounded-full bg-white flex items-center justify-center shadow-md ring-2 transition-all overflow-hidden shrink-0 font-black text-xl ${isFire ? 'ring-orange-300 group-hover/card:ring-orange-400 text-orange-500' : (isMonth ? 'ring-amber-300 group-hover/card:ring-amber-400 text-amber-500' : 'ring-blue-300 group-hover/card:ring-blue-400 text-blue-500')}`}>
                  {star.avatar ? (
                    <img src={star.avatar} alt={star.name} className="w-full h-full object-cover" />
                  ) : (
                    star.name.charAt(0)
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-lg text-slate-800 truncate flex items-center gap-2">
                    {star.name}
                    <span className={isFire ? 'animate-bounce' : 'animate-pulse'}>
                      {isFire ? '🔥' : '✨'}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border shadow-sm ${isFire ? 'bg-orange-100 text-orange-600 border-orange-200' : (isMonth ? 'bg-amber-100 text-amber-700 border-amber-200' : 'bg-blue-100 text-blue-700 border-blue-200')}`}>
                      {badgeType}ly {theme}
                    </span>
                    {star.department && (
                      <span className="text-[10px] text-slate-500 font-semibold truncate uppercase">{star.department}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-200/60 relative z-10">
                {['👏', '❤️', '🔥', '🎉'].map(emoji => {
                  const reactions = star.reactions || [];
                  const count = reactions.filter(r => r.emoji === emoji).length;
                  const hasReacted = reactions.some(r => r.emoji === emoji && r.senderId === user?.id);

                  const reactedNames = reactions
                    .filter(r => r.emoji === emoji)
                    .map(r => r.sender?.name || 'Someone')
                    .join(', ');
                  const titleAttr = reactedNames ? `${reactedNames} reacted with ${emoji}` : `React with ${emoji}`;

                  if (count === 0 && !hasReacted) return (
                    <button key={emoji} title={titleAttr} onClick={() => onToggleReaction(star.id, emoji)} className="text-lg grayscale opacity-50 hover:grayscale-0 hover:opacity-100 hover:scale-125 transition-all">
                      {emoji}
                    </button>
                  );

                  return (
                    <button key={emoji} title={titleAttr} onClick={() => onToggleReaction(star.id, emoji)} className={`flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full transition-all hover:scale-110 ${hasReacted ? 'bg-blue-100 text-blue-700 border border-blue-200 shadow-sm' : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'}`}>
                      {emoji} <span className="opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatShiftDuration(checkInIso, checkOutIso, nowMs) {
  if (!checkInIso) return '00:00:00';
  const start = new Date(checkInIso).getTime();
  const end = checkOutIso ? new Date(checkOutIso).getTime() : nowMs;
  const diff = Math.max(0, end - start);
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((diff % (1000 * 60)) / 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function Dashboard() {
  const { user, updateUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState(null);
  const [hrViewMode, setHrViewMode] = useState('unified'); // 'unified' | 'employee' | 'admin'
  const [nowTick, setNowTick] = useState(Date.now());

  // Admin / HR Command State
  const [adminStats, setAdminStats] = useState({
    totalEmployees: 0,
    presentToday: 0,
    halfDaysToday: 0,
    absentToday: 0,
    leavesToday: 0,
    presentTodayList: [],
    halfDaysTodayList: [],
    absentTodayList: [],
    leavesTodayList: []
  });
  const [statModal, setStatModal] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [departmentBreakdown, setDepartmentBreakdown] = useState([]);
  const [pendingCounts, setPendingCounts] = useState({ leaves: 0, approvals: 0, resignations: 0, problems: 0 });
  const [pendingLeavesList, setPendingLeavesList] = useState([]);
  const [processingLeaveId, setProcessingLeaveId] = useState(null);
  const [starDeclarationForm, setStarDeclarationForm] = useState({ employeeId: '', badge: 'week', theme: 'star' });

  // Shared State
  const [starPerformers, setStarPerformers] = useState([]);

  // Employee Specific State
  const [empStats, setEmpStats] = useState({
    presentDays: 0,
    halfDays: 0,
    absentDays: 0,
    approvedLeaves: 0,
    pendingLeaves: 0,
    totalWorkingDays: 0,
    todayRecord: null,
    latestPayslip: null
  });

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (user?.id) {
      fetchData();
    }
  }, [user?.id, user?.role]);

  const fetchData = async () => {
    if (!user) return;
    try {
      setLoading(true);
      if (hasAdminAccess(user)) {
        const fullRes = await api.get(`/api/reports/dashboard-full?month=${new Date().getMonth() + 1}&year=${new Date().getFullYear()}`);
        const data = fullRes.data;

        setAdminStats(data.dashboardStats || {});
        setRecentActivity(data.recentActivity || []);
        setAllEmployees(data.allEmployees || []);
        setStarPerformers(data.starPerformers || []);
        setDepartmentBreakdown(data.departmentBreakdown || []);
        setPendingCounts(data.pendingCounts || { leaves: 0, approvals: 0, resignations: 0, problems: 0 });
        setPendingLeavesList(data.pendingLeavesList || []);

        if (data.myPersonal) {
          setEmpStats({
            presentDays: data.myPersonal.presentDays || 0,
            halfDays: data.myPersonal.halfDays || 0,
            absentDays: data.myPersonal.absentDays || 0,
            approvedLeaves: data.myPersonal.approvedLeaves || 0,
            pendingLeaves: data.myPersonal.pendingLeaves || 0,
            totalWorkingDays: data.myPersonal.totalWorkingDays || 0,
            todayRecord: data.myPersonal.todayRecord || null,
            latestPayslip: data.myPersonal.latestPayslip || null
          });
        }

        const analyticsData = Object.entries(data.analytics || {}).map(([name, value]) => ({
          name,
          value,
          color: name === 'Present' ? '#6366f1' : name === 'Half Day' ? '#f59e0b' : '#f43f5e'
        }));
        setChartData(analyticsData);
      } else {
        const today = new Date().toLocaleDateString('en-CA');
        const [attendanceRes, leavesRes, payslipsRes, starsRes, meRes, directoryRes] = await Promise.all([
          api.get(`/api/attendance`),
          api.get(`/api/leaves`),
          api.get(`/api/salary`),
          api.get(`/api/employees/star-performers`),
          api.get(`/api/employees/me`),
          api.get(`/api/employees/directory`)
        ]);

        setAllEmployees(directoryRes.data || []);
        const personalAttendance = attendanceRes.data || [];
        const personalLeaves = leavesRes.data || [];
        const personalPayslips = payslipsRes.data || [];
        setStarPerformers(starsRes.data || []);

        if (meRes.data) {
          updateUser({
            department: meRes.data.department,
            role: meRes.data.role,
            name: meRes.data.name,
            avatar: meRes.data.avatar
          });
        }

        const presentCount = personalAttendance.filter(a => a.status === 'Present').length;
        const halfDayCount = personalAttendance.filter(a => a.status === 'Half Day' || a.status === 'Late').length;
        const absentCount = personalAttendance.filter(a => a.status === 'Absent').length;
        const approvedCount = personalLeaves.filter(l => l.status === 'Approved').length;
        const pendingCount = personalLeaves.filter(l => l.status === 'Pending').length;
        const todayRec = personalAttendance.find(a => a.date === today) || null;

        setEmpStats({
          presentDays: presentCount,
          halfDays: halfDayCount,
          absentDays: absentCount,
          approvedLeaves: approvedCount,
          pendingLeaves: pendingCount,
          totalWorkingDays: presentCount + (halfDayCount * 0.5),
          todayRecord: todayRec,
          latestPayslip: personalPayslips[0] || null
        });
      }
    } catch (err) {
      console.error('Dashboard data fetch error:', err);
      let friendlyError = 'Unable to load dashboard data. Please refresh the page.';
      if (err.response?.status === 503) {
        friendlyError = 'Database temporarily unavailable. Please try again later.';
      } else if (err.response?.data?.error) {
        const serverError = err.response.data.error;
        friendlyError = typeof serverError === 'string' ? serverError : (serverError.message || friendlyError);
      }
      setDashboardError(friendlyError);
    } finally {
      setLoading(false);
    }
  };

  const downloadPayslip = async (salaryId, month) => {
    try {
      const response = await api.get(`/api/salary/generate/${salaryId}?t=${Date.now()}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `payslip-${month}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      toast.error('Failed to download payslip');
    }
  };

  const handleQuickLeaveAction = async (leaveId, status) => {
    try {
      setProcessingLeaveId(leaveId);
      await api.put(`/api/leaves/${leaveId}/status`, {
        status,
        adminComment: status === 'Approved' ? 'Approved from HR Command Center' : 'Rejected from HR Command Center'
      });
      toast.success(`Leave request ${status.toLowerCase()}!`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update leave status');
    } finally {
      setProcessingLeaveId(null);
    }
  };

  const declareStarPerformer = async (e) => {
    e.preventDefault();
    if (!starDeclarationForm.employeeId) return toast.error('Please select an employee');
    try {
      const badgeStr = `${starDeclarationForm.badge}_${starDeclarationForm.theme}`;
      await api.patch(`/api/employees/${starDeclarationForm.employeeId}/badge`, { starPerformer: badgeStr });
      toast.success('Star Performer declared successfully!');
      fetchData();
    } catch (err) {
      toast.error('Failed to declare star performer');
    }
  };

  const removeStarPerformer = async (id) => {
    if (!window.confirm('Remove this badge?')) return;
    try {
      await api.patch(`/api/employees/${id}/badge`, { starPerformer: 'none' });
      toast.success('Badge removed');
      fetchData();
    } catch (err) {
      toast.error('Failed to remove badge');
    }
  };

  const toggleReaction = async (performerId, emoji) => {
    try {
      setStarPerformers(prev => prev.map(p => {
        if (p.id === performerId) {
          const currentReactions = p.reactions || [];
          const myExisting = currentReactions.find(r => r.senderId === user.id);
          let newReactions = [...currentReactions];

          if (myExisting) {
            if (myExisting.emoji === emoji) {
              newReactions = newReactions.filter(r => r.id !== myExisting.id);
            } else {
              newReactions = newReactions.map(r => r.id === myExisting.id ? { ...r, emoji } : r);
            }
          } else {
            newReactions.push({ id: 'temp-' + Date.now(), senderId: user.id, emoji });
          }
          return { ...p, reactions: newReactions };
        }
        return p;
      }));

      await api.post(`/api/employees/${performerId}/react`, { emoji });
    } catch (err) {
      toast.error('Failed to update reaction');
      fetchData();
    }
  };

  if (dashboardError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4 px-4 text-center">
        <Server size={48} className="text-rose-500" />
        <h2 className="text-2xl font-black text-slate-900">Dashboard unavailable</h2>
        <p className="max-w-xl text-sm text-slate-500">{dashboardError}</p>
        <button
          onClick={() => {
            setDashboardError(null);
            fetchData();
          }}
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-700 transition"
        >
          Retry
        </button>
      </div>
    );
  }

  const isHR = user?.role === 'hr';
  const isAdminOrHr = hasAdminAccess(user);
  const showEmployeeSection = !isAdminOrHr || (isHR && (hrViewMode === 'unified' || hrViewMode === 'employee'));
  const showAdminSection = isAdminOrHr && (!isHR || hrViewMode === 'unified' || hrViewMode === 'admin');

  // PURE EMPLOYEE VIEW (non-admin, non-hr)
  if (user && !isAdminOrHr) {
    return (
      <div className="flex flex-col gap-5 md:gap-6 pb-12 w-full max-w-lg mx-auto md:max-w-none fade-in">
        <WallOfFameCard starPerformers={starPerformers} user={user} onToggleReaction={toggleReaction} />

        {/* Big Punch In / Out Button */}
        <Link href="/attendance" className="w-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-2xl p-5 flex items-center justify-between shadow-xl shadow-orange-500/20 hover:shadow-2xl hover:shadow-orange-500/30 transition-all active:scale-[0.98] group">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-full border border-white/30 group-hover:rotate-12 transition-transform">
              <Clock size={24} className="text-white" />
            </div>
            <div>
              <span className="text-white font-black text-lg tracking-wide block">Punch In / Out</span>
              <span className="text-orange-100 text-xs font-semibold">
                {empStats.todayRecord?.checkIn
                  ? `Checked in • Shift ${formatShiftDuration(empStats.todayRecord.checkIn, empStats.todayRecord.checkOut, nowTick)}`
                  : 'Tap to mark today’s attendance'}
              </span>
            </div>
          </div>
          <span className="text-white text-[11px] font-bold bg-black/10 px-3 py-1.5 rounded-full border border-white/20 flex items-center gap-1 group-hover:bg-black/20 transition-colors shadow-sm">
            Click here <ArrowUpRight size={12} />
          </span>
        </Link>

        {/* 3-Column Grid */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 mt-2">
          <AppGridItem title="Task Box" icon={ClipboardList} link="/taskbox" color="blue" />
          <AppGridItem title="Attendance" icon={CalendarDays} link="/attendance" color="emerald" />
          <AppGridItem title="Leave" icon={Calendar} link="/leaves" color="rose" />
          <AppGridItem title="Payroll" icon={Receipt} link="/salary" color="amber" />
          <AppGridItem title="Performance" icon={TrendingUp} link="/performance" color="indigo" />
          <AppGridItem title="Holidays" icon={CalendarDays} link="/holidays" color="fuchsia" />
          <AppGridItem title="HR Documents" icon={FileText} link="/documents" color="cyan" />
          <AppGridItem title="HR Policies" icon={FileSpreadsheet} link="/hr-policies" color="purple" />
          <AppGridItem title="Recruitment" icon={Briefcase} link="/recruitment" color="orange" />
          <AppGridItem title="Separation" icon={UserX} link="/resignations" color="rose" />
          <AppGridItem title="Member" icon={Users} link={(user?.role === 'post_sales' || user?.role === 'post sales') ? "/employees" : "#"} color="teal" />
          <AppGridItem title="Team" icon={Users} link="/my-team" color="amber" />
          <AppGridItem title="Connect" icon={MessageSquare} link="/chat" color="orange" />
        </div>
      </div>
    );
  }

  const attendanceRate = adminStats.totalEmployees > 0
    ? Math.round(((adminStats.presentToday + adminStats.halfDaysToday) / adminStats.totalEmployees) * 100)
    : 0;
  const totalPendingActions =
    (pendingCounts.leaves || 0) +
    (pendingCounts.approvals || 0) +
    (pendingCounts.resignations || 0) +
    (pendingCounts.problems || 0);

  // HR (EMPLOYEE + ADMIN) & ADMIN VIEW
  return (
    <div className="space-y-6 fade-in pb-12">

      {/* Header + HR Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-lg">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
            {isHR && (
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-orange-600 bg-orange-50 border border-orange-200 px-3 py-1 rounded-lg">
                <Sparkles size={13} /> Employee + Admin Access
              </span>
            )}
            {totalPendingActions > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-rose-600 bg-rose-50 border border-rose-200 px-3 py-1 rounded-lg">
                <AlertCircle size={13} /> {totalPendingActions} Pending Action{totalPendingActions > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {isHR ? (
              <>HR <span className="text-[#ff5a1f]">Unified Hub</span></>
            ) : (
              <>Admin <span className="text-blue-600">Command Center</span></>
            )}
          </h1>
        </div>

        {isHR && (
          <div className="inline-flex bg-white border border-slate-200 p-1.5 rounded-2xl shadow-sm self-start lg:self-auto">
            {[
              { id: 'unified', label: 'All-in-One' },
              { id: 'employee', label: 'My Employee Space' },
              { id: 'admin', label: 'Admin Command' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setHrViewMode(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                  hrViewMode === tab.id
                    ? 'bg-gradient-to-r from-[#ff5a1f] to-[#e04812] text-white shadow-md shadow-[#ff5a1f]/20'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* EMPLOYEE CAPABILITIES SECTION FOR HR */}
      {showEmployeeSection && (
        <div className="space-y-5">
          {/* Live Personal Punch Card + Personal Monthly Stats */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Link
              href="/attendance"
              className="lg:col-span-2 bg-gradient-to-r from-[#ff5a1f] via-orange-500 to-amber-500 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl shadow-orange-500/20 hover:shadow-2xl transition-all active:scale-[0.99] group relative overflow-hidden"
            >
              <div className="flex items-center gap-4 relative z-10">
                <div className="bg-white/20 p-3.5 rounded-2xl border border-white/30 group-hover:rotate-6 transition-transform">
                  <Clock size={28} className="text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-white font-black text-xl tracking-wide">My Shift &amp; Punch In / Out</span>
                    {empStats.todayRecord?.status && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-white/25 text-white border border-white/30">
                        {empStats.todayRecord.status}
                      </span>
                    )}
                  </div>
                  <p className="text-orange-50 text-xs sm:text-sm font-semibold">
                    {empStats.todayRecord?.checkIn
                      ? `In: ${new Date(empStats.todayRecord.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${empStats.todayRecord.checkOut ? ` • Out: ${new Date(empStats.todayRecord.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''} • Elapsed: ${formatShiftDuration(empStats.todayRecord.checkIn, empStats.todayRecord.checkOut, nowTick)}`
                      : 'Not punched in yet today — tap to verify office GPS'}
                  </p>
                </div>
              </div>

              <span className="self-start sm:self-center text-white text-xs font-black bg-black/15 px-4 py-2.5 rounded-xl border border-white/25 flex items-center gap-1.5 group-hover:bg-black/25 transition-colors shrink-0">
                {empStats.todayRecord?.checkIn && !empStats.todayRecord?.checkOut ? 'Punch Out' : 'Punch In / Terminal'} <ArrowUpRight size={14} />
              </span>
            </Link>

            {/* Personal Monthly Attendance & Latest Payslip */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">My Month Summary</span>
                <Link href="/leaves" className="text-xs font-bold text-[#ff5a1f] hover:underline">Apply Leave →</Link>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-emerald-50 rounded-xl p-2 border border-emerald-100">
                  <p className="text-lg font-black text-emerald-700">{empStats.presentDays}</p>
                  <p className="text-[9px] font-bold uppercase text-emerald-600">Present</p>
                </div>
                <div className="bg-amber-50 rounded-xl p-2 border border-amber-100">
                  <p className="text-lg font-black text-amber-700">{empStats.halfDays}</p>
                  <p className="text-[9px] font-bold uppercase text-amber-600">Half</p>
                </div>
                <div className="bg-rose-50 rounded-xl p-2 border border-rose-100">
                  <p className="text-lg font-black text-rose-700">{empStats.absentDays}</p>
                  <p className="text-[9px] font-bold uppercase text-rose-600">Absent</p>
                </div>
                <div className="bg-purple-50 rounded-xl p-2 border border-purple-100">
                  <p className="text-lg font-black text-purple-700">{empStats.approvedLeaves}</p>
                  <p className="text-[9px] font-bold uppercase text-purple-600">Leaves</p>
                </div>
              </div>
              {empStats.latestPayslip ? (
                <button
                  onClick={() => downloadPayslip(empStats.latestPayslip.id, empStats.latestPayslip.month)}
                  className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-between transition-colors"
                >
                  <span>My Payslip ({empStats.latestPayslip.month})</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    ₹{Number(empStats.latestPayslip.netSalary || 0).toLocaleString()} <Download size={13} />
                  </span>
                </button>
              ) : (
                <Link href="/salary" className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-between border border-slate-200 transition-colors">
                  <span>View My Payslips</span>
                  <ChevronRight size={14} />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUICK ACCESS APP GRID (Shared for Admin & HR) */}
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-3 sm:gap-4">
        <AppGridItem title="Task Box" icon={ClipboardList} link="/taskbox" color="blue" />
        <AppGridItem title="Attendance" icon={CalendarDays} link="/attendance" color="emerald" />
        <AppGridItem title="Leave" icon={Calendar} link="/leaves" color="rose" />
        <AppGridItem title="Payroll" icon={Receipt} link="/salary" color="amber" />
        <AppGridItem title="DEVICE & TARGET" icon={TrendingUp} link="/performance" color="indigo" />
        <AppGridItem title="Holidays" icon={CalendarDays} link="/holidays" color="fuchsia" />
        <AppGridItem title="HR Documents" icon={FileText} link="/documents" color="cyan" />
        <AppGridItem title="HR Policies" icon={FileSpreadsheet} link="/hr-policies" color="purple" />
        <AppGridItem title="Recruitment" icon={Briefcase} link="/recruitment" color="orange" />
        <AppGridItem title="Separation" icon={UserX} link="/resignations" color="rose" />
        <AppGridItem title="Member" icon={Users} link="/employees" color="teal" />
        <AppGridItem title="Team" icon={Users} link="/my-team" color="amber" />
        <AppGridItem title="Connect" icon={MessageSquare} link="/chat" color="orange" />
        <AppGridItem title="Reports" icon={Building2} link="/reports" color="indigo" />
      </div>

      {/* EMPLOYEE WALL OF FAME INTERACTION FOR HR */}
      {isHR && showEmployeeSection && (
        <WallOfFameCard starPerformers={starPerformers} user={user} onToggleReaction={toggleReaction} />
      )}

      {/* ADMIN COMMAND CENTER + ADVANCED HR FEATURES */}
      {showAdminSection && (
        <div className="space-y-6">
          {/* Workforce KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-5">
            <StatCard title="Total Workforce" value={adminStats.totalEmployees} icon={Users} color="bg-blue-600" trend={`${attendanceRate}% Active`} />
            <StatCard title="Present Today" value={adminStats.presentToday} icon={UserCheck} color="bg-emerald-600" onClick={() => setStatModal({ title: 'Present Today', list: adminStats.presentTodayList, icon: UserCheck, color: 'text-emerald-600', bgColor: 'bg-emerald-100' })} />
            <StatCard title="Half Days" value={adminStats.halfDaysToday} icon={Clock} color="bg-amber-600" onClick={() => setStatModal({ title: 'Half Days', list: adminStats.halfDaysTodayList, icon: Clock, color: 'text-amber-600', bgColor: 'bg-amber-100' })} />
            <StatCard title="Absent Today" value={adminStats.absentToday} icon={UserX} color="bg-rose-600" onClick={() => setStatModal({ title: 'Absent Today', list: adminStats.absentTodayList, icon: UserX, color: 'text-rose-600', bgColor: 'bg-rose-100' })} />
            <StatCard title="Leave Requests" value={adminStats.leavesToday} icon={Calendar} color="bg-purple-600" trend={`${pendingCounts.leaves || 0} Pending`} onClick={() => setStatModal({ title: 'Leave Requests (Approved)', list: adminStats.leavesTodayList, icon: Calendar, color: 'text-purple-600', bgColor: 'bg-purple-100' })} />
          </div>

          {/* Advanced HR Action Center + Department Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Pending HR Approvals Queue */}
            <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-black text-lg text-slate-900 flex items-center gap-2">
                    <Layers size={20} className="text-[#ff5a1f]" /> HR Action Center
                  </h3>
                  <p className="text-xs text-slate-500">Approve or reject pending employee requests directly</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href="/leaves" className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-xs font-black">
                    {pendingCounts.leaves} Leaves
                  </Link>
                  <Link href="/approvals" className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-black">
                    {pendingCounts.approvals} Approvals
                  </Link>
                  <Link href="/resignations" className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-black">
                    {pendingCounts.resignations} Exits
                  </Link>
                  <Link href="/leaves" className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 text-xs font-black">
                    {pendingCounts.problems} Issues
                  </Link>
                </div>
              </div>

              {pendingLeavesList.length > 0 ? (
                <div className="space-y-3">
                  {pendingLeavesList.map(leave => (
                    <div key={leave.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:bg-white transition-colors">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-sm text-slate-800 truncate">{leave.employeeName}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100">{leave.department}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">{leave.type}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {leave.fromDate} → {leave.toDate} {leave.reason ? `• ${leave.reason}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          disabled={processingLeaveId === leave.id}
                          onClick={() => handleQuickLeaveAction(leave.id, 'Approved')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                        >
                          <Check size={14} /> Approve
                        </button>
                        <button
                          disabled={processingLeaveId === leave.id}
                          onClick={() => handleQuickLeaveAction(leave.id, 'Rejected')}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                        >
                          <X size={14} /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                  <p className="text-sm font-bold text-slate-500">All caught up! No pending leave requests right now.</p>
                </div>
              )}
            </div>

            {/* Department Headcount & Today Attendance Health */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-black text-lg text-slate-900 flex items-center gap-2 mb-1">
                  <Building2 size={20} className="text-blue-600" /> Department Attendance
                </h3>
                <p className="text-xs text-slate-500 mb-4">Live presence across teams today ({attendanceRate}% overall)</p>

                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {departmentBreakdown.length > 0 ? departmentBreakdown.map(dept => {
                    const active = dept.presentToday + dept.halfDaysToday;
                    const pct = dept.total > 0 ? Math.round((active / dept.total) * 100) : 0;
                    return (
                      <div key={dept.department} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-700 truncate">{dept.department}</span>
                          <span className="text-slate-500">{active}/{dept.total} ({pct}%)</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  }) : (
                    <p className="text-xs text-slate-400 italic text-center py-6">No department records yet.</p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <Link href="/employees" className="text-xs font-bold text-blue-600 hover:underline">Manage Directory →</Link>
                <Link href="/reports" className="text-xs font-bold text-slate-600 hover:underline">Full Reports →</Link>
              </div>
            </div>
          </div>

          {/* Declare Star Performer */}
          <div className="rounded-3xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white/80 backdrop-blur-xl overflow-hidden relative">
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 p-6 sm:p-8 gap-8">
              <div>
                <h3 className="font-black text-2xl sm:text-3xl mb-2 flex items-center gap-3 text-slate-800">
                  <Star size={30} className="text-yellow-400 drop-shadow-sm" /> Declare Star Performer
                </h3>
                <p className="text-slate-500 text-sm mb-6">Select an employee to feature them on everyone&apos;s dashboard directly.</p>

                <form onSubmit={declareStarPerformer} className="flex flex-col sm:flex-row gap-3">
                  <select
                    className="py-3 px-4 text-sm flex-1 bg-slate-50 border border-slate-200 text-slate-800 rounded-xl focus:bg-white focus:border-blue-300 outline-none transition-colors"
                    value={starDeclarationForm.employeeId}
                    onChange={(e) => setStarDeclarationForm({ ...starDeclarationForm, employeeId: e.target.value })}
                    required
                  >
                    <option value="" disabled>-- Select Employee --</option>
                    {allEmployees.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.name}</option>
                    ))}
                  </select>
                  <select
                    className="py-3 px-4 text-sm w-full sm:w-28 bg-slate-50 border border-slate-200 text-slate-800 rounded-xl focus:bg-white focus:border-blue-300 outline-none transition-colors"
                    value={starDeclarationForm.badge}
                    onChange={(e) => setStarDeclarationForm({ ...starDeclarationForm, badge: e.target.value })}
                  >
                    <option value="week">Week</option>
                    <option value="month">Month</option>
                  </select>
                  <select
                    className="py-3 px-4 text-sm w-full sm:w-28 bg-slate-50 border border-slate-200 text-slate-800 rounded-xl focus:bg-white focus:border-blue-300 outline-none transition-colors"
                    value={starDeclarationForm.theme}
                    onChange={(e) => setStarDeclarationForm({ ...starDeclarationForm, theme: e.target.value })}
                  >
                    <option value="star">Star 🌟</option>
                    <option value="fire">Fire 🔥</option>
                  </select>
                  <button type="submit" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-sm transition-all flex-shrink-0">
                    Declare
                  </button>
                </form>
              </div>

              <div className="lg:border-l border-slate-100 lg:pl-8 flex flex-col justify-center">
                <h4 className="font-bold text-sm uppercase tracking-widest text-slate-400 mb-4">Current Wall of Fame</h4>
                {starPerformers.length > 0 ? (
                  <div className="space-y-3">
                    {starPerformers.map(star => {
                      const [badgeType, theme] = star.starPerformer.includes('_')
                        ? star.starPerformer.split('_')
                        : [star.starPerformer, 'star'];
                      const isFire = theme === 'fire';
                      const isMonth = badgeType === 'month';

                      const cardBg = isMonth
                        ? 'bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 shadow-sm text-slate-800'
                        : 'bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 shadow-sm text-slate-800';

                      return (
                        <div key={star.id} className={`${cardBg} rounded-xl p-3 flex flex-col gap-2 group transition-all hover:shadow-md`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className={`w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shadow-sm ring-2 bg-white font-black text-lg ${isFire ? 'ring-orange-300 text-orange-500' : (isMonth ? 'ring-amber-300 text-amber-500' : 'ring-blue-300 text-blue-500')}`}>
                                {star.avatar ? (
                                  <img src={star.avatar} alt={star.name} className="w-full h-full object-cover" />
                                ) : (
                                  star.name.charAt(0)
                                )}
                              </div>
                              <div>
                                <p className="font-bold text-sm leading-tight text-slate-800 flex items-center gap-1">
                                  {star.name} {isFire ? '🔥' : '✨'}
                                </p>
                                <p className={`text-[10px] font-black uppercase tracking-widest ${isFire ? 'text-orange-500' : (isMonth ? 'text-amber-600' : 'text-blue-600')}`}>
                                  {badgeType}ly {theme}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => removeStarPerformer(star.id)}
                              className="px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-bold bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 hover:border-rose-200 rounded-lg transition-all"
                              title="Revoke Badge"
                            >
                              <UserX size={12} /> Revoke
                            </button>
                          </div>

                          {(star.reactions && star.reactions.length > 0) && (
                            <div className="pt-2 border-t border-slate-200/60 flex flex-wrap gap-1.5">
                              {['👏', '❤️', '🔥', '🎉'].map(emoji => {
                                const reactedNames = (star.reactions || [])
                                  .filter(r => r.emoji === emoji)
                                  .map(r => r.sender?.name?.split(' ')[0] || 'Someone')
                                  .join(', ');

                                if (reactedNames) {
                                  return (
                                    <span key={emoji} className="bg-white/60 px-1.5 py-0.5 rounded border border-slate-200/60 text-[10px] text-slate-600 font-medium shadow-sm">
                                      {emoji} <span className="text-slate-800">{reactedNames}</span>
                                    </span>
                                  );
                                }
                                return null;
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-slate-50 rounded-xl p-6 border border-slate-200 border-dashed text-center flex flex-col items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white border border-slate-100 flex items-center justify-center mb-3">
                      <Star size={24} className="text-slate-300" />
                    </div>
                    <p className="text-sm text-slate-400 italic font-medium">No star performers declared currently.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Analytics + Recent Activity + Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card border border-white/50 shadow-xl shadow-slate-100/30 bg-white/80 backdrop-blur-xl">
              <h3 className="font-black text-lg text-slate-800 flex items-center gap-2 mb-6">
                <TrendingUp size={20} className="text-blue-600" /> Workforce Reliability Analytics
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={40}>
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-6">
              <div className="card bg-white/80 backdrop-blur-md border border-white/50 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
                <h3 className="font-bold text-sm text-slate-800 mb-4 flex items-center gap-2">
                  <Activity size={16} className="text-blue-600" /> Recent Activity
                </h3>
                <div className="space-y-3">
                  {recentActivity.length > 0 ? recentActivity.map((act, i) => (
                    <div key={i} className="flex items-start gap-3 pb-2 border-b border-slate-50 last:border-0 last:pb-0">
                      <div className="w-6 h-6 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 text-[10px] font-bold">
                        {act.name[0]}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">{act.name}</p>
                        <p className="text-[10px] text-slate-400">{act.action} • {new Date(act.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                    </div>
                  )) : (
                    <p className="text-xs text-slate-300 italic py-4 text-center">No recent activity.</p>
                  )}
                </div>
              </div>

              <div className="card border border-white/50 bg-white/80 backdrop-blur-md shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
                <h3 className="font-bold text-sm text-slate-800 mb-4">Quick Actions</h3>
                <div className="space-y-2">
                  <Link href="/employees" className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-all font-bold text-slate-700 text-xs">
                    <span>Add &amp; Manage Employees</span>
                    <ChevronRight size={14} />
                  </Link>
                  <Link href="/leaves" className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-all font-bold text-slate-700 text-xs">
                    <span>Approve Leaves &amp; Issues</span>
                    <ChevronRight size={14} />
                  </Link>
                  <Link href="/salary" className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-all font-bold text-slate-700 text-xs">
                    <span>Run &amp; Release Payroll</span>
                    <ChevronRight size={14} />
                  </Link>
                  <Link href="/reports" className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-all font-bold text-slate-700 text-xs">
                    <span>Intelligence &amp; Exports</span>
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {statModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${statModal.bgColor} ${statModal.color}`}>
                  <statModal.icon size={20} />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-lg">{statModal.title}</h3>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{statModal.list?.length || 0} Employees</p>
                </div>
              </div>
              <button onClick={() => setStatModal(null)} className="p-2 text-slate-400 hover:text-rose-500 bg-slate-100 hover:bg-rose-50 rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            <div className="p-2 max-h-[60vh] overflow-y-auto">
              {statModal.list && statModal.list.length > 0 ? (
                <div className="flex flex-col gap-1 p-2">
                  {statModal.list.map((emp, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${statModal.bgColor} ${statModal.color}`}>
                          {emp.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-sm text-slate-700">{emp.name}</p>
                          {emp.type && <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{emp.type}</p>}
                        </div>
                      </div>
                      <Link href="/employees" className="text-[10px] font-bold text-blue-500 bg-blue-50 px-2 py-1 rounded-md hover:bg-blue-100 transition-colors">
                        View Profile
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center flex flex-col items-center gap-3">
                  <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center text-slate-300">
                    <Search size={24} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-600 text-sm">No employees found</p>
                    <p className="text-xs text-slate-400 mt-1">There is no one in this category today.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
