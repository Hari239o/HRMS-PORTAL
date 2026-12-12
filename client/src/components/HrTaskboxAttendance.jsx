'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  Lock,
  Search,
  AlertTriangle,
} from 'lucide-react';
import api from '@/utils/api';
import { isSuperAdmin } from '@/utils/rbac';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getStatusBadgeClass = (status) => {
  if (status === 'Present') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status === 'Half Day') {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (status === 'Absent') {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (status === 'Leave') {
    return 'bg-blue-50 text-blue-700 border-blue-200';
  }
  if (status === 'Holiday') {
    return 'bg-purple-50 text-purple-700 border-purple-200';
  }
  return 'bg-slate-100 text-slate-500 border-slate-200';
};

const formatTime = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatHours = (mins) => {
  if (!mins || mins <= 0) return '0h 0m';
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `${h}h ${m}m`;
};

const formatDateStr = (year, month, day) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export default function HrTaskboxAttendance({ user }) {
  const adminUser = isSuperAdmin(user);

  const now = new Date();
  const [monthNum, setMonthNum] = useState(now.getMonth() + 1);
  const [yearNum, setYearNum] = useState(now.getFullYear());
  const [selectedDate, setSelectedDate] = useState(now.toISOString().split('T')[0]);

  const [loading, setLoading] = useState(true);
  const [rosterData, setRosterData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'pending' | 'mismatch'
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [focusedMonthDate, setFocusedMonthDate] = useState(null);
  const [showAllMonthDays, setShowAllMonthDays] = useState(false);

  const [markingKey, setMarkingKey] = useState(null);
  const [exportingType, setExportingType] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const selectedDateRef = useRef(null);

  const fetchRoster = async () => {
    setLoading(true);
    try {
      const res = await api.get(
        `/api/reports/taskbox-attendance?month=${monthNum}&year=${yearNum}`
      );
      setRosterData(res.data);
      setFeedback((prev) => (prev?.type === 'error' ? null : prev));

      if (res.data?.today) {
        const todayMonth = Number(res.data.today.slice(5, 7));
        const todayYear = Number(res.data.today.slice(0, 4));
        if (todayMonth === monthNum && todayYear === yearNum) {
          setSelectedDate((prev) =>
            prev.startsWith(`${yearNum}-${String(monthNum).padStart(2, '0')}`)
              ? prev
              : res.data.today
          );
        } else {
          setSelectedDate(formatDateStr(yearNum, monthNum, 1));
        }
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to load staff attendance.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoster();
  }, [monthNum, yearNum]);

  useEffect(() => {
    if (selectedDateRef.current) {
      selectedDateRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [selectedDate, rosterData]);

  useEffect(() => {
    if (selectedEmployee) {
      const prefix = `${yearNum}-${String(monthNum).padStart(2, '0')}`;
      setFocusedMonthDate(
        selectedDate.startsWith(prefix)
          ? selectedDate
          : formatDateStr(yearNum, monthNum, 1)
      );
    }
  }, [selectedEmployee, monthNum, yearNum]);

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleMonthChange = (newMonth) => {
    const m = Number(newMonth);
    setMonthNum(m);
    const todayPrefix = `${yearNum}-${String(m).padStart(2, '0')}`;
    const todayStr = new Date().toISOString().split('T')[0];
    setSelectedDate(
      todayStr.startsWith(todayPrefix) ? todayStr : formatDateStr(yearNum, m, 1)
    );
  };

  const handleMarkAttendance = async (employeeId, dateStr, status) => {
    const key = `${employeeId}-${dateStr}`;
    setMarkingKey(key);
    try {
      const res = await api.post('/api/attendance/manual', {
        employeeId,
        date: dateStr,
        status,
      });
      showNotice('success', res.data?.message || `Marked as ${status}`);
      await fetchRoster();
    } catch (err) {
      showNotice(
        'error',
        err.response?.data?.message || 'Could not update attendance.'
      );
    } finally {
      setMarkingKey(null);
    }
  };

  const handleExport = async (formatType, employeeId = null) => {
    const expKey = `${formatType}-${employeeId || 'all'}`;
    setExportingType(expKey);
    try {
      const params = new URLSearchParams({
        month: String(monthNum),
        year: String(yearNum),
        format: formatType,
      });
      if (employeeId) {
        params.append('employeeId', String(employeeId));
      }
      const res = await api.get(`/api/reports/export?${params.toString()}`, {
        responseType: 'blob',
      });
      const ext = formatType === 'excel' ? 'xlsx' : 'pdf';
      const empTag = employeeId
        ? `_${
            selectedEmployee?.empId ||
            selectedEmployee?.employeeId ||
            selectedEmployee?.name?.replace(/\s+/g, '_') ||
            employeeId
          }`
        : '_All_Staff';
      const filename = `Geonixa_Attendance_${MONTH_NAMES[monthNum - 1]}_${yearNum}${empTag}.${ext}`;
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
      showNotice('success', `${formatType.toUpperCase()} downloaded.`);
    } catch (err) {
      showNotice('error', `Failed to export ${formatType.toUpperCase()}.`);
    } finally {
      setExportingType(null);
    }
  };

  const recordMap = useMemo(() => {
    const map = {};
    (rosterData?.records || []).forEach((r) => {
      map[`${r.employeeId}_${r.date}`] = r;
    });
    return map;
  }, [rosterData]);

  const holidayMap = useMemo(() => {
    const map = {};
    (rosterData?.holidays || []).forEach((h) => {
      map[h.date] = h.name;
    });
    return map;
  }, [rosterData]);

  const leaveMap = useMemo(() => {
    const map = {};
    (rosterData?.approvedLeaves || []).forEach((l) => {
      const fromStr = l.fromDate || l.startDate;
      const toStr = l.toDate || l.endDate;
      if (!fromStr || !toStr) return;
      let curr = new Date(`${fromStr}T00:00:00Z`);
      const end = new Date(`${toStr}T00:00:00Z`);
      if (Number.isNaN(curr.getTime()) || Number.isNaN(end.getTime())) return;
      while (curr <= end) {
        map[`${l.employeeId}_${curr.toISOString().split('T')[0]}`] = l.type;
        curr.setUTCDate(curr.getUTCDate() + 1);
      }
    });
    return map;
  }, [rosterData]);

  const monthDays = useMemo(() => {
    const total = rosterData?.daysInMonth || new Date(yearNum, monthNum, 0).getDate();
    return Array.from({ length: total }, (_, idx) => {
      const day = idx + 1;
      const dateStr = formatDateStr(yearNum, monthNum, day);
      const dObj = new Date(yearNum, monthNum - 1, day);
      return {
        day,
        dateStr,
        weekday: SHORT_WEEKDAYS[dObj.getDay()],
        isWeekend: dObj.getDay() === 0,
      };
    });
  }, [rosterData, yearNum, monthNum]);

  const dailySummary = useMemo(() => {
    const emps = rosterData?.employees || [];
    let appIn = 0;
    let hrMarked = 0;
    let hrPending = 0;
    let mismatch = 0;
    emps.forEach((emp) => {
      const rec = recordMap[`${emp.id}_${selectedDate}`];
      const hasPunch = Boolean(rec?.hasPunchIn);
      const hrStat = rec?.hrStatus;
      if (hasPunch) appIn += 1;
      if (hrStat) hrMarked += 1;
      else hrPending += 1;
      if (rec?.isMismatch) mismatch += 1;
    });
    return { total: emps.length, appIn, hrMarked, hrPending, mismatch };
  }, [rosterData, recordMap, selectedDate]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (rosterData?.employees || []).filter((e) => {
      const matchesSearch =
        !q ||
        e.name?.toLowerCase().includes(q) ||
        e.department?.toLowerCase().includes(q) ||
        e.empId?.toLowerCase().includes(q) ||
        e.employeeId?.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      const rec = recordMap[`${e.id}_${selectedDate}`];
      if (activeFilter === 'pending') return !rec?.hrStatus;
      if (activeFilter === 'mismatch') return Boolean(rec?.isMismatch);
      return true;
    });
  }, [rosterData, searchQuery, activeFilter, recordMap, selectedDate]);

  const selectedEmpStats = useMemo(() => {
    if (!selectedEmployee) return null;
    let appPunched = 0;
    let hrMarked = 0;
    let mismatch = 0;
    let totalMins = 0;
    monthDays.forEach(({ dateStr }) => {
      const rec = recordMap[`${selectedEmployee.id}_${dateStr}`];
      if (rec?.hasPunchIn) appPunched += 1;
      if (rec?.hrStatus) hrMarked += 1;
      if (rec?.isMismatch) mismatch += 1;
      if (rec?.durationMinutes) totalMins += rec.durationMinutes;
    });
    return { appPunched, hrMarked, mismatch, totalHours: formatHours(totalMins) };
  }, [selectedEmployee, monthDays, recordMap]);

  const renderEmployeeMonthView = () => {
    const emp = selectedEmployee;
    const firstDayOffset = new Date(yearNum, monthNum - 1, 1).getDay();
    const activeDayStr = focusedMonthDate || formatDateStr(yearNum, monthNum, 1);
    const activeDayObj =
      monthDays.find((d) => d.dateStr === activeDayStr) || monthDays[0];
    const activeRec = recordMap[`${emp.id}_${activeDayStr}`];
    const activeHoliday = holidayMap[activeDayStr];
    const activeLeave = leaveMap[`${emp.id}_${activeDayStr}`];

    const appStatus = activeRec?.hasPunchIn
      ? activeRec.employeeStatus
      : activeLeave
        ? 'Leave'
        : activeHoliday
          ? 'Holiday'
          : 'Not Punched';
    const checkInTime = formatTime(activeRec?.checkIn);
    const checkOutTime = formatTime(activeRec?.checkOut);
    const hrStatus = activeRec?.hrStatus || null;
    const isLocked = Boolean(hrStatus) && !adminUser;
    const isMarking = markingKey === `${emp.id}-${activeDayStr}`;

    const rowsToList = showAllMonthDays
      ? monthDays
      : monthDays.filter(({ dateStr }) => {
          const rec = recordMap[`${emp.id}_${dateStr}`];
          return (
            rec?.hasPunchIn ||
            rec?.hrStatus ||
            holidayMap[dateStr] ||
            leaveMap[`${emp.id}_${dateStr}`] ||
            dateStr === activeDayStr ||
            dateStr === rosterData?.today
          );
        });

    return (
      <div className="space-y-4 pb-20">
        {/* Top Navigation & Export Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <button
              onClick={() => setSelectedEmployee(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Staff
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleExport('excel', emp.id)}
                disabled={exportingType === `excel-${emp.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                {exportingType === `excel-${emp.id}` ? 'Exporting...' : 'Excel'}
              </button>
              <button
                onClick={() => handleExport('pdf', emp.id)}
                disabled={exportingType === `pdf-${emp.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#ff5a1f] text-white hover:bg-[#e44b15] disabled:opacity-60 transition"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingType === `pdf-${emp.id}` ? 'Exporting...' : 'PDF'}
              </button>
            </div>
          </div>

          {/* Employee Info & Month Picker */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-orange-50 border border-orange-200 text-[#ff5a1f] font-bold flex items-center justify-center text-sm shrink-0">
                {emp.name?.charAt(0)?.toUpperCase() || 'E'}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {emp.name}
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  {emp.department || 'Staff'} • {emp.empId || emp.employeeId || `EMP-${emp.id}`}
                </p>
              </div>
            </div>

            <select
              value={monthNum}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-800 shrink-0"
            >
              {MONTH_NAMES.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* 4 Simple Summary Counters */}
          {selectedEmpStats && (
            <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 text-center">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {selectedEmpStats.appPunched}
                </div>
                <div className="text-[11px] text-slate-500">App Punches</div>
              </div>
              <div>
                <div className="text-sm font-bold text-emerald-600">
                  {selectedEmpStats.hrMarked}
                </div>
                <div className="text-[11px] text-slate-500">HR Marked</div>
              </div>
              <div>
                <div className="text-sm font-bold text-rose-600">
                  {selectedEmpStats.mismatch}
                </div>
                <div className="text-[11px] text-slate-500">Mismatch</div>
              </div>
              <div>
                <div className="text-sm font-bold text-[#ff5a1f]">
                  {selectedEmpStats.totalHours}
                </div>
                <div className="text-[11px] text-slate-500">Hours</div>
              </div>
            </div>
          )}
        </div>

        {/* Monthly Calendar Grid */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#ff5a1f]" />
              Tap any date below ({MONTH_NAMES[monthNum - 1]} {yearNum})
            </h3>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400 uppercase mb-1.5">
            {SHORT_WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <div key={`empty-${i}`} className="h-10" />
            ))}
            {monthDays.map(({ day, dateStr, isWeekend }) => {
              const rec = recordMap[`${emp.id}_${dateStr}`];
              const isSelected = dateStr === activeDayStr;
              const isHoliday = Boolean(holidayMap[dateStr]);
              const isLeave = Boolean(leaveMap[`${emp.id}_${dateStr}`]);
              const primaryStatus = rec?.hrStatus || (rec?.hasPunchIn ? rec.employeeStatus : null);

              let cellStyle = 'bg-slate-50 text-slate-600 border-slate-100';
              if (primaryStatus === 'Present') {
                cellStyle = 'bg-emerald-50 text-emerald-800 border-emerald-200';
              } else if (primaryStatus === 'Half Day') {
                cellStyle = 'bg-amber-50 text-amber-800 border-amber-200';
              } else if (primaryStatus === 'Absent') {
                cellStyle = 'bg-rose-50 text-rose-700 border-rose-200';
              } else if (isHoliday || isLeave) {
                cellStyle = 'bg-blue-50 text-blue-700 border-blue-200';
              } else if (isWeekend) {
                cellStyle = 'bg-slate-50/70 text-slate-400 border-slate-100';
              }

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setFocusedMonthDate(dateStr)}
                  className={`h-10 rounded-xl border flex flex-col items-center justify-center relative transition ${cellStyle} ${
                    isSelected
                      ? 'ring-2 ring-[#ff5a1f] ring-offset-1 font-bold shadow-sm'
                      : 'hover:border-slate-300'
                  }`}
                >
                  <span className="text-xs leading-none">{day}</span>
                  <div className="flex items-center gap-0.5 mt-1">
                    {rec?.hasPunchIn && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-slate-700"
                        title="Employee Punched"
                      />
                    )}
                    {rec?.hrStatus && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          rec.hrStatus === 'Present'
                            ? 'bg-emerald-600'
                            : rec.hrStatus === 'Half Day'
                              ? 'bg-amber-600'
                              : 'bg-rose-600'
                        }`}
                        title="HR Marked"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-700" /> Employee Punch
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600" /> HR Present
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-600" /> HR Half Day
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-600" /> HR Absent
            </span>
          </div>
        </div>

        {/* Selected Date Action Card (Replaces bloated 31-day stacked cards!) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#ff5a1f]">
                Selected Date
              </p>
              <h4 className="text-sm font-bold text-slate-900">
                {activeDayObj?.weekday}, {MONTH_NAMES[monthNum - 1]} {activeDayObj?.day} ({activeDayStr})
              </h4>
            </div>
            {(activeHoliday || activeLeave) && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                {activeHoliday ? `Holiday: ${activeHoliday}` : `Leave: ${activeLeave}`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Employee App Punch Side */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Employee App Punch
                </span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getStatusBadgeClass(
                    appStatus
                  )}`}
                >
                  {appStatus}
                </span>
              </div>
              {checkInTime ? (
                <div className="text-xs text-slate-700 space-y-0.5">
                  <div>
                    <span className="text-slate-500">Punch In:</span>{' '}
                    <span className="font-semibold text-slate-900">{checkInTime}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Punch Out:</span>{' '}
                    <span className="font-semibold text-slate-900">
                      {checkOutTime || 'Still Active'}
                    </span>
                    {activeRec?.durationMinutes > 0 && (
                      <span className="text-slate-500 ml-1.5">
                        ({formatHours(activeRec.durationMinutes)})
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">No GPS punch on this date.</p>
              )}
            </div>

            {/* HR Manual Attendance Side */}
            <div className="rounded-xl bg-orange-50/40 border border-orange-100 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  HR Manual Check
                </span>
                {hrStatus ? (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getStatusBadgeClass(
                      hrStatus
                    )}`}
                  >
                    {hrStatus}
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-amber-600">
                    Not Marked Yet
                  </span>
                )}
              </div>

              {isLocked ? (
                <div className="flex items-center gap-1.5 text-xs text-slate-600 pt-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Locked after HR marking (only Admin can edit)</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {['Present', 'Half Day', 'Absent'].map((opt) => {
                    const isActiveOpt = hrStatus === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={isMarking}
                        onClick={() => handleMarkAttendance(emp.id, activeDayStr, opt)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition ${
                          isActiveOpt
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-[#ff5a1f] hover:text-[#ff5a1f]'
                        } disabled:opacity-50`}
                      >
                        {opt === 'Half Day' ? 'Half' : opt}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {activeRec?.isMismatch && (
            <div className="mt-3 flex items-center gap-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Mismatch: Employee app shows <strong>{activeRec.employeeStatus}</strong>, HR marked{' '}
                <strong>{activeRec.hrStatus}</strong>.
              </span>
            </div>
          )}
        </div>

        {/* Clean Compact Monthly Summary List */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-800">
              {showAllMonthDays ? 'All Dates in Month' : 'Active & Marked Dates'}
            </h3>
            <button
              type="button"
              onClick={() => setShowAllMonthDays((v) => !v)}
              className="text-xs font-semibold text-[#ff5a1f] hover:underline"
            >
              {showAllMonthDays ? 'Show Active Only' : `Show All ${monthDays.length} Days`}
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {rowsToList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No punches or HR attendance recorded yet this month. Tap a date on the calendar above or click &quot;Show All {monthDays.length} Days&quot;.
              </div>
            ) : (
              rowsToList.map(({ day, dateStr, weekday }) => {
                const rec = recordMap[`${emp.id}_${dateStr}`];
                const isSelected = dateStr === activeDayStr;
                const inTime = formatTime(rec?.checkIn);
                const appLbl = rec?.hasPunchIn
                  ? `${rec.employeeStatus}${inTime ? ` (${inTime})` : ''}`
                  : 'No Punch';
                const hrLbl = rec?.hrStatus || 'Pending';

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setFocusedMonthDate(dateStr)}
                    className={`w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left transition ${
                      isSelected ? 'bg-orange-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-[68px]">
                      <span className="text-xs font-bold text-slate-900">
                        {String(day).padStart(2, '0')} {weekday}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 text-xs text-slate-600 truncate">
                      <span className="text-slate-400 mr-1">App:</span>
                      <span className="font-medium text-slate-800">{appLbl}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getStatusBadgeClass(
                          hrLbl
                        )}`}
                      >
                        HR: {hrLbl}
                      </span>
                      {rec?.isMismatch && (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" title="Mismatch" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  };

  if (selectedEmployee) {
    return (
      <div className="max-w-3xl mx-auto">
        {feedback && (
          <div
            className={`mb-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              feedback.type === 'error'
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}
        {renderEmployeeMonthView()}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-20">
      {feedback && (
        <div
          className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'error'
              ? 'bg-rose-50 text-rose-700 border border-rose-200'
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Clean Header Banner + Date Strip + Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="bg-[#ff5a1f] text-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-100">
                HR Desk • Attendance Register
              </p>
              <h2 className="text-lg font-bold leading-tight mt-0.5">
                {MONTH_NAMES[monthNum - 1]} {yearNum}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleExport('excel')}
                disabled={exportingType === 'excel-all'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/25 transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {exportingType === 'excel-all' ? '...' : 'Excel'}
              </button>
              <button
                type="button"
                onClick={() => handleExport('pdf')}
                disabled={exportingType === 'pdf-all'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white text-[#ff5a1f] hover:bg-orange-50 transition"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingType === 'pdf-all' ? '...' : 'PDF'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 mt-3">
            <span className="text-xs text-orange-100">
              Compare employee GPS punches vs HR manual attendance
            </span>
            <select
              value={monthNum}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="text-xs font-semibold bg-white text-slate-900 rounded-xl px-2.5 py-1.5 border-0"
            >
              {MONTH_NAMES.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Date Pill Strip */}
        <div className="px-3 pt-3 pb-2 overflow-x-auto flex items-center gap-1.5 border-b border-slate-100">
          {monthDays.map(({ day, dateStr, weekday }) => {
            const active = dateStr === selectedDate;
            return (
              <button
                key={dateStr}
                ref={active ? selectedDateRef : null}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                className={`min-w-[46px] py-2 px-1.5 rounded-xl flex flex-col items-center justify-center shrink-0 transition ${
                  active
                    ? 'bg-[#ff5a1f] text-white font-bold shadow-sm'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="text-xs leading-none">{day}</span>
                <span
                  className={`text-[10px] mt-1 ${
                    active ? 'text-orange-100' : 'text-slate-400'
                  }`}
                >
                  {weekday}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search + Simple Tab Filters */}
        <div className="p-3 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee name or department..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#ff5a1f]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                activeFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              All Staff ({dailySummary.total})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('pending')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                activeFilter === 'pending'
                  ? 'bg-[#ff5a1f] text-white border-[#ff5a1f]'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              Needs HR ({dailySummary.hrPending})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('mismatch')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                activeFilter === 'mismatch'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              Mismatch ({dailySummary.mismatch})
            </button>
            <span className="ml-auto text-[11px] text-slate-500 font-medium">
              {dailySummary.appIn} Punched In
            </span>
          </div>
        </div>
      </div>

      {/* Staff Cards (Clear 2-Column Side-by-Side Comparison) */}
      {loading && !rosterData ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Loading staff attendance...
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          No employees match this filter for {selectedDate}.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEmployees.map((emp) => {
            const rec = recordMap[`${emp.id}_${selectedDate}`];
            const holidayName = holidayMap[selectedDate];
            const leaveType = leaveMap[`${emp.id}_${selectedDate}`];

            const checkInTime = formatTime(rec?.checkIn);
            const checkOutTime = formatTime(rec?.checkOut);
            const appStatus = rec?.hasPunchIn
              ? rec.employeeStatus
              : leaveType
                ? 'Leave'
                : holidayName
                  ? 'Holiday'
                  : 'Not Punched';
            const hrStatus = rec?.hrStatus || null;
            const isLocked = Boolean(hrStatus) && !adminUser;
            const isMarking = markingKey === `${emp.id}-${selectedDate}`;

            return (
              <div
                key={emp.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
              >
                {/* Employee Header Row */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEmployee(emp)}
                    className="flex items-center gap-2.5 min-w-0 text-left group"
                  >
                    <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {emp.name?.charAt(0)?.toUpperCase() || 'E'}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#ff5a1f] truncate transition">
                        {emp.name}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        {emp.department || 'Staff'} • {emp.empId || emp.employeeId || `EMP-${emp.id}`}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedEmployee(emp)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#ff5a1f] bg-orange-50 hover:bg-orange-100 px-2.5 py-1.5 rounded-xl shrink-0 transition"
                  >
                    View Month <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Clear Side-by-Side Comparison: Employee Punch vs HR Attendance */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Left: Employee Check-In */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Employee Punch
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getStatusBadgeClass(
                          appStatus
                        )}`}
                      >
                        {appStatus}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-700">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {checkInTime ? (
                        <span className="font-medium">
                          In {checkInTime} • Out {checkOutTime || 'Active'}
                        </span>
                      ) : holidayName ? (
                        <span className="text-purple-700 font-medium">
                          Holiday: {holidayName}
                        </span>
                      ) : leaveType ? (
                        <span className="text-blue-700 font-medium">
                          Approved Leave ({leaveType})
                        </span>
                      ) : (
                        <span className="text-slate-400">No GPS punch yet</span>
                      )}
                    </div>
                  </div>

                  {/* Right: HR Manual Attendance */}
                  <div className="rounded-xl bg-orange-50/40 border border-orange-100 p-3 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        HR Attendance
                      </span>
                      {hrStatus ? (
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getStatusBadgeClass(
                            hrStatus
                          )}`}
                        >
                          {hrStatus}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-600">
                          Not Marked
                        </span>
                      )}
                    </div>

                    {isLocked ? (
                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Locked (only Admin can change)</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-1.5">
                        {['Present', 'Half Day', 'Absent'].map((opt) => {
                          const isSelectedOpt = hrStatus === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={isMarking}
                              onClick={() =>
                                handleMarkAttendance(emp.id, selectedDate, opt)
                              }
                              className={`py-1.5 px-1.5 rounded-lg text-xs font-semibold border transition ${
                                isSelectedOpt
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#ff5a1f] hover:text-[#ff5a1f]'
                              } disabled:opacity-50`}
                            >
                              {opt === 'Half Day' ? 'Half' : opt}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Clear Cross-Check Match / Mismatch Footer */}
                {rec?.isMismatch ? (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Mismatch: App shows <strong>{rec.employeeStatus}</strong>, HR marked{' '}
                      <strong>{rec.hrStatus}</strong>
                    </span>
                  </div>
                ) : rec?.hasPunchIn && hrStatus ? (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3 py-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Employee punch matches HR attendance</span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
