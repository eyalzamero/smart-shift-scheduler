"use client";
import { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { ArrowLeft, Save, User, Calendar, CheckCircle2, XCircle } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

const SHIFTS = ['morning', 'evening', 'night'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type UserRecord = {
  id: number;
  name: string;
  role: string;
};

type AvailabilityMatrixRow = UserRecord & {
  tz: string;
  unavailable_slots: string[];
};

export default function ManualConstraintsPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [constraints, setConstraints] = useState<string[]>([]); // Array of "date|shift"
  const [weekDates, setWeekDates] = useState<Date[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Helper to format dynamic roles beautifully
  const formatRoleLabel = (rolesStr: string) => {
    if (!rolesStr) return 'No Role';
    return rolesStr.split(',')
        .map(r => r.trim().replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()))
        .join(', ');
  };

  // Calculate current week dates
  useEffect(() => {
    const dates = [];
    const d = new Date();
    const day = d.getDay(); 
    const diff = d.getDate() - day; 
    const sunday = new Date(d.setDate(diff));

    for (let i = 0; i < 7; i++) {
        const current = new Date(sunday);
        current.setDate(sunday.getDate() + i);
        dates.push(current);
    }
    setWeekDates(dates);
    fetchUsers();
  }, []);

  // Fetch all users
  const fetchUsers = async () => {
      try {
          const res = await axios.get(`${API_BASE_URL}/users/`);
          setUsers(res.data);
      } catch (e) { console.error(e); }
  };

  // Fetch constraints when a user is selected
  useEffect(() => {
      if (selectedUserId) {
          fetchUserConstraints();
      } else {
          setConstraints([]);
      }
  }, [selectedUserId]);

  const fetchUserConstraints = async () => {
      setLoading(true);
      try {
          const sunday = weekDates[0];
          const startDateStr = sunday.toISOString().split('T')[0];
          
          const res = await axios.get(`${API_BASE_URL}/availability-matrix/?start_date=${startDateStr}`);
          
          const userData = (res.data as AvailabilityMatrixRow[]).find((u) => u.id === parseInt(selectedUserId));
          if (userData) {
              setConstraints(userData.unavailable_slots);
          } else {
              setConstraints([]);
          }
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
  };

  // Toggle constraint status on click
  const toggleConstraint = async (dateStr: string, shift: string) => {
      if (!selectedUserId) return;
      
      const key = `${dateStr}|${shift}`;
      const isCurrentlyUnavailable = constraints.includes(key);
      const newStatus = !isCurrentlyUnavailable; 

      // Optimistic UI update
      if (newStatus) {
          setConstraints(prev => [...prev, key]); 
      } else {
          setConstraints(prev => prev.filter(k => k !== key)); 
      }

      setSaving(true);
      try {
          // Send to backend
          await axios.post(`${API_BASE_URL}/availability/`, {
              user_id: parseInt(selectedUserId),
              date: dateStr,
              shift_type: shift,
              is_available: !newStatus 
          });
      } catch (e) {
          alert("Error saving constraint!");
          fetchUserConstraints(); // Revert on error
      } finally {
          setSaving(false);
      }
  };

  return (
    <div dir="ltr" className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
        <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="flex items-center gap-4 mb-8">
                <Link href="/manager" className="p-2 bg-white border rounded-full hover:bg-gray-100 text-gray-700 transition-colors shadow-sm">
                    <ArrowLeft size={20} />
                </Link>
                <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2">
                    <Calendar className="text-blue-600"/>
                    Manual Constraints Entry
                </h1>
            </div>

            {/* User Selection */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 mb-8 flex items-center gap-4">
                <div className="bg-blue-100 p-3 rounded-full text-blue-700">
                    <User size={24} />
                </div>
                <div className="flex-1">
                    <label className="block text-sm font-bold text-gray-700 mb-1">Select employee to edit:</label>
                    <select 
                        className="w-full border-gray-300 border p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-lg bg-gray-50 text-gray-900 cursor-pointer"
                        value={selectedUserId}
                        onChange={(e) => setSelectedUserId(e.target.value)}
                    >
                        <option value="">-- Select employee from list --</option>
                        {users.map(u => (
                            <option key={u.id} value={u.id} className="text-gray-900 font-medium">
                                {u.name} ({formatRoleLabel(u.role)})
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Constraints Grid */}
            {selectedUserId && (
                <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-200 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="grid grid-cols-8 bg-gray-50 border-b">
                        <div className="p-4 text-center font-bold text-gray-500 border-r">Shift</div>
                        {weekDates.map((d, i) => (
                            <div key={i} className="p-3 text-center border-r last:border-0 font-bold text-gray-700">
                                <div>{DAYS_EN[d.getDay()]}</div>
                                <div className="text-xs text-gray-400 font-normal">{d.getDate()}/{d.getMonth()+1}</div>
                            </div>
                        ))}
                    </div>

                    {loading ? (
                        <div className="p-12 text-center text-gray-500 animate-pulse">Loading data...</div>
                    ) : (
                        SHIFTS.map(shift => (
                            <div key={shift} className="grid grid-cols-8 border-b last:border-0 h-24">
                                <div className="p-2 flex items-center justify-center bg-gray-50 font-bold text-gray-600 border-r capitalize">
                                    {shift}
                                </div>
                                {weekDates.map((d, i) => {
                                    const dateStr = d.toISOString().split('T')[0];
                                    const key = `${dateStr}|${shift}`;
                                    const isUnavailable = constraints.includes(key);

                                    return (
                                        <div 
                                            key={i} 
                                            onClick={() => toggleConstraint(dateStr, shift)}
                                            className={`
                                                border-r last:border-0 p-2 cursor-pointer transition-all duration-200 flex items-center justify-center relative group
                                                ${isUnavailable 
                                                    ? 'bg-red-50 hover:bg-red-100' 
                                                    : 'bg-white hover:bg-emerald-50'}
                                            `}
                                        >
                                            {isUnavailable ? (
                                                <div className="flex flex-col items-center gap-1 text-red-500 group-hover:text-red-600">
                                                    <XCircle size={28} />
                                                    <span className="text-xs font-bold">Unavailable</span>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center gap-1 text-gray-200 group-hover:text-emerald-500 transition-colors">
                                                    <CheckCircle2 size={28} />
                                                    <span className="text-xs font-bold opacity-0 group-hover:opacity-100">Available</span>
                                                </div>
                                            )}
                                            
                                            {/* Saving Indicator */}
                                            {saving && <div className="absolute top-2 right-2 w-2 h-2 bg-blue-500 rounded-full animate-ping"></div>}
                                        </div>
                                    );
                                })}
                            </div>
                        ))
                    )}
                </div>
            )}
            
            {selectedUserId && (
                <div className="mt-6 text-center text-gray-400 text-sm flex justify-center items-center gap-2 font-medium">
                    <Save size={16}/> Changes are saved automatically on click
                </div>
            )}
        </div>
    </div>
  );
}
