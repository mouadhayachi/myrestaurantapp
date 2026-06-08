'use client';

import { useState, useEffect } from 'react';
import BranchSelector, { Branch } from './BranchSelector';

const TIME_SLOTS = [
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30'
];

interface ReservationResult {
  _id: string;
  customerName: string;
  customerPhone: string;
  date: string;
  startTime: string;
  status: string;
  partySize: number;
}

export default function ReservationForm() {
  const [viewMode, setViewMode] = useState<'landing' | 'new'>('landing');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<ReservationResult[] | null>(null);

  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [minDate, setMinDate] = useState('');
  const [maxDate, setMaxDate] = useState('');
  
  const [formState, setFormState] = useState({
    customerName: '',
    customerPhone: '',
    partySize: 2,
    date: '',
    startTime: ''
  });

  const [suggestedSlots, setSuggestedSlots] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const today = new Date();
    const nextMonth = new Date();
    nextMonth.setMonth(today.getMonth() + 1);
    setMinDate(today.toISOString().split('T')[0]);
    setMaxDate(nextMonth.toISOString().split('T')[0]);
  }, []);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const response = await fetch('http://localhost:4000/api/reservations');
      const data = await response.json();
      
      if (Array.isArray(data)) {
        const queryLower = searchQuery.toLowerCase().trim();
        const filtered = data.filter((r: ReservationResult) => 
          (r._id && r._id.toLowerCase().includes(queryLower)) ||
          (r.customerName && r.customerName.toLowerCase().includes(queryLower)) ||
          (r.customerPhone && r.customerPhone.includes(queryLower))
        );
        
        // Sort the filtered results by date and time (newest first)
        filtered.sort((a, b) => {
          const dateA = new Date(`${a.date}T${a.startTime}:00`).getTime();
          const dateB = new Date(`${b.date}T${b.startTime}:00`).getTime();
          return dateB - dateA; // Descending order
        });

        setSearchResults(filtered);
      } else {
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Search failed:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleCancelReservation = async (id: string) => {
    const confirmCancel = window.confirm("Are you sure you want to cancel this reservation? This action cannot be undone.");
    if (!confirmCancel) return;

    try {
      const response = await fetch(`http://localhost:4000/api/reservations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Canceled' }),
      });

      if (response.ok) {
        setSearchResults(prev => 
          prev?.map(r => r._id === id ? { ...r, status: 'Canceled' } : r) || null
        );
      } else {
        alert('Failed to cancel the reservation. It might be too late or an error occurred.');
      }
    } catch (error) {
      console.error('Cancel error:', error);
      alert('Network error. Could not cancel the reservation.');
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormState(prev => ({ ...prev, [name]: value }));
    
    if (errorMessage) setErrorMessage('');
    if (suggestedSlots.length > 0) setSuggestedSlots([]);
    if (successMessage) setSuccessMessage('');
  };

  const handleSlotClick = (slot: string) => {
    setFormState(prev => ({ ...prev, startTime: slot }));
    setErrorMessage('');
    setSuggestedSlots([]);
    setIsModalOpen(true);
  };

  const submitReservation = async (e?: React.FormEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();
    
    setIsSubmitting(true);
    setErrorMessage('');
    setSuccessMessage('');
    setSuggestedSlots([]);

    const payload = {
      branchId: selectedBranch?._id, 
      customerName: formState.customerName,
      customerPhone: formState.customerPhone,
      partySize: Number(formState.partySize),
      date: formState.date,
      startTime: formState.startTime,
    };

    try {
      const response = await fetch('http://localhost:4000/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        setIsModalOpen(false);
        setErrorMessage(data.message || 'Failed to make reservation.');
        if (data.suggestedSlots) {
          const validSuggestions = data.suggestedSlots.filter((slot: string) => TIME_SLOTS.includes(slot));
          setSuggestedSlots(validSuggestions);
        }
        return;
      }

      setSuccessMessage(`Reservation confirmed for ${data.customerName} on ${data.date} at ${data.startTime}!`);
      setIsModalOpen(false); 
      
      setFormState({
        customerName: '',
        customerPhone: '',
        partySize: 2,
        date: '',
        startTime: ''
      });

    } catch (error) {
      console.error(error); 
      setErrorMessage('Network error. Please try again later.');
      setIsModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ==========================================
  // VIEW 1: LANDING & SEARCH SCREEN
  // ==========================================
  if (viewMode === 'landing') {
    return (
      <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-black">
        <h2 className="text-3xl font-black text-black uppercase mb-6 text-center tracking-tight">Reservations</h2>
        
        <div className="space-y-4 mb-8">
          <label className="block text-sm font-black text-black uppercase tracking-widest">Find Existing Booking</label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ID, Phone, or Full Name..."
            className="w-full p-4 border-2 border-black rounded-lg text-black font-bold placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-black transition-all"
          />
          <button
            onClick={handleSearch}
            disabled={isSearching || !searchQuery.trim()}
            className="w-full py-4 bg-white border-2 border-black text-black font-black uppercase tracking-wider rounded-xl hover:bg-slate-100 active:scale-95 disabled:opacity-50 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>

          {/* SEARCH RESULTS AREA */}
          {searchResults !== null && (
            <div className="mt-6 border-t-2 border-black pt-6">
              <p className="text-sm font-black text-black uppercase tracking-widest mb-4">Results ({searchResults.length})</p>
              {searchResults.length === 0 ? (
                <div className="p-4 bg-slate-100 border-2 border-black rounded-lg">
                  <p className="text-sm font-bold text-black text-center">No reservations found.</p>
                </div>
              ) : (
                <div className="space-y-4 max-h-80 overflow-y-auto pr-2">
                  {searchResults.map((res) => {
                    const now = new Date();
                    const resDateTime = new Date(`${res.date}T${res.startTime}:00`);
                    const diffMs = resDateTime.getTime() - now.getTime();
                    const hoursLeft = diffMs / (1000 * 60 * 60);
                    
                    let displayStatus = res.status || 'Confirmed';
                    const isCanceled = displayStatus.toLowerCase() === 'canceled' || displayStatus.toLowerCase() === 'cancelled';
                    
                    if (!isCanceled && diffMs < 0) {
                      displayStatus = 'Completed';
                    }

                    const canCancel = !isCanceled && displayStatus !== 'Completed' && hoursLeft > 24;

                    let statusStyles = 'bg-white';
                    if (displayStatus === 'Completed') statusStyles = 'bg-slate-300';
                    else if (isCanceled) statusStyles = 'bg-red-300';
                    else if (displayStatus === 'Confirmed') statusStyles = 'bg-green-300';

                    return (
                      <div key={res._id} className="p-4 bg-white border-2 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                        <div className="flex justify-between items-start mb-2">
                          <div className="font-black text-black text-lg uppercase leading-tight pr-2">{res.customerName}</div>
                          <div className={`text-xs font-black text-black px-2 py-1 rounded border-2 border-black uppercase tracking-wider ${statusStyles}`}>
                            {displayStatus}
                          </div>
                        </div>
                        <div className="text-sm font-bold text-black border-b border-black pb-2 mb-2">{res.customerPhone}</div>
                        <div className="flex justify-between text-sm font-bold text-black">
                          <span>{res.date}</span>
                          <span className="font-black">{res.startTime}</span>
                        </div>
                        <div className="flex justify-between items-end mt-4">
                          <div className="text-xs font-bold text-black uppercase tracking-widest opacity-60">
                            ID: {res._id.slice(-6)}
                          </div>
                          {canCancel && (
                            <button
                              onClick={() => handleCancelReservation(res._id)}
                              className="px-4 py-2 bg-white border-2 border-black text-black font-black uppercase text-xs tracking-wider rounded-lg hover:bg-red-100 active:scale-95 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                            >
                              Cancel Booking
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="relative flex items-center py-4">
          <div className="flex-grow border-t-2 border-black"></div>
          <span className="flex-shrink-0 mx-4 text-black font-black uppercase tracking-widest">OR</span>
          <div className="flex-grow border-t-2 border-black"></div>
        </div>

        <button
          onClick={() => setViewMode('new')}
          className="w-full mt-4 py-5 bg-white border-4 border-black text-black font-black uppercase tracking-widest rounded-xl hover:bg-slate-100 active:scale-[0.98] transition-all shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]"
        >
          Create New Reservation
        </button>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: BRANCH SELECTOR
  // ==========================================
  if (!selectedBranch) {
    return (
      <div className="max-w-6xl mx-auto pt-6 px-6 flex flex-col min-h-screen">
        <button 
          onClick={() => {
            setViewMode('landing');
            setSearchResults(null);
            setSearchQuery('');
          }}
          className="self-start mb-6 text-black font-black uppercase tracking-wider border-b-2 border-black pb-1 hover:opacity-60 transition-opacity flex items-center gap-2"
        >
          ← Back to Search
        </button>
        <BranchSelector 
          onSelect={setSelectedBranch} 
          title="Book a Table" 
          subtitle="Select a location for your reservation" 
        />
      </div>
    );
  }

  // ==========================================
  // VIEW 3: RESERVATION FORM & SUCCESS
  // ==========================================
  return (
    <>
      <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-black">
        
        <div className="flex justify-between items-center mb-6 border-b-2 border-black pb-4">
          <div>
            <h2 className="text-2xl font-black text-black uppercase tracking-tight">Book a Table</h2>
            <p className="text-sm text-black font-bold uppercase tracking-wider">{selectedBranch.name}</p>
          </div>
          {!successMessage && (
            <button 
              onClick={() => {
                setSelectedBranch(null);
                setSuccessMessage('');
                setErrorMessage('');
                setSuggestedSlots([]);
              }}
              className="text-xs font-black uppercase border-2 border-black text-black px-3 py-1.5 hover:bg-slate-100 active:scale-95 transition-all rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              Change
            </button>
          )}
        </div>
        
        {/* CONDITIONAL RENDER: Show Success View OR Form */}
        {successMessage ? (
          <div className="py-4 flex flex-col items-center text-center animate-in fade-in duration-300">
            <div className="w-20 h-20 bg-green-300 border-4 border-black text-black rounded-full flex items-center justify-center mb-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={4} stroke="currentColor" className="w-10 h-10">
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
              </svg>
            </div>
            
            <h3 className="text-3xl font-black text-black mb-4 uppercase tracking-tight">Confirmed!</h3>
            <p className="text-black font-bold text-lg mb-8 leading-relaxed px-2">
              {successMessage}
            </p>

            <div className="bg-white border-2 border-black rounded-xl p-5 mb-8 text-left w-full shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <p className="text-sm font-black text-black mb-2 uppercase tracking-widest border-b-2 border-black pb-2">Important Policy</p>
              <p className="text-sm text-black font-bold leading-relaxed">
                After 15 minutes if no show up, the reservation will be automatically canceled and no reimbursement. Cancellation can be done before 24H.
              </p>
            </div>

            <button
              onClick={() => {
                setSuccessMessage('');
                setSelectedBranch(null); 
                setViewMode('landing');
              }}
              className="w-full bg-white border-4 border-black text-black font-black uppercase tracking-wide py-4 rounded-xl active:scale-[0.98] hover:bg-slate-100 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submitReservation} className="space-y-5 text-black">
            <div>
              <label className="block text-xs font-black text-black mb-2 uppercase tracking-widest">Name</label>
              <input 
                type="text" 
                name="customerName" 
                value={formState.customerName}
                onChange={handleInputChange}
                required 
                placeholder="e.g., Jane Doe" 
                className="w-full p-3.5 border-2 border-black rounded-lg bg-white text-black font-bold placeholder-gray-400 focus:ring-0 focus:outline-none transition-colors" 
              />
            </div>

            <div>
              <label className="block text-xs font-black text-black mb-2 uppercase tracking-widest">Phone Number</label>
              <input 
                type="tel" 
                name="customerPhone" 
                value={formState.customerPhone}
                onChange={handleInputChange}
                required 
                placeholder="+216 55 123 456" 
                className="w-full p-3.5 border-2 border-black rounded-lg bg-white text-black font-bold placeholder-gray-400 focus:ring-0 focus:outline-none transition-colors" 
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black text-black mb-2 uppercase tracking-widest">Guests</label>
                <select 
                  name="partySize" 
                  value={formState.partySize}
                  onChange={handleInputChange}
                  required 
                  className="w-full p-3.5 border-2 border-black rounded-lg bg-white text-black font-bold focus:ring-0 focus:outline-none transition-colors"
                >
                  <option value="1">1 Person</option>
                  <option value="2">2 People</option>
                  <option value="3">3 People</option>
                  <option value="4">4 People</option>
                  <option value="5">5 People</option>
                  <option value="6">6 People</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-black mb-2 uppercase tracking-widest">Time</label>
                <select 
                  name="startTime" 
                  value={formState.startTime}
                  onChange={handleInputChange}
                  required 
                  className="w-full p-3.5 border-2 border-black rounded-lg bg-white text-black font-bold focus:ring-0 focus:outline-none transition-colors"
                >
                  <option value="" disabled>Select Time</option>
                  {TIME_SLOTS.map((time) => (
                    <option key={time} value={time}>{time}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-black mb-2 uppercase tracking-widest">Date</label>
              <input 
                type="date" 
                name="date" 
                value={formState.date}
                onChange={handleInputChange}
                required 
                min={minDate} 
                max={maxDate} 
                className="w-full p-3.5 border-2 border-black rounded-lg bg-white text-black font-bold focus:ring-0 focus:outline-none transition-colors" 
              />
            </div>

            {errorMessage && (
              <div className="mt-4 p-5 bg-white text-black rounded-xl border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <p className="font-black uppercase">{errorMessage}</p>
                {suggestedSlots.length > 0 && (
                  <div className="mt-4 pt-4 border-t-2 border-black">
                    <p className="text-xs font-black uppercase tracking-widest text-black mb-3">Available Alternative Times</p>
                    <div className="grid grid-cols-3 gap-2">
                      {suggestedSlots.map(slot => (
                        <button 
                          key={slot} 
                          type="button"
                          onClick={() => handleSlotClick(slot)}
                          className="py-3 bg-white hover:bg-slate-100 active:scale-95 transition-all border-2 border-black text-black font-black rounded-lg text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full mt-8 bg-white border-4 border-black disabled:opacity-50 text-black font-black uppercase tracking-widest py-4 rounded-xl hover:bg-slate-100 active:scale-[0.98] transition-all shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]"
            >
              {isSubmitting ? 'Checking...' : 'Check Availability'}
            </button>
          </form>
        )}
      </div>

      {/* CONFIRMATION MODAL OVERLAY */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-white/90 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
          <div className="bg-white p-6 md:p-8 w-full max-w-sm rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-black border-4 border-black relative flex flex-col">
            
            <h3 className="text-3xl font-black text-center mb-1 uppercase tracking-tight">Confirm Time</h3>
            <p className="text-black text-center text-xs font-black mb-6 uppercase tracking-widest opacity-60">Review Details</p>
            
            <div className="bg-white border-2 border-black rounded-2xl p-5 space-y-4 mb-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex justify-between items-center border-b-2 border-black pb-2">
                <span className="text-black text-xs font-black uppercase tracking-widest">Branch</span>
                <span className="font-black text-sm text-right">{selectedBranch.name.split(',')[0]}</span>
              </div>
              <div className="flex justify-between items-center border-b-2 border-black pb-2">
                <span className="text-black text-xs font-black uppercase tracking-widest">Date</span>
                <span className="font-black text-sm">{formState.date}</span>
              </div>
              <div className="flex justify-between items-center bg-white border-2 border-black text-black p-3 rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <span className="text-black text-xs font-black uppercase tracking-widest">Time</span>
                <span className="font-black text-xl">{formState.startTime}</span>
              </div>
              <div className="flex justify-between items-center pt-2">
                <span className="text-black text-xs font-black uppercase tracking-widest">Guests</span>
                <span className="font-black text-sm">{formState.partySize} {formState.partySize == 1 ? 'Person' : 'People'}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="flex-1 rounded-xl bg-white border-2 border-black text-black py-4 font-black uppercase tracking-wider hover:bg-slate-100 active:scale-95 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              >
                Cancel
              </button>
              <button 
                onClick={() => submitReservation()} 
                disabled={isSubmitting}
                className="flex-1 rounded-xl bg-black border-2 border-black text-white py-4 font-black uppercase tracking-wider active:scale-95 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)]"
              >
                {isSubmitting ? 'Booking...' : 'Book Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}