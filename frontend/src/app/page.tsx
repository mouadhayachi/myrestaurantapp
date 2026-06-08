import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6">
      <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-12 tracking-tight text-center">
        Restaurant OS
      </h1>
      
      <div className="flex flex-col sm:flex-row gap-6 w-full max-w-3xl">
        {/* Customer Portal Link */}
        <Link 
          href="/reserve" 
          className="flex-1 bg-white p-8 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-200 flex flex-col items-center text-center group"
        >
          <div className="text-6xl mb-6 transform group-hover:scale-110 transition-transform">🍽️</div>
          <h2 className="text-2xl font-semibold text-gray-800">Customer Portal</h2>
          <p className="text-gray-500 mt-3">Book a table, view menus, and manage reservations.</p>
        </Link>

        {/* Kitchen Display Link */}
        <Link 
          href="/kitchen" 
          className="flex-1 bg-gray-900 p-8 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-800 flex flex-col items-center text-center group"
        >
          <div className="text-6xl mb-6 transform group-hover:scale-110 transition-transform">👨‍🍳</div>
          <h2 className="text-2xl font-semibold text-white">Kitchen Display</h2>
          <p className="text-gray-400 mt-3">Live ticket tracking, status updates, and order fulfillment.</p>
        </Link>
        <Link 
          href="/pos" 
          className="bg-blue-600 p-8 rounded-2xl text-white flex flex-col items-center hover:bg-blue-700"
        >
          <div className="text-4xl mb-2">📱</div>
          <h2 className="text-xl font-bold">Waiter POS</h2>
        </Link>
      </div>
    </main>
  );
}