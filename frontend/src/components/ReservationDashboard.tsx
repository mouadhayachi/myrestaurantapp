'use client';

import { useState, useEffect, useMemo } from 'react';
import BranchSelector, { Branch } from './BranchSelector';

const TIME_SLOTS = [
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30', '22:00', '22:30'
];

interface Table {
  _id: string;
  tableNumber: number;
  capacity: number;
}

interface ReservationData {
  _id: string;
  branchId: string;
  tableIds?: string[];
  tableId?: string; 
  customerName: string;
  customerPhone: string;
  partySize: number;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
}

export default function ReservationDashboard() {
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  const [reservations, setReservations] = useState<ReservationData[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // NEW: Real-time clock for "Ongoing" status
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selectedBranch) return;

    setIsLoading(true);

    Promise.all([
      fetch(`http://localhost:4000/api/tables?branchId=${selectedBranch._id}`).then(res => res.ok ? res.json() : []),
      fetch(`http://localhost:4000/api/reservations`).then(res => res.ok ? res.json() : [])
    ])
      .then(([tablesData, reservationsData]) => {
        if (Array.isArray(tablesData)) setTables(tablesData);
        
        if (Array.isArray(reservationsData)) {
          const filteredReservations = reservationsData.filter(r => 
            (r.branchId === selectedBranch._id || r.branchId?._id === selectedBranch._id) && 
            r.date === selectedDate
          );
          filteredReservations.sort((a, b) => a.startTime.localeCompare(b.startTime));
          setReservations(filteredReservations);
        }
      })
      .catch(err => console.error("Failed to load dashboard data:", err))
      .finally(() => setIsLoading(false));

  }, [selectedBranch, selectedDate]);

  // ==========================================
  // TIMELINE CHART DATA ENGINE
  // ==========================================
  const timelineData = useMemo(() => {
    const totalTables = tables.length;
    if (totalTables === 0) return [];

    return TIME_SLOTS.map(slot => {
      const [slotH, slotM] = slot.split(':').map(Number);
      const slotMin = slotH * 60 + slotM;

      let occupiedTablesCount = 0;

      reservations.forEach(res => {
        if (res.status !== 'Confirmed') return;
        
        const [startH, startM] = res.startTime.split(':').map(Number);
        const [endH, endM] = res.endTime.split(':').map(Number);
        const resStartMin = startH * 60 + startM;
        const resEndMin = endH * 60 + endM;

        if (slotMin >= resStartMin && slotMin < resEndMin) {
          const ids = res.tableIds || (res.tableId ? [res.tableId] : []);
          occupiedTablesCount += ids.length || 1; 
        }
      });

      return {
        time: slot,
        occupied: occupiedTablesCount,
        available: totalTables - occupiedTablesCount,
        percentage: (occupiedTablesCount / totalTables) * 100
      };
    });
  }, [reservations, tables]);

  // Helper to map Table IDs to Table Numbers
  const getTableNumbers = (res: ReservationData) => {
    const ids = res.tableIds || (res.tableId ? [res.tableId] : []);
    if (ids.length === 0) return 'Pending';

    const numbers = ids.map(id => {
      const table = tables.find(t => t._id === id);
      return table ? table.tableNumber : '?';
    });

    return `Table ${numbers.join(' & ')}`;
  };

  // Helper to check if a reservation is happening right now
  const isReservationOngoing = (res: ReservationData) => {
    if (res.status !== 'Confirmed') return false;

    // Check if it's today
    const year = currentTime.getFullYear();
    const month = String(currentTime.getMonth() + 1).padStart(2, '0');
    const day = String(currentTime.getDate()).padStart(2, '0');
    const todayYYYYMMDD = `${year}-${month}-${day}`;
    
    if (res.date !== todayYYYYMMDD) return false;

    // Check if current time is within the reservation window
    const currentMins = currentTime.getHours() * 60 + currentTime.getMinutes();
    const [startH, startM] = res.startTime.split(':').map(Number);
    const [endH, endM] = res.endTime.split(':').map(Number);
    const startMin = startH * 60 + startM;
    const endMin = endH * 60 + endM;

    return currentMins >= startMin && currentMins < endMin;
  };

  if (!selectedBranch) {
    return (
      <BranchSelector 
        onSelect={setSelectedBranch} 
        title="Manager Dashboard" 
        subtitle="Select a branch to view reservations" 
      />
    );
  }

  const totalGuests = reservations.reduce((sum, r) => sum + r.partySize, 0);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      
      {/* HEADER */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 sticky top-0 z-20 shadow-sm">
        <div>
          <h1 className="text-2xl font-black uppercase text-slate-900 tracking-tight leading-none">
            {selectedBranch.name.split(',')[0]}
          </h1>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mt-1">
            Reservations Dashboard
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input 
            type="date" 
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="p-2 border-2 border-slate-200 rounded-lg bg-slate-50 text-slate-900 font-bold focus:border-black focus:ring-0 focus:outline-none transition-colors"
          />
          <button 
            onClick={() => setSelectedBranch(null)}
            className="px-4 py-2 border-2 border-slate-200 text-slate-600 font-bold uppercase text-xs rounded-lg hover:bg-slate-100 active:scale-95 transition-all"
          >
            Switch Branch
          </button>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="flex-1 p-4 sm:p-6 max-w-7xl mx-auto w-full">
        
        {/* STATS ROW */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Total Bookings</p>
            <p className="text-3xl font-black text-slate-900">{reservations.length}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Total Guests</p>
            <p className="text-3xl font-black text-slate-900">{totalGuests}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm col-span-2 flex flex-col justify-center">
             <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Total Capacity</p>
             <p className="text-xl font-bold text-slate-700"><span className="text-3xl font-black text-slate-900">{tables.length}</span> Tables in Branch</p>
          </div>
        </div>

        {/* OCCUPANCY CHART */}
        {!isLoading && tables.length > 0 && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm mb-8 overflow-hidden">
            <div className="flex justify-between items-end mb-6">
              <div>
                <h2 className="text-lg font-black uppercase text-slate-900">Daily Occupancy Timeline</h2>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Available vs Reserved Tables</p>
              </div>
              <div className="flex gap-4 text-xs font-bold uppercase tracking-widest text-slate-500">
                <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-green-400"></div> Available</div>
                <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-slate-800"></div> Reserved</div>
              </div>
            </div>

            <div className="overflow-x-auto pb-4 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-slate-100 [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full">
              <div className="flex min-w-max gap-1 h-48 items-end relative">
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20">
                  <div className="border-t-2 border-dashed border-slate-300 w-full h-0"></div>
                  <div className="border-t-2 border-dashed border-slate-300 w-full h-0"></div>
                  <div className="border-t-2 border-slate-300 w-full h-0"></div>
                </div>

                {timelineData.map((data, index) => (
                  <div key={index} className="flex flex-col items-center group w-12 shrink-0 h-full justify-end z-10">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute top-0 bg-slate-900 text-white text-xs font-bold p-2 rounded shadow-xl pointer-events-none z-50 transform -translate-y-2 whitespace-nowrap">
                      {data.time}<br/>
                      <span className="text-green-400">{data.available} Free</span> / <span className="text-red-300">{data.occupied} Busy</span>
                    </div>

                    <div className="w-8 h-40 bg-green-400 rounded-t-md relative overflow-hidden flex flex-col justify-end group-hover:ring-2 group-hover:ring-slate-400 transition-all cursor-crosshair">
                      <div 
                        className="w-full bg-slate-800 transition-all duration-500 rounded-t-sm"
                        style={{ height: `${data.percentage}%` }}
                      ></div>
                    </div>

                    <span className={`text-[10px] font-bold mt-2 ${data.time.endsWith(':00') ? 'text-slate-600' : 'text-slate-400'}`}>
                      {data.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* RESERVATIONS LIST */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-900 rounded-full animate-spin mb-4"></div>
            <p className="text-slate-500 font-bold uppercase tracking-widest text-sm">Loading Schedule...</p>
          </div>
        ) : reservations.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center shadow-sm">
            <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
              </svg>
            </div>
            <h3 className="text-xl font-black text-slate-900 mb-1">No Reservations</h3>
            <p className="text-slate-500 font-medium">There are no bookings for {selectedDate}.</p>
          </div>
        ) : (
          <div>
            <h2 className="text-lg font-black uppercase text-slate-900 mb-4 ml-1">Guest List</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {reservations.map((res) => {
                const isOngoing = isReservationOngoing(res);
                
                return (
                  <div 
                    key={res._id} 
                    className={`relative p-5 rounded-2xl overflow-hidden group transition-all duration-300 ${
                      isOngoing 
                        ? 'bg-yellow-50 border-2 border-yellow-300 shadow-md ring-2 ring-yellow-400/20' 
                        : 'bg-white border border-slate-200 shadow-sm hover:shadow-md'
                    }`}
                  >
                    
                    {/* Status Indicator Bar */}
                    <div className={`absolute top-0 left-0 w-1.5 h-full ${
                      isOngoing ? 'bg-yellow-500' : res.status === 'Confirmed' ? 'bg-green-500' : 'bg-slate-300'
                    }`} />
                    
                    <div className="pl-3">
                      <div className="flex justify-between items-start mb-3">
                        <div className={`px-3 py-1 rounded-lg text-lg font-black tracking-wider shadow-sm ${
                          isOngoing ? 'bg-yellow-400 text-yellow-950' : 'bg-slate-900 text-white'
                        }`}>
                          {res.startTime}
                        </div>
                        <div className="text-right">
                          <div className={`text-xs font-bold uppercase tracking-widest mb-0.5 ${isOngoing ? 'text-yellow-700' : 'text-slate-400'}`}>Assigned</div>
                          <div className={`font-black ${isOngoing ? 'text-yellow-950' : 'text-slate-900'}`}>{getTableNumbers(res)}</div>
                        </div>
                      </div>

                      <div className="mb-4">
                        <h2 className={`text-xl font-bold leading-tight ${isOngoing ? 'text-yellow-950' : 'text-slate-900'}`}>{res.customerName}</h2>
                        <p className={`font-medium text-sm mt-0.5 ${isOngoing ? 'text-yellow-800' : 'text-slate-500'}`}>{res.customerPhone}</p>
                      </div>

                      <div className={`flex items-center justify-between pt-4 border-t ${isOngoing ? 'border-yellow-200' : 'border-slate-100'}`}>
                        <div className={`flex items-center gap-1.5 font-bold ${isOngoing ? 'text-yellow-800' : 'text-slate-600'}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={`w-5 h-5 ${isOngoing ? 'text-yellow-600' : 'text-slate-400'}`}>
                            <path fillRule="evenodd" d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z" clipRule="evenodd" />
                          </svg>
                          {res.partySize} {res.partySize === 1 ? 'Guest' : 'Guests'}
                        </div>
                        
                        <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md ${
                          isOngoing 
                            ? 'bg-yellow-200 text-yellow-900 animate-pulse shadow-sm' 
                            : res.status === 'Confirmed' 
                              ? 'bg-green-50 text-green-700' 
                              : 'bg-slate-100 text-slate-500'
                        }`}>
                          {isOngoing ? 'Ongoing' : res.status}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}