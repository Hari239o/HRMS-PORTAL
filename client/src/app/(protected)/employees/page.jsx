"use client";

import { useState, useEffect, useRef } from 'react';
import api from '@/utils/api';
import toast from 'react-hot-toast';
import {
  Plus,
  Edit,
  Trash2,
  Mail,
  Briefcase,
  User,
  ShieldCheck,
  Folder,
  CheckCircle,
  XCircle,
  File,
  AlertTriangle,
  Bell,
  Key,
  Activity,
  Users,
  Building2,
  Smartphone,
  Upload,
  Camera,
  X,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { hasAdminAccess } from '@/utils/rbac';

const DEPARTMENTS = [
  'Corporate Growth Associate (BDE)',
  'B2B',
  'Post Sales (Operations)',
  'HR',
  'Digital Marketing',
  'IT Team',
];

const computeNextEmpId = (employeesList = []) => {
  let maxNum = 0;
  let prefix = 'GN';
  let padLen = 3;

  employeesList.forEach((e) => {
    const raw = String(e?.empId || '').trim();
    const match = raw.match(/^([A-Za-z-]+?)(\d+)$/);
    if (match) {
      const num = parseInt(match[2], 10);
      if (!Number.isNaN(num) && num >= maxNum) {
        maxNum = num;
        prefix = match[1];
        padLen = Math.max(3, match[2].length);
      }
    }
  });

  const nextNum = maxNum > 0 ? maxNum + 1 : employeesList.length + 1;
  return `${prefix}${String(nextNum).padStart(padLen, '0')}`;
};

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'employee',
  department: DEPARTMENTS[0],
  avatar: '',
  assets: '',
  weekOff: 'Sunday',
  manager: '',
  hrManager: '',
  teamLeader: '',
  empId: '',
  designation: '',
  bankName: '',
  accountNumber: '',
};

const Employees = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [clearances, setClearances] = useState([]);
  const [attendanceToday, setAttendanceToday] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDocsModal, setShowDocsModal] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const avatarInputRef = useRef(null);

  const getAvailableRoles = () => {
    const roles = [
      { value: 'employee', label: 'Standard Employee', rank: 1 },
      { value: 'intern', label: 'Intern / Trainee', rank: 1 },
      { value: 'post_sales', label: 'Post Sales (Operations)', rank: 2 },
      { value: 'team_leader', label: 'Team Leader', rank: 5 },
      { value: 'hr', label: 'HR Professional', rank: 8 },
      { value: 'manager', label: 'Manager', rank: 8 },
      { value: 'admin', label: 'System Admin', rank: 10 },
    ];

    if (!user) return roles;
    if (user.role === 'admin') return roles;

    const userRoleObj = roles.find((r) => r.value === user.role);
    const userRank = userRoleObj ? userRoleObj.rank : 0;
    return roles.filter((r) => r.rank < userRank);
  };

  useEffect(() => {
    fetchData();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('onboard') === 'true') {
        setEditingId(null);
        setFormData({ ...EMPTY_FORM, empId: computeNextEmpId([]) });
        setAvatarPreview('');
        setShowModal(true);
      }
    }
    const interval = setInterval(fetchAttendanceData, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (showModal && !editingId && employees.length > 0 && !formData.empId) {
      setFormData((prev) => ({
        ...prev,
        empId: computeNextEmpId(employees),
      }));
    }
  }, [showModal, editingId, employees]);

  const fetchData = async () => {
    const promises = [fetchEmployees(), fetchAttendanceData()];
    if (user?.role === 'post_sales' || user?.role === 'post sales') {
      promises.push(
        api
          .get('/api/tasks/submit/clearances')
          .then((res) => setClearances(res.data))
          .catch((err) => console.error(err))
      );
    }
    await Promise.all(promises);
    setLoading(false);
  };

  const fetchAttendanceData = async () => {
    try {
      const res = await api.get('/api/attendance');
      const todayDate = new Date().toLocaleDateString('en-CA');
      const todayRecords = res.data.filter((a) => a.date === todayDate);
      setAttendanceToday(todayRecords);
    } catch (err) {
      console.error('Failed to fetch attendance for real-time status');
    }
  };

  const fetchEmployees = async () => {
    try {
      const endpoint = hasAdminAccess(user) ? '/api/employees' : '/api/employees/directory';
      const res = await api.get(endpoint);
      setEmployees(res.data);
    } catch (err) {
      console.error('Failed to fetch employees');
      toast.error('Failed to load workforce. Check database connection.');
    }
  };

  const resetForm = (empList = employees) => {
    setFormData({
      ...EMPTY_FORM,
      empId: computeNextEmpId(empList),
    });
    setAvatarPreview('');
    setEditingId(null);
  };

  const handleOpenOnboard = () => {
    resetForm(employees);
    setShowModal(true);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a JPEG, PNG, or WEBP image.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const payload = new FormData();
      payload.append('file', file);
      const res = await api.post('/api/employees/upload-avatar', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFormData((prev) => ({
        ...prev,
        avatar: res.data.storagePath || '',
      }));
      setAvatarPreview(res.data.previewUrl || URL.createObjectURL(file));
      toast.success('Photo uploaded');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to upload photo');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingId) {
        await api.put(`/api/employees/${editingId}`, formData);
        toast.success('Employee updated');
      } else {
        await api.post('/api/employees', formData);
        toast.success('Employee onboarded');
      }
      setShowModal(false);
      resetForm();
      await fetchEmployees();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (emp) => {
    setEditingId(emp.id);
    setFormData({
      name: emp.name || '',
      email: emp.email || '',
      password: '',
      role: emp.role || 'employee',
      department: emp.department || DEPARTMENTS[0],
      avatar: emp.avatarPath || emp.avatar || '',
      assets: emp.assets || '',
      weekOff: emp.weekOff || 'Sunday',
      manager: emp.manager || '',
      hrManager: emp.hrManager || '',
      teamLeader: emp.teamLeader || '',
      empId: emp.empId || '',
      designation: emp.designation || '',
      bankName: emp.bankName || '',
      accountNumber: emp.accountNumber || '',
    });
    setAvatarPreview(emp.avatar || '');
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Remove this employee permanently?')) {
      try {
        await api.delete(`/api/employees/${id}`);
        fetchEmployees();
        toast.success('Employee deleted');
      } catch (err) {
        toast.error('Failed to delete');
      }
    }
  };

  const handleResetDevice = async (id) => {
    if (window.confirm('Reset device lock? This will allow the employee to log in from a new device.')) {
      try {
        await api.patch(`/api/employees/${id}/reset-device`);
        toast.success('Device lock reset successfully');
      } catch (err) {
        toast.error('Failed to reset device lock');
      }
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-orange-100 border-t-[#ff5a1f] rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold tracking-widest uppercase text-xs">Loading Directory...</p>
      </div>
    );
  }

  const sendNotice = async (id) => {
    try {
      await api.post(`/api/employees/${id}/send-notice`);
      toast.success('Notice Period Reminder Sent');
    } catch (err) {
      toast.error('Failed to send notice');
    }
  };

  const sendWarning = async (id) => {
    try {
      await api.post(`/api/employees/${id}/send-warning`);
      toast.success('Official Warning Sent');
    } catch (err) {
      toast.error('Failed to send warning');
    }
  };

  const handleResetPassword = async (id) => {
    const newPassword = window.prompt('Enter new password for this employee:');
    if (!newPassword) return;
    try {
      await api.put(`/api/employees/${id}/reset-password`, { newPassword });
      toast.success('Password reset successfully');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to reset password');
    }
  };

  const handleShowDocs = async (emp) => {
    try {
      setShowDocsModal({ ...emp, loadingDocs: true });
      const res = await api.get(`/api/employees/${emp.id}/documents`);
      setShowDocsModal({ ...emp, documents: res.data, loadingDocs: false });
    } catch (err) {
      toast.error('Failed to load documents');
      setShowDocsModal(null);
    }
  };

  const getEmployeeStatus = (empId) => {
    const record = attendanceToday.find((a) => a.employeeId === empId);
    if (!record) return { status: 'Offline', color: 'bg-slate-300' };
    if (record.checkIn && !record.checkOut) {
      return { status: 'Working Now', color: 'bg-emerald-500', isOnline: true };
    }
    if (record.checkOut) return { status: 'Checked Out', color: 'bg-amber-500' };
    return { status: 'Offline', color: 'bg-slate-300' };
  };

  const activeEmployeesCount = employees.filter((emp) => getEmployeeStatus(emp.id).isOnline).length;
  const uniqueDepartments = new Set(employees.map((emp) => emp.department)).size;

  return (
    <div className="space-y-6 pb-24">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#ff5a1f]">
            Geonixa Workforce
          </p>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
            Workforce Management
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 font-medium">
            {hasAdminAccess(user)
              ? 'Staff directory, live attendance status & instant onboarding'
              : 'View team directory'}
          </p>
        </div>
        {hasAdminAccess(user) && (
          <button
            onClick={handleOpenOnboard}
            className="w-full sm:w-auto px-5 py-3 bg-[#ff5a1f] hover:bg-[#e54d15] text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-95"
          >
            <Plus size={18} /> Onboard Employee
          </button>
        )}
      </div>

      {/* KPI Row */}
      {hasAdminAccess(user) && (
        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
            <div className="w-9 h-9 sm:w-11 sm:h-11 bg-orange-50 rounded-xl flex items-center justify-center text-[#ff5a1f] shrink-0">
              <Users size={20} />
            </div>
            <div>
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                Staff
              </p>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">{employees.length}</h3>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
            <div className="w-9 h-9 sm:w-11 sm:h-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 shrink-0">
              <Activity size={20} />
            </div>
            <div>
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                Active Now
              </p>
              <div className="flex items-center gap-1.5">
                <h3 className="text-xl sm:text-2xl font-black text-slate-900">{activeEmployeesCount}</h3>
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
            <div className="w-9 h-9 sm:w-11 sm:h-11 bg-slate-100 rounded-xl flex items-center justify-center text-slate-800 shrink-0">
              <Building2 size={20} />
            </div>
            <div>
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                Depts
              </p>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">{uniqueDepartments}</h3>
            </div>
          </div>
        </div>
      )}

      {/* Post Sales Revenue Panel (Solid Geonixa Theme, No Gradients) */}
      {(user?.role === 'post_sales' || user?.role === 'post sales') && (
        <div className="bg-slate-900 rounded-2xl p-5 sm:p-7 shadow-lg border border-slate-800">
          <div className="flex items-center gap-3.5 mb-5 pb-4 border-b border-slate-800">
            <div className="w-11 h-11 rounded-xl bg-[#ff5a1f] text-white flex items-center justify-center shrink-0">
              <Users size={22} />
            </div>
            <div>
              <h4 className="text-lg font-black text-white">Performance Analytics</h4>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                Revenue Tracking Matrix
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 max-h-[450px] overflow-y-auto">
            {Object.entries(
              clearances.reduce((acc, sub) => {
                const name = sub.employeeName || 'Unknown';
                if (!acc[name]) acc[name] = { total: 0, received: 0, pending: 0 };
                acc[name].total += sub.totalAmount || 0;
                acc[name].received += sub.amountPaid || 0;
                acc[name].pending += sub.remainingAmount || 0;
                return acc;
              }, {})
            ).map(([emp, stats]) => {
              const percentage =
                stats.total > 0 ? Math.round((stats.received / stats.total) * 100) : 0;
              return (
                <div
                  key={emp}
                  className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-[180px]">
                    <div className="w-10 h-10 rounded-xl bg-[#ff5a1f] text-white font-black flex items-center justify-center text-sm shrink-0">
                      {emp.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h5 className="text-sm font-bold text-white">{emp}</h5>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Executive
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 w-full max-w-xl">
                    <div className="flex justify-between items-end mb-1.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Target Achievement
                      </span>
                      <span className="text-xs font-black text-emerald-400">{percentage}%</span>
                    </div>
                    <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-emerald-500 h-2 rounded-full transition-all duration-700"
                        style={{ width: `${Math.min(percentage, 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between lg:justify-end gap-5 text-xs">
                    <div>
                      <span className="block text-[10px] text-slate-400 uppercase">Target</span>
                      <span className="font-bold text-white">₹{stats.total.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-emerald-400 uppercase">Achieved</span>
                      <span className="font-bold text-emerald-400">
                        ₹{stats.received.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-amber-400 uppercase">Deficit</span>
                      <span className="font-bold text-amber-400">
                        ₹{stats.pending.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Employee Cards Grid */}
      {hasAdminAccess(user) && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {employees.map((emp) => {
            const statusObj = getEmployeeStatus(emp.id);
            return (
              <div
                key={emp.id}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 hover:border-[#ff5a1f]/50 transition-all shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="inline-flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200">
                      <span
                        className={`w-2 h-2 rounded-full ${statusObj.color} ${
                          statusObj.isOnline ? 'animate-pulse' : ''
                        }`}
                      ></span>
                      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                        {statusObj.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => sendNotice(emp.id)}
                        className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition"
                        title="Send HR Notice"
                      >
                        <Bell size={15} />
                      </button>
                      <button
                        onClick={() => sendWarning(emp.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Send Warning"
                      >
                        <AlertTriangle size={15} />
                      </button>
                      <button
                        onClick={() => handleResetDevice(emp.id)}
                        className="p-1.5 text-slate-500 hover:text-[#ff5a1f] hover:bg-orange-50 rounded-lg transition"
                        title="Reset Device Lock"
                      >
                        <Smartphone size={15} />
                      </button>
                      <button
                        onClick={() => handleResetPassword(emp.id)}
                        className="p-1.5 text-slate-500 hover:text-[#ff5a1f] hover:bg-orange-50 rounded-lg transition"
                        title="Reset Password"
                      >
                        <Key size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div className="relative shrink-0">
                      {emp.avatar ? (
                        <img
                          src={emp.avatar}
                          alt={emp.name}
                          className="w-14 h-14 rounded-2xl object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="w-14 h-14 bg-slate-900 text-white rounded-2xl flex items-center justify-center font-black text-xl">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      {statusObj.isOnline && (
                        <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full"></div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-base font-black text-slate-900 truncate flex items-center gap-1.5">
                        {emp.name}
                        {emp.starPerformer && emp.starPerformer !== 'none' && (
                          <span title={`Golden ${emp.starPerformer} Badge`}>🏆</span>
                        )}
                      </h3>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        <span className="text-[10px] font-bold text-[#ff5a1f] bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">
                          {emp.department}
                        </span>
                        {emp.empId && (
                          <span className="text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md uppercase">
                            {emp.empId}
                          </span>
                        )}
                        <span className="text-[10px] font-semibold text-slate-600 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md uppercase">
                          {emp.role.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
                    <a
                      href={`mailto:${emp.email}`}
                      className="flex items-center gap-2 hover:text-[#ff5a1f] transition truncate"
                    >
                      <Mail size={14} className="text-slate-400 shrink-0" />
                      <span className="truncate font-medium">{emp.email}</span>
                    </a>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <Briefcase size={14} className="text-slate-400" />
                        Off: <strong className="text-slate-800">{emp.weekOff || 'Sunday'}</strong>
                      </span>
                      {emp.designation && (
                        <span className="text-[11px] font-semibold text-slate-600 truncate">
                          {emp.designation}
                        </span>
                      )}
                    </div>
                    {emp.assets && (
                      <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 text-xs">
                        <ShieldCheck size={14} className="text-[#ff5a1f] shrink-0" />
                        <span className="truncate">
                          Assets: <strong className="text-slate-800">{emp.assets}</strong>
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => handleShowDocs(emp)}
                    className="flex-1 py-2 px-3 bg-slate-50 hover:bg-orange-50 text-slate-700 hover:text-[#ff5a1f] rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border border-slate-200"
                  >
                    <Folder size={14} /> KYC Docs
                  </button>
                  <button
                    onClick={() => handleEdit(emp)}
                    className="p-2 bg-slate-50 hover:bg-orange-50 text-slate-600 hover:text-[#ff5a1f] rounded-xl transition border border-slate-200"
                    title="Edit Profile"
                  >
                    <Edit size={15} />
                  </button>
                  <button
                    onClick={() => handleDelete(emp.id)}
                    className="p-2 bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-xl transition border border-slate-200"
                    title="Delete Employee"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile-First Solid-Theme Onboarding & Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col rounded-t-[24px] sm:rounded-[24px] shadow-2xl overflow-hidden border border-slate-200">
            {/* Solid Dark Header */}
            <div className="bg-slate-900 px-4 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-[#ff5a1f] rounded-xl flex items-center justify-center text-white shrink-0">
                  <User size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-black text-white truncate">
                    {editingId ? 'Update Employee Profile' : 'Onboard New Employee'}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                    {editingId
                      ? 'Modify role, department, photo & reporting structure'
                      : 'Simple 1-step staff registration with auto Employee ID'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-300 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-xl transition shrink-0"
                aria-label="Close onboarding modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Body */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 bg-slate-50/70">
                {/* 1. Profile Photo & Account */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#ff5a1f]">
                      1. Photo & Personal Details
                    </h4>
                  </div>

                  {/* Photo Upload Control */}
                  <div className="flex items-center gap-3.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <div className="relative w-16 h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center overflow-hidden shrink-0 border-2 border-white shadow-sm">
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="Employee Photo"
                          className="w-full h-full object-cover"
                        />
                      ) : formData.name ? (
                        <span className="text-xl font-black">
                          {formData.name.charAt(0).toUpperCase()}
                        </span>
                      ) : (
                        <Camera size={22} className="text-slate-300" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900">Employee Photo</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Upload JPG, PNG, or WEBP profile picture
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleAvatarUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={() => avatarInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#ff5a1f] hover:bg-[#e54d15] text-white transition disabled:opacity-60"
                        >
                          <Upload size={13} />
                          {uploadingAvatar
                            ? 'Uploading...'
                            : avatarPreview
                              ? 'Change Photo'
                              : 'Upload Photo'}
                        </button>
                        {avatarPreview && (
                          <button
                            type="button"
                            onClick={() => {
                              setAvatarPreview('');
                              setFormData((prev) => ({ ...prev, avatar: '' }));
                            }}
                            className="text-xs font-semibold text-rose-600 hover:underline px-1.5 py-1"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#ff5a1f] font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Corporate Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="name@geonixa.com"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#ff5a1f] font-medium"
                      />
                    </div>

                    {!editingId && (
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                          Initial Password *
                        </label>
                        <input
                          type="password"
                          required
                          value={formData.password}
                          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                          placeholder="Create temporary login password"
                          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#ff5a1f] font-medium"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Role, Auto Employee ID & Department */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#ff5a1f]">
                      2. ID, Department & Schedule
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                          Employee ID
                        </label>
                        {!editingId && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#ff5a1f] bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-full">
                            <Sparkles size={10} /> Auto
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={formData.empId}
                        onChange={(e) => setFormData({ ...formData, empId: e.target.value })}
                        placeholder="GN001"
                        className="w-full px-3.5 py-2.5 bg-orange-50/30 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Designation
                      </label>
                      <input
                        type="text"
                        value={formData.designation}
                        onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                        placeholder="e.g. Growth Associate"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#ff5a1f] font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Department
                      </label>
                      <select
                        value={formData.department}
                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                      >
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                        {editingId &&
                          formData.department &&
                          !DEPARTMENTS.includes(formData.department) && (
                            <option value={formData.department}>{formData.department}</option>
                          )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        System Role
                      </label>
                      <select
                        value={formData.role}
                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                      >
                        {getAvailableRoles().map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Weekly Off Day
                      </label>
                      <select
                        value={formData.weekOff}
                        onChange={(e) => setFormData({ ...formData, weekOff: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                      >
                        <option value="Sunday">Sunday</option>
                        <option value="Saturday">Saturday</option>
                        <option value="Monday">Monday</option>
                        <option value="Tuesday">Tuesday</option>
                        <option value="Wednesday">Wednesday</option>
                        <option value="Thursday">Thursday</option>
                        <option value="Friday">Friday</option>
                        <option value="Custom">Custom / Rotating</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 3. Bank & Assets (PAN & UAN Removed) */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5">
                  <div className="border-b border-slate-100 pb-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#ff5a1f]">
                      3. Banking & Issued Assets
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        value={formData.bankName}
                        onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                        placeholder="e.g. HDFC Bank"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#ff5a1f] font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Account Number
                      </label>
                      <input
                        type="text"
                        value={formData.accountNumber}
                        onChange={(e) =>
                          setFormData({ ...formData, accountNumber: e.target.value })
                        }
                        placeholder="Bank account number"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#ff5a1f] font-medium"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Issued Corporate Assets
                      </label>
                      <input
                        type="text"
                        value={formData.assets}
                        onChange={(e) => setFormData({ ...formData, assets: e.target.value })}
                        placeholder="e.g. Laptop, ID Card, SIM"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#ff5a1f] font-medium"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Reporting Hierarchy */}
                {['employee', 'intern', 'post_sales', 'team_leader', 'manager'].includes(
                  formData.role
                ) && (
                  <div className="bg-orange-50/50 rounded-2xl border border-orange-200/80 p-4 space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#ff5a1f]">
                      4. Reporting Hierarchy
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {['employee', 'intern', 'post_sales', 'team_leader'].includes(
                        formData.role
                      ) && (
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                            Direct Manager
                          </label>
                          <select
                            value={formData.manager}
                            onChange={(e) => setFormData({ ...formData, manager: e.target.value })}
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                          >
                            <option value="">-- None --</option>
                            {employees.map((e) => (
                              <option key={e.id} value={e.id}>
                                {e.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                          HR Representative
                        </label>
                        <select
                          value={formData.hrManager}
                          onChange={(e) => setFormData({ ...formData, hrManager: e.target.value })}
                          className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                        >
                          <option value="">-- None --</option>
                          {employees.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {['employee', 'intern', 'post_sales'].includes(formData.role) && (
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                            Team Leader
                          </label>
                          <select
                            value={formData.teamLeader}
                            onChange={(e) =>
                              setFormData({ ...formData, teamLeader: e.target.value })
                            }
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#ff5a1f]"
                          >
                            <option value="">-- None --</option>
                            {employees.map((e) => (
                              <option key={e.id} value={e.id}>
                                {e.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Bottom Action Bar */}
              <div className="bg-white border-t border-slate-200 px-4 py-3.5 pb-6 sm:pb-4 flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingAvatar}
                  className="flex-[2] py-3 px-4 bg-[#ff5a1f] hover:bg-[#e54d15] text-white text-sm font-bold rounded-xl shadow-sm transition disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : editingId
                      ? 'Save Changes'
                      : 'Complete Onboarding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Documents Modal */}
      {showDocsModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-2xl rounded-t-[24px] sm:rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex justify-between items-center bg-slate-900 text-white">
              <h3 className="text-base sm:text-lg font-black flex items-center gap-2">
                <Folder size={20} className="text-[#ff5a1f]" />
                {showDocsModal.name}&apos;s Documents
              </h3>
              <button
                onClick={() => setShowDocsModal(null)}
                className="text-slate-300 hover:text-white bg-white/10 p-2 rounded-xl transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 sm:p-6 bg-slate-50 min-h-[200px] pb-8 sm:pb-6">
              {showDocsModal.loadingDocs ? (
                <div className="flex flex-col items-center justify-center py-8 space-y-3">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-200 border-t-[#ff5a1f]"></div>
                  <p className="text-xs font-bold text-slate-500">Loading documents...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: 'tenth', title: '10th Certificate' },
                    { id: 'inter', title: 'Intermediate Certificate' },
                    { id: 'btech', title: 'B.Tech Certificate' },
                    { id: 'offerLetter', title: 'Offer Letter' },
                    { id: 'photo', title: 'Passport Photo' },
                    { id: 'signaturedOffer', title: 'Signatured Offer Letter' },
                  ].map((doc) => {
                    const url = showDocsModal.documents?.[doc.id];
                    return (
                      <div
                        key={doc.id}
                        className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 shadow-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {url ? (
                            <CheckCircle size={18} className="text-emerald-500 shrink-0" />
                          ) : (
                            <XCircle size={18} className="text-rose-400 shrink-0" />
                          )}
                          <span className="font-bold text-xs text-slate-800 truncate">
                            {doc.title}
                          </span>
                        </div>
                        {url ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold bg-orange-50 text-[#ff5a1f] px-2.5 py-1.5 rounded-lg hover:bg-orange-100 shrink-0"
                          >
                            <File size={13} /> View
                          </a>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 px-2 py-1 rounded-md shrink-0">
                            Missing
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Employees;
