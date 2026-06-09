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

// Per-item cooking timer — flashes red after 15 seconds; pass inline=true for compact text-only output
const CookingTimer = ({ startedAt, inline }: { startedAt: string; inline?: boolean }) => {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const update = () => {
      setSeconds(Math.floor((new Date().getTime() - new Date(startedAt).getTime()) / 1000));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  const isOverdue = seconds > 15;
  const hh = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  if (inline) {
    return <span className={`font-mono tabular-nums ${isOverdue ? 'text-red-300' : 'text-green-300'}`}>{mm}:{ss}</span>;
  }

  return (
    <div className={`flex items-center gap-2 mb-3 rounded-lg px-3 py-2 border transition-colors ${
      isOverdue
        ? 'bg-red-950/60 border-red-500/60 animate-pulse'
        : 'bg-green-950/50 border-green-500/30'
    }`}>
      <span className={`text-[10px] font-black uppercase tracking-wider ${isOverdue ? 'text-red-400' : 'text-green-400'}`}>
        {isOverdue ? '🔥 Overdue' : 'Cooking'}
      </span>
      <span className={`font-black text-sm font-mono ${isOverdue ? 'text-red-300' : 'text-green-300'}`}>
        {hh}:{mm}:{ss}
      </span>
    </div>
  );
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
  // Per-item cooking timers: key = itemId or "orderId-index", value = ISO timestamp of when cooking started
  const [cookingStartTimes, setCookingStartTimes] = useState<Record<string, string>>({});
  // Tick every second so item cards recompute overdue state without lifting CookingTimer state
  const [tick, setTick] = useState(0);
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
      if (Array.isArray(ordersData)) {
        // Merge: preserve any optimistically-set PREPARING status that the server
        // hasn't confirmed yet (avoids the 10s poll reverting the UI back to PENDING).
        setOrders(prev => {
          return ordersData.map((serverOrder: Order) => {
            const localOrder = prev.find(o => o._id === serverOrder._id);
            if (!localOrder) return serverOrder;
            return {
              ...serverOrder,
              items: serverOrder.items.map((serverItem: OrderItem, idx: number) => {
                const localItem = localOrder.items.find(li => li._id && li._id === serverItem._id)
                  ?? localOrder.items[idx];
                // If local state is ahead of server (e.g. optimistic PREPARING) keep it
                const statusRank = { PENDING: 0, PREPARING: 1, READY: 2, SERVED: 3 };
                const serverRank = statusRank[serverItem.status] ?? 0;
                const localRank = localItem ? (statusRank[localItem.status] ?? 0) : 0;
                return localRank > serverRank ? { ...serverItem, status: localItem!.status } : serverItem;
              }),
            };
          });
        });
      }
      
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

  // Drive 1-second re-renders so item cards recompute overdue state live
  useEffect(() => {
    if (Object.keys(cookingStartTimes).length === 0) return;
    const t = setInterval(() => setTick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, [cookingStartTimes]);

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
    const itemKey = itemId || `${orderId}-${originalIndex}`;

    // Start the per-item cooking timer the moment the chef clicks "Start Cooking"
    if (nextStatus === 'PREPARING') {
      setCookingStartTimes(prev => ({ ...prev, [itemKey]: new Date().toISOString() }));
    }
    // Clear the cooking timer when the item is marked ready
    if (nextStatus === 'READY') {
      setCookingStartTimes(prev => {
        const next = { ...prev };
        delete next[itemKey];
        return next;
      });
    }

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
      console.error('Failed to update item status:', error);
      // Do NOT call fetchData() here — it would revert the optimistic UI update.
      // The next scheduled poll will self-correct if needed.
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
      console.error('Failed to complete order:', error);
      // Do not re-fetch — optimistic removal stays. Next poll will reconcile.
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

    // Group same-name items together, oldest order first within each name group
    flattened.sort((a, b) => {
      const nameCompare = a.name.localeCompare(b.name);
      if (nameCompare !== 0) return nameCompare;
      return new Date(a.orderCreatedAt).getTime() - new Date(b.orderCreatedAt).getTime();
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
              
              {[...orders].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()).map(order => {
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

                    {/* Station Grid — one card per unique dish, rows inside per table order */}
                    <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                      {Object.entries(
                        items.reduce((acc, item) => {
                          if (!acc[item.name]) acc[item.name] = [];
                          acc[item.name].push(item);
                          return acc;
                        }, {} as Record<string, FlattenedItem[]>)
                      ).map(([dishName, groupItems]) => {
                        const totalQty = groupItems.reduce((sum, i) => sum + i.quantity, 0);

                        const anyOverdue = groupItems.some(item => {
                          const k = item._id || `${item.orderId}-${item.originalIndex}`;
                          const start = cookingStartTimes[k];
                          return item.status === 'PREPARING' && !!start &&
                            Math.floor((Date.now() - new Date(start).getTime()) / 1000) > 15;
                        });
                        const allPreparing = groupItems.every(i => i.status === 'PREPARING');

                        const overdueClass = tick % 2 === 0
                          ? 'bg-red-900/70 border-red-400 shadow-[0_0_24px_rgba(239,68,68,0.7)]'
                          : 'bg-amber-900/60 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.6)]';

                        const cardClass = anyOverdue ? overdueClass
                          : allPreparing ? 'bg-gray-800 border-green-500'
                          : `bg-gray-950 ${styles.border}`;

                        return (
                          <div key={dishName} className={`rounded-xl border-2 overflow-hidden ${cardClass}`}>

                            {/* Dish header — name + total count badge */}
                            <div className={`px-4 py-3 flex items-center justify-between border-b border-gray-700/60 ${styles.bg}`}>
                              <span className={`font-black text-base uppercase tracking-wide leading-tight ${styles.text}`}>{dishName}</span>
                              <span className="bg-white text-black text-sm font-black px-2.5 py-0.5 rounded-lg shrink-0 ml-2">
                                ×{totalQty}
                              </span>
                            </div>

                            {/* One row per table order */}
                            <div className="divide-y divide-gray-800/60">
                              {groupItems.map(item => {
                                const tableInfo = getTableInfo(item.tableId, item.reservationId);
                                const itemKey = item._id || `${item.orderId}-${item.originalIndex}`;
                                const cookingStart = cookingStartTimes[itemKey];
                                const cookingSeconds = cookingStart
                                  ? Math.floor((Date.now() - new Date(cookingStart).getTime()) / 1000)
                                  : 0;
                                const rowOverdue = item.status === 'PREPARING' && cookingSeconds > 15;

                                return (
                                  <div key={itemKey} className={`flex items-center gap-3 px-4 py-3 ${
                                    rowOverdue ? 'bg-red-900/20' : item.status === 'PREPARING' ? 'bg-green-900/10' : ''
                                  }`}>
                                    {/* Left info */}
                                    <div className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
                                      <span className="bg-white text-black text-[11px] font-black px-2 py-0.5 rounded uppercase tracking-widest shrink-0">
                                        TBL {tableInfo.tableNumber}
                                      </span>
                                      <span className="text-xs font-bold text-gray-400 shrink-0">{item.quantity}×</span>

                                      {/* Mods inline */}
                                      {(item.selectedSize || item.selectedAdditions.length > 0) && (
                                        <span className="text-[10px] font-bold text-orange-400 shrink-0">
                                          {item.selectedSize && `Sz:${item.selectedSize}`}
                                          {item.selectedSize && item.selectedAdditions.length > 0 && ' '}
                                          {item.selectedAdditions.join(', ')}
                                        </span>
                                      )}

                                      {/* Order age */}
                                      <span className="text-[9px] text-gray-500 font-black bg-black/40 px-1.5 py-0.5 rounded font-mono shrink-0">
                                        ⏱️ <OrderTimer createdAt={item.orderCreatedAt} />
                                      </span>

                                      {/* Cooking timer */}
                                      {item.status === 'PREPARING' && cookingStart && (
                                        <span className={`text-[9px] font-black font-mono px-1.5 py-0.5 rounded shrink-0 ${
                                          rowOverdue ? 'text-red-300 bg-red-950/60' : 'text-green-300 bg-green-950/50'
                                        }`}>
                                          🍳 <CookingTimer startedAt={cookingStart} inline />
                                        </span>
                                      )}
                                    </div>

                                    {/* Right: individual action button */}
                                    <div className="shrink-0">
                                      {item.status === 'PENDING' && (
                                        <button
                                          onClick={() => updateItemStatus(item.orderId, item._id, 'PREPARING', item.originalIndex)}
                                          className="text-[11px] font-black uppercase tracking-wider border-2 border-yellow-500 text-yellow-400 hover:bg-yellow-500 hover:text-black px-3 py-1.5 rounded-lg transition-all active:scale-95"
                                        >
                                          Start
                                        </button>
                                      )}
                                      {item.status === 'PREPARING' && (
                                        <button
                                          onClick={() => updateItemStatus(item.orderId, item._id, 'READY', item.originalIndex)}
                                          className="text-[11px] font-black uppercase tracking-wider bg-green-500 hover:bg-green-400 text-white px-3 py-1.5 rounded-lg transition-all active:scale-95 animate-pulse"
                                        >
                                          Ready
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Bulk actions — only shown when 2+ rows share a common pending status */}
                            {(() => {
                              const pendingRows  = groupItems.filter(i => i.status === 'PENDING');
                              const preparingRows = groupItems.filter(i => i.status === 'PREPARING');
                              return (
                                <>
                                  {pendingRows.length >= 2 && (
                                    <div className="px-4 pb-3 pt-2 border-t border-gray-700/60">
                                      <button
                                        onClick={() => pendingRows.forEach(item => updateItemStatus(item.orderId, item._id, 'PREPARING', item.originalIndex))}
                                        className="w-full border-2 border-yellow-500 text-yellow-400 hover:bg-yellow-500 hover:text-black font-black text-xs uppercase tracking-wider py-2 rounded-lg transition-all active:scale-95"
                                      >
                                        ▶ Start All {pendingRows.length}
                                      </button>
                                    </div>
                                  )}
                                  {preparingRows.length >= 2 && (
                                    <div className="px-4 pb-3 pt-2 border-t border-gray-700/60">
                                      <button
                                        onClick={() => preparingRows.forEach(item => updateItemStatus(item.orderId, item._id, 'READY', item.originalIndex))}
                                        className="w-full bg-green-500 hover:bg-green-400 text-white font-black text-xs uppercase tracking-widest py-2 rounded-lg transition-all active:scale-95 shadow-[0_0_12px_rgba(34,197,94,0.3)]"
                                      >
                                        ✓ Ready All {preparingRows.length}
                                      </button>
                                    </div>
                                  )}
                                </>
                              );
                            })()}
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