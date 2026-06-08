'use client';

import { useState, useEffect, useMemo } from 'react';
import PaymentComponent from './PaymentComponent';
import BranchSelector, { Branch } from './BranchSelector';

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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [tempItem, setTempItem] = useState({ size: '', additions: [] as string[], quantity: 1 });
  const [showPayment, setShowPayment] = useState(false);
  const [mobileTab, setMobileTab] = useState<'menu' | 'cart'>('menu');
  const [currentTime, setCurrentTime] = useState(new Date());

  const [openCategory, setOpenCategory] = useState<string | null>(null);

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

  const isRestaurantOpen = currentTime.getHours() >= 12 && currentTime.getHours() < 23;
  const formattedDate = currentTime.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const formattedTime = currentTime.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const TopTimeBar = () => (
    <div className="bg-black text-white px-4 md:px-6 py-2 flex justify-between items-center text-xs md:text-sm font-bold tracking-widest uppercase shadow-md w-full shrink-0 z-50">
      <span>{formattedDate}</span>
      <span>{formattedTime}</span>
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
        .then((data) => Array.isArray(data) && setRawTables(data));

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
          startTime: activeRes.startTime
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

    const payload: any = {
      branchId: selectedBranch._id,
      tableId: selectedTable._id,
      items: backendItems
    };

    if (selectedTable.currentReservation?._id) {
      payload.reservationId = selectedTable.currentReservation._id;
    }

    try {
      const response = await fetch('http://localhost:4000/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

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
        const errorMessage = responseData.message || text || `Server Error: ${response.status}. Check backend terminal.`;
        alert(`Failed to create order: \n\n${errorMessage}`);
        setIsSubmittingOrder(false);
        return;
      }

      // 3. SUCCESS FLOW
      setActiveOrders(prev => ({
        ...prev,
        [selectedTable._id]: responseData 
      }));

      alert(`Order successfully sent to the Chef!`);
      
      setSelectedItems([]);
      setSelectedTable(null);
    } catch (error) {
      console.error('Order creation failed:', error);
      alert('Network error. Is the backend running?');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const totalBill = selectedItems.reduce((acc, item) => acc + item.totalItemPrice, 0);
  const currentBranchDisplay = selectedBranch?.name.includes(',') ? selectedBranch.name.split(',')[0].trim() : selectedBranch?.name;

  if (!selectedBranch) return <div className="min-h-screen flex flex-col bg-slate-50"><TopTimeBar /><div className="flex-1"><BranchSelector onSelect={setSelectedBranch} title="Waiter Station" subtitle="Choose a location" /></div></div>;

  if (!selectedTable) return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <TopTimeBar />
        <div className="flex-1 p-6 md:p-12 overflow-y-auto">
            <div className="max-w-6xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-3xl font-black uppercase text-black tracking-tight mb-2">Select Table</h1>
                        <p className="text-black font-bold uppercase tracking-widest text-sm mb-2">{currentBranchDisplay}</p>
                        {!isRestaurantOpen && <div className="inline-block bg-slate-200 text-black px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider mb-2 border border-slate-300">Restaurant Closed</div>}
                    </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {tables.map((table) => {
                        const isCardDisabled = !isRestaurantOpen || (!table.isAvailable && !table.currentReservation && table.isActive === false);
                        
                        const hasActiveOrder = activeOrders[table._id];
                        let cardBgClass = 'bg-slate-200 border-slate-300 opacity-60'; 
                        
                        if (isRestaurantOpen) {
                          if (hasActiveOrder) {
                            cardBgClass = 'bg-red-300 border-red-600 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]';
                          } else if (table.currentReservation) {
                            cardBgClass = 'bg-yellow-100 border-yellow-500 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]';
                          } else if (table.isAvailable) {
                            cardBgClass = 'bg-green-50 border-green-500 hover:bg-green-100 hover:scale-105 shadow-sm cursor-pointer';
                          } else {
                            cardBgClass = 'bg-red-50 border-red-200 opacity-60';
                          }
                        }

                        return (
                            <div
                                key={table._id}
                                className={`relative p-5 rounded-3xl border-2 flex flex-col items-center justify-center transition-all ${cardBgClass}`}
                            >
                                <span className="text-xs font-black uppercase tracking-widest mb-1 text-black opacity-80">Table</span>
                                <span className="text-5xl font-black mb-2 text-black leading-none">{table.tableNumber}</span>
                                
                                {table.currentReservation ? (
                                  <div className="mt-2 text-center border-t-2 border-black pt-2 w-full">
                                    <div className="font-black text-black text-sm uppercase truncate mb-1">
                                      {table.currentReservation.customerName}
                                    </div>
                                    <div className="flex flex-col items-center gap-1 text-xs font-bold text-black uppercase">
                                      <span className="bg-white/50 px-2 py-0.5 rounded border border-black">
                                        👥 {table.currentReservation.partySize} / {table.capacity} Persons
                                      </span>
                                      <span>⏰ {table.currentReservation.startTime}</span>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="mt-2 text-center border-t-2 border-black pt-2 w-full h-[56px] flex flex-col items-center justify-center">
                                    <span className="text-xs font-bold text-black uppercase opacity-80 mb-1">
                                      {!isRestaurantOpen ? 'Unavailable' : table.isAvailable ? 'Walk-in' : 'Closed'}
                                    </span>
                                    {table.isAvailable && (
                                      <span className="text-[10px] font-black text-black uppercase tracking-widest">
                                        Capacity: {table.capacity}
                                      </span>
                                    )}
                                  </div>
                                )}

                                <button 
                                  disabled={isCardDisabled}
                                  onClick={() => setSelectedTable(table)}
                                  className={`mt-4 w-full py-2.5 bg-white border-2 border-black text-black font-black uppercase text-xs hover:bg-slate-100 active:scale-95 transition-all disabled:opacity-50 disabled:shadow-none ${hasActiveOrder ? 'shadow-none opacity-90' : 'shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'}`}
                                >
                                  {hasActiveOrder ? 'Order Sent' : 'Take Order'}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
      </div>
  );

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-slate-50">
      <TopTimeBar />
      
      <div className="bg-white border-b-4 border-black p-4 flex justify-between items-center z-10 shrink-0">
        <div>
          <h1 className="text-xl font-black uppercase text-black leading-none">
            Table {selectedTable.tableNumber} <span className="opacity-50">|</span> {currentBranchDisplay}
          </h1>
          {selectedTable.currentReservation && (
            <p className="text-xs font-bold text-black uppercase tracking-wider mt-1">
              Reservation: {selectedTable.currentReservation.customerName} (ID: {selectedTable.currentReservation._id.slice(-6)})
            </p>
          )}
        </div>
        <button 
          onClick={() => { setSelectedTable(null); setSelectedItems([]); }}
          className="text-xs px-4 py-2 bg-white border-2 border-black rounded-lg text-black font-black uppercase hover:bg-slate-100 active:scale-95 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
        >
          Back to Tables
        </button>
      </div>

      <div className="flex-1 overflow-hidden flex">
        {/* LEFT: MENU ACCORDION */}
        <div className="flex-1 overflow-y-auto pb-20">
            {categoryNames.length === 0 ? (
                <div className="p-10 text-center font-black text-black uppercase tracking-widest">No products available at this branch.</div>
            ) : (
                categoryNames.map((category) => (
                    <div key={category} className="border-b border-black">
                        <button 
                            onClick={() => setOpenCategory(category === openCategory ? null : category)}
                            className="w-full p-4 bg-white font-black uppercase text-left flex justify-between items-center text-black"
                        >
                            {category}
                            <span>{openCategory === category ? '▲' : '▼'}</span>
                        </button>
                        {openCategory === category && (
                            <div className="p-4 grid grid-cols-2 gap-4">
                                {groupedProducts[category].map((p) => (
                                    <button key={p._id} onClick={() => openSelection(p)} className="p-4 bg-white rounded-xl shadow-sm text-left border border-black hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-shadow">
                                        <div className="font-bold text-black">{p.name}</div>
                                        <div className="text-sm font-bold text-black">${p.standardPrice}</div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                ))
            )}
        </div>

        {/* RIGHT: CART */}
        <div className="w-80 bg-white border-l-4 border-black p-4 flex flex-col">
           <h3 className="font-black text-black mb-4 uppercase text-lg border-b-2 border-black pb-2">Current Order</h3>
           
           <div className="flex-1 overflow-y-auto pr-2">
            {selectedItems.length === 0 ? (
               <div className="text-black font-bold text-sm uppercase text-center mt-10 opacity-50">Cart is empty</div>
            ) : (
              selectedItems.map((item, i) => (
                  <div key={i} className="mb-4 border-b border-black pb-2">
                      <div className="flex justify-between items-start mb-1">
                        <div className="font-bold text-black">{item.name} <span className="opacity-60 text-xs">x{item.quantity}</span></div>
                        <div className="text-black font-black">${item.totalItemPrice.toFixed(2)}</div>
                      </div>
                      <div className="text-xs text-black font-bold opacity-70">
                        Size: {item.size} {item.additions.length > 0 && `| +${item.additions.join(', ')}`}
                      </div>
                  </div>
              ))
            )}
           </div>
           
           <div className="mt-auto pt-4">
             <div className="flex justify-between items-center border-t-4 border-black pt-4 mb-4">
               <span className="text-black font-black uppercase tracking-widest">Total</span>
               <span className="text-2xl font-black text-black">${totalBill.toFixed(2)}</span>
             </div>

             <button 
               onClick={handleSendOrderToChef}
               disabled={selectedItems.length === 0 || isSubmittingOrder}
               className="w-full py-4 bg-black disabled:bg-slate-300 text-white disabled:text-black font-black uppercase tracking-widest rounded-xl active:scale-[0.98] transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,0.4)] disabled:shadow-none"
             >
               {isSubmittingOrder ? 'Sending...' : 'Send Order to Chef'}
             </button>
           </div>
        </div>
      </div>

      {/* PRODUCT MODAL */}
      {isModalOpen && activeProduct && (
        <div className="fixed inset-0 bg-white/90 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
          <div className="bg-white p-6 w-full max-w-md rounded-3xl border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <h3 className="text-2xl font-black text-black mb-4 uppercase tracking-tight">{activeProduct.name}</h3>
            
            <label className="block text-xs font-black uppercase mb-2 text-black tracking-widest">Quantity</label>
            <input type="number" value={tempItem.quantity} min={1} onChange={(e) => setTempItem({...tempItem, quantity: parseInt(e.target.value) || 1})} className="w-full p-4 mb-6 border-2 border-black rounded-xl text-black font-bold focus:outline-none focus:ring-2 focus:ring-black" />

            <div className="flex gap-3">
              <button onClick={() => finalizeSelection(false)} className="flex-1 py-4 bg-white border-2 border-black rounded-xl font-black text-black uppercase tracking-wider active:scale-95 transition-transform shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-slate-100">Add Item</button>
              <button onClick={() => finalizeSelection(true)} className="flex-1 py-4 bg-black border-2 border-black text-white rounded-xl font-black uppercase tracking-wider active:scale-95 transition-transform shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)] hover:bg-gray-900">Add & Next</button>
            </div>
            <button onClick={() => setIsModalOpen(false)} className="w-full mt-6 py-2 text-black font-black uppercase tracking-widest text-xs hover:opacity-70 transition-opacity border-b-2 border-transparent hover:border-black inline-block w-auto mx-auto text-center">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}