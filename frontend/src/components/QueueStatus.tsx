'use client';

import { useEffect, useState } from 'react';
import io from 'socket.io-client';

interface QueueStatus {
  waiting: number;
  timeEstimate: number;
}

export default function QueueStatus() {
  const [status, setStatus] = useState<QueueStatus>({ waiting: 0, timeEstimate: 0 });

  useEffect(() => {
    const socket = io('http://localhost:4000');

    socket.on('queue-status', (data: QueueStatus) => {
      setStatus(data);
    });

    // Cleanup: Disconnect to avoid duplicate connections
    return () => {
      socket.disconnect();
    };
  }, []);

  if (status.waiting === 0) return null;

  return (
    <div className="bg-orange-600 text-white p-4 rounded-lg shadow-lg">
      <h3 className="font-bold">Reservations Queue</h3>
      <p>People waiting: {status.waiting}</p>
      <p>Estimated wait: {status.timeEstimate} minutes</p>
    </div>
  );
}