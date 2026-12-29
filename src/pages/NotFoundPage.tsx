import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState';

export function NotFoundPage() {
  return (
    <EmptyState
      icon={<Compass size={22} />}
      title="Page not found"
      message="This page doesn't exist."
      action={
        <Link to="/" className="inline-flex h-11 items-center rounded-2xl bg-accent-gradient px-5 font-semibold text-black">
          Go home
        </Link>
      }
    />
  );
}
