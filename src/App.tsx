import { useEffect, useState } from 'react';
import { AdminView } from './components/AdminView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GuestWifiView } from './components/GuestWifiView';

function isAdminQuery(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('admin') === '1';
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isAdminQuery());

  useEffect(() => {
    const handlePopState = () => {
      setIsAdminRoute(isAdminQuery());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToAdmin = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('admin', '1');
    window.history.pushState({}, '', url.toString());
    setIsAdminRoute(true);
    window.scrollTo({ top: 0 });
  };

  const navigateToGuest = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('admin');
    window.history.pushState({}, '', url.toString());
    setIsAdminRoute(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <ErrorBoundary>
      {isAdminRoute ? (
        <AdminView onBackToGuest={navigateToGuest} />
      ) : (
        <GuestWifiView onOpenAdmin={navigateToAdmin} />
      )}
    </ErrorBoundary>
  );
}
