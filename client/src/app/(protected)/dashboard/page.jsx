"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';
import api from '@/utils/api';
import { useAuth } from '@/context/AuthContext';
import {
  Users,
  UserPlus,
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
  Check
} from 'lucide-react';
import toast from 'react-hot-toast';
import { hasAdminAccess, isSuperAdmin } from '@/utils/rbac';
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
      className={`group relative rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden ${onClick ? 'cursor-pointer hover:border-orange-300' : ''}`}
    >
      <div className="p-4 sm:p-5 flex flex-col justify-between h-full">
        <div className="flex justify-between items-start mb-3">
          <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center ${bgColor} ${textColor}`}>
            <Icon size={20} />
          </div>
          {trend && (
            <span className="px-2 py-0.5 bg-slate-50 rounded-md text-[10px] font-bold text-slate-500 border border-slate-200">
              {trend}
            </span>
          )}
        </div>
        <div>
          <h4 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mb-0.5">{value}</h4>
          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</p>
        </div>
      </div>
    </div>
  );
}

function AppGridItem({ title, icon: Icon, link, color = "blue" }) {
  return (
    <Link
      href={link}
      className="bg-white rounded-2xl p-3.5 sm:p-4 flex flex-col items-center justify-center gap-2.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all border border-slate-200/80 group"
    >
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors ${COLOR_MAP[color] || COLOR_MAP.blue}`}>
        <Icon size={22} />
      </div>
      <span className="text-[11px] sm:text-xs font-bold text-slate-700 text-center leading-tight">{title}</span>
    </Link>
  );
}

function WallOfFameCard({ starPerformers, user, onToggleReaction }) {
  if (!starPerformers || starPerformers.length === 0) return null;

  return (
    <div className="bg-white shadow-sm rounded-2xl p-5 sm:p-6 border border-slate-200">
      <h3 className="font-black text-lg text-slate-900 flex items-center gap-2.5 mb-4 tracking-tight">
        <Star size={20} className="text-amber-500 fill-amber-500" />
        Wall of Fame
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {starPerformers.map(star => {
          const [badgeType, theme] = star.starPerformer.includes('_')
            ? star.starPerformer.split('_')
            : [star.starPerformer, 'star'];
          const isFire = theme === 'fire';
          const isMonth = badgeType === 'month';

          const cardBg = 'bg-slate-50/70 border-slate-200';

          return (
            <div key={star.id} className={`${cardBg} border rounded-2xl p-4 flex flex-col transition-all`}>
              <div className="flex items-center gap-3.5">
                <div className={`w-12 h-12 rounded-full bg-white flex items-center justify-center ring-2 overflow-hidden shrink-0 font-black text-lg ${isFire || isMonth ? 'ring-[#ff5a1f]/40 text-[#ff5a1f]' : 'ring-slate-200 text-slate-700'}`}>
                  {star.avatar ? (
                    <img src={star.avatar} alt={star.name} className="w-full h-full object-cover" />
                  ) : (
                    star.name.charAt(0)
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-base text-slate-900 truncate flex items-center gap-1.5">
                    {star.name}
                    <span>{isFire ? '🔥' : '✨'}</span>
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border bg-white text-slate-700 border-slate-200">
                      {badgeType}ly {theme}
                    </span>
                    {star.department && (
                      <span className="text-[10px] text-slate-500 font-semibold truncate uppercase">{star.department}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-slate-200/70">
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
                    <button key={emoji} title={titleAttr} onClick={() => onToggleReaction(star.id, emoji)} className="text-base grayscale opacity-50 hover:grayscale-0 hover:opacity-100 hover:scale-110 transition-all">
                      {emoji}
                    </button>
                  );

                  return (
                    <button key={emoji} title={titleAttr} onClick={() => onToggleReaction(star.id, emoji)} className={`flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full transition-all ${hasReacted ? 'bg-blue-100 text-blue-700 border border-blue-200' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'}`}>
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
  const [nowTick, setNowTick] = useState(Date.now());

  // Admin / HR Overview State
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
  const [hrTab, setHrTab] = useState('employees'); // 'employees' | 'personal'
  const [starDeclarationForm, setStarDeclarationForm] = useState({ employeeId: '', badge: 'week', theme: 'star' });

  // Shared State
  const [starPerformers, setStarPerformers] = useState([]);

  // Personal Employee State (for Employees & HR)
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
        adminComment: `${status} by HR`
      });
      toast.success(`Leave ${status.toLowerCase()}`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update leave');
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
          className="inline-flex items-center justify-center rounded-xl bg-[#ff5a1f] px-6 py-3 text-sm font-bold text-white hover:bg-[#e04812] transition"
        >
          Retry
        </button>
      </div>
    );
  }

  if (loading && !dashboardError) {
    return (
      <div className="space-y-4 pb-14 w-full max-w-lg mx-auto md:max-w-none animate-pulse">
        <div className="h-14 rounded-2xl bg-slate-200/70 w-1/2" />
        <div className="h-24 rounded-2xl bg-white border border-slate-200/80" />
        <div className="h-16 rounded-2xl bg-white border border-slate-200/80" />
        <div className="h-64 rounded-2xl bg-white border border-slate-200/80" />
      </div>
    );
  }

  const isHR = user?.role === 'hr';
  const superAdmin = isSuperAdmin(user);

  // PURE EMPLOYEE VIEW (non-admin, non-hr)
  if (user && !hasAdminAccess(user)) {
    return (
      <div className="flex flex-col gap-5 md:gap-6 pb-12 w-full max-w-lg mx-auto md:max-w-none fade-in">
        <WallOfFameCard starPerformers={starPerformers} user={user} onToggleReaction={toggleReaction} />

        <Link href="/attendance" className="w-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-2xl p-5 flex items-center justify-between shadow-lg shadow-orange-500/20 hover:shadow-xl transition-all active:scale-[0.98] group">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-full border border-white/30">
              <Clock size={24} className="text-white" />
            </div>
            <div>
              <span className="text-white font-black text-lg tracking-wide block">Punch In / Out</span>
              <span className="text-orange-50 text-xs font-semibold">
                {empStats.todayRecord?.checkIn
                  ? `Shift: ${formatShiftDuration(empStats.todayRecord.checkIn, empStats.todayRecord.checkOut, nowTick)}`
                  : 'Tap to mark attendance'}
              </span>
            </div>
          </div>
          <span className="text-white text-[11px] font-bold bg-black/15 px-3 py-1.5 rounded-full border border-white/20 flex items-center gap-1 shrink-0">
            Open <ArrowUpRight size={12} />
          </span>
        </Link>

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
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

  // HR DASHBOARD (Compact 2-Mode Executive Hub — Employees Desk & My Space -> Admin)
  if (isHR) {
    const isPunchedIn = Boolean(empStats.todayRecord?.checkIn);
    const isShiftActive = isPunchedIn && !empStats.todayRecord?.checkOut;

    const employeeDeskModules = [
      { title: 'Employees Attendance', subtitle: 'Daily logs & muster', icon: CalendarDays, link: '/attendance?view=employees' },
      { title: 'Employee Leaves', subtitle: `${pendingCounts.leaves} pending`, icon: Calendar, link: '/leaves?view=employees&tab=leaves' },
      { title: 'Employee Issues', subtitle: `${pendingCounts.problems} open`, icon: Activity, link: '/leaves?view=employees&tab=problems' },
      { title: 'Employee Separation', subtitle: `${pendingCounts.resignations} active`, icon: UserX, link: '/resignations?view=employees' },
      { title: 'Employee Task Box', subtitle: 'Team targets', icon: ClipboardList, link: '/taskbox?view=employees' },
      { title: 'Company Holidays', subtitle: 'Holiday calendar', icon: CalendarDays, link: '/holidays' },
      { title: 'All Teams', subtitle: 'Teams & leaders', icon: Users, link: '/teams' },
      { title: 'Employee Performance', subtitle: 'Targets & intakes', icon: TrendingUp, link: '/performance?view=employees' },
      { title: 'Onboard New Employee', subtitle: 'Add & verify staff', icon: UserPlus, link: '/employees?onboard=true' },
      { title: 'Employee Directory', subtitle: `${adminStats.totalEmployees} staff profiles`, icon: Briefcase, link: '/employees' },
      { title: 'Payroll & Salary', subtitle: 'Payslips & releases', icon: Receipt, link: '/salary' },
      { title: 'Reports & Export', subtitle: 'Monthly reports', icon: Building2, link: '/reports' }
    ];

    const myPersonalModules = [
      { title: 'My Attendance', subtitle: isShiftActive ? 'Shift active now' : isPunchedIn ? 'Shift completed' : 'Punch in / out', icon: CalendarDays, link: '/attendance?view=mine' },
      { title: 'My Leaves', subtitle: `${empStats.approvedLeaves} approved • ${empStats.pendingLeaves} pending`, icon: Calendar, link: '/leaves?view=mine&tab=leaves' },
      { title: 'My Issues', subtitle: 'Helpdesk tickets', icon: Activity, link: '/leaves?view=mine&tab=problems' },
      { title: 'My Separation', subtitle: 'Resignation status', icon: UserX, link: '/resignations?view=mine' },
      { title: 'My Task Box', subtitle: 'Personal targets', icon: ClipboardList, link: '/taskbox?view=mine' },
      { title: 'Holidays', subtitle: 'Company holidays', icon: CalendarDays, link: '/holidays' },
      { title: 'My Team', subtitle: 'My reporting line', icon: Users, link: '/my-team?view=mine' },
      { title: 'My Performance', subtitle: 'My targets & logs', icon: TrendingUp, link: '/performance?view=mine' },
      { title: 'My Payslips', subtitle: 'Download salary slip', icon: Receipt, link: '/salary' },
      { title: 'HR Documents', subtitle: 'My records', icon: FileText, link: '/documents' },
      { title: 'HR Policies', subtitle: 'Company policy book', icon: FileSpreadsheet, link: '/hr-policies' },
      { title: 'Connect', subtitle: 'Internal chat', icon: MessageSquare, link: '/chat' }
    ];

    const workforceMetrics = [
      { title: 'Present', value: adminStats.presentToday, list: adminStats.presentTodayList, icon: UserCheck },
      { title: 'Half Day', value: adminStats.halfDaysToday, list: adminStats.halfDaysTodayList, icon: Clock },
      { title: 'Absent', value: adminStats.absentToday, list: adminStats.absentTodayList, icon: UserX },
      { title: 'Leave', value: adminStats.leavesToday, list: adminStats.leavesTodayList, icon: Calendar }
    ];

    const totalPending = (pendingCounts.leaves || 0) + (pendingCounts.approvals || 0) + (pendingCounts.resignations || 0) + (pendingCounts.problems || 0);

    return (
      <div className="space-y-4 pb-14 w-full max-w-lg mx-auto md:max-w-none fade-in">
        {/* Top Header + Quick Onboard CTA */}
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight truncate">
              HR Dashboard
            </h1>
          </div>
          <Link
            href="/employees?onboard=true"
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <UserPlus size={14} /> Onboard
          </Link>
        </div>

        {/* Compact Live Shift + Single-Line Workforce Ribbon */}
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                <Clock size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${isShiftActive ? 'bg-[#ff5a1f]' : 'bg-slate-300'}`} />
                  <span className="text-sm font-bold text-slate-900 truncate">
                    {isShiftActive ? 'Shift Active' : isPunchedIn ? 'Shift Done' : 'Not Punched In'}
                  </span>
                  {empStats.todayRecord?.status && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 shrink-0">
                      {empStats.todayRecord.status}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 tabular-nums truncate mt-0.5">
                  {isPunchedIn
                    ? `${new Date(empStats.todayRecord.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • ${formatShiftDuration(empStats.todayRecord.checkIn, empStats.todayRecord.checkOut, nowTick)} • Month: ${empStats.presentDays}P / ${empStats.halfDays}H / ${empStats.absentDays}A`
                    : `Month: ${empStats.presentDays}P • ${empStats.halfDays}H • ${empStats.absentDays}A • ${empStats.approvedLeaves}L`}
                </p>
              </div>
            </div>
            <Link
              href="/attendance?view=mine"
              className="px-3.5 py-2 rounded-xl bg-[#ff5a1f] hover:bg-[#e54e17] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              {isShiftActive ? 'Punch Out' : 'Punch In'} <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="border-t border-slate-100 bg-slate-50/50 grid grid-cols-5 gap-px bg-slate-100">
            <Link href="/employees" className="bg-white py-2.5 px-1 text-center hover:bg-slate-50 transition-colors">
              <p className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">{adminStats.totalEmployees}</p>
              <p className="text-[10px] font-medium text-slate-400">Staff</p>
            </Link>
            {workforceMetrics.map(item => (
              <button
                key={item.title}
                type="button"
                onClick={() => setStatModal({ title: `${item.title} Today`, list: item.list, icon: item.icon })}
                className="bg-white py-2.5 px-1 text-center hover:bg-slate-50 transition-colors"
              >
                <p className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">{item.value}</p>
                <p className="text-[10px] font-medium text-slate-400">{item.title}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Clean Segmented Mode Switch: Employees Management vs My Personal Records */}
        <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setHrTab('employees')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              hrTab === 'employees'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Employees &amp; HR Desk</span>
            {totalPending > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#ff5a1f]/10 text-[#ff5a1f] tabular-nums">
                {totalPending}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setHrTab('personal')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              hrTab === 'personal'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>My Space (→ Admin)</span>
          </button>
        </div>

        {hrTab === 'employees' ? (
          <div className="space-y-4">
            {/* Compact Employee Modules Grid (Clean 2-Col Borderless Matrix) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Manage Employees</h2>
                <span className="text-[11px] font-medium text-slate-400">HR + Admin Access</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100">
                {employeeDeskModules.map(item => (
                  <Link
                    key={item.title}
                    href={item.link}
                    className="bg-white px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 group-hover:bg-[#ff5a1f]/10 group-hover:text-[#ff5a1f] flex items-center justify-center shrink-0 transition-colors">
                        <item.icon size={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                        <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                      </div>
                    </div>
                    <ChevronRight size={14} className="text-slate-300 group-hover:text-[#ff5a1f] shrink-0" />
                  </Link>
                ))}
              </div>
            </div>

            {/* Actionable Requests & Department Presence */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Employee Requests Queue</h3>
                  <div className="flex flex-wrap gap-1.5">
                    <Link href="/leaves?view=employees&tab=leaves" className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold tabular-nums">
                      {pendingCounts.leaves} Leaves
                    </Link>
                    <Link href="/attendance?view=employees" className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold tabular-nums">
                      {pendingCounts.approvals} Attendance
                    </Link>
                    <Link href="/leaves?view=employees&tab=problems" className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold tabular-nums">
                      {pendingCounts.problems} Issues
                    </Link>
                  </div>
                </div>

                {pendingLeavesList.length > 0 ? (
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                    {pendingLeavesList.map(leave => (
                      <div key={leave.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 bg-white">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-xs sm:text-sm text-slate-900">{leave.employeeName}</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">{leave.department}</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-slate-200 text-slate-600">{leave.type}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {leave.fromDate} → {leave.toDate}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 sm:flex items-center gap-1.5 shrink-0">
                          <button
                            disabled={processingLeaveId === leave.id}
                            onClick={() => handleQuickLeaveAction(leave.id, 'Approved')}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50"
                          >
                            <Check size={12} /> Approve
                          </button>
                          <button
                            disabled={processingLeaveId === leave.id}
                            onClick={() => handleQuickLeaveAction(leave.id, 'Rejected')}
                            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50"
                          >
                            <X size={12} /> Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-3 px-3.5 rounded-xl bg-slate-50 flex items-center justify-between text-xs text-slate-500">
                    <span>No pending employee leave requests right now.</span>
                    <Link href="/leaves?view=employees" className="font-semibold text-[#ff5a1f] hover:underline shrink-0">Open Leaves →</Link>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Department Presence</h3>
                  <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                    {departmentBreakdown.length > 0 ? departmentBreakdown.map(dept => {
                      const active = dept.presentToday + dept.halfDaysToday;
                      const pct = dept.total > 0 ? Math.round((active / dept.total) * 100) : 0;
                      return (
                        <div key={dept.department} className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-slate-800 truncate">{dept.department}</span>
                            <span className="text-slate-500 tabular-nums">{active}/{dept.total} ({pct}%)</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full bg-[#ff5a1f]" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    }) : (
                      <p className="text-xs text-slate-400 py-3">No department records.</p>
                    )}
                  </div>
                </div>
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                  <Link href="/employees" className="text-[#ff5a1f] hover:underline">All Employees →</Link>
                  <Link href="/reports" className="text-slate-600 hover:text-slate-900">Reports</Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">My Self-Service Workspace</h2>
                <span className="text-[11px] font-semibold text-[#ff5a1f]">HR attendance &amp; requests go to Admin only</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100">
                {myPersonalModules.map(item => (
                  <Link
                    key={item.title}
                    href={item.link}
                    className="bg-white px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 group-hover:bg-[#ff5a1f]/10 group-hover:text-[#ff5a1f] flex items-center justify-center shrink-0 transition-colors">
                        <item.icon size={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                        <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                      </div>
                    </div>
                    <ChevronRight size={14} className="text-slate-300 group-hover:text-[#ff5a1f] shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Wall of Fame */}
        <WallOfFameCard starPerformers={starPerformers} user={user} onToggleReaction={toggleReaction} />

        {statModal && (
          <div className="fixed inset-0 bg-slate-50/90 z-[9999] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-md border border-slate-200 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 text-slate-700">
                    <statModal.icon size={18} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{statModal.title}</h3>
                    <p className="text-[11px] font-semibold text-slate-400 uppercase">{statModal.list?.length || 0} Employees</p>
                  </div>
                </div>
                <button onClick={() => setStatModal(null)} className="p-1.5 text-slate-400 hover:text-slate-700 bg-slate-50 rounded-full border border-slate-200">
                  <X size={17} />
                </button>
              </div>
              <div className="p-2 max-h-[60vh] overflow-y-auto">
                {statModal.list && statModal.list.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {statModal.list.map((emp, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-xl transition-colors">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-slate-100 text-slate-700">
                            {emp.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-sm text-slate-800">{emp.name}</p>
                            {emp.type && <p className="text-[10px] font-semibold text-slate-400 uppercase">{emp.type}</p>}
                          </div>
                        </div>
                        <Link href="/employees" className="text-[11px] font-semibold text-[#ff5a1f] hover:underline px-2 py-1">
                          View
                        </Link>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center">
                    <p className="font-semibold text-slate-500 text-sm">No employees in this list today.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SUPER ADMIN VIEW
  return (
    <div className="space-y-6 fade-in pb-12">

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-2">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-lg">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Admin <span className="text-blue-600">Command Center</span>
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 sm:gap-4 mt-2">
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
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-6 mt-4">
        <StatCard title="Total Workforce" value={adminStats.totalEmployees} icon={Users} color="bg-blue-600" />
        <StatCard title="Present Today" value={adminStats.presentToday} icon={UserCheck} color="bg-emerald-600" onClick={() => setStatModal({ title: 'Present Today', list: adminStats.presentTodayList, icon: UserCheck, color: 'text-emerald-600', bgColor: 'bg-emerald-100' })} />
        <StatCard title="Half Days" value={adminStats.halfDaysToday} icon={Clock} color="bg-amber-600" onClick={() => setStatModal({ title: 'Half Days', list: adminStats.halfDaysTodayList, icon: Clock, color: 'text-amber-600', bgColor: 'bg-amber-100' })} />
        <StatCard title="Absent Today" value={adminStats.absentToday} icon={UserX} color="bg-rose-600" onClick={() => setStatModal({ title: 'Absent Today', list: adminStats.absentTodayList, icon: UserX, color: 'text-rose-600', bgColor: 'bg-rose-100' })} />
        <StatCard title="Leave Requests" value={adminStats.leavesToday} icon={Calendar} color="bg-purple-600" onClick={() => setStatModal({ title: 'Leave Requests (Approved)', list: adminStats.leavesTodayList, icon: Calendar, color: 'text-purple-600', bgColor: 'bg-purple-100' })} />
      </div>

      {superAdmin && (
        <div className="rounded-3xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white/60 backdrop-blur-xl overflow-hidden mb-6 relative">
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 p-6 sm:p-8 gap-8">
            <div>
              <h3 className="font-black text-2xl sm:text-3xl mb-2 flex items-center gap-3 text-slate-800">
                <Star size={32} className="text-yellow-400 drop-shadow-sm" /> Declare Star Performer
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

            <div className="lg:border-l border-slate-100 lg:pl-10 flex flex-col justify-center">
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
                            className="px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-bold bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 rounded-lg transition-all"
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
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card border border-white/50 shadow-xl shadow-slate-100/30 bg-white/60 backdrop-blur-xl">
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
          <div className="card bg-white/60 backdrop-blur-md border border-white/50 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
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

          <div className="card border border-white/50 bg-white/60 backdrop-blur-md shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
            <h3 className="font-bold text-sm text-slate-800 mb-4 flex justify-between items-center">
              Quick Actions
            </h3>
            <div className="space-y-2">
              <Link href="/employees" className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-all font-bold text-slate-700 text-xs">
                <span>Add &amp; Manage Employees</span>
                <ChevronRight size={14} />
              </Link>
              <Link href="/leaves" className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-all font-bold text-slate-700 text-xs">
                <span>Approve Leaves</span>
                <ChevronRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {statModal && (
        <div className="fixed inset-0 bg-slate-50/90 z-[9999] flex items-center justify-center p-4">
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
