import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { aiSearch, useAiEnabled } from '../lib/ai';
import { toParams, type SortKey } from '../lib/filters';
import { DEFAULT_CITIES } from '../types';
import { Button } from './ui/Button';
import { Input } from './ui/Field';
import { cn } from '../lib/format';

/** Plain-language search: Gemini turns the request into filters, then we open the results page. */
export function AiSearch({ sort = 'recommended', className }: { sort?: SortKey; className?: string }) {
  const enabled = useAiEnabled();
  const { properties } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!enabled) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const cities = [...new Set([...DEFAULT_CITIES, ...properties.map((p) => p.city)])].sort();
      const filters = await aiSearch(query, cities);
      navigate(`/search?${toParams({ ...filters, sort })}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={cn('w-full max-w-2xl', className)} role="search">
      <label htmlFor="ai-search" className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-stone">
        <Sparkles className="size-3.5 text-brass" />Or describe it in your own words
      </label>
      <div className="flex gap-2">
        <Input id="ai-search" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={300} aria-invalid={!!error}
          placeholder="Furnished 2BHK in Koramangala with parking, under 40k" />
        <Button type="submit" variant="brass" className="h-11" disabled={busy || !query.trim()}>{busy ? 'Searching…' : 'Search'}</Button>
      </div>
      {error && <p className="mt-2 text-[13px] text-rust" role="alert">{error}</p>}
    </form>
  );
}
