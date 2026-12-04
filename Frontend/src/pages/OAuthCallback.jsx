import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

function parseUserFromParams(params) {
  const encodedUser = params.get('user');
  if (encodedUser) {
    try {
      const decoded = atob(encodedUser);
      return JSON.parse(decoded);
    } catch {
      try {
        return JSON.parse(encodedUser);
      } catch {
        // ignore malformed user param
      }
    }
  }

  const email = params.get('email');
  const name = params.get('name') || params.get('fullName');
  const id = params.get('id');
  const role = params.get('role');
  if (email || name || id) {
    return { id, email, name, fullName: name, role: role || 'USER' };
  }
  return null;
}

export default function OAuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const error = params.get('error');
    const token = params.get('token') || params.get('accessToken');
    const fallbackUser = parseUserFromParams(params);

    if (error || !token) {
      toast.error('Google login failed');
      navigate('/login', { replace: true });
      return;
    }

    localStorage.setItem('ff_token', token);

    api.get('/auth/me')
      .then((res) => {
        const userData = res.data?.user || res.data || fallbackUser;
        setSession(token, userData);
        toast.success('Welcome!');
        navigate('/', { replace: true });
      })
      .catch(() => {
        if (fallbackUser) {
          setSession(token, fallbackUser);
          toast.success('Welcome!');
          navigate('/', { replace: true });
          return;
        }
        localStorage.removeItem('ff_token');
        toast.error('Could not complete Google login');
        navigate('/login', { replace: true });
      });
  }, [params, navigate, setSession]);

  return (
    <div className="container" style={{ padding: '4rem', textAlign: 'center' }}>
      <div className="loader" />
      <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Signing you in with Google...</p>
    </div>
  );
}