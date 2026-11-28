export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-2xl rounded-2xl border border-neutral-800 bg-neutral-900/70 p-8 sm:p-12 shadow-2xl flex flex-col items-center text-center">
        <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-amber-400">
          Scaler × Wispr Flow Hackathon · Workshop Console
        </span>

        <h1 className="text-5xl sm:text-6xl font-black tracking-tight text-white">
          Ustaad<span className="text-amber-400">Voice</span>
        </h1>

        <p className="mt-4 max-w-xl text-base sm:text-lg text-neutral-300 leading-relaxed">
          Hands-Free Job Card &amp; Parts Estimator — Chunk 1 Zero-Key Docker Ready
        </p>

        <div className="my-8 w-24 border-t border-neutral-800" />

        <div className="flex flex-wrap justify-center gap-2.5 mb-8">
          {[
            "Voice-First Job Cards",
            "Garage Memory",
            "Parts Estimator",
            "Two-Wheeler & Auto Ready",
          ].map((feature) => (
            <span
              key={feature}
              className="rounded-lg border border-neutral-800 bg-neutral-950 px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-200"
            >
              {feature}
            </span>
          ))}
        </div>

        <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-5 py-2.5 text-sm font-semibold text-emerald-400">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          Zero-Key Local Engine Ready • Port 3000
        </div>
      </div>
    </main>
  );
}
