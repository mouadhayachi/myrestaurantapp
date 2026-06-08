'use client';

import { useEffect, useState } from 'react';
import io from 'socket.io-client';

interface QueueStatus {
  waiting: number;
  timeEstimate: number;
}

export default function QueuePage() {
  const [status, setStatus] = useState<QueueStatus>({ waiting: 0, timeEstimate: 0 });
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Initialize inside useEffect to ensure it only runs on the client
    const socket = io('http://localhost:4000');

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('queue-status', (data: QueueStatus) => setStatus(data));

    // Cleanup: Disconnect when the component unmounts
    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 flex flex-col items-center">
      <h1 className="text-4xl font-black uppercase tracking-tight mb-12">Live Reservation Queue</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl">
        <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 shadow-2xl flex flex-col items-center justify-center">
          <span className="text-slate-400 font-bold uppercase tracking-widest text-sm mb-2">People In Queue</span>
          <span className="text-7xl font-black text-white">{status.waiting}</span>
        </div>

        <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 shadow-2xl flex flex-col items-center justify-center">
          <span className="text-slate-400 font-bold uppercase tracking-widest text-sm mb-2">Est. Wait Time</span>
          <div className="flex items-baseline gap-2">
            <span className="text-7xl font-black text-orange-500">{status.timeEstimate}</span>
            <span className="text-xl font-bold text-slate-400">minutes</span>
          </div>
        </div>
      </div>

      <div className="mt-12 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500">
        <div className={`w-3 h-3 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
        {connected ? 'Live Data Connected' : 'Disconnected'}
      </div>
    </div>
  );
}