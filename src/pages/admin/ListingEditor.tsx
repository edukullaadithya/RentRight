import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronLeft, ImagePlus, Link2, Sparkles, Star, Trash2, Upload } from 'lucide-react';
import { useStore, type PropertyInput } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { AMENITIES, FURNISHINGS, PROPERTY_TYPES, TENANT_PREFERENCES, type Amenity } from '../../types';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { EmptyState, Photo } from '../../components/ui/Misc';
import { LocationPicker } from '../../components/LocationPicker';
import { resizeImage } from '../../lib/image';
import { cn, todayISO, typeLabel } from '../../lib/format';
import { aiDescribe, useAiEnabled } from '../../lib/ai';

const BLANK: PropertyInput = {
  title: '', type: '2BHK', city: 'Bengaluru', locality: '', address: '', rent: 0, deposit: 0, areaSqft: 0, bathrooms: 1, floor: '',
  furnishing: 'Semi-furnished', amenities: [], tenantPreference: 'Anyone', images: [], description: '', availableFrom: todayISO(),
  status: 'available', ownerName: '',
};

type Errors = Partial<Record<keyof PropertyInput, string>>;

function validate(f: PropertyInput): Errors {
  const e: Errors = {};
  if (f.title.trim().length < 6) e.title = 'Give the listing a descriptive title of at least 6 characters.';
  if (!f.city.trim()) e.city = 'Enter the city.';
  if (!f.locality.trim()) e.locality = 'Enter the locality.';
  if (!f.rent || f.rent < 1000) e.rent = 'Rent must be at least ₹1,000.';
  if (f.deposit < 0) e.deposit = 'Deposit can’t be negative.';
  if (!f.areaSqft || f.areaSqft < 50) e.areaSqft = 'Enter the area in square feet.';
  if (f.description.trim().length < 30) e.description = 'Write at least 30 characters so renters know what to expect.';
  if (!f.images.length) e.images = 'Add at least one photo.';
  if (!f.ownerName.trim()) e.ownerName = 'Enter the owner’s name.';
  return e;
}

export default function ListingEditor() {
  const { id } = useParams();
  const { user } = useAuth();
  const { getProperty, addProperty, updateProperty, properties } = useStore();
  const { notify } = useToast();
  const navigate = useNavigate();
  const existing = id ? getProperty(id) : undefined;
  const [form, setForm] = useState<PropertyInput>(() => (
    existing ? { ...existing } : { ...BLANK, ownerName: user?.name ?? '', ownerEmail: user?.email ?? '' }
  ));
  const [errors, setErrors] = useState<Errors>({});
  const [url, setUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [writing, setWriting] = useState(false);
  const aiEnabled = useAiEnabled();
  const fileRef = useRef<HTMLInputElement>(null);
  const cities = [...new Set(properties.map((p) => p.city))].sort();

  if (id && !existing)
    return <EmptyState icon={<ImagePlus className="size-5" />} title="Listing not found" body="It may have been deleted." action={<Link to="/admin/listings" className="text-forest underline">Back to listings</Link>} />;

  const set = <K extends keyof PropertyInput>(k: K, v: PropertyInput[K]) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const num = (k: 'rent' | 'deposit' | 'areaSqft' | 'bathrooms') => (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value === '' ? 0 : Number(e.target.value));

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    const added: string[] = [];
    for (const file of Array.from(files)) {
      try { added.push(await resizeImage(file)); } catch (err) { notify((err as Error).message, 'error'); }
    }
    setUploading(false);
    if (added.length) { set('images', [...form.images, ...added]); notify(`${added.length} ${added.length === 1 ? 'photo' : 'photos'} added`); }
    if (fileRef.current) fileRef.current.value = '';
  };

  const addUrl = () => {
    if (!/^https?:\/\/\S+$/.test(url.trim())) { notify('Paste a full image link starting with https://', 'error'); return; }
    set('images', [...form.images, url.trim()]); setUrl('');
  };
  const writeDescription = async () => {
    if (!form.locality.trim() || !form.city.trim()) { notify('Add the city and locality first so the description is accurate.', 'error'); return; }
    if (form.description.trim() && !window.confirm('Replace the current description with an AI draft?')) return;
    setWriting(true);
    try { set('description', await aiDescribe(form)); notify('Draft written. Check it against the home before publishing.'); }
    catch (err) { notify((err as Error).message, 'error'); }
    finally { setWriting(false); }
  };
  const move = (i: number, d: number) => { const imgs = [...form.images]; [imgs[i], imgs[i + d]] = [imgs[i + d], imgs[i]]; set('images', imgs); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(form);
    if (Object.keys(errs).length) {
      setErrors(errs);
      notify('Some fields need attention before you can save.', 'error');
      document.querySelector('[aria-invalid="true"], [data-error]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const clean = {
      ...form,
      title: form.title.trim(),
      address: form.address.trim() || `${form.locality.trim()}, ${form.city.trim()}`,
      ownerEmail: form.ownerEmail?.trim() || user?.email || undefined,
    };
    if (existing) { updateProperty(existing.id, clean); notify('Listing saved'); navigate('/admin/listings'); }
    else { const p = addProperty(clean); notify('Listing published'); navigate(`/property/${p.id}`); }
  };

  const err = (k: keyof PropertyInput) => ({ error: errors[k] });
  const inv = (k: keyof PropertyInput) => ({ 'aria-invalid': !!errors[k] });

  return (
    <form onSubmit={submit} className="max-w-4xl" noValidate>
      <Link to="/admin/listings" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-stone hover:text-ink"><ChevronLeft className="size-4" />Listings</Link>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-display text-4xl leading-tight sm:text-[44px]">{existing ? 'Edit listing' : 'New listing'}</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate('/admin/listings')}>Discard</Button>
          <Button type="submit">{existing ? 'Save changes' : 'Publish listing'}</Button>
        </div>
      </div>

      <Section title="Photos" note="The first photo is the cover. Uploads are resized to keep the page fast.">
        <div data-error={errors.images ? '' : undefined}>
          {form.images.length > 0 && (
            <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {form.images.map((src, i) => (
                <li key={src.slice(-40) + i} className={cn('group relative overflow-hidden rounded-xl', i === 0 && 'ring-2 ring-brass ring-offset-2 ring-offset-paper')}>
                  <Photo src={src} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full" />
                  {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-brass px-2 py-0.5 text-[11px] font-medium text-white">Cover</span>}
                  <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-ink/70 to-transparent p-2 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                    <div className="flex gap-1">
                      {i > 0 && <IconBtn label="Move left" onClick={() => move(i, -1)}><ArrowLeft className="size-3.5" /></IconBtn>}
                      {i < form.images.length - 1 && <IconBtn label="Move right" onClick={() => move(i, 1)}><ArrowRight className="size-3.5" /></IconBtn>}
                      {i > 0 && <IconBtn label="Make cover" onClick={() => set('images', [src, ...form.images.filter((_, j) => j !== i)])}><Star className="size-3.5" /></IconBtn>}
                    </div>
                    <IconBtn label="Remove photo" onClick={() => set('images', form.images.filter((_, j) => j !== i))}><Trash2 className="size-3.5" /></IconBtn>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-3 sm:flex-row">
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={uploading}><Upload className="size-4" />{uploading ? 'Uploading…' : 'Upload photos'}</Button>
            <div className="flex flex-1 gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone" />
                <Input className="h-10 pl-10 text-sm" placeholder="Or paste an image link" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }} aria-label="Image link" />
              </div>
              <Button variant="secondary" onClick={addUrl}>Add</Button>
            </div>
          </div>
          {errors.images && <p className="mt-2 text-[13px] text-rust">{errors.images}</p>}
        </div>
      </Section>

      <Section title="Basics">
        <Field label="Listing title" {...err('title')} className="sm:col-span-2">{(i) => <Input id={i} {...inv('title')} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Sunlit 2BHK off 80 Feet Road" />}</Field>
        <Field label="Home type">{(i) => <Select id={i} value={form.type} onChange={(e) => set('type', e.target.value as PropertyInput['type'])}>{PROPERTY_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}</Select>}</Field>
        <Field label="Furnishing">{(i) => <Select id={i} value={form.furnishing} onChange={(e) => set('furnishing', e.target.value as PropertyInput['furnishing'])}>{FURNISHINGS.map((f) => <option key={f}>{f}</option>)}</Select>}</Field>
        <Field label="Area (sq ft)" {...err('areaSqft')}>{(i) => <Input id={i} {...inv('areaSqft')} type="number" min={0} value={form.areaSqft || ''} onChange={num('areaSqft')} />}</Field>
        <Field label="Bathrooms">{(i) => <Input id={i} type="number" min={0} max={10} value={form.bathrooms} onChange={num('bathrooms')} />}</Field>
        <Field label="Floor" hint="For example, 4th of 12">{(i) => <Input id={i} value={form.floor} onChange={(e) => set('floor', e.target.value)} />}</Field>
        <Field label="Preferred tenants">{(i) => <Select id={i} value={form.tenantPreference} onChange={(e) => set('tenantPreference', e.target.value as PropertyInput['tenantPreference'])}>{TENANT_PREFERENCES.map((t) => <option key={t}>{t}</option>)}</Select>}</Field>
      </Section>

      <Section title="Location" note="Search an address or drag the pin to store exact map coordinates.">
        <Field label="City" {...err('city')}>{(i) => <><Input id={i} {...inv('city')} list="city-list" value={form.city} onChange={(e) => set('city', e.target.value)} /><datalist id="city-list">{cities.map((c) => <option key={c} value={c} />)}</datalist></>}</Field>
        <Field label="Locality" {...err('locality')}>{(i) => <Input id={i} {...inv('locality')} value={form.locality} onChange={(e) => set('locality', e.target.value)} placeholder="Koramangala" />}</Field>
        <Field label="Address shown to renters" hint="Leave blank to show only locality and city" className="sm:col-span-2">{(i) => <Input id={i} value={form.address} onChange={(e) => set('address', e.target.value)} />}</Field>
        <LocationPicker
          city={form.city}
          address={form.address}
          latitude={form.latitude}
          longitude={form.longitude}
          onChange={(patch) => {
            setForm((f) => ({
              ...f,
              latitude: patch.latitude,
              longitude: patch.longitude,
              ...(patch.address !== undefined ? { address: patch.address } : {}),
              ...(patch.locality && !f.locality ? { locality: patch.locality } : {}),
            }));
          }}
        />
      </Section>

      <Section title="Rent and availability">
        <Field label="Monthly rent (₹)" {...err('rent')}>{(i) => <Input id={i} {...inv('rent')} type="number" min={0} step={500} value={form.rent || ''} onChange={num('rent')} />}</Field>
        <Field label="Security deposit (₹)" {...err('deposit')}>{(i) => <Input id={i} {...inv('deposit')} type="number" min={0} step={1000} value={form.deposit || ''} onChange={num('deposit')} />}</Field>
        <Field label="Available from">{(i) => <Input id={i} type="date" value={form.availableFrom} onChange={(e) => set('availableFrom', e.target.value)} />}</Field>
        <Field label="Status">{(i) => <Select id={i} value={form.status} onChange={(e) => set('status', e.target.value as PropertyInput['status'])}><option value="available">Available</option><option value="occupied">Let out</option><option value="hidden">Hidden from renters</option></Select>}</Field>
        <Field label="Owner name" {...err('ownerName')}>{(i) => <Input id={i} {...inv('ownerName')} value={form.ownerName} onChange={(e) => set('ownerName', e.target.value)} />}</Field>
      </Section>

      <Section title="Description and amenities">
        <Field label="Description" {...err('description')} className="sm:col-span-2">{(i) => <Textarea id={i} {...inv('description')} rows={5} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What makes this home worth a visit: light, layout, the building, the neighbourhood." />}</Field>
        {aiEnabled && (
          <div className="-mt-2 sm:col-span-2">
            <Button variant="secondary" size="sm" onClick={writeDescription} disabled={writing}>
              <Sparkles className="size-3.5 text-brass" />{writing ? 'Writing…' : 'Write with AI'}
            </Button>
            <span className="ml-3 text-[12px] text-stone">Uses the details, amenities and location above.</span>
          </div>
        )}
        <fieldset className="sm:col-span-2">
          <legend className="mb-3 text-[13px] font-medium">Amenities</legend>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {AMENITIES.map((a) => (
              <label key={a} className="flex cursor-pointer items-center gap-2.5 text-[14px]">
                <input type="checkbox" className="size-4 accent-forest" checked={form.amenities.includes(a)}
                  onChange={() => set('amenities', form.amenities.includes(a) ? form.amenities.filter((x) => x !== a) : [...form.amenities, a as Amenity])} />{a}
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <div className="flex justify-end gap-2 border-t border-mist pt-6">
        <Button variant="secondary" onClick={() => navigate('/admin/listings')}>Discard</Button>
        <Button type="submit">{existing ? 'Save changes' : 'Publish listing'}</Button>
      </div>
    </form>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-mist py-8 md:grid-cols-[200px_1fr]">
      <div><h2 className="font-display text-xl">{title}</h2>{note && <p className="mt-1 text-[13px] text-stone">{note}</p>}</div>
      <div className="grid gap-5 sm:grid-cols-2 [&>[data-error]]:sm:col-span-2 [&>div:only-child]:sm:col-span-2">{children}</div>
    </section>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className="rounded-full bg-paper/95 p-1.5 text-ink hover:bg-white">{children}</button>;
}
