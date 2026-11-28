import { Navigate, Outlet } from 'react-router-dom';
import { getToken } from '../session';

// The session is read when these components render (not when App rendered), so the
// decision always uses the current token.

// Redirects to /login when there is no session token.
export default function ProtectedRoute() {
  if (!getToken()) return <Navigate to="/login" replace />;
  return <Outlet />;
}

// Login/Register pages: a logged-in user is sent to the dashboard.
export function GuestRoute() {
  if (getToken()) return <Navigate to="/" replace />;
  return <Outlet />;
}
