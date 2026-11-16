import Image from "next/image";

export default function Loading() {
  return (
    <section className="rail-grid flex min-h-[70vh] items-center justify-center px-4">
      <div className="cinematic-panel w-full max-w-md rounded-lg p-8 text-center">
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-2xl overflow-hidden bg-white/[0.04] p-2 border border-white/10 shadow-glow loading-pulse">
          <Image
            src="/gjs-pro-logo.png"
            alt="GJS Production Logo"
            width={80}
            height={80}
            priority
            className="h-full w-full object-contain"
          />
        </div>
        <h1 className="mt-6 text-2xl font-black text-white">Loading MSTS-GJS Store</h1>
        <p className="mt-2 text-sm text-slate-400">Preparing railway assets and secure downloads.</p>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="loading-bar h-full rounded-full bg-rail-red" />
        </div>
      </div>
    </section>
  );
}
