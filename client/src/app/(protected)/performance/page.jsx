"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';
import api from '@/utils/api';
import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import { AlertTriangle, Trophy, Star, Shield, Award, Send, Users, Smartphone, RefreshCw, Trash2, Download, Search, X, Target, TrendingUp, Sparkles, Clock, Wallet, CheckCircle2, CheckCircle, Mail, Phone, LinkIcon, ClipboardList, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { hasAdminAccess, isSuperAdmin, hasApproverAccess } from '@/utils/rbac';

export default function Performance() {
  const { user } = useAuth();
  const [hrPerfView, setHrPerfView] = useState('employees');
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const viewParam = new URLSearchParams(window.location.search).get('view');
      if (viewParam === 'mine' || viewParam === 'employees') setHrPerfView(viewParam);
    }
  }, []);
  const isHrUser = user?.role === 'hr';
  const isStandardEmployee = !['admin', 'hr', 'manager', 'post_sales', 'post sales'].includes(user?.role) || (isHrUser && hrPerfView === 'mine');
  const isPostSales = user?.role === 'post_sales' || user?.role === 'post sales';
  const [clearances, setClearances] = useState([]);
  const [selectedClearance, setSelectedClearance] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [isDefaulting, setIsDefaulting] = useState(false);
  const [warningText, setWarningText] = useState('');
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);
  const [targetData, setTargetData] = useState({ targetCount: 30, achievedCount: 0 });
  const [submissions, setSubmissions] = useState([]);
  
  // Submission Form State
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    studentName: '',
    domain: '',
    collegeName: '',
    mailId: '',
    phoneNumber: '',
    totalAmount: '',
    amountPaid: '',
    remainingAmount: '',
    remainingAmountDate: '',
    courseType: 'Live',
    courseDuration: '1',
    paymentDate: new Date().toISOString().split('T')[0],
    file: null
  });

  // Admin View Intakes State
  const [adminIntakes, setAdminIntakes] = useState([]);
  const [selectedEmpForIntakes, setSelectedEmpForIntakes] = useState('');

  // Admin Assignment State
  const [adminForm, setAdminForm] = useState({
    employeeId: '',
    targetCount: 30,
    month: new Date().toISOString().substring(0, 7)
  });

  const [employeeSearch, setEmployeeSearch] = useState('');
  const [postSalesMonthFilter, setPostSalesMonthFilter] = useState('');
  const [postSalesEmployeeFilter, setPostSalesEmployeeFilter] = useState('');
  const [postSalesDateFilter, setPostSalesDateFilter] = useState('');
  const [intakeSearchName, setIntakeSearchName] = useState('');
  const [intakeSearchMonth, setIntakeSearchMonth] = useState('');

  const exportToCSV = (dataList, filename) => {
    if (!dataList || dataList.length === 0) {
      toast.error('No data to export');
      return;
    }
    const headers = ['Student Name', 'Email', 'Phone', 'College', 'Domain', 'Total Amount', 'Amount Paid', 'Remaining Amount', 'Date'];
    const csvRows = [
      headers.join(','),
      ...dataList.map(row => [
        `"${row.studentName || ''}"`,
        `"${row.mailId || ''}"`,
        `"${row.phoneNumber || ''}"`,
        `"${row.collegeName || ''}"`,
        `"${row.domain || ''}"`,
        row.totalAmount || 0,
        row.amountPaid || 0,
        row.remainingAmount || 0,
        `"${new Date(row.date).toLocaleDateString()}"`
      ].join(','))
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', filename);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const chartDataMap = submissions.reduce((acc, curr) => {
    const dateStr = new Date(curr.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (!acc[dateStr]) {
      acc[dateStr] = { date: dateStr, intakes: 0 };
    }
    acc[dateStr].intakes += 1;
    return acc;
  }, {});
  const chartData = Object.values(chartDataMap).reverse();

  const filteredEmployees = employees.filter(emp => 
    (emp.name && emp.name.toLowerCase().includes(employeeSearch.toLowerCase())) || 
    (emp.department && emp.department.toLowerCase().includes(employeeSearch.toLowerCase()))
  );

  const totalIntakes = submissions.filter(s => s.approvalStatus === 'Approved').length;
  const pendingIntakes = submissions.filter(s => !s.approvalStatus || s.approvalStatus === 'Pending').length;
  const progressPercent = targetData.targetCount ? Math.min(Math.round((targetData.achievedCount / targetData.targetCount) * 100), 100) : 0;
  const progressStatus = targetData.achievedCount >= targetData.targetCount ? 'On track' : 'Needs attention';
  const progressTone = targetData.achievedCount >= targetData.targetCount ? 'emerald' : 'amber';

    useEffect(() => {
    if (isPostSales) {
      fetchClearances();
    }
  }, [isPostSales]);

  useEffect(() => {
    fetchPerformance();
    if (hasAdminAccess(user)) {
      fetchWorkforce();
    }
  }, [user?.id, user?.role]);

  const fetchPerformance = async () => {
    try {
      setLoading(true);
      const res = await api.get(`${process.env.NEXT_PUBLIC_API_URL || ``}/api/tasks/performance`);
      setTargetData(res.data.target);
      setSubmissions(res.data.submissions);
    } catch (err) {
      toast.error('Failed to load goal metrics');
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkforce = async () => {
    try {
      const res = await api.get(`${process.env.NEXT_PUBLIC_API_URL || ``}/api/employees`);
      setEmployees(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  
  const fetchClearances = async () => {
    try {
      const res = await api.get('/api/tasks/submit/clearances');
      setClearances(res.data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleUpdatePayment = async (e) => {
    e.preventDefault();
    if (!selectedClearance || !paymentAmount) return;
    
    try {
      await api.patch(`/api/tasks/submit/${selectedClearance.id}/update-payment`, {
        additionalPayment: paymentAmount,
        paymentDate: paymentDate || new Date().toISOString()
      });
      toast.success('Payment updated successfully');
      setSelectedClearance(null);
      setPaymentAmount('');
      setPaymentDate('');
      fetchClearances();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update payment');
    }
  };

  
  const handleDefaultPayment = async (e) => {
    e.preventDefault();
    if (!selectedClearance || !warningText) return;
    try {
      await api.patch(`/api/tasks/submit/${selectedClearance.id}/default`, { warning: warningText });
      toast.success('Submission defaulted successfully');
      setSelectedClearance(null);
      setWarningText('');
      setIsDefaulting(false);
      fetchClearances();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to default submission');
    }
  };

  const handleEditClick = (sub) => {
    setEditingId(sub.id);
    setForm({
      studentName: sub.studentName || '',
      domain: sub.domain || '',
      collegeName: sub.collegeName || '',
      mailId: sub.mailId || '',
      phoneNumber: sub.phoneNumber || '',
      totalAmount: sub.totalAmount || '',
      amountPaid: sub.amountPaid || '',
      remainingAmount: sub.remainingAmount || '',
      remainingAmountDate: sub.remainingAmountDate ? sub.remainingAmountDate.split('T')[0] : '',
      courseType: sub.courseType || 'Live',
      courseDuration: sub.courseDuration || '1',
      paymentDate: sub.paymentDate || new Date().toISOString().split('T')[0],
      file: null
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.getElementById('transaction-form-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  
  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    
    // Validation for remaining amount date
    if (form.remainingAmount > 0) {
      if (!form.remainingAmountDate) {
        toast.error('Please select a due date for the remaining amount.');
        return;
      }
      
      const selectedDate = new Date(form.remainingAmountDate);
      const currentDate = new Date();
      currentDate.setHours(0, 0, 0, 0); // Reset time to midnight for accurate day calculation
      
      const diffTime = selectedDate.getTime() - currentDate.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays > 10) {
        toast.error('The remaining amount due date must be within 10 days from today.');
        return;
      } else if (diffDays < 0) {
        toast.error('The due date cannot be in the past.');
        return;
      }
    }

    try {
      const formData = new FormData();
      Object.keys(form).forEach(key => {
        if (form[key] !== null && form[key] !== undefined) {
          formData.append(key, form[key]);
        }
      });
      if (editingId) {
        await api.put(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/tasks/submit/${editingId}`, formData);
        toast.success('Sale updated successfully!');
        setEditingId(null);
      } else {
        await api.post(`${process.env.NEXT_PUBLIC_API_URL || ''}/api/tasks/submit`, formData);
        toast.success('Sale registered successfully!');
      }
      setForm({ studentName: '', domain: '', collegeName: '', mailId: '', phoneNumber: '', totalAmount: '', amountPaid: '', remainingAmount: '', remainingAmountDate: '', courseType: 'Live', courseDuration: '1', file: null });
      if (document.querySelector('input[type="file"]')) {
        document.querySelector('input[type="file"]').value = '';
      }
      fetchPerformance();
    } catch (err) {
      toast.error('Submission failed');
    }
  };

  const handleTargetAssign = async (e) => {
    e.preventDefault();
    try {
      await api.post(`${process.env.NEXT_PUBLIC_API_URL || ``}/api/tasks/target`, adminForm);
      toast.success('Target provisioned successfully.');
      fetchPerformance();
    } catch (err) {
      toast.error('Provisioning failed');
    }
  };

  const grantBadge = async (id, level) => {
    try {
      await api.patch(`/api/employees/${id}/badge`, { starPerformer: level });
      toast.success(`Badge updated to ${level}`);
      fetchWorkforce();
    } catch (err) {
      toast.error('Action failed');
    }
  };

  const unlockDevice = async (id) => {
    try {
      await api.patch(`/api/employees/${id}/reset-device`);
      toast.success('Hardware pair cleared.');
      fetchWorkforce();
    } catch (err) {
      toast.error('Unlock failed');
    }
  };

  const fetchAdminIntakes = async (empId) => {
    setSelectedEmpForIntakes(empId);
    if (!empId) {
      setAdminIntakes([]);
      return;
    }
    try {
      const res = await api.get(`/api/tasks/performance?employeeId=${empId}`);
      setAdminIntakes(res.data.submissions || []);
    } catch (err) {
      toast.error('Failed to load employee intakes');
    }
  };

  const handleDeleteSubmission = async (id, isAdminView = false) => {
    if (!window.confirm('Are you sure you want to delete this intake?')) return;
    try {
      await api.delete(`/api/tasks/submit/${id}`);
      toast.success('Intake deleted successfully');
      if (isAdminView) {
        fetchAdminIntakes(selectedEmpForIntakes);
      } else {
        fetchPerformance();
      }
    } catch (err) {
      toast.error('Failed to delete intake');
    }
  };

  const handleUpdateStatus = async (id, field, value, isAdminView = false) => {
    try {
      await api.patch(`/api/tasks/submit/${id}/status`, { [field]: value });
      toast.success('Status updated');
      if (isAdminView) {
        fetchAdminIntakes(selectedEmpForIntakes);
      } else {
        fetchPerformance();
      }
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] animate-in fade-in duration-1000">
        <div className="relative w-24 h-24">
          <div className="absolute inset-0 rounded-full border-t-4 border-blue-500 animate-spin"></div>
          <div className="absolute inset-2 rounded-full border-r-4 border-purple-500 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
          <div className="absolute inset-4 rounded-full border-b-4 border-pink-500 animate-spin" style={{ animationDuration: '2s' }}></div>
          <Trophy className="absolute inset-0 m-auto text-blue-600 animate-pulse" size={24} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12 max-w-7xl mx-auto">
      {isHrUser && (
        <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-2 gap-1 max-w-sm">
          <button
            type="button"
            onClick={() => setHrPerfView('employees')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${hrPerfView === 'employees' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Employee Performance
          </button>
          <button
            type="button"
            onClick={() => setHrPerfView('mine')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${hrPerfView === 'mine' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            My Performance
          </button>
        </div>
      )}
      
      {isStandardEmployee && (
  <>
  {/* HEADER SECTION WITH GLASSMORPHISM */}
      <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-10 shadow-2xl border border-slate-800 animate-in slide-in-from-top-8 duration-700">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/30 via-purple-600/30 to-pink-600/30 pointer-events-none"></div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-pink-500/20 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400 tracking-tight flex items-center gap-3">
              <Trophy className="text-amber-400 drop-shadow-[0_0_15px_rgba(251,191,36,0.5)]" size={36} /> 
              Performance Intelligence
            </h1>
            <p className="text-slate-400 mt-2 text-sm font-medium flex items-center gap-2">
              <Sparkles size={14} className="text-blue-400" />
              Real-time goal tracking, gamified incentives, and quota management.
            </p>
          </div>
          <div className="flex bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/10 shadow-inner">
            <span className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-500 shadow-[0_0_20px_rgba(99,102,241,0.4)] flex items-center gap-2">
              <TrendingUp size={16} /> Live Data Sync
            </span>
          </div>
        </div>
      </div>

      {/* METRICS WIDGETS */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {/* Widget 1: Monthly Target */}
        <div className="group relative bg-white/80 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white hover:border-blue-200 hover:shadow-2xl transition-all duration-500 hover:-translate-y-1 overflow-hidden animate-in zoom-in-95 duration-500 delay-100">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100 rounded-bl-full -mr-10 -mt-10 transition-transform group-hover:scale-110"></div>
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-500/70">Monthly Quota</p>
              <h2 className="mt-2 text-4xl font-black text-slate-800">{targetData.achievedCount}<span className="text-2xl text-slate-400">/{targetData.targetCount}</span></h2>
              <p className="mt-1 text-xs font-semibold text-slate-500">Sales goal achieved</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 p-3.5 text-white shadow-lg shadow-blue-500/30 transform transition-transform group-hover:rotate-12">
              <Target size={24} />
            </div>
          </div>
          <div className="relative z-10 mt-6">
            <div className="h-3 overflow-hidden rounded-full bg-slate-100 shadow-inner">
              <div 
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-1000 ease-out relative overflow-hidden" 
                style={{ width: `${progressPercent}%` }}
              >
                <div className="absolute inset-0 bg-white/20 w-full h-full animate-[shimmer_2s_infinite]"></div>
              </div>
            </div>
            <p className="mt-3 text-[11px] font-black uppercase tracking-[0.15em] text-blue-600 flex justify-between">
              <span>{progressPercent}% Complete</span>
              {progressPercent >= 100 && <span className="text-emerald-500 animate-pulse">🔥 Target Hit</span>}
            </p>
          </div>
        </div>

        {/* Widget 2: Total Intakes */}
        <div className="group relative bg-white/80 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white hover:border-sky-200 hover:shadow-2xl transition-all duration-500 hover:-translate-y-1 overflow-hidden animate-in zoom-in-95 duration-500 delay-200">
          <div className="absolute top-0 right-0 w-32 h-32 bg-sky-100 rounded-bl-full -mr-10 -mt-10 transition-transform group-hover:scale-110"></div>
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-sky-500/70">Total Approved Intakes</p>
              <h2 className="mt-2 text-4xl font-black text-slate-800">{totalIntakes}</h2>
              <p className="mt-1 text-xs font-semibold text-slate-500">{pendingIntakes > 0 ? `${pendingIntakes} pending approval` : 'Logged this month'}</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 p-3.5 text-white shadow-lg shadow-sky-500/30 transform transition-transform group-hover:rotate-12">
              <RefreshCw size={24} />
            </div>
          </div>
          <div className="relative z-10 mt-6 h-12 flex items-end">
             <div className="w-full h-px bg-gradient-to-r from-sky-200 to-transparent"></div>
          </div>
        </div>

        {/* Widget 3: Team Coverage */}
        <div className="group relative bg-white/80 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white hover:border-emerald-200 hover:shadow-2xl transition-all duration-500 hover:-translate-y-1 overflow-hidden animate-in zoom-in-95 duration-500 delay-300">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100 rounded-bl-full -mr-10 -mt-10 transition-transform group-hover:scale-110"></div>
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-500/70">Coverage Focus</p>
              <h2 className="mt-2 text-4xl font-black text-slate-800">{hasAdminAccess(user) ? employees.length : 'Self'}</h2>
              <p className="mt-1 text-xs font-semibold text-slate-500">{hasAdminAccess(user) ? 'Active employees monitored' : 'Individual KPI dashboard'}</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 p-3.5 text-white shadow-lg shadow-emerald-500/30 transform transition-transform group-hover:rotate-12">
              <Users size={24} />
            </div>
          </div>
          <div className="relative z-10 mt-6 h-12 flex items-end">
             <div className="w-full h-px bg-gradient-to-r from-emerald-200 to-transparent"></div>
          </div>
        </div>

        {/* Widget 4: Current Status */}
        <div className={`group relative bg-white/80 backdrop-blur-xl rounded-3xl p-6 shadow-xl border border-white transition-all duration-500 hover:-translate-y-1 overflow-hidden animate-in zoom-in-95 duration-500 delay-400 ${progressTone === 'emerald' ? 'hover:border-emerald-200 hover:shadow-emerald-500/20' : 'hover:border-amber-200 hover:shadow-amber-500/20'}`}>
          <div className={`absolute top-0 right-0 w-32 h-32 rounded-bl-full -mr-10 -mt-10 transition-transform group-hover:scale-110 ${progressTone === 'emerald' ? 'bg-emerald-100' : 'bg-amber-100'}`}></div>
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${progressTone === 'emerald' ? 'text-emerald-500/70' : 'text-amber-500/70'}`}>Current Status</p>
              <h2 className="mt-2 text-2xl md:text-3xl font-black text-slate-800 leading-tight">{progressStatus}</h2>
              <p className="mt-1 text-xs font-semibold text-slate-500">{hasAdminAccess(user) ? 'Review organizational progress' : 'Stay aligned with your quota'}</p>
            </div>
            <div className={`rounded-2xl p-3.5 text-white shadow-lg transform transition-transform group-hover:rotate-12 ${progressTone === 'emerald' ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/30' : 'bg-gradient-to-br from-amber-500 to-orange-500 shadow-amber-500/30'}`}>
              <Shield size={24} />
            </div>
          </div>
          <div className="relative z-10 mt-6 h-12 flex items-end">
             <div className={`w-full h-px bg-gradient-to-r to-transparent ${progressTone === 'emerald' ? 'from-emerald-200' : 'from-amber-200'}`}></div>
          </div>
        </div>
      </div>

      {/* TRENDS CHART */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl shadow-xl border border-white p-8 animate-in slide-in-from-bottom-8 duration-700 delay-300">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="font-black text-2xl text-slate-800 flex items-center gap-3">
              <TrendingUp size={28} className="text-blue-500" /> Intake Velocity Trends
            </h3>
            <p className="text-sm font-semibold text-slate-400 mt-1">Daily submission metrics across the month</p>
          </div>
        </div>
        <div className="h-72 w-full">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorIntakes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.5} />
                <XAxis dataKey="date" tick={{fontSize: 11, fill: '#94a3b8', fontWeight: 'bold'}} axisLine={false} tickLine={false} dy={10} />
                <YAxis tick={{fontSize: 11, fill: '#94a3b8', fontWeight: 'bold'}} axisLine={false} tickLine={false} allowDecimals={false} dx={-10} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: '1px solid rgba(255,255,255,0.5)', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', backgroundColor: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(8px)' }}
                  labelStyle={{ fontWeight: '900', color: '#1e293b', marginBottom: '4px' }}
                  itemStyle={{ fontWeight: 'bold', color: '#6366f1' }}
                />
                <Area type="monotone" dataKey="intakes" stroke="url(#colorIntakes)" strokeWidth={4} fillOpacity={1} fill="url(#colorIntakes)" activeDot={{ r: 8, strokeWidth: 0, fill: '#6366f1' }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200">
              <TrendingUp size={32} className="opacity-20 mb-3" />
              <p className="text-sm font-bold tracking-wide">NOT ENOUGH DATA TO PLOT TRENDS</p>
            </div>
          )}
        </div>
      </div>

      
  </>
)}
{isStandardEmployee && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in slide-in-from-bottom-8 duration-700 delay-500">
          
          
                    {/* DATA ENTRY FORM */}
          <div className="lg:col-span-1" id="transaction-form-section">
            <div className="bg-gradient-to-b from-white to-slate-50 rounded-3xl shadow-xl border border-white p-8 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500"></div>
              
              <h3 className="font-black text-slate-800 text-xl flex items-center gap-3 mb-6">
                <div className="p-2 bg-blue-100 rounded-xl text-blue-600">
                  <Send size={20} />
                </div>
                Log New Transaction
              </h3>
              
              <form onSubmit={handleStudentSubmit} className="space-y-5">
                <div className="group">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Student Full Name</label>
                  <input 
                    type="text" 
                    required 
                    className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                    value={form.studentName}
                    onChange={(e) => setForm({...form, studentName: e.target.value})}
                    placeholder="Enter full name"
                  />
                </div>
                <div className="group">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Domain specialisation</label>
                  <input 
                    type="text" 
                    required 
                    className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                    value={form.domain}
                    onChange={(e) => setForm({...form, domain: e.target.value})}
                    placeholder="e.g. Data Science"
                  />
                </div>
                <div className="group">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">College / Institution</label>
                  <input 
                    type="text" 
                    required 
                    className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                    value={form.collegeName}
                    onChange={(e) => setForm({...form, collegeName: e.target.value})}
                    placeholder="e.g. Oxford University"
                  />
                </div>
                <div className="group">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Email Address</label>
                  <input 
                    type="email" 
                    required 
                    className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                    value={form.mailId}
                    onChange={(e) => setForm({...form, mailId: e.target.value})}
                    placeholder="student@example.com"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="group">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Course Type</label>
                    <select
                      required
                      className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                      value={form.courseType}
                      onChange={(e) => setForm({...form, courseType: e.target.value})}
                    >
                      <option value="Live">Live</option>
                      <option value="Recorded">Recorded</option>
                    </select>
                  </div>
                  <div className="group">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Duration (Months)</label>
                    <input
                      type="number"
                      required
                      min="1"
                      className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                      value={form.courseDuration}
                      onChange={(e) => setForm({...form, courseDuration: e.target.value})}
                    />
                  </div>
                </div>
                <div className="group">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Date of Payment <span className="text-rose-500">*</span></label>
                  <input
                    type="date"
                    required
                    readOnly
                    className="w-full bg-gray-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-500 focus:outline-none cursor-not-allowed shadow-sm"
                    value={form.paymentDate}
                  />
                  <p className="text-[10px] text-gray-400 mt-1">* Payments can only be logged for today's date.</p>
                </div>
                <div className="group">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">
                    Upload Receipt/File {editingId ? '(Optional)' : <span className="text-rose-500">*</span>}
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    required={!editingId}
                    className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm cursor-pointer"
                    onChange={(e) => setForm({...form, file: e.target.files[0]})}
                  />
                </div>
                <div className="group">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Total Invoice Amount (₹)</label>
                  <input 
                    type="number" 
                    required 
                    className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                    value={form.totalAmount}
                    onChange={(e) => setForm({...form, totalAmount: e.target.value, remainingAmount: e.target.value - (form.amountPaid || 0)})}
                    placeholder="e.g. 50000"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="group">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Amount Paid (₹)</label>
                    <input 
                      type="number" 
                      required 
                      className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                      value={form.amountPaid}
                      onChange={(e) => setForm({...form, amountPaid: e.target.value, remainingAmount: (form.totalAmount || 0) - e.target.value})}
                      placeholder="e.g. 10000"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Remaining (₹)</label>
                    <input 
                      type="number" 
                      readOnly
                      className="w-full bg-slate-100/50 border-2 border-transparent rounded-xl px-4 py-3 text-sm font-black text-slate-600 outline-none cursor-not-allowed"
                      value={form.remainingAmount}
                    />
                  </div>
                </div>
                <div className="group">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 transition-colors group-focus-within:text-blue-500">Due Date for Remaining</label>
                  <input 
                    type="date" 
                    className="w-full bg-white border-2 border-slate-100 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm"
                    value={form.remainingAmountDate}
                    onChange={(e) => setForm({...form, remainingAmountDate: e.target.value})}
                  />
                </div>
                
                <button type="submit" className="w-full mt-4 relative overflow-hidden group rounded-xl p-[2px]">
                  <span className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-blue-500 rounded-xl opacity-70 group-hover:opacity-100 blur-sm transition-opacity duration-300"></span>
                  <span className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-blue-500 rounded-xl animate-gradient-x"></span>
                  <div className="relative flex items-center justify-center gap-2 bg-blue-600 px-4 py-3.5 rounded-xl transition-all duration-300 group-hover:bg-opacity-0">
                    <Send size={16} className="text-white" />
                    <span className="font-bold text-sm text-white tracking-wide">Submit Transaction</span>
                  </div>
                </button>
              </form>
            </div>
          </div>

          {/* RECENT INTAKES TABLE */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden h-full flex flex-col">
              <div className="p-8 border-b border-slate-100 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <h3 className="font-black text-2xl text-slate-800 flex items-center gap-3">
                  <div className="p-2 bg-purple-100 rounded-xl text-purple-600">
                    <Star size={24} />
                  </div>
                  Recent Intakes
                </h3>
                <button 
                  onClick={() => exportToCSV(submissions, `my_intakes_export_${new Date().getTime()}.csv`)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:shadow-md transition-all group"
                >
                  <Download size={16} className="text-blue-500 group-hover:-translate-y-0.5 transition-transform" /> 
                  Export CSV
                </button>
              </div>
              
              <div className="p-4 bg-white border-b border-slate-100 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-64">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Search by student name..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-400/20 transition-all"
                    value={intakeSearchName}
                    onChange={(e) => setIntakeSearchName(e.target.value)}
                  />
                  {intakeSearchName && (
                    <button onClick={() => setIntakeSearchName('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 transition-colors">
                      <X size={14} />
                    </button>
                  )}
                </div>
                
                <div className="relative w-full md:w-48">
                  <input 
                    type="month"
                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-400/20 transition-all text-slate-600"
                    value={intakeSearchMonth}
                    onChange={(e) => setIntakeSearchMonth(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="flex-1 p-6 space-y-4 max-h-[600px] overflow-y-auto custom-scrollbar bg-slate-50/50">
                {(() => {
                  const filteredSubmissions = submissions.filter(sub => {
                    let matchName = true;
                    let matchMonth = true;
                    if (intakeSearchName) {
                      matchName = sub.studentName?.toLowerCase().includes(intakeSearchName.toLowerCase());
                    }
                    if (intakeSearchMonth) {
                      const [filterYear, filterMonth] = intakeSearchMonth.split('-');
                      const subDate = new Date(sub.date || sub.createdAt);
                      matchMonth = subDate.getFullYear() === parseInt(filterYear) && (subDate.getMonth() + 1) === parseInt(filterMonth);
                    }
                    return matchName && matchMonth;
                  });

                  return filteredSubmissions.length > 0 ? filteredSubmissions.map((sub) => {
                    const percentComplete = sub.remainingAmount === 0 ? 100 : 10;
                    return (
                    <div key={sub.id} className={`bg-white rounded-2xl p-5 border-2 transition-all shadow-sm hover:shadow-md ${sub.approvalStatus === 'Defaulted' ? 'border-rose-200 bg-rose-50/30' : sub.remainingAmount === 0 ? 'border-emerald-200' : 'border-slate-100 hover:border-blue-200'}`}>
                      <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-4">
                        <div className="flex gap-4 items-start">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white font-black text-lg shadow-inner ${sub.approvalStatus === 'Defaulted' ? 'bg-rose-500' : sub.remainingAmount === 0 ? 'bg-gradient-to-br from-emerald-400 to-emerald-600' : 'bg-gradient-to-br from-blue-500 to-purple-600'}`}>
                            {sub.studentName.charAt(0)}
                          </div>
                          <div>
                            <h4 className="font-black text-slate-800 text-lg flex items-center gap-2">
                              {sub.studentName}
                              {sub.approvalStatus === 'Defaulted' && (
                                <span className="px-2 py-0.5 bg-rose-100 text-rose-700 text-[10px] font-black uppercase tracking-wider rounded-lg border border-rose-200">Defaulted / Withdrawn</span>
                              )}
                              {sub.remainingAmount === 0 && sub.approvalStatus !== 'Defaulted' && (
                                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase tracking-wider rounded-lg border border-emerald-200 flex items-center gap-1"><CheckCircle size={10} /> Fully Paid</span>
                              )}
                              {sub.remainingAmount > 0 && sub.approvalStatus !== 'Defaulted' && (
                                <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-wider rounded-lg border border-amber-200 flex items-center gap-1"><Clock size={10} /> Pending</span>
                              )}
                            </h4>
                            <div className="text-xs font-bold text-slate-500 flex flex-wrap gap-2 items-center mt-1">
                              <span className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-md text-slate-600"><Mail size={12}/> {sub.mailId}</span>
                              <span className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-md text-slate-600"><Phone size={12}/> {sub.phoneNumber}</span>
                            </div>
                            {sub.approvalStatus === 'Defaulted' && sub.defaultWarning && (
                              <p className="mt-2 text-xs text-rose-700 font-bold bg-rose-100/50 p-2 rounded-lg border border-rose-100 flex items-start gap-1"><AlertTriangle size={14} className="mt-0.5 flex-shrink-0"/> {sub.defaultWarning}</p>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Enrollment Date</p>
                          <p className="text-sm font-bold text-slate-700">
                            {format(new Date(sub.date || sub.createdAt), 'dd MMM yyyy, HH:mm')}
                          </p>
                        </div>
                        <div className="mt-3 flex justify-end">
                          <button onClick={() => handleEditClick(sub)} className="text-[10px] font-black px-3 py-1.5 bg-slate-100 text-slate-600 rounded border border-slate-200 hover:bg-slate-200 hover:text-slate-800 transition-colors uppercase tracking-wider flex items-center gap-1">
                            <span className="w-3 h-3 block"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></span> Edit
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100/50">
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Domain</p>
                          <p className="text-sm font-bold text-slate-800">{sub.domain}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Course Details</p>
                          <p className="text-sm font-bold text-slate-800">{sub.courseType || 'Live'} • {sub.courseDuration || '1'} Month(s)</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">College</p>
                          <p className="text-sm font-bold text-slate-800 line-clamp-1" title={sub.collegeName}>{sub.collegeName}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Receipt</p>
                          {sub.fileUrl ? (
                            <a href={sub.fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-lg hover:bg-blue-200 transition-colors">
                              <LinkIcon size={12} /> View File
                            </a>
                          ) : (
                            <span className="text-xs font-bold text-slate-400">No file</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-col md:flex-row items-center gap-4">
                        <div className="flex-1 w-full">
                          <div className="flex justify-between items-center mb-1.5">
                            <span className="text-xs font-black text-slate-600">Payment Progress</span>
                            <span className="text-xs font-black text-blue-600">{percentComplete}%</span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                            <div className={`h-2.5 rounded-full transition-all duration-1000 ${percentComplete === 100 ? 'bg-emerald-500' : 'bg-blue-500'}`} style={{ width: `${percentComplete}%` }}></div>
                          </div>
                        </div>
                        <div className="flex gap-4 whitespace-nowrap">
                          <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Paid</p>
                            <p className="text-sm font-black text-emerald-600">₹{sub.amountPaid?.toLocaleString()}</p>
                          </div>
                          {sub.remainingAmount > 0 && (
                            <div>
                              <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest text-right">Due</p>
                              <p className="text-sm font-black text-rose-600">₹{sub.remainingAmount?.toLocaleString()}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 h-64">
                    <div className="p-4 bg-slate-100 rounded-full mb-3">
                      <ClipboardList size={32} className="opacity-50" />
                    </div>
                    <p className="text-sm font-black tracking-wide">NO INTAKES MATCH YOUR SEARCH</p>
                  </div>
                );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN CONTROL PANEL OVERHAUL */}
      {hasAdminAccess(user) && !(isHrUser && hrPerfView === 'mine') && (
        <div className="space-y-8 animate-in slide-in-from-bottom-8 duration-700 delay-500 mt-8 relative">
          
          {/* Animated Background Bubbles */}
          <div className="absolute -top-20 -left-20 w-96 h-96 bg-orange-400/20 rounded-full blur-[100px] animate-pulse pointer-events-none z-0" style={{ animationDuration: '4s' }}></div>
          <div className="absolute top-1/2 -right-20 w-80 h-80 bg-[#eb4917]/15 rounded-full blur-[80px] animate-pulse pointer-events-none z-0" style={{ animationDuration: '6s', animationDelay: '2s' }}></div>
          <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-red-400/15 rounded-full blur-[90px] animate-pulse pointer-events-none z-0" style={{ animationDuration: '5s', animationDelay: '1s' }}></div>

          <div className="flex flex-col gap-8 relative z-10">
            <div className="w-full">
              <div className="bg-white rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 border border-gray-200 p-8 relative overflow-hidden h-full group">
                <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at center, #eaeaea 2px, transparent 0)", backgroundSize: "22px 22px", opacity: 0.5 }}></div>
                <div className="absolute top-0 left-0 w-full h-1 bg-[#eb4917] scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left"></div>
                <div className="absolute -right-10 -top-10 w-32 h-32 rounded-full bg-[#eb4917]/10 blur-2xl pointer-events-none"></div>
                
                <h3 className="font-bold text-gray-900 text-xl flex items-center gap-3 mb-6 relative z-10">
                  <div className="p-2.5 bg-orange-50 rounded-xl text-[#eb4917] transition-transform duration-300 group-hover:scale-110 border border-orange-100 shadow-sm">
                    <Shield size={20} strokeWidth={2.5} />
                  </div>
                  Provision Quota
                </h3>
                
                <form onSubmit={handleTargetAssign} className="flex flex-col md:flex-row gap-5 relative z-10 items-end">
                  <div className="group/input flex-1 w-full">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 transition-colors group-focus-within/input:text-[#eb4917]">Select Employee</label>
                    <div className="relative">
                      <select 
                        required 
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-gray-800 focus:border-[#eb4917] focus:ring-2 focus:ring-[#eb4917]/20 focus:bg-white outline-none transition-all appearance-none shadow-sm font-medium"
                        value={adminForm.employeeId}
                        onChange={(e) => setAdminForm({...adminForm, employeeId: e.target.value})}
                      >
                        <option value="">Choose worker...</option>
                        {employees.map(emp => (
                          <option key={emp.id} value={emp.id}>{emp.name} ({emp.department})</option>
                        ))}
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 font-bold text-xs">▼</div>
                    </div>
                  </div>
                  <div className="group/input flex-1 w-full">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 transition-colors group-focus-within/input:text-[#eb4917]">Target Baseline</label>
                    <input 
                      type="number" 
                      required 
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-gray-800 focus:border-[#eb4917] focus:ring-2 focus:ring-[#eb4917]/20 focus:bg-white outline-none transition-all shadow-sm font-medium"
                      value={adminForm.targetCount}
                      onChange={(e) => setAdminForm({...adminForm, targetCount: e.target.value})}
                      placeholder="30"
                    />
                  </div>
                  <div className="group/input flex-1 w-full">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 transition-colors group-focus-within/input:text-[#eb4917]">Select Month</label>
                    <input 
                      type="month" 
                      required 
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3.5 text-sm text-gray-800 focus:border-[#eb4917] focus:ring-2 focus:ring-[#eb4917]/20 focus:bg-white outline-none transition-all shadow-sm font-medium"
                      value={adminForm.month}
                      onChange={(e) => setAdminForm({...adminForm, month: e.target.value})}
                    />
                  </div>
                  <button type="submit" className="flex-1 w-full md:w-auto bg-[#eb4917] hover:bg-[#d43f10] text-white px-6 py-3.5 rounded-xl transition-all duration-300 transform hover:-translate-y-1 shadow-lg hover:shadow-[#eb4917]/40 flex items-center justify-center gap-2 font-bold tracking-wide h-full">
                    <Shield size={18} className="animate-pulse" />
                    <span className="whitespace-nowrap">Set Quota</span>
                  </button>
                </form>
              </div>
            </div>

            <div className="w-full relative rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 border border-gray-200 bg-white overflow-hidden group">
              <div className="absolute top-0 left-0 w-full h-1 bg-[#eb4917] scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-right"></div>
              <div className="p-6 md:p-8 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10 bg-gradient-to-br from-orange-50/50 to-white">
                <div>
                  <h3 className="font-bold text-xl text-gray-900 flex items-center gap-3">
                    <div className="p-2.5 bg-orange-50 border border-orange-100 rounded-xl text-[#eb4917] transition-transform duration-300 group-hover:scale-110 shadow-sm">
                       <Users size={20} strokeWidth={2.5} />
                    </div>
                    Devices & Star Performers
                  </h3>
                  <p className="text-gray-500 text-sm font-medium mt-1">Manage workforce biometrics, badges, and device links</p>
                </div>
                <div className="relative max-w-xs w-full group/search">
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within/search:text-[#eb4917] transition-colors" />
                  <input 
                    type="text" 
                    placeholder="Search workforce..." 
                    className="w-full pl-11 pr-4 py-3 text-sm border border-gray-200 rounded-xl outline-none focus:border-[#eb4917] focus:ring-2 focus:ring-[#eb4917]/20 transition-all bg-gray-50 focus:bg-white text-gray-800 placeholder:text-gray-400 shadow-sm"
                    value={employeeSearch}
                    onChange={(e) => setEmployeeSearch(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="overflow-x-auto relative z-10">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-gray-500 text-xs font-bold uppercase tracking-wider border-b border-gray-200 bg-gray-50/80">
                      <th className="px-4 md:px-8 py-4 md:py-5">Employee Data</th>
                      <th className="px-4 md:px-8 py-4 md:py-5">Honor Badge</th>
                      <th className="px-4 md:px-8 py-4 md:py-5 text-right">Security Pairing</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm text-gray-700 bg-white">
                    {filteredEmployees.length > 0 ? filteredEmployees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-orange-50/40 transition-colors duration-200 border-b border-gray-100 last:border-0 group/row">
                        <td className="px-4 md:px-8 py-4 md:py-5">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-orange-100 border border-orange-200 flex items-center justify-center font-bold text-[#eb4917] transition-transform duration-300 group-hover/row:scale-110 shadow-sm shrink-0 overflow-hidden">
                              {emp.avatar ? (
                                <img src={emp.avatar} alt={emp.name} className="w-full h-full object-cover" />
                              ) : (
                                emp.name.charAt(0).toUpperCase()
                              )}
                            </div>
                            <div>
                              <p className="font-bold text-gray-900 text-base">{emp.name}</p>
                              <p className="text-xs font-semibold text-gray-500 mt-0.5">{emp.department}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 md:px-8 py-4 md:py-5">
                          {emp.starPerformer && emp.starPerformer !== 'none' ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-100 text-[#eb4917] border border-orange-200 font-bold rounded-lg text-xs uppercase tracking-wider transition-all duration-300 hover:shadow-md">
                              <Star size={14} className="fill-[#eb4917]" /> {emp.starPerformer} Star
                            </span>
                          ) : (
                            <span className="text-gray-400 font-semibold text-xs uppercase tracking-wider bg-gray-100 border border-gray-200 px-3 py-1.5 rounded-lg">None</span>
                          )}
                        </td>
                        <td className="px-4 md:px-8 py-4 md:py-5 text-right">
                          {emp.deviceId ? (
                            <div className="flex items-center justify-end gap-5">
                              <span className="flex items-center gap-1.5 text-xs font-bold text-green-600 bg-green-50 px-3 py-1.5 rounded-lg border border-green-200">
                                <Smartphone size={14} /> Linked
                              </span>
                              <button 
                                onClick={() => unlockDevice(emp.id)} 
                                className="text-xs text-white bg-[#eb4917] hover:bg-[#d43f10] px-4 py-2 rounded-xl font-bold uppercase tracking-wider flex items-center gap-2 transition-all duration-300 shadow-lg shadow-[#eb4917]/30 hover:-translate-y-0.5 animate-pulse"
                              >
                                <X size={14} strokeWidth={2.5} /> Unlink Device
                              </button>
                            </div>
                          ) : (
                            <span className="text-gray-500 font-bold text-xs uppercase tracking-wider bg-gray-50 px-4 py-2 rounded-xl border border-gray-200 inline-flex items-center gap-2">
                              <Smartphone size={14} className="opacity-50" /> Unpaired
                            </span>
                          )}
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="4" className="text-center py-20 text-gray-500 font-medium bg-gray-50/50">
                          <div className="flex flex-col items-center gap-4">
                            <Users size={40} className="text-gray-300" />
                            <p className="text-base font-semibold text-gray-400">No workforce records found.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300 border border-gray-200 overflow-hidden mt-8 group relative z-10">
            <div className="absolute top-0 left-0 w-full h-1 bg-[#eb4917] scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-center z-20"></div>
            <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at center, #eaeaea 2px, transparent 0)", backgroundSize: "22px 22px", opacity: 0.5 }}></div>
            <div className="p-6 md:p-8 border-b border-gray-100 bg-gradient-to-br from-orange-50/30 to-white flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
              <h3 className="font-bold text-xl text-gray-900 flex items-center gap-3">
                <div className="p-2.5 bg-orange-50 border border-orange-100 rounded-xl text-[#eb4917] transition-transform duration-300 group-hover:scale-110 shadow-sm">
                  <Star size={20} strokeWidth={2.5} />
                </div>
                Employee Intelligence Log
              </h3>
              <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
                <div className="relative w-full md:w-72 group/select">
                  <select 
                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-800 outline-none focus:border-[#eb4917] focus:ring-2 focus:ring-[#eb4917]/20 transition-all appearance-none cursor-pointer shadow-sm font-medium"
                    value={selectedEmpForIntakes}
                    onChange={(e) => fetchAdminIntakes(e.target.value)}
                  >
                    <option value="">-- Select Employee --</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.name}</option>
                    ))}
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 font-bold text-[10px]">▼</div>
                </div>
                <button 
                  onClick={() => exportToCSV(adminIntakes, `intakes_export_${new Date().getTime()}.csv`)}
                  className="flex w-full md:w-auto items-center justify-center gap-2 px-6 py-3 bg-gray-100 text-gray-700 border border-gray-300 rounded-xl text-sm font-bold hover:bg-gray-200 transition-colors duration-300 shadow-sm"
                >
                  <Download size={18} /> Export Data
                </button>
              </div>
            </div>
            
            <div className="relative z-10 bg-white">
            {selectedEmpForIntakes ? (
              <div className="overflow-x-auto p-4">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500 text-xs font-bold uppercase tracking-wider bg-gray-50">
                      <th className="px-4 md:px-8 py-4 md:py-5">Entity</th>
                      <th className="px-4 md:px-8 py-4 md:py-5">Contact Details</th>
                      <th className="px-4 md:px-8 py-4 md:py-5">Financial State</th>
                      <th className="px-4 md:px-8 py-4 md:py-5 text-center">Operations</th>
                      <th className="px-4 md:px-8 py-4 md:py-5 text-right">Sys Info</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm text-gray-700">
                    {adminIntakes.length > 0 ? adminIntakes.map((sub) => (
                      <tr key={sub.id} className={`transition-colors duration-200 group/row ${sub.approvalStatus === 'Defaulted' ? 'bg-red-50/50 hover:bg-red-50' : sub.approvalStatus === 'Approved' && sub.remainingAmount === 0 ? 'bg-green-50/50 hover:bg-green-50' : 'hover:bg-orange-50/30'}`}>
                        <td className="px-4 md:px-8 py-4 md:py-5">
                          <p className="font-bold text-gray-900 text-base mb-1">{sub.studentName}</p>
                          <p className="font-bold text-[#eb4917] text-[10px] uppercase tracking-wider bg-orange-50 border border-orange-100 px-2.5 py-1 rounded-md w-max shadow-sm">{sub.domain}</p>
                          <p className="text-xs font-medium text-gray-500 mt-2">{sub.collegeName}</p>
                          {sub.approvalStatus === 'Defaulted' && (
                            <div className="mt-3">
                              <span className="px-2.5 py-1 bg-red-100 text-red-600 text-[10px] font-bold uppercase tracking-wider rounded-md border border-red-200 block w-max mb-1 shadow-sm">Defaulted / Withdrawn</span>
                              {sub.defaultWarning && <p className="mt-1 text-xs text-red-500 font-semibold max-w-[200px]">{sub.defaultWarning}</p>}
                            </div>
                          )}
                        </td>
                        <td className="px-4 md:px-8 py-4 md:py-5">
                          <p className="font-semibold text-gray-800 mb-1">{sub.mailId}</p>
                          <p className="text-xs font-medium text-gray-500">{sub.phoneNumber}</p>
                        </td>
                        <td className="px-4 md:px-8 py-4 md:py-5">
                          <div className="space-y-2 max-w-[220px]">
                            {sub.remainingAmount > 0 ? (
                              <>
                                <div className="flex justify-between items-center bg-gray-50 px-3 py-2 rounded-lg border border-gray-200 shadow-sm">
                                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Total</span>
                                  <span className="font-bold text-gray-900">₹{sub.totalAmount || 0}</span>
                                </div>
                                <div className="flex justify-between items-center bg-green-50 px-3 py-2 rounded-lg border border-green-200 shadow-sm">
                                  <span className="text-[10px] font-bold text-green-600 uppercase tracking-wider">Cleared</span>
                                  <span className="font-bold text-green-700">₹{sub.amountPaid || 0}</span>
                                </div>
                                <div className="flex justify-between items-center bg-red-50 px-3 py-2 rounded-lg border border-red-200 shadow-sm">
                                  <span className="text-[10px] font-bold text-red-500 uppercase tracking-wider truncate mr-2">Due {sub.remainingAmountDate ? `(${new Date(sub.remainingAmountDate).toLocaleDateString()})` : ''}</span>
                                  <span className="font-bold text-red-600">₹{sub.remainingAmount}</span>
                                </div>
                              </>
                            ) : (
                              <div className="flex justify-between items-center bg-[#eb4917] px-3 py-2.5 rounded-lg border border-[#d43f10] shadow-md">
                                <span className="text-[10px] font-bold text-orange-100 uppercase tracking-wider truncate">Fully Paid</span>
                                <span className="font-bold text-white">₹{sub.amountPaid || sub.totalAmount}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        
                        <td className="px-4 md:px-8 py-4 md:py-5 text-center">
                          <div className="flex flex-col gap-2 items-center">
                            {sub.callStatus ? (
                              <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md border shadow-sm ${sub.callStatus === 'Answered' ? 'bg-green-50 text-green-600 border-green-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
                                {sub.callStatus === 'Dropped' ? 'Missed' : sub.callStatus}
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md bg-gray-50 text-gray-400 border border-gray-200">Call Pending</span>
                            )}
                            {sub.paymentStatus ? (
                              <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md border shadow-sm ${sub.paymentStatus === 'Paid' ? 'bg-green-50 text-green-600 border-green-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
                                {sub.paymentStatus === 'Paid' ? 'Collected' : 'Lost'}
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md bg-gray-50 text-gray-400 border border-gray-200">Pay Pending</span>
                            )}
                          </div>
                        </td>
                        
                        <td className="px-4 md:px-8 py-4 md:py-5 text-right">
                          <div className="flex flex-col items-end gap-3">
                            <span className="text-gray-500 font-bold bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-lg text-xs shadow-sm">{new Date(sub.date).toLocaleDateString()}</span>
                            <button 
                              onClick={() => handleDeleteSubmission(sub.id, true)}
                              className="p-2 rounded-xl bg-white border border-gray-200 text-gray-400 hover:text-white hover:bg-red-500 hover:border-red-500 transition-all duration-200 shadow-sm opacity-0 group-hover/row:opacity-100"
                              title="Delete Record"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="5" className="text-center py-20 bg-gray-50/50">
                          <div className="flex flex-col items-center justify-center text-gray-500">
                            <div className="p-4 bg-gray-100 rounded-2xl mb-4 shadow-inner">
                              <Star size={32} className="text-gray-400" />
                            </div>
                            <p className="font-semibold text-base text-gray-400">No records found for this employee.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-24 bg-gray-50/50 flex flex-col items-center justify-center">
                <div className="p-5 bg-white rounded-full shadow-sm mb-4 border border-gray-100">
                  <Search size={40} className="text-[#eb4917]/50" />
                </div>
                <p className="text-gray-500 font-bold text-base">Select a profile above to pull records</p>
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {isPostSales && (() => {
        const [filterYear, filterMonth] = postSalesMonthFilter ? postSalesMonthFilter.split('-') : [null, null];
        const filteredClearances = (postSalesMonthFilter || postSalesEmployeeFilter || postSalesDateFilter)
          ? clearances.filter(c => {
              let matchMonth = true;
              let matchDate = true;
              let matchEmployee = true;
              
              const cDate = new Date(c.date || c.createdAt);

              if (postSalesMonthFilter) {
                matchMonth = cDate.getFullYear() === parseInt(filterYear) && (cDate.getMonth() + 1) === parseInt(filterMonth);
              }

              if (postSalesDateFilter) {
                // Compare YYYY-MM-DD
                const formattedCDate = cDate.toISOString().split('T')[0];
                matchDate = formattedCDate === postSalesDateFilter;
              }
              
              if (postSalesEmployeeFilter) {
                matchEmployee = (c.employeeName || '').toLowerCase().includes(postSalesEmployeeFilter.toLowerCase());
              }
              
              return matchMonth && matchDate && matchEmployee;
            })
          : clearances;

        const pendingClearances = filteredClearances.filter(c => c.remainingAmount > 0);
        const completedClearances = filteredClearances.filter(c => c.remainingAmount === 0);
        
        const totalRevenueCollected = filteredClearances.reduce((sum, c) => sum + (c.amountPaid || 0), 0);
        const totalRevenuePending = pendingClearances.reduce((sum, c) => sum + (c.remainingAmount || 0), 0);
        const totalPaymentsRegistered = filteredClearances.length;
        
        return (
        <div className="space-y-8 animate-in slide-in-from-bottom-8 duration-700 mb-12">
          
          {/* Revenue Analytics Header & Filter */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white rounded-3xl p-6 md:p-8 shadow-xl border border-slate-100 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-50 rounded-full blur-[80px] -z-10 -mr-20 -mt-20 pointer-events-none"></div>
            
            <div className="flex items-center gap-4 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30">
                <Target size={28} />
              </div>
              <div>
                <h4 className="text-2xl font-black text-slate-800 tracking-tight">
                  Revenue Matrix
                </h4>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Financial Overview</p>
              </div>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-3 relative z-10 w-full md:w-auto mt-4 md:mt-0 flex-wrap justify-end">
              <div className="bg-slate-50 border border-slate-200 p-2 rounded-2xl flex items-center shadow-inner flex-1 min-w-[200px]">
                <Search size={16} className="text-slate-400 ml-2" />
                <input 
                  type="text" 
                  placeholder="Search Employee..."
                  className="bg-transparent border-none text-slate-700 text-sm font-bold focus:ring-0 outline-none w-full pl-2"
                  value={postSalesEmployeeFilter}
                  onChange={(e) => setPostSalesEmployeeFilter(e.target.value)}
                />
                {postSalesEmployeeFilter && (
                  <button onClick={() => setPostSalesEmployeeFilter('')} className="text-slate-400 hover:text-rose-500 mr-2 transition-colors">
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="bg-slate-50 border border-slate-200 p-2 rounded-2xl flex items-center shadow-inner flex-1 min-w-[150px]">
                <input 
                  type="date" 
                  className="bg-transparent border-none text-slate-700 text-sm font-bold focus:ring-0 outline-none w-full pl-4"
                  value={postSalesDateFilter}
                  onChange={(e) => {
                    setPostSalesDateFilter(e.target.value);
                    if (e.target.value) setPostSalesMonthFilter(''); // Clear month if date is picked
                  }}
                />
                {postSalesDateFilter && (
                  <button onClick={() => setPostSalesDateFilter('')} className="text-slate-400 hover:text-rose-500 mr-2 transition-colors">
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="bg-slate-50 border border-slate-200 p-2 rounded-2xl flex items-center shadow-inner flex-1 min-w-[150px]">
                <input 
                  type="month" 
                  className="bg-transparent border-none text-slate-700 text-sm font-bold focus:ring-0 outline-none w-full pl-4"
                  value={postSalesMonthFilter}
                  onChange={(e) => {
                    setPostSalesMonthFilter(e.target.value);
                    if (e.target.value) setPostSalesDateFilter(''); // Clear date if month is picked
                  }}
                />
                <button 
                  onClick={() => {
                    setPostSalesMonthFilter('');
                    setPostSalesDateFilter('');
                    setPostSalesEmployeeFilter('');
                  }}
                  className="text-slate-500 hover:text-slate-800 px-4 py-2 text-[10px] font-black uppercase tracking-widest border-l border-slate-200 transition-colors ml-2 whitespace-nowrap"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>

          {/* Dashboard Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-100 flex items-center gap-6 relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 w-32 h-32 bg-emerald-50 rounded-full blur-3xl group-hover:bg-emerald-100 transition-all duration-500"></div>
              <div className="w-16 h-16 bg-emerald-50 text-emerald-500 border border-emerald-100 rounded-2xl flex items-center justify-center relative z-10">
                <Shield size={32} />
              </div>
              <div className="relative z-10">
                <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-1">Total Cleared Revenue</p>
                <h3 className="text-3xl font-black text-slate-800">₹{totalRevenueCollected.toLocaleString()}</h3>
              </div>
            </div>
            
            <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-100 flex items-center gap-6 relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 w-32 h-32 bg-amber-50 rounded-full blur-3xl group-hover:bg-amber-100 transition-all duration-500"></div>
              <div className="w-16 h-16 bg-amber-50 text-amber-500 border border-amber-100 rounded-2xl flex items-center justify-center relative z-10">
                <Wallet size={32} />
              </div>
              <div className="relative z-10">
                <p className="text-xs font-bold text-amber-600 uppercase tracking-widest mb-1">Total Pending Revenue</p>
                <h3 className="text-3xl font-black text-slate-800">₹{totalRevenuePending.toLocaleString()}</h3>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-100 flex items-center gap-6 relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 w-32 h-32 bg-blue-50 rounded-full blur-3xl group-hover:bg-blue-100 transition-all duration-500"></div>
              <div className="w-16 h-16 bg-blue-50 text-blue-500 border border-blue-100 rounded-2xl flex items-center justify-center relative z-10">
                <FileText size={32} />
              </div>
              <div className="relative z-10">
                <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-1">Payments Registered</p>
                <h3 className="text-3xl font-black text-slate-800">{totalPaymentsRegistered}</h3>
              </div>
            </div>
          </div>

          {/* Pending Clearances Box */}
          <div className="bg-white rounded-[32px] shadow-xl border border-slate-100 p-8 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 to-orange-500"></div>
            
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="font-black text-2xl text-slate-800 flex items-center gap-3">
                  <div className="p-3 bg-amber-50 rounded-2xl text-amber-500 border border-amber-100 shadow-sm">
                    <Wallet size={24} />
                  </div>
                  Pending Clearances
                </h3>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-2">Manage incomplete transactions</p>
              </div>
            </div>
            
            {pendingClearances.length === 0 ? (
              <div className="bg-slate-50/50 rounded-[2rem] p-12 text-center border-2 border-dashed border-slate-200 relative z-10">
                <div className="w-16 h-16 bg-emerald-50 text-emerald-500 border border-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="text-lg font-black text-slate-700 mb-1">No pending clearances!</h3>
                <p className="text-slate-500 font-medium text-sm">All approved transactions have been fully paid.</p>
              </div>
            ) : (
              <div className="overflow-x-auto relative z-10">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Dates</th>
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Employee</th>
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Student & Course Info</th>
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Financials</th>
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {pendingClearances.map(sub => (
                      <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors group">
                        <td className="px-6 py-5">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-black text-slate-400 uppercase">Payment:</span>
                              <span className="text-sm font-bold text-slate-700">{sub.paymentDate || format(new Date(sub.date), 'dd MMM yyyy')}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-black text-slate-400 uppercase">Uploaded:</span>
                              <span className="text-xs font-semibold text-slate-500">{format(new Date(sub.createdAt), 'dd MMM yyyy, HH:mm')}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-black text-xs border border-blue-100 shadow-inner">
                              {sub.employeeName.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-sm font-black text-slate-800">{sub.employeeName}</span>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <p className="text-sm font-black text-slate-800">{sub.studentName}</p>
                          <p className="text-xs font-semibold text-slate-500 mt-1">{sub.domain} • {sub.collegeName}</p>
                          <p className="text-xs font-semibold text-slate-500 mt-1">📞 {sub.phoneNumber}</p>
                          <div className="flex items-center gap-2 mt-2">
                            {sub.courseType && <span className="text-[9px] bg-purple-50 text-purple-600 border border-purple-100 px-2 py-0.5 rounded font-black uppercase tracking-wider">{sub.courseType} • {sub.courseDuration} Mon</span>}
                            {sub.fileUrl && <a href={sub.fileUrl} target="_blank" rel="noreferrer" className="text-[9px] bg-blue-50 text-blue-600 border border-blue-100 px-2 py-0.5 rounded font-black uppercase tracking-wider hover:bg-blue-100 flex items-center gap-1 transition-colors"><LinkIcon size={10}/> Receipt</a>}
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[10px] font-black bg-emerald-50 text-emerald-600 border border-emerald-100 px-2.5 py-1 rounded-md w-max uppercase tracking-wider flex items-center justify-between min-w-[120px]">
                              <span className="opacity-70">Paid:</span> <span className="text-xs">₹{sub.amountPaid?.toLocaleString()}</span>
                            </span>
                            <span className="text-[10px] font-black bg-slate-50 text-slate-600 border border-slate-200 px-2.5 py-1 rounded-md w-max uppercase tracking-wider flex items-center justify-between min-w-[120px]">
                              <span className="opacity-70">Total:</span> <span className="text-xs">₹{sub.totalAmount?.toLocaleString()}</span>
                            </span>
                            <span className="text-[10px] font-black bg-amber-50 text-amber-600 border border-amber-100 px-2.5 py-1 rounded-md w-max uppercase tracking-wider flex items-center justify-between min-w-[120px]">
                              <span className="opacity-70">Deficit:</span> <span className="text-xs">₹{sub.remainingAmount?.toLocaleString()}</span>
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-5 text-right space-y-2">
                          <button 
                            onClick={() => setSelectedClearance(sub)}
                            className="w-full px-4 py-2 bg-blue-50 text-blue-600 hover:bg-blue-500 hover:text-white border border-blue-100 rounded-xl transition-all inline-flex justify-center items-center gap-2 font-black text-[10px] uppercase tracking-widest shadow-sm hover:shadow-blue-500/30 hover:-translate-y-0.5"
                          >
                            <Wallet size={14} /> Update
                          </button>
                          <button 
                            onClick={() => handleDeleteSubmission(sub.id, true)}
                            className="w-full px-4 py-2 bg-rose-50 text-rose-600 hover:bg-rose-500 hover:text-white border border-rose-100 rounded-xl transition-all inline-flex justify-center items-center gap-2 font-black text-[10px] uppercase tracking-widest shadow-sm hover:shadow-rose-500/30 hover:-translate-y-0.5"
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Completed Clearances Box */}
          <div className="bg-white rounded-[32px] shadow-xl border border-slate-100 p-8 relative overflow-hidden mt-8">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-teal-500"></div>
            
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="font-black text-2xl text-slate-800 flex items-center gap-3">
                  <div className="p-3 bg-emerald-50 rounded-2xl text-emerald-500 border border-emerald-100 shadow-sm">
                    <Shield size={24} />
                  </div>
                  Completed Clearances
                </h3>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-2">Fully paid and resolved transactions</p>
              </div>
            </div>
            
            {completedClearances.length === 0 ? (
              <div className="bg-slate-50/50 rounded-[2rem] p-12 text-center border-2 border-dashed border-slate-200 relative z-10">
                <div className="w-16 h-16 bg-slate-100 text-slate-400 border border-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Shield size={32} />
                </div>
                <h3 className="text-lg font-black text-slate-700 mb-1">No completed clearances yet.</h3>
                <p className="text-slate-500 font-medium text-sm">Clear pending payments to see them here.</p>
              </div>
            ) : (
              <div className="overflow-x-auto relative z-10">
                <table className="w-full text-left border-collapse opacity-90 hover:opacity-100 transition-opacity">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Dates</th>
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Employee</th>
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Student & Course Info</th>
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Final Financials</th>
                      <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {completedClearances.map(sub => (
                      <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors group">
                        <td className="px-6 py-5">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-black text-slate-400 uppercase">Payment:</span>
                              <span className="text-sm font-bold text-slate-700">{sub.paymentDate || format(new Date(sub.date), 'dd MMM yyyy')}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-black text-slate-400 uppercase">Uploaded:</span>
                              <span className="text-xs font-semibold text-slate-500">{format(new Date(sub.createdAt), 'dd MMM yyyy, HH:mm')}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center font-black text-xs border border-slate-200 shadow-inner">
                              {sub.employeeName.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-sm font-black text-slate-700">{sub.employeeName}</span>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <p className="text-sm font-black text-slate-700">{sub.studentName}</p>
                          <p className="text-xs font-semibold text-slate-500 mt-1">{sub.domain} • {sub.collegeName}</p>
                          <p className="text-xs font-semibold text-slate-500 mt-1">📞 {sub.phoneNumber}</p>
                          <div className="flex items-center gap-2 mt-2">
                            {sub.courseType && <span className="text-[9px] bg-slate-100 text-slate-500 border border-slate-200 px-2 py-0.5 rounded font-black uppercase tracking-wider">{sub.courseType} • {sub.courseDuration} Mon</span>}
                            {sub.fileUrl && <a href={sub.fileUrl} target="_blank" rel="noreferrer" className="text-[9px] bg-blue-50 text-blue-600 border border-blue-100 px-2 py-0.5 rounded font-black uppercase tracking-wider hover:bg-blue-100 flex items-center gap-1 transition-colors"><LinkIcon size={10}/> Receipt</a>}
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-black bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-lg w-max border border-emerald-100 uppercase tracking-wider shadow-sm">
                              Fully Paid: ₹{sub.totalAmount?.toLocaleString()}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-5 text-right">
                          <button 
                            onClick={() => handleDeleteSubmission(sub.id, true)}
                            className="px-4 py-2 bg-rose-50 text-rose-600 hover:bg-rose-500 hover:text-white border border-rose-100 rounded-xl transition-all inline-flex justify-center items-center gap-2 font-black text-[10px] uppercase tracking-widest shadow-sm hover:shadow-rose-500/30 hover:-translate-y-0.5"
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Update Payment Modal */}
          {selectedClearance && (
            <div className="fixed inset-0 bg-slate-50/90 flex items-center justify-center z-[100] p-4">
              <div className="bg-white rounded-[32px] w-full max-w-md p-8 shadow-2xl relative animate-in zoom-in-95 duration-300">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="font-black text-2xl text-slate-800">Payment Update</h3>
                  <button 
                    onClick={() => { setSelectedClearance(null); setPaymentAmount(''); setPaymentDate(''); setIsDefaulting(false); setWarningText(''); }}
                    className="text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    <X size={24} />
                  </button>
                </div>
                
                <form onSubmit={isDefaulting ? handleDefaultPayment : handleUpdatePayment} className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <p className="text-sm font-bold text-slate-700 mb-2">Student: {selectedClearance.studentName}</p>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-emerald-600">Total Paid: ₹{selectedClearance.amountPaid?.toLocaleString()}</span>
                      <span className="text-slate-400">Date: {format(new Date(selectedClearance.lastPaymentDate || selectedClearance.updatedAt || selectedClearance.date), 'dd MMM')}</span>
                    </div>
                    <p className="text-sm font-black text-rose-600 mt-2">Remaining Balance: ₹{selectedClearance.remainingAmount?.toLocaleString()}</p>
                  </div>

                  <div className="flex items-center gap-2 mb-4">
                    <input 
                      type="checkbox" 
                      id="defaultToggle" 
                      checked={isDefaulting}
                      onChange={(e) => setIsDefaulting(e.target.checked)}
                      className="w-4 h-4 text-rose-600 bg-slate-100 border-slate-300 rounded focus:ring-rose-500 cursor-pointer"
                    />
                    <label htmlFor="defaultToggle" className="text-sm font-bold text-slate-700 cursor-pointer">
                      Application Withdrawn / Default Payment
                    </label>
                  </div>

                  {!isDefaulting ? (
                    <div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-bold text-slate-700 mb-2">Payment Amount (₹)</label>
                          <input
                            type="number"
                            required
                            min="1"
                            max={selectedClearance.remainingAmount}
                            value={paymentAmount}
                            onChange={(e) => setPaymentAmount(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent block p-4 font-medium transition-all"
                            placeholder="Enter amount"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-bold text-slate-700 mb-2">Date Received</label>
                          <input
                            type="date"
                            required
                            value={paymentDate}
                            onChange={(e) => setPaymentDate(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent block p-4 font-medium transition-all"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm px-5 py-4 transition-all shadow-lg shadow-blue-500/30"
                      >
                        Confirm Payment
                      </button>
                    </div>
                  ) : (
                    <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                      <label className="block text-sm font-bold text-slate-700 mb-2 text-rose-600">Description / Warning Message</label>
                      <textarea
                        required
                        rows="3"
                        value={warningText}
                        onChange={(e) => setWarningText(e.target.value)}
                        className="w-full bg-rose-50 border border-rose-200 text-rose-900 placeholder-rose-400 text-sm rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent block p-4 font-medium transition-all"
                        placeholder="State the reason for default or withdrawal..."
                      />
                      <button
                        type="submit"
                        className="w-full mt-4 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-sm px-5 py-4 transition-all shadow-lg shadow-rose-500/30 flex items-center justify-center gap-2"
                      >
                        <AlertTriangle size={18} /> Submit Default Notice
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </div>
          )}
        </div>        );
      })()}
    </div>
  );
}