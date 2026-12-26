import { useState } from 'react';
import { CheckCircle2, Play, RefreshCw, XCircle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Button } from '../../components/ui/Button';
import { PageTitle } from '../../components/ui/Misc';
import { cn } from '../../lib/format';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface Endpoint {
  group: string;
  method: Method;
  path: string;
  description: string;
  samplePath?: string;
}

const ENDPOINTS: Endpoint[] = [
  // System & Meta
  { group: 'System & Meta', method: 'GET', path: '/api/health', description: 'API health check and live record counts.' },
  { group: 'System & Meta', method: 'GET', path: '/api/meta', description: 'Property types, furnishings, amenities, tenant preferences, visit slots, and cities.' },
  { group: 'System & Meta', method: 'GET', path: '/api/bootstrap', description: 'Fetches properties, users, visits, and inquiries in a single request.' },

  // Properties
  { group: 'Properties', method: 'GET', path: '/api/properties', description: 'Search, filter, sort, and paginate listings (?q, ?city, ?type, ?minRent, ?maxRent, ?status, ?sort, ?page, ?limit).' },
  { group: 'Properties', method: 'GET', path: '/api/properties/:id', samplePath: '/api/properties/p001', description: 'Fetch full details for a single property.' },
  { group: 'Properties', method: 'POST', path: '/api/properties', description: 'Create a new property listing (Admin mode).' },
  { group: 'Properties', method: 'PATCH', path: '/api/properties/:id', description: 'Update rent, status, photos, or any property field.' },
  { group: 'Properties', method: 'DELETE', path: '/api/properties/:id', description: 'Delete a property and cascade-remove its visits, inquiries, and favourites.' },
  { group: 'Properties', method: 'GET', path: '/api/properties/:id/visits', samplePath: '/api/properties/p001/visits', description: 'List all visit requests for a property.' },

  // Users & Shortlist
  { group: 'Users & Shortlist', method: 'GET', path: '/api/users', description: 'List registered renters and admins (?q, ?role, ?status).' },
  { group: 'Users & Shortlist', method: 'GET', path: '/api/users/:id', samplePath: '/api/users/u-001', description: 'Fetch a user profile.' },
  { group: 'Users & Shortlist', method: 'POST', path: '/api/users', description: 'Create or sync a user account.' },
  { group: 'Users & Shortlist', method: 'PATCH', path: '/api/users/:id', description: 'Update role, active/suspended status, or profile fields.' },
  { group: 'Users & Shortlist', method: 'DELETE', path: '/api/users/:id', description: 'Delete a user account and related visits.' },
  { group: 'Users & Shortlist', method: 'GET', path: '/api/users/:id/favourites', samplePath: '/api/users/u-001/favourites', description: 'List full property records saved to a user’s shortlist.' },
  { group: 'Users & Shortlist', method: 'POST', path: '/api/users/:id/favourites/toggle', description: 'Toggle a property in a user’s shortlist.' },

  // Visits
  { group: 'Visits', method: 'GET', path: '/api/visits', description: 'List visit requests (?status, ?userId, ?propertyId).' },
  { group: 'Visits', method: 'POST', path: '/api/visits', description: 'Book a property visit (prevents duplicate active bookings).' },
  { group: 'Visits', method: 'PATCH', path: '/api/visits/:id', description: 'Confirm, decline, complete, or cancel a visit with an optional adminNote.' },
  { group: 'Visits', method: 'DELETE', path: '/api/visits/:id', description: 'Delete a visit request.' },

  // Inquiries
  { group: 'Inquiries', method: 'GET', path: '/api/inquiries', description: 'List renter inquiries (?status, ?propertyId).' },
  { group: 'Inquiries', method: 'POST', path: '/api/inquiries', description: 'Submit a contact/inquiry message for a property.' },
  { group: 'Inquiries', method: 'PATCH', path: '/api/inquiries/:id', description: 'Update inquiry status (open, replied, closed) and reply note.' },
  { group: 'Inquiries', method: 'DELETE', path: '/api/inquiries/:id', description: 'Delete an inquiry.' },

  // Admin & Analytics
  { group: 'Admin & Analytics', method: 'GET', path: '/api/admin/stats', description: 'Dashboard KPIs, occupancy rate, weekly visits chart, and average rent by city.' },
  { group: 'Admin & Analytics', method: 'POST', path: '/api/admin/mode', description: 'Sync Admin Mode session and register admin owner metadata.' },
  { group: 'Admin & Analytics', method: 'POST', path: '/api/admin/reset', description: 'Reset database back to the default sample dataset.' },

  // AI Proxy
  { group: 'AI Assistant', method: 'GET', path: '/api/ai/status', description: 'Check if GEMINI_API_KEY is configured on the server.' },
  { group: 'AI Assistant', method: 'POST', path: '/api/ai/search', description: 'Convert natural language rental search into structured filters.' },
  { group: 'AI Assistant', method: 'POST', path: '/api/ai/describe', description: 'Generate a listing description from property attributes.' },
];

const METHOD_STYLE: Record<Method, string> = {
  GET: 'bg-forest-soft text-forest',
  POST: 'bg-amber-soft text-amber',
  PATCH: 'bg-blue-50 text-blue-700',
  DELETE: 'bg-rust-soft text-rust',
};

export default function ApiDocs() {
  const { apiConnected, refreshFromApi } = useStore();
  const [testing, setTesting] = useState<string | null>(null);
  const [response, setResponse] = useState<{ path: string; status: number; body: string; ok: boolean } | null>(null);

  const groups = [...new Set(ENDPOINTS.map((e) => e.group))];

  const runGet = async (ep: Endpoint) => {
    const target = ep.samplePath ?? ep.path;
    setTesting(target);
    try {
      const res = await fetch(target);
      const json = await res.json().catch(() => ({}));
      setResponse({
        path: target,
        status: res.status,
        ok: res.ok,
        body: JSON.stringify(json, null, 2).slice(0, 4000),
      });
    } catch (err) {
      setResponse({ path: target, status: 0, ok: false, body: (err as Error).message });
    } finally {
      setTesting(null);
    }
  };

  return (
    <div className="max-w-6xl">
      <PageTitle
        title="APIs"
        sub={`${ENDPOINTS.length} essential REST endpoints powering RentRight. Data persists in server/data/db.json.`}
        actions={
          <Button variant="secondary" onClick={() => void refreshFromApi()}>
            <RefreshCw className="size-4" />Sync now
          </Button>
        }
      />

      <div className={cn('mb-8 flex items-center gap-3 rounded-2xl border p-4 text-sm', apiConnected ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900')}>
        {apiConnected ? <CheckCircle2 className="size-5 shrink-0" /> : <XCircle className="size-5 shrink-0" />}
        <div>
          <p className="font-medium">{apiConnected ? 'REST API server is online and connected' : 'API server unreachable — using browser localStorage fallback'}</p>
          <p className="text-[13px] opacity-80">Start the app with <code>npm run dev</code> or <code>npm run preview</code> to activate the integrated API middleware.</p>
        </div>
      </div>

      {response && (
        <div className="mb-8 overflow-hidden rounded-2xl border border-mist bg-forest-deep text-paper">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs">
            <span className="font-mono">GET {response.path}</span>
            <span className={cn('rounded-full px-2 py-0.5 font-medium', response.ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300')}>
              HTTP {response.status || 'ERR'}
            </span>
          </div>
          <pre className="max-h-72 overflow-auto p-4 font-mono text-xs leading-relaxed text-paper/90">{response.body}</pre>
        </div>
      )}

      <div className="flex flex-col gap-8">
        {groups.map((group) => (
          <section key={group}>
            <h2 className="mb-3 font-display text-2xl">{group}</h2>
            <div className="overflow-hidden rounded-2xl border border-mist bg-white">
              <ul className="divide-y divide-mist">
                {ENDPOINTS.filter((e) => e.group === group).map((ep) => (
                  <li key={`${ep.method}-${ep.path}`} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                    <span className={cn('w-16 shrink-0 rounded-md px-2 py-1 text-center font-mono text-xs font-semibold', METHOD_STYLE[ep.method])}>
                      {ep.method}
                    </span>
                    <div className="min-w-0 flex-1">
                      <code className="text-[13px] font-semibold text-ink">{ep.path}</code>
                      <p className="mt-0.5 text-[13px] text-stone">{ep.description}</p>
                    </div>
                    {ep.method === 'GET' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={testing === (ep.samplePath ?? ep.path)}
                        onClick={() => void runGet(ep)}
                      >
                        <Play className="size-3.5" />Test
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
