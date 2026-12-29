import { useMemo, useState, type SelectHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { applyFilters, EMPTY_FILTERS, toParams } from '../lib/filters';
import { Button } from './ui/Button';
import { DEFAULT_CITIES, type PropertyType } from '../types';

const TYPES: [string, string][] = [
  ['', 'select flat'],
  ['1BHK', '1BHK flat'],
  ['2BHK', '2BHK flat'],
  ['3BHK', '3BHK flat'],
  ['Room', 'private room'],
  ['Hostel', 'hostel bed'],
];
const BUDGETS = [10000, 15000, 20000, 30000, 45000, 60000, 100000];

/** An inline select that reads as part of the sentence: sized to its current choice, native picker underneath. */
function Slot({ label, display, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; display: string }) {
  return (
    <span className="relative inline-block whitespace-nowrap rounded-sm border-b-[3px] border-brass pr-[0.5em] text-forest italic transition-colors focus-within:border-forest focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-brass hover:border-forest">
      {display}
      <span aria-hidden className="pointer-events-none absolute right-0 bottom-[0.3em] text-[0.3em] text-brass not-italic">▼</span>
      <select aria-label={label} className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0 font-sans text-base" {...rest}>
        {children}
      </select>
    </span>
  );
}

export function SentenceSearch() {
  const { properties } = useStore();
  const navigate = useNavigate();
  const cities = useMemo(() => [...new Set([...DEFAULT_CITIES, ...properties.map((p) => p.city)])].sort(), [properties]);
  const [type, setType] = useState('');
  const [city, setCity] = useState('');
  const [max, setMax] = useState<number | null>(null);

  const filters = { ...EMPTY_FILTERS, city, types: type ? [type as PropertyType] : [], max };
  const matches = applyFilters(properties, filters).length;
  const fallbackTarget = city ? `/search?${toParams({ ...EMPTY_FILTERS, city })}` : '/search';

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); navigate(matches ? `/search?${toParams(filters)}` : fallbackTarget); }}
      className="w-full"
    >
      <h1 className="font-display max-w-[11.5em] text-[clamp(2.5rem,6.6vw,5.6rem)] leading-[1.14] tracking-[-0.02em] text-ink">
        <span className="phrase" style={{ animationDelay: '0ms' }}>I’m looking for a </span>
        <span className="phrase" style={{ animationDelay: '140ms' }}>
          <Slot label="Home type" display={TYPES.find(([v]) => v === type)![1]} value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Slot>
        </span>
        <span className="phrase" style={{ animationDelay: '280ms' }}> in </span>
        <span className="phrase" style={{ animationDelay: '360ms' }}>
          <Slot label="City" display={city || 'select city'} value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">select city</option>
            {cities.map((c) => <option key={c}>{c}</option>)}
          </Slot>
        </span>
        <span className="phrase" style={{ animationDelay: '500ms' }}> under </span>
        <span className="phrase" style={{ animationDelay: '580ms' }}>
          <Slot
            label="Maximum monthly rent"
            display={max ? `₹${max.toLocaleString('en-IN')}` : 'select rent'}
            value={max ?? ''}
            onChange={(e) => setMax(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">select rent</option>
            {BUDGETS.map((b) => <option key={b} value={b}>₹{b.toLocaleString('en-IN')}</option>)}
          </Slot>
        </span>
        <span className="phrase" style={{ animationDelay: '700ms' }}> a month.</span>
      </h1>
      <div className="phrase mt-10 flex flex-wrap items-center gap-x-6 gap-y-3" style={{ animationDelay: '900ms', display: 'flex' }}>
        <Button type="submit" size="lg">
          {matches === 0 ? (city ? `Browse ${city}` : 'Browse all homes') : `Show ${matches} ${matches === 1 ? 'home' : 'homes'}`}
        </Button>
        <p className="text-[15px] text-stone" aria-live="polite">
          {matches === 0
            ? (city ? `No exact match in ${city} yet. Try a higher budget or view all ${city} listings.` : 'Nothing matches yet. Try a higher budget or another city.')
            : 'Every listing is verified in person by our team.'}
        </p>
      </div>
    </form>
  );
}
