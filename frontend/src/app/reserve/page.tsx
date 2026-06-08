import ReservationForm from "@/src/components/ReservationForm";

export default function ReservePage() {
  return (
    <main className="min-h-screen bg-gray-50 py-12">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-900">Welcome to Our Restaurant</h1>
        <p className="text-gray-600 mt-2">Book a table online instantly</p>
      </div>
      
      <ReservationForm />
    </main>
  );
}