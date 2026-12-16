export default function Logo() {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="w-9 h-9 rounded-xl bg-brand-900 border border-brand-600 flex items-center justify-center font-bold text-accent-400 text-xs">
        CP
      </span>
      <span className="text-white font-bold tracking-tight">
        CuescoIT <span className="text-accent-400 font-normal text-xs uppercase tracking-widest ml-1">PALMA</span>
      </span>
    </span>
  );
}
