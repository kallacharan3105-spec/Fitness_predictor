'use client';

import { useState, useEffect } from 'react';
import { Shield, Lock, User, Dumbbell, Compass, Sparkles, Activity } from 'lucide-react';
import Wizard from '@/components/Wizard';
import Dashboard from '@/components/Dashboard';

export default function Home() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  
  // Auth Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // Hydrate token on start
  useEffect(() => {
    const storedToken = localStorage.getItem('fitness_token');
    if (storedToken) {
      setToken(storedToken);
      fetchProfile(storedToken);
    } else {
      setLoading(false);
    }
  }, []);

  const fetchProfile = async (authToken) => {
    try {
      const response = await fetch('/api/profile', {
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setUser(data.user);
      } else {
        // Token expired/invalid
        handleLogout();
      }
    } catch (err) {
      console.error('Failed to fetch profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAuthLoading(true);

    if (!username || !password) {
      setError('Please fill in all fields');
      setAuthLoading(false);
      return;
    }

    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/signup';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Authentication failed');
      }

      localStorage.setItem('fitness_token', data.token);
      setToken(data.token);
      setUser(data.user);
    } catch (err) {
      setError(err.message || 'Network error occurred. Try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('fitness_token');
    setToken(null);
    setUser(null);
    setUsername('');
    setPassword('');
    setError('');
    setIsLogin(true);
  };

  const handleResetProfile = () => {
    if (user) {
      setUser({
        ...user,
        hasCompletedProfile: false,
      });
    }
  };

  const handleCompleteWizard = (updatedUser) => {
    setUser(updatedUser);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', width: '100%', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '15px' }}>
        <Activity size={50} style={{ animation: 'spin 2s linear infinite', color: 'var(--primary-color)' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading your fitness sanctuary...</p>
        <style jsx global>{`
          @keyframes spin {
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // Render Dashboard
  if (token && user && user.hasCompletedProfile) {
    return (
      <Dashboard 
        user={user} 
        token={token} 
        onLogout={handleLogout} 
        onResetProfile={handleResetProfile}
        onUpdateUser={setUser}
      />
    );
  }

  // Render Profile Setup Wizard
  if (token && user && !user.hasCompletedProfile) {
    return (
      <Wizard 
        token={token} 
        onComplete={handleCompleteWizard} 
      />
    );
  }

  // Render Authentication form
  return (
    <div className="auth-container animate-fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div style={{ display: 'inline-flex', background: 'var(--primary-gradient)', padding: '12px', borderRadius: '14px', marginBottom: '15px', color: 'white' }}>
            <Dumbbell size={30} />
          </div>
          <h1>{isLogin ? 'Welcome Back' : 'Get Started'}</h1>
          <p>{isLogin ? 'Sign in to access your physiological plans' : 'Create an account to start your recomposition journey'}</p>
        </div>

        {error && <div className="alert-popup error" style={{ position: 'relative', bottom: '0', right: '0', marginBottom: '20px' }}>{error}</div>}

        <form onSubmit={handleAuthSubmit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <div style={{ position: 'relative' }}>
              <User size={16} style={{ position: 'absolute', left: '14px', top: '15px', color: 'var(--text-muted)' }} />
              <input 
                type="text" 
                className="form-input" 
                style={{ paddingLeft: '42px', width: '100%' }}
                placeholder="e.g. cherry_fitness"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: '14px', top: '15px', color: 'var(--text-muted)' }} />
              <input 
                type="password" 
                className="form-input" 
                style={{ paddingLeft: '42px', width: '100%' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={authLoading} style={{ marginTop: '10px' }}>
            {authLoading ? 'Authenticating...' : isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="auth-switch">
          <span>{isLogin ? "Don't have an account? " : "Already have an account? "}</span>
          <button 
            className="btn-link" 
            style={{ background: 'none', border: 'none', color: 'var(--primary-color)', cursor: 'pointer', fontWeight: 'bold' }}
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
            }}
          >
            {isLogin ? 'Sign Up' : 'Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
}
