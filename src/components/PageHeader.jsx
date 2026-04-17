export default function PageHeader({ eyebrow, title, description }) {
  return (
    <div className="mb-8">
      {eyebrow && (
        <div className="text-[11px] uppercase tracking-widest text-ink-mute mb-2">
          {eyebrow}
        </div>
      )}
      <h1 className="font-display text-3xl sm:text-4xl leading-tight">{title}</h1>
      {description && (
        <p className="mt-2 text-sm text-ink-mute max-w-2xl">{description}</p>
      )}
    </div>
  );
}
