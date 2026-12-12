"use client";

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import api from '@/utils/api';
import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CalendarDays,
  Trash2,
  Plus,
  Calendar,
  Palmtree,
  Clock,
  Users,
  CheckCircle2,
  X,
  UploadCloud,
  Image as ImageIcon,
} from 'lucide-react';
import { hasAdminAccess } from '@/utils/rbac';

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

const formatDateStr = (year, month, day) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export default function Holidays() {
  const { user } = useAuth();
  const canManage = hasAdminAccess(user); // Admin + HR

  const now = new Date();
  const [monthNum, setMonthNum] = useState(now.getMonth() + 1);
  const [yearNum, setYearNum] = useState(now.getFullYear());
  const [selectedDate, setSelectedDate] = useState(now.toISOString().split('T')[0]);
  const [listFilter, setListFilter] = useState('month'); // 'month' | 'weekoff' | 'all'

  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    date: '',
    type: 'Week Off',
    image: '',
  });
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quickMarking, setQuickMarking] = useState(false);
  const fileInputRef = useRef(null);
  const selectedPillRef = useRef(null);

  useEffect(() => {
    fetchHolidays();
  }, []);

  useEffect(() => {
    if (selectedPillRef.current) {
      selectedPillRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [selectedDate, monthNum, yearNum, loading]);

  const fetchHolidays = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/holidays');
      setHolidays(res.data || []);
    } catch (err) {
      toast.error('Failed to load holidays');
    } finally {
      setLoading(false);
    }
  };

  const monthDays = useMemo(() => {
    const total = new Date(yearNum, monthNum, 0).getDate();
    return Array.from({ length: total }, (_, idx) => {
      const day = idx + 1;
      const dateStr = formatDateStr(yearNum, monthNum, day);
      const dObj = new Date(yearNum, monthNum - 1, day);
      return {
        day,
        dateStr,
        weekday: SHORT_WEEKDAYS[dObj.getDay()],
        isSunday: dObj.getDay() === 0,
      };
    });
  }, [yearNum, monthNum]);

  const holidayByDate = useMemo(() => {
    const map = {};
    holidays.forEach((h) => {
      map[h.date] = h;
    });
    return map;
  }, [holidays]);

  const selectedHoliday = holidayByDate[selectedDate] || null;

  const filteredHolidays = useMemo(() => {
    const monthPrefix = `${yearNum}-${String(monthNum).padStart(2, '0')}`;
    const sorted = [...holidays].sort((a, b) => a.date.localeCompare(b.date));
    if (listFilter === 'month') {
      return sorted.filter((h) => h.date.startsWith(monthPrefix));
    }
    if (listFilter === 'weekoff') {
      return sorted.filter((h) => h.type === 'Week Off');
    }
    return sorted;
  }, [holidays, listFilter, yearNum, monthNum]);

  const handleMonthChange = (newMonth) => {
    const m = Number(newMonth);
    setMonthNum(m);
    const prefix = `${yearNum}-${String(m).padStart(2, '0')}`;
    const todayStr = new Date().toISOString().split('T')[0];
    setSelectedDate(todayStr.startsWith(prefix) ? todayStr : formatDateStr(yearNum, m, 1));
  };

  const handleQuickMakeWeekOff = async () => {
    if (!canManage) return;
    setQuickMarking(true);
    try {
      const dObj = new Date(`${selectedDate}T00:00:00`);
      const weekdayName = dObj.toLocaleDateString('en-US', { weekday: 'long' });
      await api.post('/api/holidays', {
        name: `${weekdayName} Week Off`,
        date: selectedDate,
        type: 'Week Off',
      });
      toast.success('Week Off declared for all employees!');
      await fetchHolidays();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to mark Week Off');
    } finally {
      setQuickMarking(false);
    }
  };

  const openScheduleModal = (presetType = 'Week Off') => {
    setFormData({
      name: presetType === 'Week Off' ? 'Declared Week Off' : '',
      date: selectedDate,
      type: presetType,
      image: '',
    });
    setShowModal(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be smaller than 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData((prev) => ({ ...prev, image: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.date) {
      toast.error('Please pick a date');
      return;
    }
    const cleanName =
      formData.name.trim() ||
      (formData.type === 'Week Off' ? 'Declared Week Off' : 'Company Holiday');

    setIsSubmitting(true);
    try {
      await api.post('/api/holidays', {
        name: cleanName,
        date: formData.date,
        type: formData.type,
      });
      toast.success(
        formData.type === 'Week Off'
          ? 'Week Off declared & visible to all employees!'
          : 'Holiday scheduled & visible to all employees!'
      );
      setShowModal(false);
      setSelectedDate(formData.date);
      const chosenMonth = Number(formData.date.slice(5, 7));
      const chosenYear = Number(formData.date.slice(0, 4));
      if (chosenMonth && chosenYear) {
        setMonthNum(chosenMonth);
        setYearNum(chosenYear);
      }
      await fetchHolidays();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this declared day from the company calendar?')) return;
    try {
      await api.delete(`/api/holidays/${id}`);
      toast.success('Removed from calendar');
      await fetchHolidays();
    } catch (err) {
      toast.error('Delete action failed');
    }
  };

  const getTypeBadge = (type) => {
    if (type === 'Week Off') {
      return {
        label: 'Week Off',
        tabBg: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        cardBg: 'bg-emerald-50/70 border-emerald-200',
        diamondBg: 'bg-slate-900 text-emerald-400',
        percent: 'All Staff Off',
      };
    }
    if (type === 'National') {
      return {
        label: 'National',
        tabBg: 'bg-orange-100 text-[#ff5a1f] border-orange-200',
        cardBg: 'bg-orange-50/70 border-orange-200',
        diamondBg: 'bg-slate-900 text-[#ff5a1f]',
        percent: 'Public Holiday',
      };
    }
    return {
      label: type || 'Holiday',
      tabBg: 'bg-slate-200 text-slate-800 border-slate-300',
      cardBg: 'bg-slate-100/80 border-slate-200',
      diamondBg: 'bg-slate-900 text-white',
      percent: 'Company Off',
    };
  };

  const formattedSelectedDate = useMemo(() => {
    const d = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return selectedDate;
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [selectedDate]);

  return (
    <div className="max-w-3xl mx-auto pb-24 space-y-4">
      {/* Dark Curved Header + Arched Date Pill Strip (Reference Pattern in Geonixa Theme) */}
      <div className="bg-slate-900 text-white rounded-3xl overflow-hidden shadow-xl border border-slate-800">
        {/* Top Header Bar */}
        <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition shrink-0"
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={18} />
          </Link>

          <div className="text-center min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
              Holidays & Week Offs
            </h1>
          </div>

          {canManage ? (
            <button
              type="button"
              onClick={() => openScheduleModal('Week Off')}
              className="px-3 py-1.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e54d15] text-white text-xs font-bold inline-flex items-center gap-1 transition shrink-0"
            >
              <Plus size={14} /> Add
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-slate-200 shrink-0">
              All Staff
            </span>
          )}
        </div>

        {/* Month Selector */}
        <div className="px-4 pb-3 flex items-center justify-center">
          <select
            value={monthNum}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="bg-transparent text-white text-lg sm:text-xl font-black text-center focus:outline-none cursor-pointer px-3 py-1 rounded-xl hover:bg-white/10"
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx + 1} className="bg-slate-900 text-white">
                {m} {yearNum}
              </option>
            ))}
          </select>
        </div>

        {/* Arched Horizontal Pill Date Strip */}
        <div className="px-3 pb-6 pt-1 overflow-x-auto flex items-center gap-2">
          {monthDays.map(({ day, dateStr, weekday, isSunday }) => {
            const active = dateStr === selectedDate;
            const declared = holidayByDate[dateStr];
            const isWeekOff = declared?.type === 'Week Off';

            return (
              <button
                key={dateStr}
                ref={active ? selectedPillRef : null}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                className={`relative flex flex-col items-center justify-center shrink-0 transition-all ${
                  active
                    ? 'min-w-[54px] h-[74px] rounded-[26px] bg-[#ff5a1f] text-white shadow-lg scale-105'
                    : declared
                      ? 'min-w-[46px] h-[64px] rounded-[22px] bg-slate-800 border border-[#ff5a1f]/50 text-white hover:bg-slate-700'
                      : 'min-w-[46px] h-[64px] rounded-[22px] bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span className={`text-sm font-bold leading-none ${active ? 'text-white' : ''}`}>
                  {day}
                </span>
                <span
                  className={`text-[11px] mt-1 font-medium ${
                    active
                      ? 'text-orange-100'
                      : isSunday
                        ? 'text-[#ff5a1f]'
                        : 'text-slate-400'
                  }`}
                >
                  {weekday}
                </span>
                {declared && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-1 ${
                      active
                        ? 'bg-white'
                        : isWeekOff
                          ? 'bg-emerald-400'
                          : 'bg-[#ff5a1f]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Subtle Curved Bottom Deck Divider Matching Screenshot */}
        <div className="bg-white rounded-t-[28px] px-4 py-4 text-slate-900 border-t border-slate-100">
          {/* Selected Day Action & Status Card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {formattedSelectedDate}
              </p>
              {selectedHoliday ? (
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="text-sm font-black text-slate-900">
                    {selectedHoliday.name}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    <CheckCircle2 size={12} /> {selectedHoliday.type} • Visible to All Staff
                  </span>
                </div>
              ) : (
                <p className="text-xs font-semibold text-slate-600 mt-0.5">
                  Regular working day • No holiday or week off declared
                </p>
              )}
            </div>

            {canManage && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!selectedHoliday ? (
                  <>
                    <button
                      type="button"
                      disabled={quickMarking}
                      onClick={handleQuickMakeWeekOff}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50"
                    >
                      {quickMarking ? 'Saving...' : 'Make Week Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openScheduleModal('National')}
                      className="px-3.5 py-2 rounded-xl bg-[#ff5a1f] hover:bg-[#e54d15] text-white text-xs font-bold transition"
                    >
                      + Holiday
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedHoliday.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold transition"
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => setListFilter('month')}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                listFilter === 'month'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {MONTH_NAMES[monthNum - 1]} ({holidays.filter((h) => h.date.startsWith(`${yearNum}-${String(monthNum).padStart(2, '0')}`)).length})
            </button>
            <button
              type="button"
              onClick={() => setListFilter('weekoff')}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                listFilter === 'weekoff'
                  ? 'bg-[#ff5a1f] text-white border-[#ff5a1f]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Week Offs ({holidays.filter((h) => h.type === 'Week Off').length})
            </button>
            <button
              type="button"
              onClick={() => setListFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                listFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              All ({holidays.length})
            </button>
          </div>
        </div>
      </div>

      {/* Reference-Style Timeline Cards Section */}
      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center">
          <div className="w-8 h-8 border-4 border-orange-100 border-t-[#ff5a1f] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-500">Loading holidays & week offs...</p>
        </div>
      ) : filteredHolidays.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-2">
          <Palmtree className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">
            No holidays or week offs in this view
          </h3>
          <p className="text-xs text-slate-500">
            {canManage
              ? 'Tap any date pill above and press "Make Week Off" or "+ Holiday" to declare an off day for all employees.'
              : 'Declared company holidays and HR week offs appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-sm">
          {filteredHolidays.map((hol) => {
            const dObj = new Date(`${hol.date}T00:00:00`);
            const dayNum = String(dObj.getDate()).padStart(2, '0');
            const monthShort = dObj.toLocaleDateString('en-US', { month: 'short' });
            const weekdayShort = dObj.toLocaleDateString('en-US', { weekday: 'short' });
            const style = getTypeBadge(hol.type);
            const isSelected = hol.date === selectedDate;

            return (
              <div
                key={hol.id}
                onClick={() => setSelectedDate(hol.date)}
                className="flex items-stretch gap-3 sm:gap-4 cursor-pointer group"
              >
                {/* Left Dotted Timeline Rail (Exact Reference Pattern) */}
                <div className="w-14 sm:w-16 shrink-0 flex flex-col items-center justify-between py-2 text-center">
                  <span className="text-xs font-bold text-slate-800 whitespace-nowrap">
                    {dayNum} {monthShort}
                  </span>
                  <div className="w-px flex-1 my-1.5 border-l-2 border-dashed border-slate-300" />
                  <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                    {weekdayShort}
                  </span>
                </div>

                {/* Right Notched Status Card */}
                <div className="flex-1 min-w-0">
                  {/* Top Notch Row: Status Tab + All-Employees Badge */}
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`inline-block text-[11px] font-bold px-3 py-1 rounded-t-xl border border-b-0 ${style.tabBg}`}
                    >
                      {style.label}
                    </span>

                    <div className="flex items-center gap-2 pr-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                        <Users size={12} className="text-[#ff5a1f]" />
                        All Employees
                      </span>
                      <span className="hidden sm:inline-block w-14 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <span className="block w-full h-full bg-[#ff5a1f]" />
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div
                    className={`rounded-2xl rounded-tl-none border p-3.5 sm:p-4 flex items-center justify-between gap-3 transition ${
                      style.cardBg
                    } ${isSelected ? 'ring-2 ring-[#ff5a1f] ring-offset-1' : 'hover:border-slate-300'}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Signature Rotated Diamond Icon */}
                      <div
                        className={`w-10 h-10 rounded-xl rotate-45 flex items-center justify-center shrink-0 shadow-sm ${style.diamondBg}`}
                      >
                        <div className="-rotate-45">
                          {hol.type === 'Week Off' ? (
                            <Clock size={18} />
                          ) : (
                            <CalendarDays size={18} />
                          )}
                        </div>
                      </div>

                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                          {hol.name}
                        </h3>
                        <p className="text-xs font-medium text-slate-600 truncate mt-0.5">
                          {style.percent} • {hol.date}
                        </p>
                      </div>
                    </div>

                    {canManage && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(hol.id);
                        }}
                        className="p-2 rounded-xl bg-white/80 hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 transition shrink-0"
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile-Responsive Schedule / Week Off Modal */}
      {showModal && canManage && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-[24px] sm:rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="bg-slate-900 px-5 py-4 flex items-center justify-between text-white shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-bold">Declare Holiday / Week Off</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Automatically visible to all employees
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Category
                  </label>
                  <select
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                    value={formData.type}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        type: val,
                        name:
                          val === 'Week Off' && !prev.name
                            ? 'Declared Week Off'
                            : prev.name,
                      }));
                    }}
                  >
                    <option value="Week Off">Week Off (All Staff)</option>
                    <option value="National">National Holiday</option>
                    <option value="Custom">Company Holiday</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Sunday Week Off, Diwali, New Year"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Optional Graphic
                </label>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={handleImageUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 hover:border-[#ff5a1f] text-xs font-bold text-slate-600 flex items-center justify-center gap-2 transition"
                >
                  {formData.image ? (
                    <>
                      <UploadCloud size={16} className="text-[#ff5a1f]" /> Graphic Attached (Tap to change)
                    </>
                  ) : (
                    <>
                      <ImageIcon size={16} /> Attach Poster (Optional)
                    </>
                  )}
                </button>
              </div>

              <div className="flex gap-3 pt-2 pb-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 rounded-xl bg-slate-100 hover:bg-slate-200 py-3 text-sm font-bold text-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-[2] rounded-xl bg-[#ff5a1f] hover:bg-[#e54d15] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50 transition"
                >
                  {isSubmitting ? 'Saving...' : 'Publish to All Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
