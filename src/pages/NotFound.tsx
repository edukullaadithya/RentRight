import { Compass } from 'lucide-react';
import { ButtonLink } from '../components/ui/Button';
import { EmptyState } from '../components/ui/Misc';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-24">
      <EmptyState icon={<Compass className="size-5" />} title="This page doesn’t exist" body="The link may be old or mistyped. Start again from the search page." action={<ButtonLink to="/search">Browse homes</ButtonLink>} />
    </div>
  );
}
