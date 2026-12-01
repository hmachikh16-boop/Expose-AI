import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpLeft, FlaskConical, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { Button } from '../ui/Button';
import { Input } from '../ui/Field';

export function DemoAccess() {
  const { isSupabaseConfigured, enterDemo } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [name, setName] = useState('');

  if (isSupabaseConfigured) return null;

  return (
    <div className="mt-6 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4">
      <div className="flex items-start gap-2.5">
        <FlaskConical className="mt-0.5 h-4.5 w-4.5 h-[18px] w-[18px] shrink-0 text-amber-600" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-amber-950">{t('auth.demoTitle')}</p>
          <p className="mt-1 text-xs leading-5 text-amber-900/80">{t('auth.demoBody')}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t('auth.demoNamePlaceholder')}
          aria-label={t('auth.demoNamePlaceholder')}
          maxLength={80}
          className="h-10 border-amber-200/80 bg-white/80 py-2 text-xs"
        />
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            enterDemo(name);
            navigate('/dashboard');
          }}
          className="shrink-0 border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
        >
          {t('auth.demoButton')}
          <ArrowUpLeft className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
        </Button>
      </div>
      <p className="mt-2.5 flex items-center gap-1.5 text-[10px] leading-4 text-amber-800/70">
        <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
        {t('auth.demoNote')}
      </p>
    </div>
  );
}
