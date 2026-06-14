"use client";
import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { ArrowRight, Zap, UserPlus, Lock, BarChart3, Eye, X, User, CheckCircle2, Split, Send, AlertTriangle, Users, Trash2, Save, Edit2, Briefcase, Plus } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

const SHIFTS = ['morning', 'evening', 'night'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DEFAULT_MAX_WEEKLY_SHIFTS = 7;

type RoleRecord = {
    id: number;
    name: string;
};

type UserRecord = {
    id: number;
    name: string;
    tz: string;
    role: string;
};

type ScheduleSlot = {
    id: number;
    date: string;
    shift: string;
    role: string;
    assigned_user: string | null;
    assigned_user_id: number | null;
    secondary_user: string | null;
    secondary_user_id: number | null;
};

type AvailabilityMatrixRow = UserRecord & {
    unavailable_slots: string[];
};

// Dynamic styling for roles
const ROLE_PALETTE = [
    { bg: 'bg-blue-100', text: 'text-blue-900', border: 'border-blue-200', iconBg: 'bg-blue-200', ring: 'ring-blue-300' },
    { bg: 'bg-purple-100', text: 'text-purple-900', border: 'border-purple-200', iconBg: 'bg-purple-200', ring: 'ring-purple-300' },
    { bg: 'bg-pink-100', text: 'text-pink-900', border: 'border-pink-200', iconBg: 'bg-pink-200', ring: 'ring-pink-300' },
    { bg: 'bg-emerald-100', text: 'text-emerald-900', border: 'border-emerald-200', iconBg: 'bg-emerald-200', ring: 'ring-emerald-300' },
    { bg: 'bg-amber-100', text: 'text-amber-900', border: 'border-amber-200', iconBg: 'bg-amber-200', ring: 'ring-amber-300' }
];

type RoleStyle = (typeof ROLE_PALETTE)[number];

export default function ManagerPage() {
  // --- State Management ---
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCode, setAdminCode] = useState('');

  // Dynamic Roles State
  const [systemRoles, setSystemRoles] = useState<string[]>([]);
  const [systemRolesFull, setSystemRolesFull] = useState<RoleRecord[]>([]); // To hold ID and Name for deletion
  const [newRoleInput, setNewRoleInput] = useState('');

  // User Creation State
  const [newName, setNewName] = useState('');
  const [newTZ, setNewTZ] = useState('');
  const [newRoles, setNewRoles] = useState<string[]>([]); 

  const [schedule, setSchedule] = useState<ScheduleSlot[]>([]);
  const [allUsers, setAllUsers] = useState<UserRecord[]>([]); 
  const [loading, setLoading] = useState(false);
  const [weekDates, setWeekDates] = useState<Date[]>([]);
  
  // --- Modals ---
  const [showSubmissions, setShowSubmissions] = useState(false);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [showRoleManagement, setShowRoleManagement] = useState(false); // NEW MODAL
  const [submissionsMatrix, setSubmissionsMatrix] = useState<AvailabilityMatrixRow[]>([]);
  const [editingSlot, setEditingSlot] = useState<ScheduleSlot | null>(null); 

  // --- Notifications ---
  const [notification, setNotification] = useState<{type: 'success' | 'error', message: string} | null>(null);
  const [confirmation, setConfirmation] = useState<{message: string, onConfirm: () => void} | null>(null);

  // --- Helpers ---
  const getSundayOfCurrentWeek = () => {
    const d = new Date();
    const day = d.getDay(); 
    const diff = d.getDate() - day; 
    return new Date(d.setDate(diff));
  }

  const getRoleStyle = (roleName: string) => {
    const idx = systemRoles.indexOf(roleName);
    return ROLE_PALETTE[idx >= 0 ? idx % ROLE_PALETTE.length : 0];
  };

  const formatRoleLabel = (role: string) => {
    return role.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  // --- Effects ---
  useEffect(() => {
    const dates = [];
    const sunday = getSundayOfCurrentWeek();
    for (let i = 0; i < 7; i++) {
        const d = new Date(sunday);
        d.setDate(sunday.getDate() + i);
        dates.push(d);
    }
    setWeekDates(dates);

    if (isAdmin) {
        fetchRoles();
        refreshSchedule();
        fetchAllUsers(); 
    }
  }, [isAdmin]);

  useEffect(() => {
      if (editingSlot || showUserManagement) {
          fetchAllUsers();
      }
  }, [editingSlot, showUserManagement]);

  useEffect(() => {
      if (notification) {
          const timer = setTimeout(() => setNotification(null), 3000);
          return () => clearTimeout(timer);
      }
  }, [notification]);

  // --- Stats ---
  const shiftsSummary = useMemo(() => {
    const summary: Record<string, { count: number; role: string; id: number }> = {};
    schedule.forEach(slot => {
        if (slot.assigned_user_id && slot.assigned_user) {
            const name = slot.assigned_user;
            if (!summary[name]) summary[name] = { count: 0, role: slot.role, id: slot.assigned_user_id };
            summary[name].count += 1;
        }
        if (slot.secondary_user_id && slot.secondary_user) {
            const name = slot.secondary_user;
            if (!summary[name]) summary[name] = { count: 0, role: slot.role, id: slot.secondary_user_id };
            summary[name].count += 1;
        }
    });
    return Object.entries(summary).map(([name, data]) => ({ name, ...data })).sort((a, b) => b.count - a.count);
  }, [schedule]);

  // --- Logic Functions ---
  const handleAdminLogin = () => {
    if (adminCode === '1234') setIsAdmin(true);
    else setNotification({ type: 'error', message: 'Invalid password! Please try again.' });
  };

  // --- ROLES LOGIC ---
  const fetchRoles = async () => {
      try {
          const res = await axios.get(`${API_BASE_URL}/roles/`);
          setSystemRolesFull(res.data);
          const roles = (res.data as RoleRecord[]).map((r) => r.name);
          setSystemRoles(roles);
          if (roles.length > 0 && newRoles.length === 0) {
              setNewRoles([roles[0]]);
          }
      } catch (e) { console.error("Error fetching roles", e); }
  }

  const handleCreateRole = async () => {
      if (!newRoleInput.trim()) return;
      try {
          const formattedName = newRoleInput.trim().toLowerCase().replace(/ /g, '_');
          await axios.post(`${API_BASE_URL}/roles/`, { name: formattedName });
          setNotification({ type: 'success', message: `Role "${formatRoleLabel(formattedName)}" created!` });
          setNewRoleInput('');
          fetchRoles();
      } catch (e) {
          setNotification({ type: 'error', message: 'Error creating role. It might already exist.' });
      }
  };

  const handleDeleteRole = async (roleId: number, roleName: string) => {
      setConfirmation({
          message: `Are you sure you want to delete the role "${formatRoleLabel(roleName)}"? This might affect employees assigned to it.`,
          onConfirm: async () => {
              try {
                  await axios.delete(`${API_BASE_URL}/roles/${roleId}`);
                  setNotification({ type: 'success', message: 'Role deleted successfully.' });
                  fetchRoles();
                  setConfirmation(null);
              } catch (e) { setNotification({ type: 'error', message: 'Error deleting role.' }); }
          }
      });
  };

  const fetchAllUsers = async () => {
      try {
          const res = await axios.get(`${API_BASE_URL}/users/`);
          setAllUsers(res.data);
      } catch (e) { console.error("Error fetching users", e); }
  }

  const toggleNewRole = (role: string) => {
      if (newRoles.includes(role)) {
          if (newRoles.length > 1) setNewRoles(newRoles.filter(r => r !== role));
      } else {
          setNewRoles([...newRoles, role]);
      }
  };

  const handleCreateUser = async () => {
    if (!newName || !newTZ || newRoles.length === 0) { 
        setNotification({ type: 'error', message: 'Please fill in name, ID, and select at least one role.' });
        return; 
    }
    try {
      const roleString = newRoles.join(',');
      await axios.post(`${API_BASE_URL}/users/`, { name: newName, tz: newTZ, role: roleString });
      setNotification({ type: 'success', message: `Employee ${newName} created successfully!` });
      setNewName(''); setNewTZ(''); 
      if (systemRoles.length > 0) setNewRoles([systemRoles[0]]);
      fetchAllUsers(); 
    } catch (e) { setNotification({ type: 'error', message: 'Error: ID might already exist.' }); }
  };

  const handleUpdateUser = async (id: number, name: string, roles: string[]) => {
      try {
          const roleString = roles.join(',');
          await axios.put(`${API_BASE_URL}/users/${id}`, { name, role: roleString });
          setNotification({ type: 'success', message: 'Employee updated!' });
          fetchAllUsers();
      } catch (e) { setNotification({ type: 'error', message: 'Error updating employee.' }); }
  };

  const handleDeleteUser = async (id: number, name: string) => {
      setConfirmation({
          message: `Are you sure you want to delete ${name}? This will remove them from the current schedule.`,
          onConfirm: async () => {
              try {
                  await axios.delete(`${API_BASE_URL}/users/${id}`);
                  setNotification({ type: 'success', message: 'Employee deleted successfully.' });
                  fetchAllUsers();
                  refreshSchedule(); 
                  setConfirmation(null);
              } catch (e) { setNotification({ type: 'error', message: 'Error deleting employee.' }); }
          }
      });
  }

  const refreshSchedule = async () => {
    try {
        const res = await axios.get(`${API_BASE_URL}/schedule/`);
        setSchedule(res.data);
    } catch (e) { console.error(e); }
  };

  const handleGenerate = async () => {
    setConfirmation({
        message: "This will delete the current draft and generate a new schedule using the algorithm. Continue?",
        onConfirm: async () => {
            setLoading(true);
            try {
              const sunday = getSundayOfCurrentWeek();
              const startDateStr = sunday.toISOString().split('T')[0];
              await axios.post(`${API_BASE_URL}/generate-schedule/`, { start_date: startDateStr });
              await refreshSchedule();
              setNotification({ type: 'success', message: 'New schedule generated successfully!' });
            } catch (e) { setNotification({ type: 'error', message: 'Error generating schedule. Check roles and constraints.' }); } 
            finally { 
                setLoading(false); 
                setConfirmation(null);
            }
        }
    });
  };

  const handlePublish = async () => {
      setConfirmation({
          message: "Are you sure you want to publish? Employees will see the changes immediately.",
          onConfirm: async () => {
              try {
                  await axios.post(`${API_BASE_URL}/publish-schedule/`);
                  setNotification({ type: 'success', message: 'Schedule published successfully! 🚀' });
              } catch (e) { setNotification({ type: 'error', message: 'Error publishing schedule.' }); }
              setConfirmation(null);
          }
      });
  };

  const handleSlotClick = (slot: ScheduleSlot) => {
      setEditingSlot(slot);
  };

  const selectUserForSlot = async (userId: number, secondaryUserId: number | null = null) => {
      if (!editingSlot) return;
      try {
        const params: { user_id: number; secondary_user_id?: number } = { user_id: userId };
        if (secondaryUserId) params.secondary_user_id = secondaryUserId;

        await axios.put(`${API_BASE_URL}/schedule/${editingSlot.id}`, null, { params });
        setEditingSlot(null); 
        refreshSchedule();
        setNotification({ type: 'success', message: 'Shift updated successfully.' });
      } catch (e: unknown) { 
          const errorMsg = axios.isAxiosError<{ detail?: string }>(e) ? e.response?.data?.detail || 'Update error' : 'Update error';
          setNotification({ type: 'error', message: errorMsg });
      }
  };

  const handleViewSubmissions = async () => {
    try {
        const sunday = getSundayOfCurrentWeek();
        const startDateStr = sunday.toISOString().split('T')[0];
        const res = await axios.get(`${API_BASE_URL}/availability-matrix/?start_date=${startDateStr}`);
        setSubmissionsMatrix(res.data);
        setShowSubmissions(true);
    } catch(e) { setNotification({ type: 'error', message: 'Error loading submissions data.' }); }
  };

  // UI Helpers
  const getSlot = (dateObj: Date, shift: string, role: string) => {
    const dateStr = dateObj.toISOString().split('T')[0];
    return schedule.find(s => s.date === dateStr && s.shift === shift && s.role === role);
  };

  const getSplitOption = () => {
    if (!editingSlot || editingSlot.shift !== 'evening') return null;
    const morningSlot = schedule.find(s => s.date === editingSlot.date && s.shift === 'morning' && s.role === editingSlot.role);
    const nightSlot = schedule.find(s => s.date === editingSlot.date && s.shift === 'night' && s.role === editingSlot.role);

    if (morningSlot?.assigned_user_id && nightSlot?.assigned_user_id) {
        return {
            morningUser: { name: morningSlot.assigned_user, id: morningSlot.assigned_user_id },
            nightUser: { name: nightSlot.assigned_user, id: nightSlot.assigned_user_id }
        };
    }
    return null;
  };

  const splitOption = getSplitOption();

  // --- Components ---
  const NotificationToast = () => {
      if (!notification) return null;
      return (
          <div className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-[300] flex items-center gap-3 px-6 py-4 rounded-xl shadow-2xl animate-in fade-in slide-in-from-top-4 duration-300 ${notification.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
              {notification.type === 'success' ? <CheckCircle2 size={24}/> : <AlertTriangle size={24}/>}
              <span className="font-bold text-lg">{notification.message}</span>
              <button onClick={() => setNotification(null)} className="ml-4 opacity-80 hover:opacity-100"><X size={20}/></button>
          </div>
      );
  };

  const ConfirmModal = () => {
      if (!confirmation) return null;
      return (
          <div className="fixed inset-0 bg-black/60 z-[400] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
              <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
                  <div className="mx-auto w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-6">
                      <AlertTriangle size={32}/>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Confirm Action</h3>
                  <p className="text-gray-600 mb-8 text-lg">{confirmation.message}</p>
                  <div className="flex gap-4 justify-center">
                      <button onClick={() => setConfirmation(null)} className="px-6 py-3 rounded-xl border border-gray-300 text-gray-700 font-bold hover:bg-gray-50 transition-colors text-lg">Cancel</button>
                      <button onClick={confirmation.onConfirm} className="px-6 py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 transition-colors shadow-lg text-lg">Confirm</button>
                  </div>
              </div>
          </div>
      );
  };

  // --- Login Screen ---
  if (!isAdmin) return (
    <div dir="ltr" className="min-h-screen flex items-center justify-center bg-gray-100">
        <NotificationToast />
        <div className="bg-white p-8 rounded-xl shadow-xl w-96 text-center">
            <Lock size={32} className="mx-auto text-red-600 mb-4"/>
            <h1 className="text-2xl font-bold mb-4 text-gray-800">Manager Login</h1>
            <input 
                type="password" 
                placeholder="Secret Code (1234)" 
                className="w-full border p-3 rounded mb-4 text-center text-gray-900 bg-white"
                value={adminCode} 
                onChange={e => setAdminCode(e.target.value)}
            />
            <button onClick={handleAdminLogin} className="w-full bg-red-600 text-white py-3 rounded font-bold hover:bg-red-700">Login</button>
        </div>
    </div>
  );

  // --- Main Screen ---
  return (
    <div dir="ltr" className="min-h-screen bg-slate-50 p-4 md:p-8 text-gray-900 font-sans relative">
      <NotificationToast />
      <ConfirmModal />

      {/* --- Role Management Modal --- */}
      {showRoleManagement && (
          <div className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center p-4 backdrop-blur-sm">
              <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                  <div className="p-4 bg-teal-600 text-white flex justify-between items-center shadow-md">
                      <h2 className="text-xl font-bold flex items-center gap-2"><Briefcase size={20}/> Manage Roles</h2>
                      <button onClick={() => setShowRoleManagement(false)} className="hover:bg-teal-700 p-2 rounded-full transition-colors"><X size={20}/></button>
                  </div>
                  <div className="p-6">
                      <div className="flex gap-2 mb-6">
                          <input 
                              type="text" 
                              placeholder="e.g. Waiter, Security" 
                              className="flex-1 border p-2 rounded-lg text-gray-900 focus:ring-2 focus:ring-teal-500 outline-none"
                              value={newRoleInput}
                              onChange={(e) => setNewRoleInput(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && handleCreateRole()}
                          />
                          <button 
                              onClick={handleCreateRole}
                              className="bg-teal-600 hover:bg-teal-700 text-white px-4 rounded-lg font-bold flex items-center gap-1 transition-colors"
                          >
                              <Plus size={18}/> Add
                          </button>
                      </div>
                      
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                          {systemRolesFull.length === 0 ? (
                              <p className="text-center text-gray-500 italic py-4">No roles exist yet.</p>
                          ) : (
                              systemRolesFull.map((role) => {
                                  const style = getRoleStyle(role.name);
                                  return (
                                      <div key={role.id} className="flex justify-between items-center p-3 rounded-xl border bg-gray-50 hover:bg-white transition-colors">
                                          <div className="flex items-center gap-3">
                                              <span className={`w-8 h-8 flex items-center justify-center rounded font-bold text-sm ${style.iconBg} ${style.text}`}>
                                                  {role.name.charAt(0).toUpperCase()}
                                              </span>
                                              <span className="font-bold text-gray-800">{formatRoleLabel(role.name)}</span>
                                          </div>
                                          <button 
                                              onClick={() => handleDeleteRole(role.id, role.name)}
                                              className="text-red-500 hover:bg-red-50 p-2 rounded-full transition-colors"
                                              title="Delete Role"
                                          >
                                              <Trash2 size={18}/>
                                          </button>
                                      </div>
                                  );
                              })
                          )}
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* --- User Management Modal --- */}
      {showUserManagement && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white w-full max-w-4xl h-[85vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
                <div className="p-4 bg-orange-600 text-white flex justify-between items-center shadow-md">
                    <h2 className="text-xl font-bold flex items-center gap-2"><Users/> Team Management</h2>
                    <button onClick={() => setShowUserManagement(false)} className="hover:bg-orange-700 p-2 rounded-full transition-colors"><X/></button>
                </div>
                
                <div className="flex-1 overflow-auto p-6 bg-gray-50">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-100 border-b">
                                <tr>
                                    <th className="px-6 py-3">Employee Name</th>
                                    <th className="px-6 py-3">ID</th>
                                    <th className="px-6 py-3">Roles</th>
                                    <th className="px-6 py-3 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {allUsers.map((user) => (
                                    <UserRow 
                                        key={user.id} 
                                        user={user} 
                                        systemRoles={systemRoles}
                                        onUpdate={handleUpdateUser} 
                                        onDelete={handleDeleteUser} 
                                        formatRoleLabel={formatRoleLabel}
                                        getRoleStyle={getRoleStyle}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* --- Shift Edit Modal --- */}
      {editingSlot && (
          <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
              <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                  <div className="bg-gray-800 text-white p-4 flex justify-between items-center">
                      <div>
                          <h3 className="font-bold text-lg">Select {formatRoleLabel(editingSlot.role)}</h3>
                          <p className="text-xs text-gray-300 opacity-80 capitalize">
                              {editingSlot.date} | {editingSlot.shift} Shift
                          </p>
                      </div>
                      <button onClick={() => setEditingSlot(null)} className="hover:bg-gray-700 p-2 rounded-full"><X size={20}/></button>
                  </div>
                  
                  <div className="p-4 max-h-[60vh] overflow-y-auto">
                      {editingSlot.shift === 'evening' && (
                          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                              <h4 className="text-sm font-bold text-amber-800 mb-2 flex items-center gap-2">
                                  <Split size={16}/> Split Option (12 Hours)
                              </h4>
                              {splitOption ? (
                                  <button 
                                    onClick={() => selectUserForSlot(splitOption.morningUser.id, splitOption.nightUser.id)}
                                    className="w-full bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 p-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2"
                                  >
                                      <span className="font-bold">{splitOption.morningUser.name}</span>
                                      <ArrowRight size={14} />
                                      <span className="font-bold">{splitOption.nightUser.name}</span>
                                      <span className="text-xs opacity-75">(Auto)</span>
                                  </button>
                              ) : (
                                  <div className="text-xs text-amber-600 text-center">
                                      Split unavailable - missing morning or night assignee.
                                  </div>
                              )}
                          </div>
                      )}

                      <p className="text-sm text-gray-500 mb-2 font-medium">Eligible Employees:</p>
                      <div className="space-y-2">
                          {allUsers.length === 0 ? (
                              <div className="text-center py-8 text-gray-500 animate-pulse">Loading employees...</div>
                          ) : allUsers.filter(u => u.role.split(',').includes(editingSlot.role)).length === 0 ? (
                              <div className="text-center py-8 text-gray-400">
                                  No employees configured for {formatRoleLabel(editingSlot.role)}.
                              </div>
                          ) : (
                              allUsers
                                .filter(u => u.role.split(',').includes(editingSlot.role)) 
                                .map(user => {
                                    const isCurrent = user.id === editingSlot.assigned_user_id && !editingSlot.secondary_user_id;
                                    return (
                                        <button 
                                            key={user.id}
                                            onClick={() => selectUserForSlot(user.id)}
                                            className={`w-full text-left p-3 rounded-xl border flex items-center justify-between group transition-all
                                                ${isCurrent 
                                                    ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-500' 
                                                    : 'bg-white border-gray-200 hover:border-blue-300 hover:bg-blue-50/50'}
                                            `}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg
                                                    ${isCurrent ? 'bg-blue-200 text-blue-700' : 'bg-gray-100 text-gray-500 group-hover:bg-blue-100 group-hover:text-blue-600'}
                                                `}>
                                                    <User size={20} />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-gray-900">{user.name}</div>
                                                    <div className="text-xs text-gray-500">ID: {user.tz}</div>
                                                </div>
                                            </div>
                                            {isCurrent && <CheckCircle2 className="text-blue-600" size={20}/>}
                                        </button>
                                    );
                                })
                          )}
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* --- Submissions View Modal --- */}
      {showSubmissions && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white w-full max-w-6xl h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
                <div className="p-4 bg-gray-800 text-white flex justify-between items-center shadow-md">
                    <h2 className="text-xl font-bold flex items-center gap-2"><Eye/> Employee Availability Submissions</h2>
                    <button onClick={() => setShowSubmissions(false)} className="hover:bg-gray-700 p-2 rounded-full transition-colors"><X/></button>
                </div>
                
                <div className="flex-1 overflow-auto p-6 bg-gray-50">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                        <table className="w-full text-sm border-collapse text-left">
                            <thead>
                                <tr className="bg-gray-100 sticky top-0 z-10 shadow-sm">
                                    <th className="p-4 border-b min-w-[150px] font-bold text-gray-700">Employee</th>
                                    {weekDates.map((d, i) => (
                                        <th key={i} className="p-4 border-b text-center min-w-[100px] border-l last:border-r">
                                            <div className="font-bold text-gray-800 text-base">{DAYS_EN[d.getDay()]}</div>
                                            <div className="text-xs font-normal text-gray-500">{d.getDate()}/{d.getMonth()+1}</div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {submissionsMatrix.map((user) => (
                                    <tr key={user.id} className="border-b last:border-b-0 hover:bg-blue-50/30 transition-colors">
                                        <td className="p-4 font-medium bg-white">
                                            <div className="text-gray-900 font-bold text-base">{user.name}</div>
                                            <div className="text-xs text-gray-500 mt-1 inline-block px-2 py-0.5 rounded bg-gray-100">
                                                {user.role.split(',').map((r: string) => formatRoleLabel(r)).join(', ')}
                                            </div>
                                        </td>
                                        {weekDates.map((d, i) => {
                                            const dateStr = d.toISOString().split('T')[0];
                                            return (
                                                <td key={i} className="p-2 border-l text-center align-middle">
                                                    <div className="flex justify-center gap-1.5">
                                                        {SHIFTS.map(shift => {
                                                            const key = `${dateStr}|${shift}`;
                                                            const isUnavailable = user.unavailable_slots.includes(key);
                                                            const letter = shift === 'morning' ? 'M' : shift === 'evening' ? 'E' : 'N';
                                                            
                                                            return (
                                                                <div 
                                                                    key={shift}
                                                                    className={`
                                                                        w-8 h-8 rounded-lg text-sm flex items-center justify-center font-bold text-white shadow-sm transition-transform hover:scale-110 cursor-help
                                                                        ${isUnavailable 
                                                                            ? 'bg-red-500 hover:bg-red-600 ring-1 ring-red-200' 
                                                                            : 'bg-emerald-500 hover:bg-emerald-600 ring-1 ring-emerald-200'}
                                                                    `}
                                                                    title={`${shift.charAt(0).toUpperCase() + shift.slice(1)}: ${isUnavailable ? 'Unavailable' : 'Available'}`}
                                                                >
                                                                    {letter}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <div className="p-4 bg-white border-t flex justify-between items-center text-sm text-gray-500">
                    <div className="flex gap-4">
                        <div className="flex items-center gap-2"><div className="w-4 h-4 bg-emerald-500 rounded"></div> <span>Available</span></div>
                        <div className="flex items-center gap-2"><div className="w-4 h-4 bg-red-500 rounded"></div> <span>Unavailable</span></div>
                    </div>
                    <div>Total {submissionsMatrix.length} employees</div>
                </div>
            </div>
        </div>
      )}

      <div className="max-w-[1600px] mx-auto"> 
        {/* --- Header & Actions --- */}
        <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
                <h1 className="text-3xl font-bold text-gray-800">Weekly Schedule Board <span className="text-gray-400 text-xl font-normal">(Edit Mode)</span></h1>
            </div>
            <div className="flex flex-wrap gap-3">
                <Link href="/manager/constraints" className="flex items-center gap-2 bg-amber-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-amber-700 shadow transition-all">
                    <User size={20} />
                    Manual Constraints
                </Link>

                <button 
                    onClick={handlePublish}
                    className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-emerald-700 shadow transition-all"
                >
                    <Send size={20} />
                    Publish Schedule
                </button>

                <button 
                    onClick={handleViewSubmissions}
                    className="flex items-center gap-2 bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 shadow transition-all"
                >
                    <Eye size={20} />
                    View Submissions
                </button>

                <button 
                    onClick={() => setShowUserManagement(true)}
                    className="flex items-center gap-2 bg-slate-700 text-white px-4 py-3 rounded-xl font-bold hover:bg-slate-800 shadow transition-all"
                >
                    <Users size={20} />
                    Manage Team
                </button>
                
                {/* NEW MANAGE ROLES BUTTON */}
                <button 
                    onClick={() => setShowRoleManagement(true)}
                    className="flex items-center gap-2 bg-teal-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-teal-700 shadow transition-all"
                >
                    <Briefcase size={20} />
                    Manage Roles
                </button>

                <button 
                    onClick={handleGenerate}
                    disabled={loading}
                    className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-700 shadow-lg disabled:opacity-50"
                >
                    <Zap size={20} />
                    {loading ? 'Processing...' : 'Generate Schedule'}
                </button>
            </div>
        </div>

        {/* --- Quick Add Employee --- */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 mb-8">
            <h2 className="text-lg font-bold mb-2 flex items-center gap-2 text-gray-700"><UserPlus size={18} className="text-emerald-600"/> Quick Add Employee</h2>
            <div className="flex flex-wrap gap-4 items-end">
                <input 
                    type="text" 
                    placeholder="Full Name" 
                    className="border p-2 rounded text-sm text-gray-900 bg-white" 
                    value={newName} 
                    onChange={e => setNewName(e.target.value)} 
                />
                <input 
                    type="text" 
                    placeholder="ID Number" 
                    className="border p-2 rounded text-sm text-gray-900 bg-white" 
                    value={newTZ} 
                    onChange={e => setNewTZ(e.target.value)} 
                />
                
                <div className="flex gap-3 bg-gray-50 p-2 rounded border items-center">
                    {systemRoles.length === 0 && <span className="text-sm text-gray-500 italic">No roles available...</span>}
                    {systemRoles.map(r => (
                        <label key={r} className="flex items-center gap-1.5 cursor-pointer text-sm font-medium text-gray-700 select-none">
                            <input 
                                type="checkbox" 
                                checked={newRoles.includes(r)}
                                onChange={() => toggleNewRole(r)}
                                className="accent-indigo-600 w-4 h-4"
                            />
                            {formatRoleLabel(r)}
                        </label>
                    ))}
                </div>

                <button onClick={handleCreateUser} className="bg-emerald-600 text-white px-6 py-2 rounded text-sm font-bold hover:bg-emerald-700">Add</button>
            </div>
        </div>

        {/* --- Schedule Table --- */}
        <div className="bg-white rounded-xl shadow-xl overflow-hidden border border-gray-200 mb-12">
            <div className="grid grid-cols-8 bg-gray-100 border-b border-gray-300">
                <div className="p-4 text-center font-bold text-gray-700 border-r border-gray-300 bg-gray-200 uppercase tracking-wider text-sm">Shift</div>
                {weekDates.map((d, i) => (
                    <div key={i} className="p-3 text-center border-r border-gray-200 last:border-0">
                        <div className="font-bold text-gray-800">{DAYS_EN[d.getDay()]}</div>
                        <div className="text-xs text-gray-500">{d.getDate()}/{d.getMonth()+1}</div>
                    </div>
                ))}
            </div>

            {SHIFTS.map((shift) => (
                <div key={shift} className="grid grid-cols-8 border-b border-gray-200 last:border-0 min-h-[160px]">
                    <div className="bg-gray-50 p-4 font-bold text-gray-700 flex items-center justify-center border-r border-gray-300 text-lg capitalize tracking-wide">
                        {shift === 'morning' ? '☀️ Morning' : shift === 'evening' ? '⛅ Evening' : '🌙 Night'}
                    </div>
                    {weekDates.map((dateObj, i) => (
                        <div key={i} className="p-2 border-r border-gray-200 flex flex-col gap-2 justify-center bg-white hover:bg-slate-50 transition-colors">
                            {systemRoles.map(role => {
                                const slot = getSlot(dateObj, shift, role);
                                const style = getRoleStyle(role);
                                const roleInitial = role.charAt(0).toUpperCase();
                                const isSplit = slot?.secondary_user_id;

                                return (
                                    <div 
                                        key={role} 
                                        onClick={() => slot && handleSlotClick(slot)} 
                                        className={`
                                            text-xs p-2 rounded border flex justify-between items-center cursor-pointer hover:brightness-95 shadow-sm transition-transform active:scale-95 
                                            ${style.bg} ${style.text} ${style.border}
                                            ${isSplit ? 'border-amber-400 ring-1 ring-amber-300' : ''}
                                        `}
                                        title={`Click to edit`}
                                    >
                                        <span className="font-bold w-5 border-r border-black/10 mr-2">{roleInitial}</span>
                                        <div className="flex-1 text-center truncate px-1 font-medium">
                                            {slot?.assigned_user_id ? (
                                                isSplit ? (
                                                    <div className="flex flex-col items-center justify-center text-[10px] leading-tight font-bold">
                                                        <div className="flex gap-1 items-center">
                                                            <span>{slot.assigned_user}</span>
                                                            <span className="opacity-50 mx-1">/</span>
                                                            <span>{slot.secondary_user}</span>
                                                        </div>
                                                        <div className="opacity-75 text-[9px] mt-0.5">Split</div>
                                                    </div>
                                                ) : (
                                                    <span>{slot.assigned_user}</span>
                                                )
                                            ) : (
                                                <span className="text-red-600 font-bold flex items-center justify-center gap-1">⚠️ Empty</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            ))}
        </div>

        {/* --- Stats & Legend --- */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-gray-800"><BarChart3 className="text-blue-600"/> Weekly Shifts Summary</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
                            <tr>
                                <th className="px-4 py-3">Employee Name</th>
                                <th className="px-4 py-3">Assigned Roles</th>
                                <th className="px-4 py-3">Total Shifts</th>
                                <th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {shiftsSummary.map((summaryItem, idx) => {
                                const userDetails = allUsers.find(u => u.id === summaryItem.id);
                                const rolesList = userDetails && userDetails.role ? userDetails.role.split(',') : [];

                                return (
                                    <tr key={idx} className="bg-white border-b hover:bg-gray-50">
                                        <td className="px-4 py-3 font-medium text-gray-900">{summaryItem.name}</td>
                                        
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1">
                                                {rolesList.map((r: string) => {
                                                    const style = getRoleStyle(r);
                                                    return (
                                                        <span key={r} className={`px-2 py-1 rounded text-[10px] font-bold ${style.bg} ${style.text}`}>
                                                            {formatRoleLabel(r)}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        </td>

                                        <td className="px-4 py-3 font-bold text-gray-800">{summaryItem.count}</td>
                                        <td className="px-4 py-3">
                                            {summaryItem.count > DEFAULT_MAX_WEEKLY_SHIFTS ? <span className="text-red-600 font-bold">Overload!</span> : 
                                             summaryItem.count < 3 ? <span className="text-amber-600 font-medium">Low</span> : 
                                             <span className="text-emerald-600 font-medium">Optimal</span>}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow border border-gray-200 h-fit">
                <h3 className="text-lg font-bold mb-4 text-gray-800">Roles Legend</h3>
                {systemRoles.length === 0 ? (
                    <div className="text-sm text-gray-500 italic">No roles configured in the system yet.</div>
                ) : (
                    <div className="grid grid-cols-2 gap-3">
                        {systemRoles.map((role) => {
                            const style = getRoleStyle(role);
                            const roleInitial = role.charAt(0).toUpperCase();
                            return (
                                <div key={role} className={`flex items-center gap-3 p-3 rounded-xl border ${style.bg} ${style.border}`}>
                                    <span className={`w-10 h-10 flex items-center justify-center font-black rounded-lg ${style.iconBg} ${style.text}`}>
                                        {roleInitial}
                                    </span>
                                    <div>
                                        <span className={`font-bold block ${style.text}`}>{formatRoleLabel(role)}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
}

// --- User Row Component ---
type UserRowProps = {
    user: UserRecord;
    systemRoles: string[];
    onUpdate: (id: number, name: string, roles: string[]) => void;
    onDelete: (id: number, name: string) => void;
    formatRoleLabel: (role: string) => string;
    getRoleStyle: (roleName: string) => RoleStyle;
};

function UserRow({ user, systemRoles, onUpdate, onDelete, formatRoleLabel, getRoleStyle }: UserRowProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [name, setName] = useState(user.name);
    const [roles, setRoles] = useState<string[]>(user.role ? user.role.split(',') : []);

    const toggleRole = (roleKey: string) => {
        if (roles.includes(roleKey)) {
            if (roles.length > 1) setRoles(roles.filter(r => r !== roleKey));
        } else {
            setRoles([...roles, roleKey]);
        }
    };

    const handleSave = () => {
        onUpdate(user.id, name, roles);
        setIsEditing(false);
    };

    return (
        <tr className="bg-white border-b hover:bg-gray-50 transition-colors">
            <td className="px-6 py-4">
                {isEditing ? (
                    <input className="border border-gray-300 p-1.5 rounded w-full text-gray-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" value={name} onChange={e => setName(e.target.value)} />
                ) : (
                    <div className="font-medium text-gray-900">{user.name}</div>
                )}
            </td>
            <td className="px-6 py-4 text-gray-500 font-mono text-xs">{user.tz}</td>
            <td className="px-6 py-4">
                {isEditing ? (
                    <div className="flex flex-wrap gap-2">
                        {systemRoles.map((r: string) => (
                            <label key={r} className="flex items-center gap-1 cursor-pointer text-xs bg-white border border-gray-200 px-2 py-1 rounded text-gray-900 hover:bg-gray-50">
                                <input 
                                    type="checkbox" 
                                    checked={roles.includes(r)}
                                    onChange={() => toggleRole(r)}
                                    className="accent-indigo-600 w-3 h-3"
                                />
                                {formatRoleLabel(r)}
                            </label>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-wrap gap-1">
                        {user.role && user.role.split(',').map((r: string) => {
                            const style = getRoleStyle(r);
                            return (
                                <span key={r} className={`px-2 py-1 rounded-full text-[10px] font-bold ${style.bg} ${style.text}`}>
                                    {formatRoleLabel(r)}
                                </span>
                            );
                        })}
                    </div>
                )}
            </td>
            <td className="px-6 py-4">
                <div className="flex items-center justify-center gap-2">
                    {isEditing ? (
                        <button onClick={handleSave} className="text-emerald-600 hover:bg-emerald-50 p-2 rounded-full transition-colors"><Save size={18}/></button>
                    ) : (
                        <button onClick={() => setIsEditing(true)} className="text-indigo-600 hover:bg-indigo-50 p-2 rounded-full transition-colors"><Edit2 size={18}/></button>
                    )}
                    <button onClick={() => onDelete(user.id, user.name)} className="text-red-600 hover:bg-red-50 p-2 rounded-full transition-colors"><Trash2 size={18}/></button>
                </div>
            </td>
        </tr>
    );
}
