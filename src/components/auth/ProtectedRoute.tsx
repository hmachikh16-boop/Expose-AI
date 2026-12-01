import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { FullPageLoader } from '../ui/Spinner';
import { Logo } from '../ui/Logo';

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas px-6">
        <div className="flex flex-col items-center gap-5">
          <Logo size="lg" />
          <FullPageLoader label={t('common.loading')} />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
