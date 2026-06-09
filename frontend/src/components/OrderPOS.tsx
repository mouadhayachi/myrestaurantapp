'use client';

import { useState, useEffect, useMemo } from 'react';
import PaymentComponent from './PaymentComponent';
import BranchSelector, { Branch } from './BranchSelector';

// Live order-age timer — HH:MM:SS since order was created
function LiveTimer({ createdAt }: { createdAt: string }) {
  const [elapsed, setElapsed] = useState('');
  useEffect(() => {
    const update = () => {
      const s = Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000);
      const h = String(Math.floor(s / 3600)).padStart(2, '0');
      const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
      const sec = String(s % 60).padStart(2, '0');
      setElapsed(`${h}:${m}:${sec}`);
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [createdAt]);
  return (
    <div className="flex flex-col items-end">
      <span className="text-[9px] font-black uppercase tracking-widest text-gray-500">Order Age</span>
      <span className="font-black text-white font-mono text-sm tabular-nums" suppressHydrationWarning>{elapsed}</span>
    </div>
  );
}

interface Size { name: string; price: number; }
interface Addition { name: string; extraPrice: number; }
interface Product { 
  _id: string; 
  name: string; 
  standardPrice: number; 
  sizes: Size[]; 
  additions: Addition[]; 
  courseCategory: string; 
  branchAvailability: { branchId: string; isAvailable: boolean }[];
}
interface OrderItem { _id: string; name: string; size: string; additions: string[]; totalItemPrice: number; quantity: number; }

interface Table {
  _id: string;
  tableNumber: number;
  capacity: number;
  isActive: boolean;
  isAvailable?: boolean;
  currentReservation?: {
    _id: string;
    customerName: string;
    partySize: number;
    startTime: string;
    createdAt?: string;
  };
}

interface ReservationData {
  _id: string;
  branchId: string;
  tableIds?: string[];
  tableId?: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  customerName?: string;
  partySize?: number;
  createdAt?: string;
}

export default function OrderPOS() {
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null); 
  const [rawTables, setRawTables] = useState<Table[]>([]); 
  const [reservations, setReservations] = useState<ReservationData[]>([]); 
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedItems, setSelectedItems] = useState<OrderItem[]>([]);
  
  const [activeOrders, setActiveOrders] = useState<Record<string, any>>({});
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [addingToOrderId, setAddingToOrderId] = useState<string | null>(null); // null = new order, orderId = add-items mode
  const [partySizeModal, setPartySizeModal] = useState<{ table: Table; partySize: number; reserveOnly?: boolean } | null>(null);
  const [closeConfirmModal, setCloseConfirmModal] = useState<{ tableNumber: number; tableId: string; orderId: string } | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [tempItem, setTempItem] = useState({ size: '', additions: [] as string[], quantity: 1 });
  const [showPayment, setShowPayment] = useState(false);
  const [mobileTab, setMobileTab] = useState<'menu' | 'cart'>('menu');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [openCategory, setOpenCategory] = useState<string | null>(null);

  // Notification system — replaces browser alert()
  type Notif =
    | { type: 'success'; orderId: string; tableNumber: number; branch: string; items: OrderItem[]; total: number }
    | { type: 'error'; title: string; detail: string };
  const [notif, setNotif] = useState<Notif | null>(null);
  const [notifCountdown, setNotifCountdown] = useState(5);

  const dismissSuccessToTables = () => { setNotif(null); setSelectedTable(null); };

  useEffect(() => {
    if (notif?.type !== 'success') return;
    setNotifCountdown(5);
    const tick = setInterval(() => setNotifCountdown(n => n - 1), 1000);
    const done = setTimeout(dismissSuccessToTables, 5000);
    return () => { clearInterval(tick); clearTimeout(done); };
  }, [notif]);

  const groupedProducts = useMemo(() => {
    const groups: { [key: string]: Product[] } = {};
    
    if (!selectedBranch) return groups;

    products.forEach((p) => {
      const branchData = p.branchAvailability?.find(b => b.branchId === selectedBranch._id);
      
      if (branchData && branchData.isAvailable) {
        const cat = p.courseCategory || 'General';
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(p);
      }
    });
    
    return groups;
  }, [products, selectedBranch]);

  const categoryNames = useMemo(() => Object.keys(groupedProducts), [groupedProducts]);

  useEffect(() => {
    if (categoryNames.length > 0 && (!openCategory || !categoryNames.includes(openCategory))) {
      setOpenCategory(categoryNames[0]);
    }
  }, [categoryNames, openCategory]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Dynamic opening hours — only enforced when the branch has explicit times set in DB
  const toMinutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const nowMin     = currentTime.getHours() * 60 + currentTime.getMinutes();
  const currentDay = currentTime.toLocaleDateString('en-US', { weekday: 'long' });
  const isClosedDay = selectedBranch?.closingDay
    ? selectedBranch.closingDay.split(',').map(d => d.trim()).includes(currentDay)
    : false;
  const withinHours = (() => {
    if (!selectedBranch?.openingTime || !selectedBranch?.closingTime) return true; // no hours set → always open
    const openMin  = toMinutes(selectedBranch.openingTime);
    const closeMin = toMinutes(selectedBranch.closingTime);
    return closeMin < openMin
      ? nowMin >= openMin || nowMin < closeMin   // cross-midnight span
      : nowMin >= openMin && nowMin < closeMin;
  })();
  const isRestaurantOpen = !isClosedDay && withinHours;
  const formattedDate = currentTime.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const formattedTime = currentTime.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const CATEGORY_COLORS: Record<string, { bg: string; active: string; text: string; card: string; badge: string }> = {
    starter:  { bg: 'bg-emerald-50',  active: 'bg-emerald-600 text-white',  text: 'text-emerald-700',  card: 'border-emerald-200 hover:border-emerald-500 hover:shadow-emerald-100',  badge: 'bg-emerald-100 text-emerald-700' },
    main:     { bg: 'bg-blue-50',     active: 'bg-blue-600 text-white',     text: 'text-blue-700',     card: 'border-blue-200 hover:border-blue-500 hover:shadow-blue-100',     badge: 'bg-blue-100 text-blue-700' },
    dessert:  { bg: 'bg-pink-50',     active: 'bg-pink-600 text-white',     text: 'text-pink-700',     card: 'border-pink-200 hover:border-pink-500 hover:shadow-pink-100',     badge: 'bg-pink-100 text-pink-700' },
    beverage: { bg: 'bg-cyan-50',     active: 'bg-cyan-600 text-white',     text: 'text-cyan-700',     card: 'border-cyan-200 hover:border-cyan-500 hover:shadow-cyan-100',     badge: 'bg-cyan-100 text-cyan-700' },
    general:  { bg: 'bg-slate-50',    active: 'bg-slate-700 text-white',    text: 'text-slate-700',    card: 'border-slate-200 hover:border-slate-500 hover:shadow-slate-100',    badge: 'bg-slate-100 text-slate-700' },
  };
  const getCatStyle = (cat: string) => CATEGORY_COLORS[cat.toLowerCase()] ?? CATEGORY_COLORS.general;

  const TopTimeBar = () => (
    <div className="bg-gray-950 text-gray-400 px-4 md:px-6 py-2 flex justify-between items-center text-xs font-mono tracking-widest uppercase shrink-0 z-50 border-b border-gray-800">
      <span>{formattedDate}</span>
      <span className="text-white font-black" suppressHydrationWarning>{formattedTime}</span>
    </div>
  );

  useEffect(() => {
    if (selectedBranch) {
      fetch('http://localhost:4000/api/products')
        .then((res) => res.json())
        .then((data) => Array.isArray(data) && setProducts(data))
        .catch((err) => console.error('Menu load error:', err));

      fetch(`http://localhost:4000/api/tables?branchId=${selectedBranch._id}`)
        .then((res) => res.ok ? res.json() : [])
        .then((data: any[]) => {
          if (!Array.isArray(data)) return;
          setRawTables(data);
          // Fetch active (unpaid) orders for every table and seed activeOrders
          Promise.all(
            data.map((t: any) =>
              fetch(`http://localhost:4000/api/orders/table/${t._id}`)
                .then((r) => r.ok ? r.json() : [])
                .then((orders: any[]) => {
                  if (Array.isArray(orders) && orders.length > 0) {
                    return { tableId: t._id, order: orders[orders.length - 1] };
                  }
                  return null;
                })
                .catch(() => null)
            )
          ).then((results) => {
            const map: Record<string, any> = {};
            results.forEach((r) => { if (r) map[r.tableId] = r.order; });
            setActiveOrders((prev) => ({ ...map, ...prev }));
          });
        });

      fetch('http://localhost:4000/api/reservations')
        .then((res) => res.ok ? res.json() : [])
        .then((data) => Array.isArray(data) && setReservations(data));
    }
  }, [selectedBranch]);

  const tables = useMemo(() => {
    const year = currentTime.getFullYear();
    const month = String(currentTime.getMonth() + 1).padStart(2, '0');
    const day = String(currentTime.getDate()).padStart(2, '0');
    const todayYYYYMMDD = `${year}-${month}-${day}`; 
    const currentMins = currentTime.getHours() * 60 + currentTime.getMinutes();

    const activeReservationsMap = new Map<string, ReservationData>();

    const activeReservations = reservations.filter(r => {
      if (r.branchId !== selectedBranch?._id) return false;
      if (r.date !== todayYYYYMMDD) return false;
      if (r.status !== 'Confirmed') return false;
      const [startH, startM] = r.startTime.split(':').map(Number);
      const [endH, endM] = r.endTime.split(':').map(Number);
      return currentMins >= (startH * 60 + startM) && currentMins < (endH * 60 + endM);
    });

    activeReservations.forEach(r => {
      const ids = r.tableIds || (r.tableId ? [r.tableId] : []);
      ids.forEach(id => activeReservationsMap.set(id, r));
    });

    return rawTables.map(t => {
      const activeRes = activeReservationsMap.get(t._id);
      return {
        ...t,
        isAvailable: t.isAvailable === false ? false : !activeRes,
        currentReservation: activeRes ? {
          _id: activeRes._id,
          customerName: activeRes.customerName || 'Guest',
          partySize: activeRes.partySize || 0,
          startTime: activeRes.startTime,
          createdAt: activeRes.createdAt,
        } : undefined
      };
    });
  }, [rawTables, reservations, currentTime, selectedBranch]);

  const calculatePrice = (product: Product | null, sizeName: string, additions: string[]) => {
    if (!product) return 0;
    const sizePrice = product.sizes.find(s => s.name === sizeName)?.price || product.standardPrice || 0;
    const additionsPrice = additions.reduce((acc, addName) => acc + (product.additions.find(a => a.name === addName)?.extraPrice || 0), 0);
    return sizePrice + additionsPrice;
  };

  const openSelection = (product: Product, index: number | null = null) => {
    setActiveProduct(product);
    setEditIndex(index);
    setTempItem(index !== null 
      ? { size: selectedItems[index].size, additions: selectedItems[index].additions, quantity: selectedItems[index].quantity } 
      : { size: product.sizes?.[0]?.name || 'Standard', additions: [], quantity: 1 }
    );
    setIsModalOpen(true);
  };

  const finalizeSelection = (shouldGoNext = false) => {
    if (!activeProduct) return;
    const price = calculatePrice(activeProduct, tempItem.size, tempItem.additions);
    const orderItem: OrderItem = { 
        _id: activeProduct._id, 
        name: activeProduct.name, 
        size: tempItem.size, 
        additions: tempItem.additions, 
        totalItemPrice: price * tempItem.quantity,
        quantity: tempItem.quantity 
    };
    
    if (editIndex !== null) {
      const newItems = [...selectedItems];
      newItems[editIndex] = orderItem;
      setSelectedItems(newItems);
    } else {
      setSelectedItems((prev) => [...prev, orderItem]);
    }
    
    if (shouldGoNext) {
        const currentIndex = categoryNames.indexOf(openCategory || '');
        if (currentIndex !== -1 && currentIndex < categoryNames.length - 1) {
            setOpenCategory(categoryNames[currentIndex + 1]);
        }
    }
    
    setIsModalOpen(false); 
    setEditIndex(null);
  };

  const handleSendOrderToChef = async () => {
    if (selectedItems.length === 0 || !selectedTable || !selectedBranch) return;
    setIsSubmittingOrder(true);

    const backendItems = selectedItems.map(item => ({
      productId: item._id,
      quantity: item.quantity,
      selectedSize: item.size === 'Standard' ? undefined : item.size,
      selectedAdditions: item.additions
    }));

    try {
      let response: Response;
      if (addingToOrderId) {
        // PATCH existing order — add items to it
        response = await fetch(`http://localhost:4000/api/orders/${addingToOrderId}/add-items`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ branchId: selectedBranch._id, items: backendItems })
        });
      } else {
        // POST new order — ensure the table is reserved first
        let reservationId: string | undefined = selectedTable.currentReservation?._id;

        if (!reservationId) {
          // Create an anonymous walk-in reservation for this table
          try {
            const resResp = await fetch('http://localhost:4000/api/reservations/walk-in', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                branchId: selectedBranch._id,
                tableId: selectedTable._id,
                partySize: (selectedTable as any)._partySize ?? 2,
              }),
            });
            if (resResp.ok) {
              const resData = await resResp.json();
              reservationId = resData._id;
            }
          } catch (e) {
            // walk-in reservation failure is non-blocking; order still proceeds
            console.warn('Walk-in reservation creation failed:', e);
          }
        }

        const payload: any = {
          branchId: selectedBranch._id,
          tableId: selectedTable._id,
          items: backendItems,
        };
        if (reservationId) payload.reservationId = reservationId;
        response = await fetch('http://localhost:4000/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      // 1. SAFELY READ THE RESPONSE AS TEXT FIRST
      const text = await response.text();
      let responseData: any = {};
      
      if (text) {
        try {
          responseData = JSON.parse(text);
        } catch (e) {
          console.error('Backend returned non-JSON response:', text);
        }
      }

      // 2. CHECK IF THE REQUEST FAILED
      if (!response.ok) {
        const errorMessage = responseData.message || text || `Server Error: ${response.status}`;
        setNotif({ type: 'error', title: 'Order Failed', detail: errorMessage });
        setIsSubmittingOrder(false);
        return;
      }

      // 3. SUCCESS FLOW
      setActiveOrders(prev => ({ ...prev, [selectedTable._id]: responseData }));
      setAddingToOrderId(null);
      setNotif({
        type: 'success',
        orderId: responseData._id || responseData.id || '—',
        tableNumber: selectedTable.tableNumber,
        branch: currentBranchDisplay || '',
        items: [...selectedItems],
        total: totalBill,
      });
      setSelectedItems([]);
    } catch (error) {
      console.error('Order creation failed:', error);
      setNotif({ type: 'error', title: 'Network Error', detail: 'Could not reach the backend. Is the server running?' });
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const totalBill = selectedItems.reduce((acc, item) => acc + item.totalItemPrice, 0);
  const currentBranchDisplay = selectedBranch?.name.includes(',') ? selectedBranch.name.split(',')[0].trim() : selectedBranch?.name;

  // ── ACTIVE ORDER VIEW ──────────────────────────────────────────────────────
  // Shown when the waiter clicks a table that already has an in-progress order.
  // Provides a live order-age timer, item checklist, and "Add Items" / back buttons.
  const activeOrderForTable = selectedTable ? activeOrders[selectedTable._id] : null;
  if (selectedTable && activeOrderForTable && !addingToOrderId && selectedItems.length === 0) {
    const order = activeOrderForTable;
    const createdAt: string = order.createdAt || new Date().toISOString();

    return (
      <div className="min-h-screen flex flex-col bg-gray-950 text-white">
        <TopTimeBar />

        {/* Header */}
        <div className="bg-gray-900 border-b border-gray-800 px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => { setSelectedTable(null); setAddingToOrderId(null); }} className="text-gray-400 hover:text-white transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5"><path fillRule="evenodd" d="M17 10a.75.75 0 01-.75.75H5.612l4.158 3.96a.75.75 0 11-1.04 1.08l-5.5-5.25a.75.75 0 010-1.08l5.5-5.25a.75.75 0 111.04 1.08L5.612 9.25H16.25A.75.75 0 0117 10z" clipRule="evenodd" /></svg>
            </button>
            <div>
              <span className="font-black text-white uppercase tracking-tight">Table {selectedTable.tableNumber}</span>
              <span className="text-gray-500 mx-2">·</span>
              <span className="text-gray-400 font-bold text-sm">{currentBranchDisplay}</span>
            </div>
            <span className="bg-red-500/20 text-red-300 border border-red-500/40 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
              Order Active
            </span>
          </div>
          {/* Live order-age timer */}
          <LiveTimer createdAt={createdAt} />
        </div>

        {/* Order details */}
        <div className="flex-1 overflow-y-auto p-8 max-w-2xl mx-auto w-full">
          {/* Order meta */}
          <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden mb-6">
            <div className="px-5 py-4 border-b border-gray-800 flex justify-between items-center">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-0.5">Order ID</p>
                <p className="font-black text-white font-mono text-sm">#{order._id?.slice(-8).toUpperCase()}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-0.5">Guest</p>
                <p className="font-black text-amber-300 text-sm uppercase">
                  {selectedTable.currentReservation?.customerName || 'Walk-in'}
                </p>
              </div>
            </div>

            {/* Items checklist */}
            <div className="divide-y divide-gray-800">
              {(order.items || []).map((item: any, i: number) => (
                <div key={i} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${
                      item.status === 'READY' || item.status === 'SERVED' ? 'bg-emerald-500'
                      : item.status === 'PREPARING' ? 'bg-yellow-400'
                      : 'bg-gray-600'
                    }`} />
                    <div className="min-w-0">
                      <span className="font-black text-white text-sm">{item.quantity}× {item.name}</span>
                      {item.selectedSize && <span className="text-gray-400 text-xs ml-2">({item.selectedSize})</span>}
                      {item.selectedAdditions?.length > 0 && (
                        <span className="text-orange-400 text-xs ml-2">+{item.selectedAdditions.join(', ')}</span>
                      )}
                    </div>
                  </div>
                  <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded shrink-0 ${
                    item.status === 'READY' || item.status === 'SERVED' ? 'bg-emerald-500/20 text-emerald-300'
                    : item.status === 'PREPARING' ? 'bg-yellow-500/20 text-yellow-300'
                    : 'bg-gray-800 text-gray-500'
                  }`}>{item.status}</span>
                </div>
              ))}
            </div>

            {/* Total */}
            <div className="px-5 py-4 border-t border-gray-800 flex justify-between items-baseline bg-gray-950/50">
              <span className="text-gray-400 text-xs font-black uppercase tracking-widest">Order Total</span>
              <span className="text-2xl font-black text-white">${(order.totalAmount || 0).toFixed(2)}</span>
            </div>
          </div>

          {/* Actions */}
          <button
            onClick={() => {
              setAddingToOrderId(order._id);
              setSelectedItems([]);
            }}
            className="w-full py-4 bg-orange-500 hover:bg-orange-400 text-white font-black text-sm uppercase tracking-widest rounded-2xl transition-all active:scale-[0.98] shadow-[0_0_24px_rgba(249,115,22,0.35)] mb-3"
          >
            + Add More Items
          </button>
          <button
            onClick={() => { setSelectedTable(null); setAddingToOrderId(null); }}
            className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-black text-sm uppercase tracking-widest rounded-2xl transition-colors"
          >
            Back to Tables
          </button>
        </div>
      </div>
    );
  }

  if (!selectedBranch) return (
    <div className="min-h-screen flex flex-col bg-gray-950">
      <TopTimeBar />
      <div className="flex-1">
        <BranchSelector onSelect={setSelectedBranch} title="Waiter Station" subtitle="Choose a location" />
      </div>
    </div>
  );

  if (!selectedTable) return (
    <div className="min-h-screen flex flex-col bg-gray-950 text-white">
      <TopTimeBar />

      {/* ── PARTY SIZE MODAL ── */}
      {partySizeModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="px-7 pt-7 pb-5 border-b border-gray-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1">Table {partySizeModal.table.tableNumber}</p>
              <h2 className="text-xl font-black text-white uppercase tracking-tight">
                {partySizeModal.reserveOnly ? 'Reserve Table' : 'How many guests?'}
              </h2>
            </div>

            {/* Party size picker */}
            <div className="px-7 py-6">
              <div className="grid grid-cols-4 gap-2 mb-6">
                {Array.from({ length: partySizeModal.table.capacity }, (_, i) => i + 1).map(n => (
                  <button
                    key={n}
                    onClick={() => setPartySizeModal(m => m ? { ...m, partySize: n } : m)}
                    className={`py-4 rounded-2xl text-lg font-black transition-all active:scale-95 border-2 ${
                      partySizeModal.partySize === n
                        ? 'bg-orange-500 border-orange-500 text-white shadow-[0_0_16px_rgba(249,115,22,0.4)]'
                        : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500'
                    }`}
                  >{n}</button>
                ))}
              </div>
              {/* Capacity note */}
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 text-center mb-5">
                Max capacity: {partySizeModal.table.capacity} guests
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setPartySizeModal(null)}
                  className="flex-1 py-3.5 rounded-2xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-black text-sm uppercase tracking-widest transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    if (!partySizeModal) return;
                    const { table: t, partySize: ps, reserveOnly } = partySizeModal;
                    setPartySizeModal(null);
                    if (reserveOnly) {
                      // Create walk-in reservation only — no order screen
                      try {
                        const res = await fetch('http://localhost:4000/api/reservations/walk-in', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ branchId: selectedBranch!._id, tableId: t._id, partySize: ps }),
                        });
                        if (res.ok) {
                          const saved = await res.json();
                          setReservations(prev => [...prev, saved]);
                        }
                      } catch (err) {
                        console.error('Reserve failed:', err);
                      }
                    } else {
                      setSelectedTable({ ...t, _partySize: ps } as any);
                    }
                  }}
                  className={`flex-1 py-3.5 rounded-2xl text-white font-black text-sm uppercase tracking-widest transition-all active:scale-[0.98] ${
                    partySizeModal.reserveOnly
                      ? 'bg-amber-500 hover:bg-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                      : 'bg-orange-500 hover:bg-orange-400 shadow-[0_0_16px_rgba(249,115,22,0.35)]'
                  }`}
                >
                  {partySizeModal.reserveOnly ? '✓ Reserve' : 'Confirm →'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── CLOSE ORDER CONFIRM MODAL ── */}
      {closeConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="px-7 pt-7 pb-5 border-b border-gray-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1">Table {closeConfirmModal.tableNumber}</p>
              <h2 className="text-xl font-black text-white uppercase tracking-tight">Close &amp; Free Table?</h2>
              <p className="text-sm text-gray-400 mt-2 leading-relaxed">
                This will mark the order as <span className="text-emerald-400 font-black">completed</span> and release the table for new reservations.
              </p>
            </div>
            <div className="px-7 py-6 flex gap-3">
              <button
                onClick={() => setCloseConfirmModal(null)}
                className="flex-1 py-3.5 rounded-2xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-black text-sm uppercase tracking-widest transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const { tableId, orderId } = closeConfirmModal;
                  setCloseConfirmModal(null);
                  try {
                    // Close the order
                    const res = await fetch(`http://localhost:4000/api/orders/${orderId}/force-close`, { method: 'PATCH' });
                    if (res.ok) {
                      // Remove active order from state
                      setActiveOrders(prev => {
                        const next = { ...prev };
                        delete next[tableId];
                        return next;
                      });
                      // Release reservation — mark Confirmed → Completed in DB
                      await fetch(`http://localhost:4000/api/reservations/release-table/${tableId}`, { method: 'PATCH' });
                      // Remove the reservation from local state so the timer disappears instantly
                      setReservations(prev => prev.filter(r => {
                        const ids = r.tableIds || (r.tableId ? [r.tableId] : []);
                        return !ids.includes(tableId);
                      }));
                    }
                  } catch (err) {
                    console.error('Close order failed:', err);
                  }
                }}
                className="flex-1 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm uppercase tracking-widest transition-colors shadow-[0_0_16px_rgba(16,185,129,0.3)]"
              >
                ✓ Confirm Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Page header */}
      <div className="px-8 pt-8 pb-6 border-b border-gray-800 flex items-center justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-gray-500 mb-1">{currentBranchDisplay}</p>
          <h1 className="text-3xl font-black uppercase tracking-tight">Select a Table</h1>
          {!isRestaurantOpen && (
            <div className="mt-3 inline-flex items-center gap-2 bg-red-950/60 border border-red-700 text-red-300 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block"></span>
              {isClosedDay ? `Closed today (${currentDay})` : 'Outside opening hours'}
            </div>
          )}
        </div>
        <button
          onClick={() => setSelectedBranch(null)}
          className="text-xs font-black uppercase tracking-wider text-gray-400 hover:text-white border border-gray-700 hover:border-gray-400 px-4 py-2 rounded-xl transition-colors"
        >
          ← Change Branch
        </button>
      </div>

      {/* Legend */}
      <div className="px-8 py-4 flex gap-6 text-xs font-black uppercase tracking-widest text-gray-500 border-b border-gray-800">
        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span>Available</span>
        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-amber-400 inline-block"></span>Reserved</span>
        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span>Order Active</span>
      </div>

      <div className="flex-1 p-6 overflow-y-auto">
        {(() => {
          const PeopleIcon = ({ className }: { className?: string }) => (
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className ?? 'w-4 h-4'}>
              <path d="M7 8a3 3 0 100-6 3 3 0 000 6zM14.5 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM1.615 16.428a1.224 1.224 0 01-.569-1.175 6.002 6.002 0 0111.908 0c.058.467-.172.92-.57 1.174A9.953 9.953 0 017 17a9.953 9.953 0 01-5.385-1.572zM14.5 16h-.106c.07-.297.088-.611.048-.933a7.47 7.47 0 00-1.588-3.755 4.502 4.502 0 015.874 2.636.818.818 0 01-.36.98A7.465 7.465 0 0114.5 16z" />
            </svg>
          );
          const ClockIcon = ({ className }: { className?: string }) => (
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className ?? 'w-3.5 h-3.5'}>
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z" clipRule="evenodd" />
            </svg>
          );
          const fmtElapsed = (ms: number) => {
            const s = Math.floor(ms / 1000);
            const h = Math.floor(s / 3600);
            const m = Math.floor((s % 3600) / 60);
            const sec = s % 60;
            if (h > 0) return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
            return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
          };

          // category config: label, color classes
          const CAT_CFG: Record<string, { label: string; bar: string; dot: string }> = {
            starter:  { label: 'S', bar: 'bg-emerald-500', dot: 'bg-emerald-400' },
            main:     { label: 'M', bar: 'bg-blue-500',    dot: 'bg-blue-400' },
            dessert:  { label: 'D', bar: 'bg-pink-500',    dot: 'bg-pink-400' },
            beverage: { label: 'B', bar: 'bg-cyan-500',    dot: 'bg-cyan-400' },
          };

          return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {tables.map((table) => {
            const order = activeOrders[table._id];
            const hasActiveOrder = !!order;
            const hasReservation = !!table.currentReservation;
            const isCardDisabled = !isRestaurantOpen;

            // ── Timers ──────────────────────────────────────────────────────
            let resElapsedMs = 0;
            let resElapsedStr = '';
            if (hasReservation) {
              // Prefer createdAt (exact ms) over startTime string (minute-level precision only)
              const resRef = table.currentReservation!.createdAt || null;
              if (resRef) {
                resElapsedMs = Math.max(0, currentTime.getTime() - new Date(resRef).getTime());
              } else if (table.currentReservation!.startTime) {
                const [rh, rm] = table.currentReservation!.startTime.split(':').map(Number);
                const resStart = new Date(currentTime);
                resStart.setHours(rh, rm, 0, 0);
                resElapsedMs = Math.max(0, currentTime.getTime() - resStart.getTime());
              }
              if (resElapsedMs > 0) resElapsedStr = fmtElapsed(resElapsedMs);
            }
            let orderElapsedStr = '';
            if (hasActiveOrder && order?.createdAt) {
              orderElapsedStr = fmtElapsed(Math.max(0, currentTime.getTime() - new Date(order.createdAt).getTime()));
            }

            // ── Alert flash: reserved but no order for >10 s ──────────────
            const needsOrderAlert = hasReservation && !hasActiveOrder && resElapsedMs > 10_000;
            const flashOn = needsOrderAlert && currentTime.getSeconds() % 2 === 0;

            // ── Order completion stats ──────────────────────────────────────
            let overallPct = 0;
            const catStats: { key: string; total: number; done: number }[] = [];
            if (hasActiveOrder && Array.isArray(order.items) && order.items.length > 0) {
              const items: any[] = order.items;
              const totalUnits = items.reduce((a: number, i: any) => a + (i.quantity ?? 1), 0);
              const doneUnits  = items.reduce((a: number, i: any) =>
                a + (['SERVED','READY'].includes(i.status) ? (i.quantity ?? 1) : 0), 0);
              overallPct = totalUnits > 0 ? Math.round((doneUnits / totalUnits) * 100) : 0;
              Object.keys(CAT_CFG).forEach(cat => {
                const catItems = items.filter((i: any) => (i.courseCategory || '').toLowerCase() === cat);
                if (catItems.length === 0) return;
                const total = catItems.reduce((a: number, i: any) => a + (i.quantity ?? 1), 0);
                const done  = catItems.reduce((a: number, i: any) =>
                  a + (['SERVED','READY'].includes(i.status) ? (i.quantity ?? 1) : 0), 0);
                catStats.push({ key: cat, total, done });
              });
            }

            const partySize = hasReservation
              ? table.currentReservation!.partySize
              : (order?.partySize ?? table.capacity);

            // ── Border / background driven by state + alert flash ──────────
            let cardClass = '';
            if (isCardDisabled) {
              cardClass = 'opacity-40 cursor-not-allowed bg-gray-900 border-gray-700';
            } else if (needsOrderAlert) {
              cardClass = flashOn
                ? 'cursor-pointer bg-orange-950/80 border-orange-400 shadow-[0_0_20px_rgba(251,146,60,0.6)]'
                : 'cursor-pointer bg-amber-950/60 border-amber-500/60';
            } else if (hasActiveOrder) {
              cardClass = 'cursor-pointer bg-red-950/50 border-red-500/70 hover:border-red-400';
            } else if (hasReservation) {
              cardClass = 'cursor-pointer bg-amber-950/50 border-amber-500/70 hover:border-amber-400';
            } else {
              cardClass = 'cursor-pointer bg-gray-900 border-gray-700 hover:border-emerald-400 hover:bg-gray-800';
            }

            return (
              <div
                key={table._id}
                role="button"
                tabIndex={isCardDisabled ? -1 : 0}
                onClick={() => {
                  if (isCardDisabled) return;
                  if (hasActiveOrder || hasReservation) {
                    setSelectedTable(table);
                  }
                  // free table: tapping card does nothing — use buttons below
                }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.currentTarget.click(); }}
                className={`relative rounded-2xl border-2 p-4 flex flex-col gap-2 text-left transition-all duration-300 active:scale-95 ${isCardDisabled ? 'opacity-40 cursor-not-allowed' : cardClass}`}
              >
                {/* ── TOP: Reservation timer (only when table is reserved) ── */}
                {resElapsedStr && (
                  <div className={`flex items-center justify-between w-full ${
                    needsOrderAlert ? (flashOn ? 'text-orange-300' : 'text-amber-300') : 'text-amber-300'
                  }`}>
                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Seated</span>
                    <span className="text-2xl font-black font-mono tabular-nums leading-none" suppressHydrationWarning>{resElapsedStr}</span>
                  </div>
                )}

                {/* ── Table number + status dot ── */}
                <div className="flex items-start justify-between w-full">
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-widest text-gray-500 block leading-none mb-0.5">Table</span>
                    <span className={`text-5xl font-black leading-none ${needsOrderAlert ? (flashOn ? 'text-orange-300' : 'text-amber-300') : 'text-white'}`}>
                      {table.tableNumber}
                    </span>
                  </div>
                  <span className={`mt-1 w-3 h-3 rounded-full shrink-0 ${
                    hasActiveOrder    ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.7)]'
                    : needsOrderAlert ? (flashOn ? 'bg-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.9)]' : 'bg-amber-400')
                    : hasReservation  ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]'
                    : 'bg-emerald-500'
                  }`} />
                </div>

                {/* ── People icon + party size ── */}
                <span className={`flex items-center gap-1.5 text-sm font-black ${
                  hasActiveOrder ? 'text-red-300' : hasReservation ? 'text-amber-300' : 'text-gray-300'
                }`}>
                  <PeopleIcon className="w-4 h-4" />
                  {partySize} <span className="text-xs font-bold text-gray-500">pax</span>
                </span>

                {/* ── Reservation name ── */}
                {hasReservation && (
                  <span className={`text-sm font-black uppercase tracking-wide truncate w-full leading-tight ${
                    needsOrderAlert ? (flashOn ? 'text-orange-200' : 'text-amber-200') : 'text-amber-200'
                  }`}>
                    {table.currentReservation!.customerName}
                    {needsOrderAlert && (
                      <span className={`ml-2 text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
                        flashOn ? 'bg-orange-500 text-white' : 'bg-amber-800/60 text-amber-300'
                      }`}>Order!</span>
                    )}
                  </span>
                )}

                {/* ── Order progress ── */}
                {hasActiveOrder && (
                  <div className="w-full space-y-1.5 mt-1">
                    {/* Overall % bar */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${overallPct === 100 ? 'bg-emerald-500' : 'bg-orange-500'}`}
                          style={{ width: `${overallPct}%` }}
                        />
                      </div>
                      <span className={`text-xs font-black tabular-nums shrink-0 ${overallPct === 100 ? 'text-emerald-400' : 'text-orange-400'}`}>
                        {overallPct}%
                      </span>
                    </div>

                    {/* Per-category pills */}
                    {catStats.length > 0 && (
                      <div className="flex gap-1 flex-wrap">
                        {catStats.map(({ key, total, done }) => {
                          const cfg = CAT_CFG[key];
                          const complete = done === total;
                          return (
                            <div key={key} className={`flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[10px] font-black uppercase border ${
                              complete
                                ? 'bg-emerald-900/60 border-emerald-500/50 text-emerald-300'
                                : 'bg-gray-800/80 border-gray-700 text-gray-400'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${complete ? 'bg-emerald-400' : cfg.dot}`} />
                              {cfg.label} {done}/{total}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ── Action badge ── */}
                {(hasActiveOrder || hasReservation) && (
                <span className={`w-full py-2 rounded-xl text-xs font-black uppercase tracking-wider text-center mt-auto transition-colors ${
                  hasActiveOrder    ? 'bg-red-500/25 text-red-200 border border-red-500/50'
                  : needsOrderAlert ? (flashOn ? 'bg-orange-500 text-white border border-orange-400' : 'bg-amber-500/25 text-amber-200 border border-amber-500/50')
                  : 'bg-amber-500/25 text-amber-200 border border-amber-500/50'
                }`}>
                  {hasActiveOrder ? 'View Order' : needsOrderAlert ? '⚠ Take Order Now' : 'Take Order'}
                </span>
                )}

                {/* ── Reserve button (free tables only) ── */}
                {!hasActiveOrder && !hasReservation && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isCardDisabled) return;
                      setPartySizeModal({ table, partySize: 1, reserveOnly: true });
                    }}
                    className="w-full py-2 rounded-xl text-xs font-black uppercase tracking-wider text-center border border-amber-700/50 bg-amber-950/30 text-amber-400 hover:bg-amber-900/50 hover:border-amber-500 transition-colors"
                  >
                    Reserve Table
                  </button>
                )}

                {/* ── Close Order button (only when active order exists) ── */}
                {hasActiveOrder && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setCloseConfirmModal({ tableNumber: table.tableNumber, tableId: table._id, orderId: order._id });
                    }}
                    className="w-full py-2 rounded-xl text-xs font-black uppercase tracking-wider text-center border border-gray-700 bg-gray-800/60 text-gray-400 hover:bg-gray-700 hover:text-white hover:border-gray-500 transition-colors"
                  >
                    ✓ Close &amp; Free Table
                  </button>
                )}

                {/* ── BOTTOM: Order elapsed timer ── */}
                {orderElapsedStr && (
                  <div className="flex items-center justify-between w-full text-red-400 border-t border-red-900/50 pt-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Order</span>
                    <span className="text-2xl font-black font-mono tabular-nums leading-none" suppressHydrationWarning>{orderElapsedStr}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
          );
        })()}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-gray-950 text-white">
      <TopTimeBar />

      {/* ── TOP NAV BAR ── */}
      <div className="bg-gray-900 border-b border-gray-800 px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => { setSelectedTable(null); setSelectedItems([]); setAddingToOrderId(null); }}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5"><path fillRule="evenodd" d="M17 10a.75.75 0 01-.75.75H5.612l4.158 3.96a.75.75 0 11-1.04 1.08l-5.5-5.25a.75.75 0 010-1.08l5.5-5.25a.75.75 0 111.04 1.08L5.612 9.25H16.25A.75.75 0 0117 10z" clipRule="evenodd" /></svg>
          </button>
          <div>
            <span className="font-black text-white uppercase tracking-tight">Table {selectedTable.tableNumber}</span>
            <span className="text-gray-500 mx-2">·</span>
            <span className="text-gray-400 font-bold text-sm">{currentBranchDisplay}</span>
          </div>
          {addingToOrderId ? (
            <span className="bg-orange-500/20 text-orange-300 border border-orange-500/40 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
              + Adding to Order #{addingToOrderId.slice(-6).toUpperCase()}
            </span>
          ) : selectedTable.currentReservation ? (
            <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
              {selectedTable.currentReservation.customerName} · {selectedTable.currentReservation.partySize} guests
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-4">
          {addingToOrderId && (
            <button
              onClick={() => { setAddingToOrderId(null); setSelectedItems([]); }}
              className="text-xs font-black uppercase tracking-wider text-gray-400 hover:text-white border border-gray-700 hover:border-gray-500 px-3 py-1.5 rounded-xl transition-colors"
            >
              Cancel
            </button>
          )}
          <div className="text-xs font-black uppercase tracking-widest text-gray-500">
            {selectedItems.length} item{selectedItems.length !== 1 ? 's' : ''} · <span className="text-white">${totalBill.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex">

        {/* ── LEFT: MENU ── */}
        <div className="flex-1 flex flex-col overflow-hidden bg-gray-950">

          {/* Category tabs */}
          <div className="flex gap-1 px-4 pt-4 pb-0 shrink-0 overflow-x-auto scrollbar-none">
            {categoryNames.map(cat => {
              const cs = getCatStyle(cat);
              const isActive = openCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setOpenCategory(cat)}
                  className={`shrink-0 px-5 py-2.5 rounded-t-xl text-xs font-black uppercase tracking-widest transition-all border-b-2 ${
                    isActive
                      ? 'bg-white text-gray-900 border-white'
                      : 'bg-gray-800 text-gray-400 border-transparent hover:bg-gray-700 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Products grid */}
          <div className="flex-1 overflow-y-auto bg-white rounded-tl-2xl">
            {categoryNames.length === 0 ? (
              <div className="p-10 text-center font-black text-gray-400 uppercase tracking-widest">No products available.</div>
            ) : openCategory && groupedProducts[openCategory] ? (
              <div className="p-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {groupedProducts[openCategory].map(p => {
                  const hasSizes = p.sizes && p.sizes.length > 0;
                  const minPrice = hasSizes ? Math.min(...p.sizes.map(s => s.price)) : p.standardPrice;
                  const maxPrice = hasSizes ? Math.max(...p.sizes.map(s => s.price)) : p.standardPrice;
                  const priceLabel = hasSizes && minPrice !== maxPrice ? `$${minPrice}–$${maxPrice}` : `$${minPrice}`;
                  const cs = getCatStyle(openCategory);
                  const alreadyInCart = selectedItems.filter(i => i._id === p._id).reduce((s, i) => s + i.quantity, 0);
                  return (
                    <button
                      key={p._id}
                      onClick={() => openSelection(p)}
                      className={`relative p-4 bg-white rounded-2xl border-2 text-left transition-all duration-150 hover:shadow-lg active:scale-95 ${cs.card}`}
                    >
                      {alreadyInCart > 0 && (
                        <span className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${cs.badge}`}>
                          {alreadyInCart}
                        </span>
                      )}
                      <div className="font-black text-gray-900 text-sm leading-snug mb-2 pr-6">{p.name}</div>
                      <div className={`text-base font-black ${cs.text} mb-2`}>{priceLabel}</div>
                      <div className="flex flex-wrap gap-1">
                        {hasSizes && p.sizes.map(s => (
                          <span key={s.name} className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider ${cs.badge}`}>{s.name}</span>
                        ))}
                        {p.additions && p.additions.length > 0 && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 uppercase">+{p.additions.length} opt</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>

        {/* ── RIGHT: CART ── */}
        <div className="w-80 xl:w-96 bg-gray-900 border-l border-gray-800 flex flex-col shrink-0">
          <div className="px-5 py-4 border-b border-gray-800 shrink-0">
            <h3 className="font-black text-white uppercase tracking-widest text-sm">Current Order</h3>
            {selectedTable.currentReservation && (
              <p className="text-[10px] text-amber-400 font-bold uppercase tracking-wider mt-1">
                {selectedTable.currentReservation.customerName} · {selectedTable.currentReservation.partySize} pax
              </p>
            )}
          </div>

          {/* Cart items */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
            {selectedItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-600 gap-3 py-16">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 opacity-30"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" /></svg>
                <p className="text-xs font-bold uppercase tracking-widest">Add items from the menu</p>
              </div>
            ) : selectedItems.map((item, i) => (
              <div key={i} className="bg-gray-800 rounded-xl p-3 flex gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-black text-white text-sm truncate">{item.name}</div>
                  <div className="text-[11px] text-gray-400 font-bold mt-0.5">
                    {item.size !== 'Standard' && <span className="text-gray-300">{item.size}</span>}
                    {item.size !== 'Standard' && item.additions.length > 0 && <span className="mx-1 text-gray-600">·</span>}
                    {item.additions.length > 0 && <span className="text-orange-400">{item.additions.join(', ')}</span>}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-white font-black text-sm">${item.totalItemPrice.toFixed(2)}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => {
                      if (item.quantity === 1) {
                        setSelectedItems(prev => prev.filter((_, idx) => idx !== i));
                      } else {
                        openSelection(products.find(p => p._id === item._id)!, i);
                      }
                    }} className="w-6 h-6 rounded-lg bg-gray-700 hover:bg-gray-600 text-white text-xs font-black flex items-center justify-center transition-colors">
                      {item.quantity === 1 ? '×' : '−'}
                    </button>
                    <span className="text-white text-xs font-black w-4 text-center">{item.quantity}</span>
                    <button onClick={() => openSelection(products.find(p => p._id === item._id)!, i)} className="w-6 h-6 rounded-lg bg-gray-700 hover:bg-gray-600 text-white text-xs font-black flex items-center justify-center transition-colors">✎</button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Cart footer */}
          <div className="px-5 py-4 border-t border-gray-800 space-y-4 shrink-0">
            <div className="flex justify-between items-baseline">
              <span className="text-gray-400 text-xs font-black uppercase tracking-widest">Total</span>
              <span className="text-3xl font-black text-white">${totalBill.toFixed(2)}</span>
            </div>
            <button
              onClick={handleSendOrderToChef}
              disabled={selectedItems.length === 0 || isSubmittingOrder}
              className="w-full py-4 rounded-2xl font-black uppercase tracking-widest text-sm transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed bg-orange-500 hover:bg-orange-400 text-white shadow-[0_0_24px_rgba(249,115,22,0.35)] disabled:shadow-none disabled:bg-gray-700 disabled:text-gray-400"
            >
              {isSubmittingOrder
                ? (addingToOrderId ? 'Adding to Order…' : 'Sending to Kitchen…')
                : (addingToOrderId ? '+ Add to Existing Order' : '🍳 Send to Kitchen')}
            </button>
          </div>
        </div>
      </div>

      {/* SUCCESS OVERLAY */}
      {notif?.type === 'success' && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-[70] p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden">
            {/* Green top bar */}
            <div className="bg-emerald-500 px-6 py-5 flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-7 h-7 text-white">
                  <path fillRule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white/70 text-[10px] font-black uppercase tracking-widest">Order Confirmed</p>
                <p className="text-white font-black text-lg leading-tight">Sent to Kitchen!</p>
              </div>
              {/* Countdown badge */}
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <span className="text-white font-black text-lg tabular-nums">{notifCountdown}</span>
              </div>
            </div>

            {/* Countdown progress bar */}
            <div className="h-1 bg-gray-800">
              <div
                className="h-full bg-emerald-500 transition-all duration-1000 ease-linear"
                style={{ width: `${(notifCountdown / 5) * 100}%` }}
              />
            </div>

            {/* Order details */}
            <div className="px-6 py-5 space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-gray-800">
                <span className="text-gray-500 text-xs font-black uppercase tracking-widest">Order ID</span>
                <span className="text-white font-black text-sm font-mono">#{notif.orderId.slice(-8).toUpperCase()}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-800">
                <span className="text-gray-500 text-xs font-black uppercase tracking-widest">Table</span>
                <span className="text-white font-black">Table {notif.tableNumber}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-800">
                <span className="text-gray-500 text-xs font-black uppercase tracking-widest">Branch</span>
                <span className="text-white font-black text-sm">{notif.branch}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-gray-800">
                <span className="text-gray-500 text-xs font-black uppercase tracking-widest">Items</span>
                <span className="text-white font-black">{notif.items.reduce((s, i) => s + i.quantity, 0)} items</span>
              </div>
              {/* Item list */}
              <div className="bg-gray-800 rounded-xl p-3 space-y-1.5">
                {notif.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-gray-300 font-bold">
                      {item.quantity}× {item.name}
                      {item.size !== 'Standard' && <span className="text-gray-500 ml-1">({item.size})</span>}
                    </span>
                    <span className="text-white font-black">${item.totalItemPrice.toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-baseline pt-1">
                <span className="text-gray-400 text-xs font-black uppercase tracking-widest">Total</span>
                <span className="text-2xl font-black text-emerald-400">${notif.total.toFixed(2)}</span>
              </div>
            </div>

            {/* Single dismiss button */}
            <div className="px-6 pb-6">
              <button
                onClick={dismissSuccessToTables}
                className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-sm uppercase tracking-widest rounded-2xl transition-colors active:scale-95"
              >
                Dismiss — Back to Tables
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ERROR TOAST */}
      {notif?.type === 'error' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] w-full max-w-sm px-4">
          <div className="bg-red-950 border border-red-700 rounded-2xl p-4 shadow-2xl flex gap-4 items-start">
            <div className="w-8 h-8 bg-red-500/20 rounded-xl flex items-center justify-center shrink-0 mt-0.5">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-red-400">
                <path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-red-300 font-black text-sm uppercase tracking-wider">{notif.title}</p>
              <p className="text-red-400/80 text-xs font-bold mt-1 leading-relaxed">{notif.detail}</p>
            </div>
            <button onClick={() => setNotif(null)} className="text-red-600 hover:text-red-300 transition-colors shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* PRODUCT MODAL */}
      {isModalOpen && activeProduct && (() => {
        const hasSizes = activeProduct.sizes && activeProduct.sizes.length > 0;
        const hasAdditions = activeProduct.additions && activeProduct.additions.length > 0;
        const livePrice = calculatePrice(activeProduct, tempItem.size, tempItem.additions) * tempItem.quantity;
        const cs = getCatStyle(activeProduct.courseCategory);

        return (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-[60] p-0 sm:p-4">
            <div className="bg-gray-900 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-gray-700 flex flex-col max-h-[92dvh] sm:max-h-[88dvh] shadow-2xl">

              {/* Handle bar (mobile) */}
              <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 bg-gray-700 rounded-full" />
              </div>

              {/* Modal header */}
              <div className="px-6 pt-4 pb-4 border-b border-gray-800 shrink-0">
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <span className={`text-[10px] font-black uppercase tracking-widest ${cs.text} mb-1 block`}>{activeProduct.courseCategory}</span>
                    <h3 className="text-xl font-black text-white leading-tight">{activeProduct.name}</h3>
                  </div>
                  <button onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-white transition-colors shrink-0 mt-1">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5"><path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" /></svg>
                  </button>
                </div>
              </div>

              {/* Scrollable body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

                {/* SIZE PICKER */}
                {hasSizes && (
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3">Choose Size</label>
                    <div className="grid grid-cols-2 gap-2">
                      {activeProduct.sizes.map(s => (
                        <button
                          key={s.name}
                          type="button"
                          onClick={() => setTempItem(prev => ({ ...prev, size: s.name }))}
                          className={`p-3.5 rounded-xl border-2 font-black text-sm uppercase tracking-wide transition-all active:scale-95 flex justify-between items-center ${
                            tempItem.size === s.name
                              ? 'bg-white text-gray-900 border-white'
                              : 'bg-gray-800 text-gray-300 border-gray-700 hover:border-gray-500'
                          }`}
                        >
                          <span>{s.name}</span>
                          <span className={tempItem.size === s.name ? 'text-gray-500' : 'text-gray-500'}>${s.price}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ADDITIONS */}
                {hasAdditions && (
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3">Add-ons</label>
                    <div className="space-y-2">
                      {activeProduct.additions.map(a => {
                        const checked = tempItem.additions.includes(a.name);
                        return (
                          <button
                            key={a.name}
                            type="button"
                            onClick={() => setTempItem(prev => ({
                              ...prev,
                              additions: checked
                                ? prev.additions.filter(x => x !== a.name)
                                : [...prev.additions, a.name]
                            }))}
                            className={`w-full p-3.5 rounded-xl border-2 font-bold text-sm flex justify-between items-center transition-all active:scale-95 ${
                              checked
                                ? 'bg-orange-500/20 text-orange-300 border-orange-500/60'
                                : 'bg-gray-800 text-gray-300 border-gray-700 hover:border-gray-500'
                            }`}
                          >
                            <span className="flex items-center gap-3">
                              <span className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                                checked ? 'bg-orange-500 border-orange-500' : 'border-gray-600'
                              }`}>
                                {checked && <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="currentColor" className="w-3 h-3 text-white"><path d="M10.28 2.28a.75.75 0 010 1.06l-5.5 5.5a.75.75 0 01-1.06 0l-2.5-2.5a.75.75 0 011.06-1.06L4.25 7.19l4.97-4.97a.75.75 0 011.06.06z"/></svg>}
                              </span>
                              {a.name}
                            </span>
                            <span className={checked ? 'text-orange-400' : 'text-gray-500'}>+${a.extraPrice}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* QUANTITY */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3">Quantity</label>
                  <div className="flex items-center gap-4 bg-gray-800 rounded-2xl p-2">
                    <button
                      type="button"
                      onClick={() => setTempItem(prev => ({ ...prev, quantity: Math.max(1, prev.quantity - 1) }))}
                      className="w-11 h-11 rounded-xl bg-gray-700 hover:bg-gray-600 text-white font-black text-xl flex items-center justify-center transition-colors active:scale-95"
                    >−</button>
                    <span className="flex-1 text-center text-3xl font-black text-white">{tempItem.quantity}</span>
                    <button
                      type="button"
                      onClick={() => setTempItem(prev => ({ ...prev, quantity: prev.quantity + 1 }))}
                      className="w-11 h-11 rounded-xl bg-gray-700 hover:bg-gray-600 text-white font-black text-xl flex items-center justify-center transition-colors active:scale-95"
                    >+</button>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-5 border-t border-gray-800 shrink-0 space-y-3">
                <div className="flex justify-between items-baseline">
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Item Total</span>
                  <span className="text-2xl font-black text-white">${livePrice.toFixed(2)}</span>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => finalizeSelection(false)}
                    className="flex-1 py-4 bg-gray-700 hover:bg-gray-600 rounded-2xl font-black text-white uppercase tracking-wider text-sm active:scale-95 transition-all"
                  >
                    Add to Order
                  </button>
                  <button
                    onClick={() => finalizeSelection(true)}
                    className="flex-1 py-4 bg-orange-500 hover:bg-orange-400 rounded-2xl font-black text-white uppercase tracking-wider text-sm active:scale-95 transition-all shadow-[0_0_20px_rgba(249,115,22,0.3)]"
                  >
                    Add & Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}