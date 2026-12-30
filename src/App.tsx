import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { StoreProvider } from './context/StoreContext';
import { AuthProvider } from './context/AuthContext';
import { PublicLayout } from './layouts/PublicLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { RequireAuth } from './components/RequireAuth';
import Home from './pages/Home';
import Search from './pages/Search';
import PropertyDetail from './pages/PropertyDetail';
import { AuthCallback, ForgotPassword, Login, ResetPassword, Signup } from './pages/Auth';
import Account from './pages/Account';
import { Privacy, Terms } from './pages/Legal';
import NotFound from './pages/NotFound';

// The admin area is split out so renters never download it.
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const Listings = lazy(() => import('./pages/admin/Listings'));
const ListingEditor = lazy(() => import('./pages/admin/ListingEditor'));
const Visits = lazy(() => import('./pages/admin/Visits'));
const Inquiries = lazy(() => import('./pages/admin/Inquiries'));
const Users = lazy(() => import('./pages/admin/Users'));
const ApiDocs = lazy(() => import('./pages/admin/ApiDocs'));

const Loading = () => <div className="p-12 text-sm text-stone">Loading…</div>;

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <StoreProvider>
          <AuthProvider>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route index element={<Home />} />
                  <Route path="search" element={<Search />} />
                  <Route path="property/:id" element={<PropertyDetail />} />
                  <Route path="login" element={<Login />} />
                  <Route path="signup" element={<Signup />} />
                  <Route path="privacy" element={<Privacy />} />
                  <Route path="terms" element={<Terms />} />
                  <Route path="auth/callback" element={<AuthCallback />} />
                  <Route path="forgot-password" element={<ForgotPassword />} />
                  <Route path="reset-password" element={<ResetPassword />} />
                  <Route path="account" element={<RequireAuth role="user"><Account /></RequireAuth>} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="admin" element={<RequireAuth role="admin"><AdminLayout /></RequireAuth>}>
                  <Route index element={<Dashboard />} />
                  <Route path="listings" element={<Listings />} />
                  <Route path="listings/new" element={<ListingEditor />} />
                  <Route path="listings/:id" element={<ListingEditor />} />
                  <Route path="visits" element={<Visits />} />
                  <Route path="inquiries" element={<Inquiries />} />
                  <Route path="users" element={<Users />} />
                  <Route path="apis" element={<ApiDocs />} />
                </Route>
              </Routes>
            </Suspense>
          </AuthProvider>
        </StoreProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
