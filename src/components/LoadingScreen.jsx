export default function LoadingScreen({ label = 'Loading' }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper">
      <div className="flex flex-col items-center gap-3">
        <div className="w-2 h-2 rounded-full bg-ink animate-pulse" />
        <span className="text-xs uppercase tracking-widest text-ink-mute">{label}</span>
      </div>
    </div>
  );
}
