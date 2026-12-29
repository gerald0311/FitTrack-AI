import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState';

export function NotFoundPage() {
  return (
    <EmptyState
      icon={<Compass size={22} />}
      title="页面不存在"
      message="找不到这个页面。"
      action={
        <Link to="/" className="inline-flex h-11 items-center rounded-2xl bg-accent-gradient px-5 font-semibold text-black">
          回到首页
        </Link>
      }
    />
  );
}
