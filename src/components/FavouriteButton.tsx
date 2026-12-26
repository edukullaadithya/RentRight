import { useState } from 'react';
import { Heart } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/format';

export function FavouriteButton({ propertyId, className, withLabel }: { propertyId: string; className?: string; withLabel?: boolean }) {
  const { user, isAdmin, isFavourite, toggleFavourite } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [pop, setPop] = useState(0);
  if (isAdmin) return null;
  const saved = isFavourite(propertyId);

  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      notify('Log in to save homes to your shortlist.');
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    const result = await toggleFavourite(propertyId);
    if (!result.ok) {
      notify(result.error, 'error');
      return;
    }
    setPop((n) => n + 1);
    notify(result.saved ? 'Saved to your shortlist' : 'Removed from your shortlist');
  };

  return (
    <button
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from shortlist' : 'Save to shortlist'}
      className={cn(
        'inline-flex items-center gap-2 rounded-full transition-colors',
        withLabel ? 'h-10 border border-mist bg-white px-4 text-sm font-medium hover:border-forest/40' : 'size-10 justify-center bg-paper/90 backdrop-blur hover:bg-paper',
        className,
      )}
    >
      <Heart key={pop} className={cn('size-[18px]', pop > 0 && 'anim-heart', saved ? 'fill-rust text-rust' : 'text-ink')} strokeWidth={1.75} />
      {withLabel && (saved ? 'Saved' : 'Save')}
    </button>
  );
}
