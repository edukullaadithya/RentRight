import { AMENITIES, FURNISHINGS, PROPERTY_TYPES } from '../types';
import type { Filters } from '../lib/filters';
import { typeLabel } from '../lib/format';
import { Chip, Field, Input, Select } from './ui/Field';

const RENT_PRESETS: [string, number | null, number | null][] = [
  ['Under ₹15k', null, 15000],
  ['₹15k – 30k', 15000, 30000],
  ['₹30k – 50k', 30000, 50000],
  ['₹50k +', 50000, null],
];

function toggle<T>(arr: T[], v: T) {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

export function FilterPanel({ value, onChange, cities }: { value: Filters; onChange: (f: Filters) => void; cities: string[] }) {
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch });

  return (
    <div className="flex flex-col gap-7">
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Location</h3>
        <Select aria-label="City" value={value.city} onChange={(e) => set({ city: e.target.value })}>
          <option value="">All cities</option>
          {cities.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Input aria-label="Locality or landmark" placeholder="Locality or landmark" value={value.q} onChange={(e) => set({ q: e.target.value })} />
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Home type</h3>
        <div className="flex flex-wrap gap-2">
          {PROPERTY_TYPES.map((t) => (
            <Chip key={t} active={value.types.includes(t)} onClick={() => set({ types: toggle(value.types, t) })}>{typeLabel(t)}</Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Monthly rent</h3>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Minimum">{(id) => <Input id={id} type="number" inputMode="numeric" min={0} step={1000} placeholder="₹ 0" value={value.min ?? ''} onChange={(e) => set({ min: e.target.value === '' ? null : Number(e.target.value) })} />}</Field>
          <Field label="Maximum">{(id) => <Input id={id} type="number" inputMode="numeric" min={0} step={1000} placeholder="No limit" value={value.max ?? ''} onChange={(e) => set({ max: e.target.value === '' ? null : Number(e.target.value) })} />}</Field>
        </div>
        <div className="flex flex-wrap gap-2">
          {RENT_PRESETS.map(([label, min, max]) => (
            <Chip key={label} active={value.min === min && value.max === max} onClick={() => (value.min === min && value.max === max ? set({ min: null, max: null }) : set({ min, max }))}>{label}</Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Furnishing</h3>
        <div className="flex flex-wrap gap-2">
          {FURNISHINGS.map((f) => (
            <Chip key={f} active={value.furnishing.includes(f)} onClick={() => set({ furnishing: toggle(value.furnishing, f) })}>{f}</Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-mist bg-white px-4 py-3">
          <span>
            <span className="block text-sm font-semibold">Ready to move in</span>
            <span className="block text-[13px] text-stone">Hide homes that free up later</span>
          </span>
          <input type="checkbox" className="size-5 accent-forest" checked={value.readyNow} onChange={(e) => set({ readyNow: e.target.checked })} />
        </label>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Amenities</h3>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          {AMENITIES.map((a) => (
            <label key={a} className="flex cursor-pointer items-center gap-2.5 text-[14px]">
              <input type="checkbox" className="size-4 rounded accent-forest" checked={value.amenities.includes(a)} onChange={() => set({ amenities: toggle(value.amenities, a) })} />
              {a}
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
