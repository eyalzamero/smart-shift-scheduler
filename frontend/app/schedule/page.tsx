"use client";
import { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { ArrowLeft, Printer, Calendar } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

const SHIFTS = ['morning', 'evening', 'night'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type RoleRecord = {
    id: number;
    name: string;
};

type ScheduleSlot = {
    id: number;
    date: string;
    shift: string;
    role: string;
    assigned_user: string | null;
    secondary_user: string | null;
};

// Dynamic styling for roles (Matches Manager Page)
const ROLE_PALETTE = [
    { bg: 'bg-blue-50', text: 'text-blue-900', border: 'border-blue-200', iconBg: 'bg-blue-100' },
    { bg: 'bg-purple-50', text: 'text-purple-900', border: 'border-purple-200', iconBg: 'bg-purple-100' },
    { bg: 'bg-pink-50', text: 'text-pink-900', border: 'border-pink-200', iconBg: 'bg-pink-100' },
    { bg: 'bg-emerald-50', text: 'text-emerald-900', border: 'border-emerald-200', iconBg: 'bg-emerald-100' },
    { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', iconBg: 'bg-amber-100' }
];

export default function ScheduleViewPage() {
  const [schedule, setSchedule] = useState<ScheduleSlot[]>([]);
  const [systemRoles, setSystemRoles] = useState<string[]>([]);
  const [weekDates, setWeekDates] = useState<Date[]>([]);
  const [loading, setLoading] = useState(true);

  // Helper to format dynamic roles beautifully
  const formatRoleLabel = (role: string) => {
    return role.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const getRoleStyle = (roleName: string) => {
    const idx = systemRoles.indexOf(roleName);
    return ROLE_PALETTE[idx >= 0 ? idx % ROLE_PALETTE.length : 0];
  };

  const getSundayOfCurrentWeek = () => {
    const d = new Date();
    const day = d.getDay(); 
    const diff = d.getDate() - day; 
    return new Date(d.setDate(diff));
  }

  useEffect(() => {
    const dates = [];
    const sunday = getSundayOfCurrentWeek();
    for (let i = 0; i < 7; i++) {
        const d = new Date(sunday);
        d.setDate(sunday.getDate() + i);
        dates.push(d);
    }
    setWeekDates(dates);

    fetchData();
  }, []);

  const fetchData = async () => {
    try {
        const [rolesRes, scheduleRes] = await Promise.all([
            axios.get(`${API_BASE_URL}/roles/`),
            axios.get(`${API_BASE_URL}/published-schedule/`)
        ]);
        
        setSystemRoles((rolesRes.data as RoleRecord[]).map((r) => r.name));
        setSchedule(scheduleRes.data);
    } catch (e) { 
        console.error("Error fetching data:", e); 
    } finally {
        setLoading(false);
    }
  };

  const getSlot = (dateObj: Date, shift: string, role: string) => {
    const dateStr = dateObj.toISOString().split('T')[0];
    return schedule.find(s => s.date === dateStr && s.shift === shift && s.role === role);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div dir="ltr" className="min-h-screen bg-white p-4 md:p-8 text-gray-900 font-sans print:p-0">
      <div className="max-w-[1600px] mx-auto"> 
        
        {/* Header - Hidden on print */}
        <div className="flex items-center justify-between mb-8 print:hidden">
            <div className="flex items-center gap-4">
                <Link href="/" className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 text-gray-700 transition-colors">
                    <ArrowLeft size={20} />
                </Link>
                <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2">
                    <Calendar className="text-blue-600"/>
                    Weekly Schedule
                </h1>
            </div>
            <button 
                onClick={handlePrint}
                className="flex items-center gap-2 bg-slate-800 text-white px-6 py-3 rounded-xl font-bold hover:bg-slate-900 shadow-lg transition-all"
            >
                <Printer size={20} />
                Print Schedule
            </button>
        </div>

        {/* Print Only Header */}
        <div className="hidden print:block text-center mb-6">
            <h1 className="text-2xl font-bold">Weekly Schedule</h1>
            <p className="text-sm text-gray-500">Generated on: {new Date().toLocaleDateString('en-US')}</p>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-xl overflow-hidden border border-gray-300 mb-12 print:shadow-none print:border-2 print:border-black">
            
            {/* Days Header */}
            <div className="grid grid-cols-8 bg-gray-100 border-b border-gray-300 print:bg-gray-200">
                <div className="p-4 text-center font-bold text-gray-700 border-r border-gray-300 bg-gray-200 print:bg-gray-300 print:border-black">Shift</div>
                {weekDates.map((d, i) => (
                    <div key={i} className="p-2 text-center border-r border-gray-300 last:border-0 print:border-black">
                        <div className="font-bold text-gray-900 text-lg">{DAYS_EN[d.getDay()]}</div>
                        <div className="text-sm text-gray-600">{d.getDate()}/{d.getMonth()+1}</div>
                    </div>
                ))}
            </div>

            {/* Table Body */}
            {loading ? (
                <div className="p-20 text-center text-gray-500">Loading schedule...</div>
            ) : (
                SHIFTS.map((shift) => (
                    <div key={shift} className="grid grid-cols-8 border-b border-gray-300 last:border-0 min-h-[140px] print:border-black print:break-inside-avoid">
                        
                        {/* Shift Name Column */}
                        <div className="bg-gray-50 p-4 font-bold text-gray-800 flex items-center justify-center border-r border-gray-300 text-xl print:bg-gray-100 print:border-black capitalize">
                            {shift === 'morning' ? '☀️ Morning' : shift === 'evening' ? '⛅ Evening' : '🌙 Night'}
                        </div>

                        {/* Cells */}
                        {weekDates.map((dateObj, i) => (
                            <div key={i} className="p-1 border-r border-gray-300 flex flex-col gap-1 justify-center bg-white print:border-black">
                                {systemRoles.length === 0 ? (
                                    <div className="text-xs text-center text-gray-400">No roles</div>
                                ) : (
                                    systemRoles.map(role => {
                                        const slot = getSlot(dateObj, shift, role);
                                        const roleLabel = role.charAt(0).toUpperCase();
                                        const isSplit = slot?.secondary_user;
                                        const style = getRoleStyle(role);
                                        
                                        const splitStyle = isSplit ? 'bg-orange-50 border-orange-200 text-orange-900' : '';

                                        return (
                                            <div 
                                                key={role} 
                                                className={`
                                                    text-xs p-1.5 rounded border flex justify-between items-center
                                                    ${isSplit ? splitStyle : `${style.bg} ${style.border} ${style.text}`}
                                                    print:border-gray-400 print:bg-transparent print:text-black
                                                `}
                                            >
                                                <span className="font-bold w-4 border-r border-black/10 mr-1 text-center print:border-black">{roleLabel}</span>
                                                <span className="truncate font-bold flex-1 text-center text-sm">
                                                    {slot?.assigned_user ? (
                                                        isSplit ? (
                                                            <div className="flex flex-col items-center justify-center leading-tight">
                                                                <div className="flex items-center gap-1">
                                                                    <span>{slot.assigned_user}</span>
                                                                    <span className="text-orange-600 print:text-black">/</span>
                                                                    <span>{slot.secondary_user}</span>
                                                                </div>
                                                                <div className="text-[9px] text-orange-600 font-bold bg-orange-100 px-1 rounded-full print:border print:border-black print:bg-white print:text-black mt-0.5">
                                                                    Split Shift
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            slot.assigned_user
                                                        )
                                                    ) : (
                                                        <span className="text-red-500 print:text-black print:italic">-</span>
                                                    )}
                                                </span>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        ))}
                    </div>
                ))
            )}
        </div>

        {/* Dynamic Legend */}
        <div className="mt-8 flex flex-wrap justify-center gap-8 print:hidden">
            {systemRoles.map(role => {
                const style = getRoleStyle(role);
                const roleLabel = role.charAt(0).toUpperCase();
                return (
                    <div key={role} className="flex items-center gap-2">
                        <span className={`w-6 h-6 border rounded flex items-center justify-center font-bold text-xs ${style.iconBg} ${style.border} ${style.text}`}>
                            {roleLabel}
                        </span>
                        <span className="text-gray-600 font-medium">{formatRoleLabel(role)}</span>
                    </div>
                );
            })}
        </div>

      </div>
    </div>
  );
}
