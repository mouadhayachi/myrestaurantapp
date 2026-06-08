'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import BranchSelector, { Branch } from './BranchSelector';

interface OrderItem {
  _id?: string;
  name: string;
  quantity: number;
  selectedSize?: string;
  selectedAdditions: string[];
  status: 'PENDING' | 'PREPARING' | 'READY' | 'SERVED';
  courseCategory?: string;
}

interface Order {
  _id: string;
  tableId: string;
  reservationId?: string;
  items: OrderItem[];
  status: string;
  createdAt: string;
}

interface FlattenedItem extends OrderItem {
  orderId: string;
  tableId: string;
  orderCreatedAt: string;
  originalIndex: number;
  reservationId?: string;
}

// Custom Timer Component to handle the live HH:MM:SS tick
const OrderTimer = ({ createdAt }: { createdAt: string }) => {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    const updateTimer = () => {
      const diffInSeconds = Math.floor((new Date().getTime() - new Date(createdAt).getTime()) / 1000);
      const hours = String(Math.floor(diffInSeconds / 3600)).padStart(2, '0');
      const minutes = String(Math.floor((diffInSeconds % 3600) / 60)).padStart(2, '0');
      const seconds = String(diffInSeconds % 60).padStart(2, '0');
      setElapsed(`${hours}:${minutes}:${seconds}`);
    };
    
    updateTimer(); // Init immediately
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [createdAt]);

  return <span className="font-mono tabular-nums tracking-widest">{elapsed}</span>;
};

// Category Color Dictionary
const getCategoryStyles = (category: string = 'general') => {
  switch (category.toLowerCase()) {
    case 'starter': return { bg: 'bg-emerald-900/20', border: 'border-emerald-500/50', text: 'text-emerald-400', badge: 'bg-emerald-600 text-white' };
    case 'main': return { bg: 'bg-blue-900/20', border: 'border-blue-500/50', text: 'text-blue-400', badge: 'bg-blue-600 text-white' };
    case 'dessert': return { bg: 'bg-pink-900/20', border: 'border-pink-500/50', text: 'text-pink-400', badge: 'bg-pink-600 text-white' };
    case 'beverage': return { bg: 'bg-cyan-900/20', border: 'border-cyan-500/50', text: 'text-cyan-400', badge: 'bg-cyan-600 text-black' };
    default: return { bg: 'bg-gray-800', border: 'border-gray-600', text: 'text-gray-300', badge: 'bg-gray-600 text-white' };
  }
};

export default function KitchenDisplay() {
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  
  // Real Table and Guest metadata mapping
  const [tables, setTables] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  
  const [qcCountdowns, setQcCountdowns] = useState<Record<string, number>>({});
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch Orders, Tables, and Reservations
  const fetchData = async () => {
    if (!selectedBranch) return;
    try {
      const [ordersRes, tablesRes, resRes] = await Promise.all([
        fetch(`http://localhost:4000/api/orders/kitchen/${selectedBranch._id}`),
        fetch(`http://localhost:4000/api/tables?branchId=${selectedBranch._id}`),
        fetch(`http://localhost:4000/api/reservations`)
      ]);
      
      const ordersData = await ordersRes.json();
      if (Array.isArray(ordersData)) setOrders(ordersData);
      
      if (tablesRes.ok) setTables(await tablesRes.json());
      if (resRes.ok) setReservations(await resRes.json());
      
    } catch (error) {
      console.error('Failed to fetch kitchen data', error);
    }
  };

  useEffect(() => {
    if (selectedBranch) {
      setLoading(true);
      fetchData().then(() => setLoading(false));
      const interval = setInterval(fetchData, 10000);
      return () => clearInterval(interval);
    }
  }, [selectedBranch]);

  // 30-Second Auto-Complete Logic
  useEffect(() => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);

    timerIntervalRef.current = setInterval(() => {
      setQcCountdowns((prevCountdowns) => {
        const newCountdowns = { ...prevCountdowns };
        let hasChanges = false;

        orders.forEach((order) => {
          const isQC = order.items.length > 0 && order.items.every(i => i.status === 'READY');
          
          if (isQC) {
            if (newCountdowns[order._id] === undefined) {
              newCountdowns[order._id] = 30;
              hasChanges = true;
            } else if (newCountdowns[order._id] > 0) {
              newCountdowns[order._id] -= 1;
              hasChanges = true;
            }
          } else if (!isQC && newCountdowns[order._id] !== undefined) {
            delete newCountdowns[order._id];
            hasChanges = true;
          }
        });

        return hasChanges ? newCountdowns : prevCountdowns;
      });
    }, 1000);

    return () => clearInterval(timerIntervalRef.current!);
  }, [orders]);

  useEffect(() => {
    Object.entries(qcCountdowns).forEach(([orderId, timeLeft]) => {
      if (timeLeft === 0) {
        handleCompleteOrder(orderId);
        setQcCountdowns(prev => ({ ...prev, [orderId]: -1 }));
      }
    });
  }, [qcCountdowns]);

  const updateItemStatus = async (orderId: string, itemId: string | undefined, nextStatus: string, originalIndex: number) => {
    try {
      setOrders(currentOrders => 
        currentOrders.map(order => {
          if (order._id === orderId) {
            return {
              ...order,
              items: order.items.map((item, idx) => 
                (item._id === itemId && itemId) || idx === originalIndex 
                  ? { ...item, status: nextStatus as any } 
                  : item
              )
            };
          }
          return order;
        })
      );

      await fetch(`http://localhost:4000/api/orders/${orderId}/items/${itemId || originalIndex}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
    } catch (error) {
      fetchData(); 
    }
  };

  const handleCompleteOrder = async (orderId: string) => {
    const order = orders.find(o => o._id === orderId);
    if (!order) return;

    setOrders(prev => prev.filter(o => o._id !== orderId));

    try {
      await Promise.all(order.items.map((item, idx) => 
        fetch(`http://localhost:4000/api/orders/${orderId}/items/${item._id || idx}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'SERVED' })
        })
      ));
    } catch (error) {
      fetchData();
    }
  };

  // Helper to map DB IDs to real table/guest data
  const getTableInfo = (tableId: string, reservationId?: string) => {
    const table = tables.find(t => t._id === tableId);
    const reservation = reservations.find(r => r._id === reservationId);
    
    return {
      tableNumber: table?.tableNumber || '?',
      partySize: reservation?.partySize || table?.capacity || '?'
    };
  };

  // Data Transformation for Station Lanes
  const pendingItemsByCategory = useMemo(() => {
    const flattened: FlattenedItem[] = [];
    
    orders.forEach(order => {
      order.items.forEach((item, idx) => {
        if (item.status === 'PENDING' || item.status === 'PREPARING') {
          flattened.push({
            ...item,
            orderId: order._id,
            tableId: order.tableId,
            reservationId: order.reservationId,
            orderCreatedAt: order.createdAt,
            originalIndex: idx
          });
        }
      });
    });

    return flattened.reduce((acc, item) => {
      const cat = item.courseCategory || 'general';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(item);
      return acc;
    }, {} as Record<string, FlattenedItem[]>);
  }, [orders]);


  if (!selectedBranch) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex flex-col">
        <div className="p-6 md:p-12 flex-1">
          <BranchSelector onSelect={setSelectedBranch} title="Kitchen Display System" subtitle="Select your kitchen location to view active tickets" />
        </div>
      </div>
    );
  }

  return (
    // Note: min-h-screen allows the document to scroll naturally. No overflow-hidden.
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      
      {/* HEADER (Sticky at top for easy access while scrolling) */}
      <div className="sticky top-0 flex justify-between items-center p-6 border-b-2 border-gray-800 bg-gray-950/90 backdrop-blur-md z-50 shadow-md">
        <div>
          <h1 className="text-3xl font-black text-orange-500 uppercase tracking-widest">KDS • {selectedBranch.name.split(',')[0]}</h1>
          <p className="text-gray-400 font-bold text-sm tracking-wider mt-1">Live Station View</p>
        </div>
        <div className="flex gap-4">
          <button onClick={fetchData} className="bg-gray-800 border border-gray-700 hover:bg-gray-700 px-6 py-3 rounded-xl font-black uppercase tracking-wider text-sm transition-colors shadow-md active:scale-95">
            Sync
          </button>
          <button onClick={() => setSelectedBranch(null)} className="bg-red-900/30 text-red-400 border border-red-900 hover:bg-red-900/50 px-6 py-3 rounded-xl font-black uppercase tracking-wider text-sm transition-colors shadow-md active:scale-95">
            Switch Branch
          </button>
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xl font-black uppercase tracking-widest text-gray-500 animate-pulse py-20">
          Loading Kitchen Tickets...
        </div>
      ) : (
        <div className="flex flex-col flex-1">
          
          {/* ------------------------------------------------------------------ */}
          {/* TOP SECTION: ORDER QC & PROGRESS TRACKER                           */}
          {/* ------------------------------------------------------------------ */}
          <div className="border-b-4 border-gray-800 bg-gray-900/50 p-6">
            <h2 className="text-sm font-black uppercase tracking-widest text-gray-500 mb-6">Table Overview & QC</h2>
            
            {/* flex-wrap ensures cards stack into multiple rows, expanding the page height dynamically */}
            <div className="flex flex-wrap gap-6">
              {orders.length === 0 && <div className="text-gray-600 font-bold italic text-sm">No active tables.</div>}
              
              {orders.map(order => {
                const totalItems = order.items.length;
                const readyItems = order.items.filter(i => i.status === 'READY' || i.status === 'SERVED').length;
                const progressPct = totalItems === 0 ? 0 : Math.round((readyItems / totalItems) * 100);
                const isQC = progressPct === 100;
                
                const tableInfo = getTableInfo(order.tableId, order.reservationId);

                const radius = 22;
                const circumference = 2 * Math.PI * radius;
                const offset = circumference - (progressPct / 100) * circumference;

                return (
                  // Card height is auto (dynamic), expands to fit the checklist items naturally
                  <div key={order._id} className={`w-80 h-auto rounded-3xl border-4 flex flex-col transition-all duration-500 ${isQC ? 'border-red-600 shadow-[0_0_20px_rgba(220,38,38,0.4)] bg-red-900/10' : 'border-gray-700 bg-gray-800'}`}>
                    
                    {/* Card Header */}
                    <div className={`p-4 flex justify-between items-start border-b-2 ${isQC ? 'border-red-600/30' : 'border-gray-700'}`}>
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <span className="font-black text-3xl uppercase tracking-tighter leading-none">TBL {tableInfo.tableNumber}</span>
                          <span className="flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded text-sm font-bold">
                            👥 {tableInfo.partySize}
                          </span>
                        </div>
                        <div className="text-xs font-black text-gray-400 bg-black/40 inline-block px-2 py-1 rounded">
                          ⏱️ <OrderTimer createdAt={order.createdAt} />
                        </div>
                      </div>
                      
                      {/* Circular Progress Bar */}
                      <div className="relative flex items-center justify-center w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90">
                          <circle cx="28" cy="28" r={radius} stroke="currentColor" strokeWidth="5" fill="transparent" className="text-gray-700" />
                          <circle cx="28" cy="28" r={radius} stroke="currentColor" strokeWidth="5" fill="transparent"
                            className={isQC ? 'text-red-500 transition-all duration-1000' : 'text-green-500 transition-all duration-1000'}
                            strokeDasharray={circumference}
                            strokeDashoffset={offset}
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="absolute text-[11px] font-black">{progressPct}%</span>
                      </div>
                    </div>

                    {/* Dynamic Checklist (No scroll, expands card naturally) */}
                    <div className="p-4 space-y-3 flex-grow">
                      {order.items.map((item, idx) => {
                        const colors = getCategoryStyles(item.courseCategory);
                        return (
                          <div key={idx} className={`flex items-start gap-3 text-sm font-bold ${item.status === 'READY' ? 'text-gray-500' : colors.text}`}>
                            <span className={item.status === 'READY' ? 'text-green-500' : 'text-gray-600'}>
                              {item.status === 'READY' ? '✔' : '○'}
                            </span>
                            <span className="leading-tight break-words">
                              {item.quantity}x {item.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* QC Action Button */}
                    {isQC && (
                      <div className="p-3 bg-red-900/30 border-t-2 border-red-600/30">
                        <button 
                          onClick={() => handleCompleteOrder(order._id)}
                          className="w-full bg-red-600 hover:bg-red-500 text-white font-black text-lg py-3 rounded-xl transition-colors uppercase tracking-widest flex justify-between px-5 items-center"
                        >
                          <span>Serve Order</span>
                          <span className="opacity-75">{qcCountdowns[order._id] || 0}s</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>


          {/* ------------------------------------------------------------------ */}
          {/* BOTTOM SECTION: STATION COOKING LANES                              */}
          {/* ------------------------------------------------------------------ */}
          <div className="p-6 pb-20">
            <h2 className="text-sm font-black uppercase tracking-widest text-gray-500 mb-6">Active Stations</h2>
            
            <div className="flex flex-col gap-10">
              {Object.keys(pendingItemsByCategory).length === 0 && (
                <div className="text-center py-20 text-xl font-black uppercase tracking-widest text-gray-700">All stations clear.</div>
              )}

              {Object.entries(pendingItemsByCategory).map(([category, items]) => {
                const styles = getCategoryStyles(category);

                return (
                  <div key={category} className={`bg-gray-900 border-2 rounded-2xl overflow-hidden shadow-lg ${styles.border}`}>
                    
                    {/* Station Header (Colored by Course) */}
                    <div className={`px-6 py-4 flex justify-between items-center ${styles.bg}`}>
                      <h3 className={`font-black text-xl uppercase tracking-widest ${styles.text}`}>{category} Station</h3>
                      <span className={`text-xs font-black px-3 py-1 rounded-lg uppercase tracking-widest ${styles.badge}`}>
                        {items.length} items
                      </span>
                    </div>

                    {/* Station Grid (Small Dynamic Cards) */}
                    <div className="p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
                      {items.map((item) => {
                        const tableInfo = getTableInfo(item.tableId, item.reservationId);
                        
                        return (
                          <div key={item._id || `item-${item.orderId}-${item.originalIndex}`} className={`p-5 rounded-xl border-2 flex flex-col justify-between transition-colors h-auto ${item.status === 'PREPARING' ? 'bg-gray-800 border-green-500' : `bg-gray-950 ${styles.border}`}`}>
                            
                            <div>
                              {/* Top Meta Data */}
                              <div className="flex justify-between items-start mb-4 border-b border-gray-800 pb-3">
                                <div className="flex flex-col gap-1">
                                  <span className="bg-white text-black text-[11px] font-black px-2 py-0.5 rounded uppercase tracking-widest w-max">
                                    TBL {tableInfo.tableNumber}
                                  </span>
                                  <span className="text-[10px] text-gray-400 font-bold">
                                    👥 {tableInfo.partySize}
                                  </span>
                                </div>
                                <span className="text-[10px] text-gray-400 font-black bg-black px-2 py-1 rounded tracking-widest">
                                  ⏱️ <OrderTimer createdAt={item.orderCreatedAt} />
                                </span>
                              </div>
                              
                              {/* Item Name */}
                              <div className={`font-black text-xl leading-tight mb-3 ${styles.text}`}>
                                <span className="text-white bg-white/10 px-1.5 py-0.5 rounded mr-2 text-lg">{item.quantity}x</span> 
                                {item.name}
                              </div>

                              {/* Mods */}
                              {(item.selectedSize || item.selectedAdditions.length > 0) && (
                                <div className="text-xs font-bold text-gray-300 mb-4 space-y-1">
                                  {item.selectedSize && <div className="uppercase">Sz: {item.selectedSize}</div>}
                                  {item.selectedAdditions.map((add, i) => <div key={i} className="text-orange-400">+ {add}</div>)}
                                </div>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="mt-2 pt-4 border-t border-gray-800/50">
                              {item.status === 'PENDING' && (
                                <button 
                                  onClick={() => updateItemStatus(item.orderId, item._id, 'PREPARING', item.originalIndex)}
                                  className="w-full bg-transparent border-2 border-yellow-500 text-yellow-500 hover:bg-yellow-500 hover:text-black font-black text-sm uppercase tracking-widest py-3 rounded-xl transition-all active:scale-95"
                                >
                                  Start Cooking
                                </button>
                              )}
                              {item.status === 'PREPARING' && (
                                <button 
                                  onClick={() => updateItemStatus(item.orderId, item._id, 'READY', item.originalIndex)}
                                  className="w-full bg-green-500 hover:bg-green-400 text-white font-black text-sm uppercase tracking-widest py-3 rounded-xl transition-all active:scale-95 shadow-[0_0_15px_rgba(34,197,94,0.3)] animate-pulse"
                                >
                                  Mark Ready
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          
        </div>
      )}
    </div>
  );
}