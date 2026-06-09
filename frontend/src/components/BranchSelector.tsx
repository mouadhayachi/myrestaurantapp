'use client';

import { useState, useEffect } from 'react';

export interface Branch {
  _id: string;
  name: string;
  isActive: boolean;
  address?: string;
  openingTime?: string;
  closingTime?: string;
  closingDay?: string;
}

interface BranchSelectorProps {
  onSelect: (branch: Branch) => void;
  title?: string;
  subtitle?: string;
}

export default function BranchSelector({ 
  onSelect, 
  title = "Select a Branch", 
  subtitle = "Choose a location" 
}: BranchSelectorProps) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  // Get the current day of the week (e.g., "Monday", "Tuesday")
  const currentDay = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  useEffect(() => {
    fetch('http://localhost:4000/api/branches')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          // Only show active branches
          setBranches(data.filter(b => b.isActive));
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch branches:', err);
        setLoading(false);
      });
  }, []);

  // Helper to calculate last reservation (1 hour before close, handles post-midnight e.g. 27:00 → 02:00)
  const calculateLastReservation = (closingTime?: string) => {
    if (!closingTime) return null; // no hours set — open 24h
    const [hours, minutes] = closingTime.split(':').map(Number);
    const lastHour = (hours - 1) % 24;
    return `${String(lastHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  };

  return (
    <div className="flex-1 flex flex-col items-center pt-8 sm:pt-12 px-4 sm:px-8 min-h-[calc(100dvh-64px)] bg-slate-50 w-full">
      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
          {title}
        </h1>
        <p className="text-slate-500 text-sm sm:text-base font-medium">
          {subtitle}
        </p>
      </div>
      
      {loading ? (
        <div className="text-slate-500 font-bold animate-pulse text-lg">Loading active branches...</div>
      ) : branches.length === 0 ? (
        <div className="text-slate-500 font-bold text-lg">No branches available.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 w-full max-w-6xl">
          {branches.map(branch => {
            const [branchName, branchCity] = branch.name.includes(',') 
              ? branch.name.split(',').map(s => s.trim()) 
              : [branch.name, ''];

            // Check if today is one of the closing days (exact match after splitting comma-separated list)
            const isClosedToday = branch.closingDay
              ? branch.closingDay.split(',').map(d => d.trim()).includes(currentDay)
              : false;

            return (
              <button
                key={branch._id}
                disabled={isClosedToday}
                onClick={() => onSelect(branch)}
                className={`group flex flex-col p-4 sm:p-5 rounded-2xl border-2 transition-all duration-200 text-left w-full relative overflow-hidden ${
                  isClosedToday 
                    ? 'bg-red-50/40 border-red-200 cursor-not-allowed opacity-90' 
                    : 'bg-white border-slate-200 shadow-sm hover:border-slate-900 hover:shadow-lg active:bg-slate-50 active:scale-[0.98]'
                }`}
              >
                {/* CLOSED BADGE */}
                {isClosedToday && (
                  <div className="absolute top-4 right-4 bg-red-100 text-red-700 text-[10px] sm:text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-lg flex items-center gap-1.5 border border-red-200 shadow-sm z-10">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                      <path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zm-1.72 6.97a.75.75 0 10-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 101.06 1.06L12 13.06l1.72 1.72a.75.75 0 101.06-1.06L13.06 12l1.72-1.72a.75.75 0 10-1.06-1.06L12 10.94l-1.72-1.72z" clipRule="evenodd" />
                    </svg>
                    Closed Today
                  </div>
                )}

                {/* TOP: Icon and Name */}
                <div className="flex items-center w-full mb-4 pr-24">
                  <div className={`p-3 rounded-full mr-4 shrink-0 transition-colors duration-200 ${
                    isClosedToday 
                      ? 'bg-red-100 text-red-400' 
                      : 'bg-slate-100 text-slate-500 group-hover:bg-slate-900 group-hover:text-white'
                  }`}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5 sm:w-6 sm:h-6">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className={`text-base sm:text-lg font-bold transition-colors leading-tight mb-0.5 ${
                      isClosedToday ? 'text-red-900' : 'text-slate-900 group-hover:text-black'
                    }`}>
                      {branchName}
                    </h2>
                    {branchCity && (
                      <p className={`text-xs font-bold uppercase tracking-wider ${
                        isClosedToday ? 'text-red-400' : 'text-slate-400'
                      }`}>
                        {branchCity}
                      </p>
                    )}
                  </div>
                </div>

                {/* BOTTOM: Expanded Details */}
                <div className={`w-full pt-4 space-y-3 mt-auto border-t ${
                  isClosedToday ? 'border-red-100' : 'border-slate-100'
                }`}>
                  
                  {/* Address */}
                  {branch.address && (
                    <div className={`flex items-start gap-2 ${
                      isClosedToday ? 'text-red-500/70' : 'text-slate-500'
                    }`}>
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 mt-0.5 shrink-0 opacity-70">
                        <path fillRule="evenodd" d="M11.54 22.351l.07.04.028.016a.76.76 0 00.723 0l.028-.015.071-.041a16.975 16.975 0 001.144-.742 19.58 19.58 0 002.683-2.282c1.944-1.99 3.963-4.98 3.963-8.827a8.25 8.25 0 00-16.5 0c0 3.846 2.02 6.837 3.963 8.827a19.58 19.58 0 002.682 2.282 16.975 16.975 0 001.145.742zM12 13.5a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                      </svg>
                      <span className="text-sm font-medium leading-tight">{branch.address}</span>
                    </div>
                  )}

                  {/* Hours & Last Reservation */}
                  <div className="flex items-center justify-between text-sm">
                    <div className={`flex items-center gap-1.5 font-bold ${
                      isClosedToday ? 'text-red-600/70' : 'text-slate-600'
                    }`}>
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 opacity-70">
                        <path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zM12.75 6a.75.75 0 00-1.5 0v6c0 .414.336.75.75.75h4.5a.75.75 0 000-1.5h-3.75V6z" clipRule="evenodd" />
                      </svg>
                      {branch.openingTime && branch.closingTime
                        ? `${branch.openingTime} – ${branch.closingTime}`
                        : <span className="text-emerald-600 font-black text-xs uppercase tracking-widest">Open 24 / 7</span>
                      }
                    </div>
                    {(() => {
                      const lastBooking = calculateLastReservation(branch.closingTime);
                      return lastBooking ? (
                        <div className={`text-[10px] sm:text-xs font-black uppercase tracking-wider px-2 py-1 rounded-md border ${
                          isClosedToday
                            ? 'text-red-700 bg-red-100 border-red-200'
                            : 'text-green-600 bg-green-50 border-green-200'
                        }`}>
                          Last Booking: {lastBooking}
                        </div>
                      ) : (
                        <div className="text-[10px] sm:text-xs font-black uppercase tracking-wider px-2 py-1 rounded-md border text-emerald-600 bg-emerald-50 border-emerald-200">
                          No cutoff
                        </div>
                      );
                    })()}
                  </div>

                  {/* Closing Days */}
                  <div className={`flex items-center gap-1.5 text-sm font-bold ${
                    isClosedToday ? 'text-red-600' : 'text-slate-600'
                  }`}>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={`w-4 h-4 ${isClosedToday ? 'text-red-500' : 'text-red-400'}`}>
                      <path fillRule="evenodd" d="M6.75 2.25A.75.75 0 017.5 3v1.5h9V3A.75.75 0 0118 3v1.5h.75a3 3 0 013 3v11.25a3 3 0 01-3 3H5.25a3 3 0 01-3-3V7.5a3 3 0 013-3H6V3a.75.75 0 01.75-.75zm13.5 9a1.5 1.5 0 00-1.5-1.5H5.25a1.5 1.5 0 00-1.5 1.5v7.5a1.5 1.5 0 001.5 1.5h13.5a1.5 1.5 0 001.5-1.5v-7.5z" clipRule="evenodd" />
                    </svg>
                    <span className={isClosedToday ? 'text-red-500/70' : 'text-slate-400 font-medium'}>Closed:</span> 
                    <span className={isClosedToday ? 'text-red-700' : 'text-red-500'}>{branch.closingDay || 'None'}</span>
                  </div>

                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}