import { useState, useMemo } from 'react';
import { 
  Flame, Award, Activity, Apple, Dumbbell, Calendar, 
  LogOut, RefreshCw, Plus, TrendingUp, Sparkles, Scale, Info
} from 'lucide-react';

export default function Dashboard({ user, token, onLogout, onResetProfile, onUpdateUser }) {
  const [newWeight, setNewWeight] = useState('');
  const [logging, setLogging] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Extract variables
  const profile = user.profile || {};
  const plan = user.plan || {};
  const weightHistory = user.weightHistory || [];

  // Determine current weight
  const currentWeight = profile.weight || (weightHistory.length > 0 ? weightHistory[weightHistory.length - 1].weight : 70);
  const targetWeight = profile.targetWeight || currentWeight;
  const initialWeight = weightHistory.length > 0 ? weightHistory[0].weight : currentWeight;

  // Calculate stats
  const totalChange = (currentWeight - initialWeight).toFixed(1);
  const changePrefix = parseFloat(totalChange) > 0 ? '+' : '';
  const remainingToGoal = Math.abs(currentWeight - targetWeight).toFixed(1);

  // Weight Logging Handler
  const handleLogWeight = async (e) => {
    e.preventDefault();
    if (!newWeight || isNaN(newWeight) || parseFloat(newWeight) <= 0) {
      setError('Please enter a valid weight.');
      return;
    }

    setLogging(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/weight', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ weight: parseFloat(newWeight) }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Failed to log weight');
      }

      onUpdateUser({
        ...user,
        profile: data.profile,
        plan: data.plan,
        weightHistory: data.weightHistory,
      });

      setSuccess(`Weight logged successfully! Stats and plan recalculated.`);
      setNewWeight('');
      setTimeout(() => setSuccess(''), 5000);
    } catch (err) {
      setError(err.message || 'Error occurred while logging weight.');
    } finally {
      setLogging(false);
    }
  };

  // Custom SVG Chart Coordinates calculations
  const chartData = useMemo(() => {
    if (weightHistory.length === 0) return [];
    
    // Take up to last 10 entries for cleaner chart representation
    const items = weightHistory.slice(-10);
    const weights = items.map(d => d.weight);
    
    const maxWeight = Math.max(...weights, targetWeight) + 2;
    const minWeight = Math.max(0, Math.min(...weights, targetWeight) - 2);
    
    const range = maxWeight - minWeight || 10;
    
    const width = 500;
    const height = 150;
    const paddingLeft = 40;
    const paddingRight = 20;
    const paddingTop = 15;
    const paddingBottom = 25;
    
    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    
    const points = items.map((item, index) => {
      const x = paddingLeft + (index / (items.length - 1 || 1)) * chartWidth;
      const y = paddingTop + chartHeight - ((item.weight - minWeight) / range) * chartHeight;
      return {
        x,
        y,
        weight: item.weight,
        date: new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      };
    });

    // Generate Path strings
    let linePath = '';
    let areaPath = '';
    
    if (points.length > 0) {
      linePath = `M ${points[0].x} ${points[0].y} ` + points.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ');
      areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingBottom} L ${points[0].x} ${height - paddingBottom} Z`;
    }

    // Goal line y-coordinate
    const goalY = paddingTop + chartHeight - ((targetWeight - minWeight) / range) * chartHeight;

    return {
      points,
      linePath,
      areaPath,
      width,
      height,
      paddingLeft,
      paddingRight,
      paddingTop,
      paddingBottom,
      minWeight,
      maxWeight,
      goalY,
      hasMultiplePoints: points.length > 1
    };
  }, [weightHistory, targetWeight]);

  return (
    <div className="animate-fade-in">
      {/* Navigation header */}
      <nav className="navbar">
        <div className="nav-brand">
          <Activity size={24} style={{ color: 'var(--primary-color)' }} />
          <span>Split & Scale</span>
        </div>
        <div className="nav-user">
          <span className="nav-username">Hello, <strong>{user.username}</strong></span>
          <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={onResetProfile}>
            <RefreshCw size={14} /> Reset Plan
          </button>
          <button className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.85rem', background: 'var(--accent-gradient)' }} onClick={onLogout}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </nav>

      {/* Main dashboard content */}
      <div className="dashboard-container">
        
        {/* Banner header */}
        <div className="dashboard-header">
          <div className="dashboard-title">
            <h1>Fitness Command Center</h1>
            <p>Track your physical progress, view custom daily macros, and follow weekly plans.</p>
          </div>
        </div>

        {success && <div className="alert-popup success">{success}</div>}
        {error && <div className="alert-popup error">{error}</div>}

        {/* Dynamic metrics cards */}
        <div className="metrics-grid">
          <div className="metric-card">
            <span className="metric-label">Current Weight</span>
            <span className="metric-value">{currentWeight.toFixed(1)} kg</span>
            <span className="metric-desc">
              Initial: {initialWeight.toFixed(1)} kg ({totalChange > 0 ? '+' : ''}{totalChange} kg)
            </span>
          </div>

          <div className="metric-card accent">
            <span className="metric-label">Daily Calories</span>
            <span className="metric-value">{plan.caloriesTarget} kcal</span>
            <span className="metric-desc">Goal: {profile.goal?.toUpperCase()}</span>
          </div>

          <div className="metric-card success">
            <span className="metric-label">Daily Protein</span>
            <span className="metric-value">{plan.proteinTarget} g</span>
            <span className="metric-desc">~{((plan.proteinTarget * 4 / plan.caloriesTarget) * 100).toFixed(0)}% of total energy</span>
          </div>

          <div className="metric-card warn">
            <span className="metric-label">Target Timeline</span>
            <span className="metric-value">{plan.timelineWeeks} Weeks</span>
            <span className="metric-desc">
              {plan.timelineStatus === 'loss' ? `Lose ${remainingToGoal} kg to reach target` : 
               plan.timelineStatus === 'gain' ? `Gain ${remainingToGoal} kg to reach target` : 
               'Hold target bodyweight'}
            </span>
          </div>
        </div>

        {/* Dashboard Panels */}
        <div className="dashboard-grid">
          
          {/* Left Column - Diet and Workout */}
          <div>
            {/* Diet panel */}
            <div className="panel">
              <h3 className="panel-title">
                <Apple size={22} style={{ color: '#10b981' }} />
                Your Personalized Diet Blueprint
              </h3>
              <p style={{ marginBottom: '15px', fontSize: '0.9rem' }}>
                Diet style: <strong style={{ color: 'white' }}>{profile.dietType === 'veg' ? 'Vegetarian' : 'Non-Vegetarian'}</strong> 
                {profile.consumeDairy ? ' (Dairy Allowed)' : ' (Dairy Free)'}. 
                Tailored for muscle support during a <strong style={{ color: 'white' }}>{profile.goal}</strong> phase.
              </p>
              
              <div className="plan-list">
                {plan.meals?.map((meal, index) => (
                  <div key={index} className="plan-item">
                    <div className="plan-item-title">{meal.split(':')[0]}</div>
                    <div className="plan-item-desc">{meal.split(':').slice(1).join(':').trim()}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Workout split panel */}
            <div className="panel">
              <h3 className="panel-title">
                <Dumbbell size={22} style={{ color: '#8b5cf6' }} />
                Training Program: {plan.workoutSplitName} Split
              </h3>
              <p style={{ marginBottom: '15px', fontSize: '0.9rem' }}>
                Based on <strong style={{ color: 'white' }}>{profile.workoutsPerWeek} workouts / week</strong>. Focus on progressive overload.
              </p>

              <div className="plan-list">
                {plan.workoutSplitDetails?.map((detail, index) => (
                  <div key={index} className="plan-item">
                    <div className="plan-item-title">{detail.split(':')[0]}</div>
                    <div className="plan-item-desc">{detail.split(':').slice(1).join(':').trim()}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column - Trackers & Motivations */}
          <div>
            {/* Weight log input panel */}
            <div className="panel">
              <h3 className="panel-title">
                <Scale size={22} style={{ color: 'var(--primary-color)' }} />
                Weekly Weight Log
              </h3>
              <p style={{ marginBottom: '15px', fontSize: '0.85rem' }}>
                Log your weight once a week (preferably in the morning before food). This updates your macros and plan timeline.
              </p>

              <form onSubmit={handleLogWeight} className="tracker-input-row">
                <input 
                  type="number" 
                  step="0.1" 
                  className="form-input" 
                  style={{ flex: 1 }}
                  placeholder="e.g. 74.8"
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" disabled={logging}>
                  <Plus size={18} /> Log
                </button>
              </form>

              {/* Weight trend visualization */}
              <div className="tracker-chart-container">
                <h4 style={{ fontSize: '0.9rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>Weight History Trend</h4>
                {weightHistory.length === 0 ? (
                  <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                    No logs available yet
                  </div>
                ) : (
                  <svg className="svg-chart" viewBox={`0 0 ${chartData.width} ${chartData.height}`}>
                    <defs>
                      <linearGradient id="chart-gradient" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#3b82f6" />
                        <stop offset="100%" stopColor="#8b5cf6" />
                      </linearGradient>
                      <linearGradient id="chart-area-gradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity="1" />
                        <stop offset="100%" stopColor="#070a13" stopOpacity="0" />
                      </linearGradient>
                    </defs>

                    {/* Grid lines */}
                    <line x1={chartData.paddingLeft} y1={chartData.paddingTop} x2={chartData.width - chartData.paddingRight} y2={chartData.paddingTop} className="chart-grid" />
                    <line x1={chartData.paddingLeft} y1={(chartData.height - chartData.paddingBottom - chartData.paddingTop) / 2 + chartData.paddingTop} x2={chartData.width - chartData.paddingRight} y2={(chartData.height - chartData.paddingBottom - chartData.paddingTop) / 2 + chartData.paddingTop} className="chart-grid" />
                    <line x1={chartData.paddingLeft} y1={chartData.height - chartData.paddingBottom} x2={chartData.width - chartData.paddingRight} y2={chartData.height - chartData.paddingBottom} className="chart-grid" />

                    {/* Target Weight dashed line */}
                    <line 
                      x1={chartData.paddingLeft} 
                      y1={chartData.goalY} 
                      x2={chartData.width - chartData.paddingRight} 
                      y2={chartData.goalY} 
                      stroke="rgba(244, 63, 94, 0.4)" 
                      strokeDasharray="4,4" 
                      strokeWidth="1.5"
                    />
                    <text x={chartData.width - chartData.paddingRight - 50} y={chartData.goalY - 4} className="chart-axis-text" fill="rgba(244, 63, 94, 0.7)">
                      Target ({targetWeight} kg)
                    </text>

                    {/* Chart area and line */}
                    {chartData.hasMultiplePoints ? (
                      <>
                        <path d={chartData.areaPath} className="chart-area" />
                        <path d={chartData.linePath} className="chart-line" />
                      </>
                    ) : null}

                    {/* Chart Points */}
                    {chartData.points.map((pt, idx) => (
                      <g key={idx}>
                        <circle cx={pt.x} cy={pt.y} r="5" className="chart-point" />
                        {/* Tooltip weight text above point */}
                        <text x={pt.x} y={pt.y - 8} textAnchor="middle" fontSize="9" fill="var(--text-primary)" fontWeight="bold">
                          {pt.weight}
                        </text>
                        {/* Date under chart */}
                        <text x={pt.x} y={chartData.height - 8} textAnchor="middle" className="chart-axis-text">
                          {pt.date}
                        </text>
                      </g>
                    ))}

                    {/* Weight scale indicators */}
                    <text x="5" y={chartData.paddingTop + 5} className="chart-axis-text">{chartData.maxWeight.toFixed(0)}</text>
                    <text x="5" y={chartData.height - chartData.paddingBottom} className="chart-axis-text">{chartData.minWeight.toFixed(0)}</text>
                  </svg>
                )}
              </div>
            </div>

            {/* Motivational & Health coach advice */}
            <div className="panel">
              <h3 className="panel-title">
                <Sparkles size={22} style={{ color: '#f59e0b' }} />
                Coach's Motivation Box
              </h3>
              
              <div className="motivation-card" style={{ background: 'rgba(245, 158, 11, 0.08)', borderColor: 'rgba(245, 158, 11, 0.2)' }}>
                <div className="motivation-icon" style={{ background: 'var(--warn-gradient)' }}>
                  <Award size={20} />
                </div>
                <div className="motivation-content">
                  <h4>Physiological Health Check</h4>
                  {profile.workoutsPerWeek < 3 ? (
                    <p>Training {profile.workoutsPerWeek}x is a good start, but targeting at least 3 strength sessions will help signal muscle retention and drive recomposition.</p>
                  ) : (
                    <p>Excellent training consistency! {profile.workoutsPerWeek} workouts per week is the ideal sweet spot for progress and muscular stimulus.</p>
                  )}
                </div>
              </div>

              <div className="motivation-card">
                <div className="motivation-icon">
                  <TrendingUp size={20} />
                </div>
                <div className="motivation-content">
                  <h4>Weight Loss / Gain Estimate</h4>
                  {plan.timelineStatus === 'loss' ? (
                    <p>You are in a healthy calorie deficit phase targeting a loss of 0.5 kg / week. This maintains strength while maximizing fat burn. Stay persistent!</p>
                  ) : plan.timelineStatus === 'gain' ? (
                    <p>You are in a lean bulk phase targeting a clean gain of 0.25 kg / week. This ensures minimal fat deposition while boosting muscle gains.</p>
                  ) : (
                    <p>You are in recomp maintenance. Your scales will stay steady, but focus on body measurements and mirror progress as your composition transforms!</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="footer">
          <p>Split & Scale v2.0 | Outlined physiological health plans connected to MongoDB</p>
        </footer>
      </div>
    </div>
  );
}
