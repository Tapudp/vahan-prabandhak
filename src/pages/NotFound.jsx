import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper paper-grain px-4">
      <div className="text-center">
        <div className="font-mono text-xs uppercase tracking-widest text-ink-mute">404</div>
        <h1 className="font-display text-4xl mt-2">Nothing here.</h1>
        <p className="mt-3 text-sm text-ink-mute">This page doesn't exist, or you can't reach it.</p>
        <Link to="/" className="btn-secondary mt-6 inline-flex">
          Go home
        </Link>
      </div>
    </div>
  );
}
