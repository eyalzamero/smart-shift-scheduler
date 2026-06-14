"use client";
import { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { ArrowLeft, Check, X, LogIn, LogOut } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

const SHIFTS = ['morning', 'evening', 'night'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type EmployeeUser = {
  id: number;
  name: string;
  role: string;
};

export default function EmployeePage() {
  const [tzInput, setTzInput] = useState('');
  const [currentUser, setCurrentUser] = useState<EmployeeUser | null>(null);

  const [unavailable, setUnavailable] = useState<Set<string>>(new Set());
  const [dates, setDates] = useState<Date[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const arr = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      arr.push(d);
    }
    setDates(arr);
  }, []);

  const handleLogin = async () => {
    try {
        const res = await axios.post(`${API_BASE_URL}/login/`, { tz: tzInput });
        setCurrentUser(res.data);
    } catch (e) {
        alert('ID not found in the system. Please contact your manager.');
    }
  };

  const handleSubmit = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const promises = [];
      for (const dateObj of dates) {
        const dateStr = dateObj.toISOString().split('T')[0];
        for (const shift of SHIFTS) {
          const key = `${dateStr}|${shift}`;
          const isBusy = unavailable.has(key);
          
          promises.push(
            axios.post(`${API_BASE_URL}/availability/`, {
              user_id: currentUser.id,
              date: dateStr,
              shift_type: shift,
              is_available: !isBusy
            })
          );
        }
      }
      await Promise.all(promises);
      alert('Availability saved successfully!');
    } catch (e) {
      alert('Error saving availability.');
    } finally {
      setLoading(false);
    }
  };

  const toggleAvailability = (dateStr: string, shift: string) => {
    const key = `${dateStr}|${shift}`;
    const newSet = new Set(unavailable);
    if (newSet.has(key)) newSet.delete(key);
    else newSet.add(key);
    setUnavailable(newSet);
  };

  if (!currentUser) {
      return (
        <div dir="ltr" className="min-h-screen flex flex-col items-center justify-center bg-gray-50 font-sans">
            <div className="bg-white p-8 rounded-2xl shadow-xl w-96 text-center">
                <div className="flex justify-center mb-6">
                    <div className="bg-blue-100 p-3 rounded-full text-blue-600">
                        <LogIn size={32} />
                    </div>
                </div>
                <h1 className="text-2xl font-bold mb-6 text-gray-800">Employee Login</h1>
                <input 
                    type="text" 
                    placeholder="Enter ID Number"
                    className="w-full border border-gray-300 p-3 rounded-xl mb-4 text-center text-lg text-gray-900 bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={tzInput}
                    onChange={(e) => setTzInput(e.target.value)}
                />
                <button onClick={handleLogin} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 flex items-center justify-center gap-2 transition-colors">
                    Login
                </button>
                <Link href="/" className="inline-flex items-center gap-2 mt-6 text-gray-500 text-sm hover:text-gray-800 transition-colors">
                    <ArrowLeft size={16} />
                    Back to Home
                </Link>
            </div>
        </div>
      );
  }

  return (
    <div dir="ltr" className="min-h-screen bg-gray-50 p-4 md:p-8 font-sans">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-4">
                <h1 className="text-3xl font-bold text-gray-800">
                    Hi {currentUser.name}, <span className="text-gray-500">when are you available?</span>
                </h1>
            </div>
            <button 
                onClick={() => setCurrentUser(null)} 
                className="flex items-center gap-2 text-red-500 text-sm hover:bg-red-50 px-4 py-2 rounded-lg transition-colors font-medium border border-transparent hover:border-red-100"
            >
                <LogOut size={16} />
                Logout
            </button>
        </div>

        <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-200">
            <div className="grid grid-cols-8 border-b border-gray-200 bg-gray-100 text-gray-600 font-bold text-sm">
                <div className="p-4 text-center border-r border-gray-200 uppercase tracking-wider text-xs flex items-center justify-center">Shift</div>
                {dates.map((d, i) => (
                    <div key={i} className="p-3 text-center border-r border-gray-200 last:border-0">
                        <div className="text-gray-800">{DAYS_EN[d.getDay()]}</div>
                        <div className="text-xs font-normal text-gray-500">{d.getDate()}/{d.getMonth()+1}</div>
                    </div>
                ))}
            </div>

            {SHIFTS.map((shift) => (
                <div key={shift} className="grid grid-cols-8 border-b border-gray-200 last:border-0">
                    <div className="p-4 font-bold text-gray-700 bg-gray-50 flex items-center justify-center border-r border-gray-200 capitalize tracking-wide">
                        {shift}
                    </div>
                    {dates.map((dateObj, i) => {
                        const dateStr = dateObj.toISOString().split('T')[0];
                        const isBusy = unavailable.has(`${dateStr}|${shift}`);
                        
                        return (
                            <button
                                key={i}
                                onClick={() => toggleAvailability(dateStr, shift)}
                                className={`h-20 border-r border-gray-200 last:border-0 transition-all flex flex-col items-center justify-center group relative
                                    ${isBusy ? 'bg-red-50 hover:bg-red-100' : 'bg-white hover:bg-emerald-50'}`}
                            >
                                {isBusy ? (
                                    <>
                                        <X size={28} className="text-red-500 group-hover:scale-110 transition-transform" />
                                        <span className="text-[10px] font-bold text-red-600 mt-1">Unavailable</span>
                                    </>
                                ) : (
                                    <>
                                        <Check size={28} className="text-gray-200 group-hover:text-emerald-500 group-hover:scale-110 transition-all" />
                                        <span className="text-[10px] font-bold text-emerald-600 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Available</span>
                                    </>
                                )}
                            </button>
                        );
                    })}
                </div>
            ))}

            <div className="p-6 bg-gray-50 flex justify-end border-t border-gray-200">
                <button 
                    onClick={handleSubmit}
                    disabled={loading}
                    className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold text-lg hover:bg-blue-700 disabled:opacity-50 shadow-lg flex items-center gap-2 transition-all"
                >
                    {loading ? (
                        <>
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            Saving...
                        </>
                    ) : (
                        <>
                            <Check size={20} />
                            Save Availability
                        </>
                    )}
                </button>
            </div>
        </div>
      </div>
    </div>
  );
}
