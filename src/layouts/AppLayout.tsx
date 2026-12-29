import { BarChart3, Dumbbell, Home, Scale, UtensilsCrossed } from 'lucide-react';
import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/food', label: 'Food', icon: UtensilsCrossed },
  { to: '/weight', label: 'Weight', icon: Scale },
  { to: '/workout', label: 'Workout', icon: Dumbbell },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
] as const;

export function AppLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <main
        className="px-4"
        style={{
          paddingTop: 'calc(var(--safe-top) + 8px)',
          paddingBottom: 'calc(var(--nav-h) + var(--safe-bottom) + 24px)',
          paddingLeft: 'max(16px, var(--safe-left))',
          paddingRight: 'max(16px, var(--safe-right))',
        }}
      >
        <Outlet />
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/85 backdrop-blur-xl"
        style={{ paddingBottom: 'var(--safe-bottom)' }}
      >
        <ul className="mx-auto flex max-w-lg" style={{ height: 'var(--nav-h)' }}>
          {NAV.map(({ to, label, icon: Icon, ...rest }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={'end' in rest}
                className={({ isActive }) => `flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${isActive ? 'text-accent' : 'text-muted'}`}
              >
                {({ isActive }) => (
                  <>
                    <span className={`grid h-7 w-12 place-items-center rounded-full transition ${isActive ? 'bg-accent/15' : ''}`}>
                      <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
