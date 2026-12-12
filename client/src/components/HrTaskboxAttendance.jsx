"use client";

import { useState, useEffect, useRef } from 'react';
import api from '@/utils/api';
import toast from 'react-hot-toast';
import { isSuperAdmin } from '@/utils/rbac';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Lock,
  Check,
  Clock,
  Calendar as CalendarIcon,
  Search,
  UserCheck,
  ArrowLeft
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth } from 'date-fns';

function formatShortTime(iso) {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDurationLabel(mins) {
  if (!mins || mins <= 0) return '0h 00m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function getStatusBadgeClass(status) {
  switch (status) {
    case 'Present':
    case 'Weekly Off (Present)':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Half Day':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Absent':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'On Leave':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'Holiday':
      return 'bg-orange-50 text-[#ff5a1f] border-orange-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export default function HrTaskboxAttendance({ user }) {
  const adminUser = isSuperAdmin(user);
  const todayIst = new Date().toLocaleDateString('en-CA');

  const [selectedMonth, setSelectedMonth] = useState(todayIst.slice(0, 7)); // YYYY-MM
  const [selectedDate, setSelectedDate] = useState(todayIst);
  const [searchQuery, setSearchQuery] = useState('');

  const [rosterData, setRosterData] = useState({
    daysInMonth: 30,
    today: todayIst,
    employees: [],
    records: [],
    holidays: [],
    approvedLeaves: []
  });
  const [loading, setLoading] = useState(true);
  const [submittingKey, setSubmittingKey] = useState(null);
  const [exporting, setExporting] = useState(null);

  // Selected employee opens Monthly Calendar + Date-wise Timeline View
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [calendarDayFilter, setCalendarDayFilter] = useState('');

  const pillRefs = useRef({});

  const [yearStr, monthStr] = selectedMonth.split('-');
  const yearNum = Number(yearStr);
  const monthNum = Number(monthStr);

  const fetchRoster = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/api/reports/taskbox-attendance?month=${monthNum}&year=${yearNum}`);
      setRosterData(res.data);
      // Adjust selectedDate if month changed and selectedDate is outside month
      if (!selectedDate.startsWith(selectedMonth)) {
        const defaultDay = res.data.today && res.data.today.startsWith(selectedMonth)
          ? res.data.today
          : `${selectedMonth}-01`;
        setSelectedDate(defaultDay);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load Task Box attendance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoster();
  }, [selectedMonth]);

  useEffect(() => {
    const el = pillRefs.current[selectedDate];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedDate, loading]);

  const handleMarkAttendance = async (employeeId, dateStr, status) => {
    const key = `${employeeId}_${dateStr}`;
    try {
      setSubmittingKey(key);
      await api.post('/api/attendance/manual', { employeeId, date: dateStr, status });
      toast.success(adminUser ? `Updated to ${status}` : `Marked ${status} & locked`);
      await fetchRoster();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Unable to update attendance');
    } finally {
      setSubmittingKey(null);
    }
  };

  const handleExport = async (formatType, empId = null) => {
    try {
      setExporting(`${formatType}_${empId || 'all'}`);
      const params = new URLSearchParams({
        month: String(monthNum),
        year: String(yearNum),
        format: formatType
      });
      if (empId) params.set('employeeId', empId);

      const response = await api.get(`/api/reports/export?${params.toString()}`, {
        responseType: 'blob'
      });

      const ext = formatType === 'pdf' ? 'pdf' : 'xlsx';
      const empName = selectedEmployee ? selectedEmployee.name.replace(/[^a-zA-Z0-9_-]/g, '_') : 'Employees';
      const fileName = `${empName}_Attendance_${selectedMonth}.${ext}`;
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Exported ${formatType.toUpperCase()} successfully`);
    } catch (err) {
      toast.error(err.response?.data?.error || `Failed to export ${formatType.toUpperCase()}`);
    } finally {
      setExporting(null);
    }
  };

  // Build month days array
  const monthDays = [];
  for (let d = 1; d <= (rosterData.daysInMonth || 30); d++) {
    const dt = new Date(yearNum, monthNum - 1, d);
    const dateStr = `${selectedMonth}-${String(d).padStart(2, '0')}`;
    monthDays.push({
      dayNum: d,
      dateStr,
      weekdayShort: dt.toLocaleDateString('en-US', { weekday: 'short' })
    });
  }

  const holidayMap = new Map((rosterData.holidays || []).map(h => [h.date, h]));

  const getRecordFor = (employeeId, dateStr) => {
    return (rosterData.records || []).find(r => r.employeeId === employeeId && r.date === dateStr) || null;
  };

  const getLeaveFor = (employeeId, dateStr) => {
    return (rosterData.approvedLeaves || []).find(
      l => l.employeeId === employeeId && dateStr >= l.fromDate && dateStr <= l.toDate
    ) || null;
  };

  const filteredEmployees = (rosterData.employees || []).filter(emp => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      emp.name?.toLowerCase().includes(q) ||
      emp.department?.toLowerCase().includes(q) ||
      emp.empId?.toLowerCase().includes(q)
    );
  });

  // Stats for active date in Daily Roster (App vs HR Manual cross-check)
  let dayAppPunched = 0, dayHrMarked = 0, dayHrPending = 0, dayMismatch = 0;
  filteredEmployees.forEach(emp => {
    const rec = getRecordFor(emp.id, selectedDate);
    if (rec?.hasPunchIn) dayAppPunched++;
    if (rec?.hrStatus) dayHrMarked++;
    else dayHrPending++;
    if (rec?.isMismatch) dayMismatch++;
  });

  // ======================== SELECTED EMPLOYEE MONTHLY CALENDAR VIEW ========================
  if (selectedEmployee) {
    const emp = rosterData.employees.find(e => e.id === selectedEmployee.id) || selectedEmployee;
    const monthStart = startOfMonth(new Date(yearNum, monthNum - 1, 1));
    const monthEnd = endOfMonth(monthStart);
    const calGridDays = eachDayOfInterval({
      start: startOfWeek(monthStart),
      end: endOfWeek(monthEnd)
    });

    let appPresent = 0, appHalf = 0, hrCount = 0, mismatchCount = 0, empTotalMins = 0;
    const empDayRows = monthDays.map(md => {
      const rec = getRecordFor(emp.id, md.dateStr);
      const holiday = holidayMap.get(md.dateStr);
      const leave = getLeaveFor(emp.id, md.dateStr);
      const appStatus = rec
        ? rec.employeeStatus
        : holiday
          ? 'Holiday'
          : leave
            ? 'On Leave'
            : md.weekdayShort === 'Sun'
              ? 'Sunday'
              : 'Not Punched';
      const hrStatus = rec?.hrStatus || null;

      if (rec) {
        if (rec.hasPunchIn) {
          if (rec.employeeStatus === 'Present' || rec.employeeStatus === 'Weekly Off (Present)') appPresent++;
          else if (rec.employeeStatus === 'Half Day') appHalf++;
        }
        if (rec.hrStatus) hrCount++;
        if (rec.isMismatch) mismatchCount++;
        empTotalMins += rec.durationMinutes || 0;
      }

      return { ...md, rec, holiday, leave, appStatus, hrStatus };
    });

    const displayedRows = calendarDayFilter
      ? empDayRows.filter(r => r.dateStr === calendarDayFilter)
      : empDayRows;

    return (
      <div className="space-y-4 pb-14 w-full max-w-lg mx-auto md:max-w-3xl fade-in">
        {/* Top Profile & Export Header */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => { setSelectedEmployee(null); setCalendarDayFilter(''); }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#ff5a1f] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-orange-50 transition-colors"
            >
              <ArrowLeft size={14} /> All Staff
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('excel', emp.id)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <FileSpreadsheet size={13} /> {exporting === `excel_${emp.id}` ? 'Exporting...' : 'Excel'}
              </button>
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('pdf', emp.id)}
                className="px-3 py-1.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e54e17] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Download size={13} /> {exporting === `pdf_${emp.id}` ? 'Exporting...' : 'PDF'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-100 text-[#ff5a1f] flex items-center justify-center font-black text-lg overflow-hidden shrink-0">
                {emp.avatar ? (
                  <img src={emp.avatar} alt={emp.name} className="w-full h-full object-cover" />
                ) : (
                  emp.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 truncate">{emp.name}</h2>
                <p className="text-xs font-semibold text-slate-500 truncate">
                  {emp.department || 'Staff'} {emp.empId ? `• ${emp.empId}` : ''}
                </p>
              </div>
            </div>

            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => { setSelectedMonth(e.target.value); setCalendarDayFilter(''); }}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-[#ff5a1f]"
            />
          </div>

          <div className="grid grid-cols-4 gap-px bg-slate-100 rounded-xl overflow-hidden border border-slate-100">
            <div className="bg-white py-2 px-1 text-center">
              <p className="text-sm font-black text-slate-900 tabular-nums">{appPresent + appHalf}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase">App Punched</p>
            </div>
            <div className="bg-white py-2 px-1 text-center">
              <p className="text-sm font-black text-slate-900 tabular-nums">{hrCount}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase">HR Marked</p>
            </div>
            <div className="bg-white py-2 px-1 text-center">
              <p className={`text-sm font-black tabular-nums ${mismatchCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>{mismatchCount}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase">Mismatch</p>
            </div>
            <div className="bg-white py-2 px-1 text-center">
              <p className="text-sm font-black text-slate-900 tabular-nums">{formatDurationLabel(empTotalMins)}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase">Hours</p>
            </div>
          </div>
        </div>

        {/* Date-Wise Interactive Monthly Calendar */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <CalendarIcon size={14} className="text-[#ff5a1f]" /> Monthly Calendar ({format(monthStart, 'MMMM yyyy')})
            </h3>
            {calendarDayFilter && (
              <button
                type="button"
                onClick={() => setCalendarDayFilter('')}
                className="text-[11px] font-bold text-[#ff5a1f] hover:underline"
              >
                Show Full Month
              </button>
            )}
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-1.5 text-center text-[10px] font-bold text-slate-400 uppercase">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calGridDays.map((day, idx) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const inMonth = isSameMonth(day, monthStart);
              const rec = inMonth ? getRecordFor(emp.id, dateStr) : null;
              const isSelected = calendarDayFilter === dateStr;

              let dotColor = '';
              let cellBg = 'bg-slate-50 text-slate-700 hover:bg-slate-100';
              const calPrimaryStatus = rec ? (rec.hrStatus || rec.employeeStatus) : null;
              if (rec) {
                if (rec.isMismatch) {
                  dotColor = 'bg-rose-500';
                  cellBg = 'bg-rose-50/80 text-rose-900 border-rose-200';
                } else if (calPrimaryStatus === 'Present' || calPrimaryStatus === 'Weekly Off (Present)') {
                  dotColor = 'bg-emerald-500';
                  cellBg = 'bg-emerald-50/80 text-emerald-900 border-emerald-200';
                } else if (calPrimaryStatus === 'Half Day') {
                  dotColor = 'bg-amber-500';
                  cellBg = 'bg-amber-50/80 text-amber-900 border-amber-200';
                } else if (calPrimaryStatus === 'Absent') {
                  dotColor = 'bg-rose-500';
                  cellBg = 'bg-rose-50/80 text-rose-900 border-rose-200';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!inMonth}
                  onClick={() => setCalendarDayFilter(isSelected ? '' : dateStr)}
                  className={`relative h-10 rounded-xl border text-xs font-bold flex flex-col items-center justify-center transition-all ${
                    !inMonth
                      ? 'opacity-25 bg-slate-50 border-transparent cursor-default'
                      : isSelected
                        ? 'bg-[#ff5a1f] text-white border-[#ff5a1f] shadow-md shadow-orange-500/20'
                        : `${cellBg} border-slate-100`
                  }`}
                >
                  <span>{format(day, 'd')}</span>
                  {dotColor && !isSelected && <span className={`w-1.5 h-1.5 rounded-full mt-0.5 ${dotColor}`} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date-Wise Timeline Cards (Image 2 Pattern with App vs HR Cross-Check) */}
        <div className="space-y-3">
          {displayedRows.map(row => {
            const pct = Math.min(100, Math.round(((row.rec?.durationMinutes || 0) / 480) * 100));
            const isHrMarked = Boolean(row.hrStatus);
            const isLockedForHr = isHrMarked && !adminUser;
            const actionKey = `${emp.id}_${row.dateStr}`;
            const isBusy = submittingKey === actionKey;

            return (
              <div key={row.dateStr} className="flex items-stretch gap-3">
                {/* Left Time Rail */}
                <div className="w-16 shrink-0 flex flex-col items-center justify-between py-2 text-center">
                  <div>
                    <p className="text-[11px] font-black text-slate-900">{String(row.dayNum).padStart(2, '0')} {row.weekdayShort}</p>
                    <p className="text-[10px] font-semibold text-slate-500 tabular-nums mt-0.5">
                      {row.rec?.checkIn ? formatShortTime(row.rec.checkIn) : '--:--'}
                    </p>
                  </div>
                  <div className="w-px flex-1 border-l-2 border-dashed border-slate-200 my-1" />
                  <p className="text-[10px] font-semibold text-slate-400 tabular-nums">
                    {row.rec?.checkOut ? formatShortTime(row.rec.checkOut) : (row.rec?.hasPunchIn ? 'Active' : '--:--')}
                  </p>
                </div>

                {/* Right Notched Cross-Check Card */}
                <div className="flex-1 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                  {/* Top Dual Cross-Check Header */}
                  <div className="px-3.5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${getStatusBadgeClass(row.appStatus)}`}>
                        App: {row.appStatus}
                      </span>
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${getStatusBadgeClass(row.hrStatus || 'Pending')}`}>
                        HR: {row.hrStatus || 'Pending'}
                      </span>
                      {row.rec?.hasPunchIn && row.hrStatus && (
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${row.rec.isMismatch ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {row.rec.isMismatch ? 'Mismatch' : 'Match'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-12 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full rounded-full bg-[#ff5a1f]" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 tabular-nums">{pct}%</span>
                    </div>
                  </div>

                  {/* Card Body + Manual HR Cross-Check Controls */}
                  <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {row.rec?.hasPunchIn
                          ? `GPS In ${formatShortTime(row.rec.checkIn)}${row.rec.checkOut ? ` • Out ${formatShortTime(row.rec.checkOut)}` : ''}`
                          : (row.holiday ? row.holiday.name : row.leave ? `${row.leave.type} Approved` : 'No Employee GPS Punch')}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {row.rec?.durationMinutes ? `Worked ${formatDurationLabel(row.rec.durationMinutes)}` : row.dateStr}
                      </p>
                    </div>

                    {isLockedForHr ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-semibold w-max">
                        <Lock size={11} /> HR: {row.hrStatus} • Locked
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {['Present', 'Half Day', 'Absent'].map(st => {
                          const active = row.hrStatus === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMarkAttendance(emp.id, row.dateStr, st)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-50 ${
                                active
                                  ? 'bg-[#ff5a1f] text-white border-[#ff5a1f]'
                                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                              }`}
                            >
                              {st === 'Half Day' ? 'Half' : st}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ======================== MAIN DAILY ROSTER TIMELINE (IMAGE 2 PATTERN IN GEONIXA THEME) ========================
  return (
    <div className="space-y-4 pb-14 w-full max-w-lg mx-auto md:max-w-3xl fade-in">
      {/* Top Curved Orange-White App Header + Horizontal Date Pill Strip */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#ff5a1f] to-orange-500 text-white">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-orange-100">HR Desk Roster</p>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">Daily Attendance</h1>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('excel')}
                className="px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold border border-white/25 inline-flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                <FileSpreadsheet size={13} /> Excel
              </button>
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('pdf')}
                className="px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold border border-white/25 inline-flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                <Download size={13} /> PDF
              </button>
            </div>
          </div>

          {/* Month Selector */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-white">
              {new Date(yearNum, monthNum - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-white/95 text-slate-900 text-xs font-bold outline-none"
            />
          </div>
        </div>

        {/* Image 2 Horizontal Pill Date Selector */}
        <div className="p-3 bg-white border-b border-slate-100 overflow-x-auto flex items-center gap-2 no-scrollbar">
          {monthDays.map(md => {
            const active = md.dateStr === selectedDate;
            return (
              <button
                key={md.dateStr}
                ref={el => { pillRefs.current[md.dateStr] = el; }}
                type="button"
                onClick={() => setSelectedDate(md.dateStr)}
                className={`shrink-0 w-12 py-2.5 rounded-2xl flex flex-col items-center justify-center transition-all ${
                  active
                    ? 'bg-[#ff5a1f] text-white shadow-md shadow-orange-500/25 scale-105'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="text-sm font-black leading-none">{md.dayNum}</span>
                <span className={`text-[10px] font-bold mt-1 ${active ? 'text-orange-50' : 'text-slate-400'}`}>
                  {md.weekdayShort}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick Search & Selected Date Tally */}
        <div className="p-3 sm:px-4 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search employee name or department..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-[#ff5a1f]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-600 shrink-0 tabular-nums">
            <span className="px-2 py-1 rounded-lg bg-white border border-slate-200">{dayAppPunched} App In</span>
            <span className="px-2 py-1 rounded-lg bg-white border border-slate-200">{dayHrMarked} HR Marked</span>
            <span className="px-2 py-1 rounded-lg bg-orange-50 text-[#ff5a1f] border border-orange-200">{dayHrPending} HR Pending</span>
            {dayMismatch > 0 && (
              <span className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">{dayMismatch} Mismatch</span>
            )}
          </div>
        </div>
      </div>

      {/* Image 2 Vertical Time-Rail + Employee Cross-Check Profile Cards */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-sm font-bold text-slate-500">No employees found.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEmployees.map(emp => {
            const rec = getRecordFor(emp.id, selectedDate);
            const leave = getLeaveFor(emp.id, selectedDate);
            const holiday = holidayMap.get(selectedDate);
            const appStatus = rec
              ? rec.employeeStatus
              : leave
                ? 'On Leave'
                : holiday
                  ? 'Holiday'
                  : 'Not Punched';
            const hrStatus = rec?.hrStatus || null;

            const pct = Math.min(100, Math.round(((rec?.durationMinutes || 0) / 480) * 100));
            const isLockedForHr = Boolean(hrStatus) && !adminUser;
            const actionKey = `${emp.id}_${selectedDate}`;
            const isBusy = submittingKey === actionKey;

            return (
              <div key={emp.id} className="flex items-stretch gap-3">
                {/* Left Check-In / Check-Out Time Rail */}
                <div className="w-16 shrink-0 flex flex-col items-center justify-between py-2 text-center">
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-400 block">IN</span>
                    <span className="text-[11px] font-bold text-slate-800 tabular-nums">
                      {rec?.checkIn ? formatShortTime(rec.checkIn) : '--:--'}
                    </span>
                  </div>
                  <div className="w-px flex-1 border-l-2 border-dashed border-slate-200 my-1.5" />
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 tabular-nums block">
                      {rec?.checkOut ? formatShortTime(rec.checkOut) : (rec?.hasPunchIn ? 'Active' : '--:--')}
                    </span>
                    <span className="text-[9px] font-bold uppercase text-slate-400 block">OUT</span>
                  </div>
                </div>

                {/* Right Card (Dual App + HR Cross-Check Status + Clickable Profile + Manual Action) */}
                <div className="flex-1 bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:border-orange-200 transition-all overflow-hidden">
                  {/* Top Tabbed Dual Cross-Check Header */}
                  <div className="px-3.5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border shrink-0 ${getStatusBadgeClass(appStatus)}`}>
                        App: {appStatus}
                      </span>
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border shrink-0 ${getStatusBadgeClass(hrStatus || 'Pending')}`}>
                        HR: {hrStatus || 'Pending'}
                      </span>
                      {rec?.hasPunchIn && hrStatus && (
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${rec.isMismatch ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {rec.isMismatch ? 'Mismatch' : 'Match'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="w-12 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full rounded-full bg-[#ff5a1f]" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 tabular-nums">{pct}%</span>
                    </div>
                  </div>

                  {/* Clickable Employee Profile Area */}
                  <div
                    onClick={() => { setSelectedEmployee(emp); setCalendarDayFilter(''); }}
                    className="p-3.5 cursor-pointer hover:bg-slate-50/50 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 overflow-hidden font-black text-sm">
                        {emp.avatar ? (
                          <img src={emp.avatar} alt={emp.name} className="w-full h-full object-cover" />
                        ) : (
                          emp.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-slate-900 truncate">{emp.name}</h3>
                        <p className="text-[11px] font-semibold text-slate-500 truncate">
                          {emp.department || 'Staff'} {emp.empId ? `• ${emp.empId}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#ff5a1f] inline-flex items-center gap-0.5 shrink-0">
                      Calendar <ChevronRight size={13} />
                    </span>
                  </div>

                  {/* HR Manual Cross-Check Action Strip */}
                  <div className="px-3.5 py-2.5 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between gap-2">
                    {isLockedForHr ? (
                      <div className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Lock size={12} className="text-slate-400" />
                          HR Marked ({hrStatus}) — Locked
                        </span>
                        <span className="text-[10px] text-slate-400">Admin can edit</span>
                      </div>
                    ) : (
                      <>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                          {hrStatus ? 'Admin Edit' : 'HR Manual'}
                        </span>
                        <div className="grid grid-cols-3 gap-1.5 flex-1 max-w-[230px]">
                          {['Present', 'Half Day', 'Absent'].map(st => {
                            const active = hrStatus === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                disabled={isBusy}
                                onClick={(e) => { e.stopPropagation(); handleMarkAttendance(emp.id, selectedDate, st); }}
                                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1 ${
                                  active
                                    ? 'bg-[#ff5a1f] text-white border-[#ff5a1f]'
                                    : 'bg-white hover:bg-orange-50 hover:border-orange-200 text-slate-700 border-slate-200'
                                }`}
                              >
                                {active && <Check size={10} />}
                                {st === 'Half Day' ? 'Half' : st}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
