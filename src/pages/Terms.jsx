import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import TermsContent from "../components/terms/TermsContent";

export default function Terms() {
  return (
    <div className="min-h-screen bg-paper">
      <Navbar />
      <main className="mx-auto max-w-3xl px-5 py-8 sm:py-12 sm:px-8">
        <h1 className="text-3xl font-bold text-cream">Terms and conditions</h1>
        <p className="mt-2 text-mist">
          The rules for using EventFlow, including how commission works and how we handle your data.
        </p>
        <div className="mt-6 rounded-2xl border border-line bg-raised px-6 py-6 sm:px-8">
          <TermsContent />
        </div>
      </main>
      <Footer />
    </div>
  );
}
