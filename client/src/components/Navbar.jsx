import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clearSession, getToken, getUser } from '../session';

export default function Navbar() {
  const navigate = useNavigate();
  useLocation(); // re-render on navigation so login state stays current
  const loggedIn = Boolean(getToken());
  const user = getUser();

  function logout() {
    clearSession();
    navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        TaskFlow
      </Link>
      <nav>
        {loggedIn ? (
          <>
            <span data-testid="nav-user">Hi, {user?.name}</span>
            <button type="button" className="btn btn-light" onClick={logout} data-testid="logout">
              Log out
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/register">Sign up</Link>
          </>
        )}
      </nav>
    </header>
  );
}
