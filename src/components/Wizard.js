import { useState } from 'react';
import { ArrowRight, ArrowLeft, Check, Sparkles, User, Dumbbell, Compass } from 'lucide-react';

export default function Wizard({ token, onComplete }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    gender: 'male',
    age: 25,
    height: 175,
    weight: 75,
    workoutsPerWeek: 4,
    dietType: 'nonveg',
    consumeDairy: true,
    goal: 'recomp',
    targetWeight: 75,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const updateField = (field, val) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: val };
      // Keep target weight in sync with weight initially if recomp
      if (field === 'weight' && prev.goal === 'recomp') {
        updated.targetWeight = val;
      }
      return updated;
    });
  };

  const handleNext = () => {
    setError('');
    // Validation
    if (step === 1) {
      if (!formData.age || formData.age < 12 || formData.age > 100) {
        setError('Please enter a valid age (12-100).');
        return;
      }
      if (!formData.height || formData.height < 100 || formData.height > 250) {
        setError('Please enter a valid height (100-250 cm).');
        return;
      }
      if (!formData.weight || formData.weight < 30 || formData.weight > 300) {
        setError('Please enter a valid weight (30-300 kg).');
        return;
      }
    }
    setStep(prev => prev + 1);
  };

  const handleBack = () => {
    setError('');
    setStep(prev => prev - 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Goal and target weight logic validation
    if (!formData.targetWeight || formData.targetWeight < 30 || formData.targetWeight > 300) {
      setError('Please enter a valid target weight.');
      setLoading(false);
      return;
    }

    if (formData.goal === 'cut' && formData.targetWeight >= formData.weight) {
      setError(`To 'Cut', your target weight (${formData.targetWeight} kg) must be less than your current weight (${formData.weight} kg).`);
      setLoading(false);
      return;
    }
    if (formData.goal === 'bulk' && formData.targetWeight <= formData.weight) {
      setError(`To 'Bulk', your target weight (${formData.targetWeight} kg) must be greater than your current weight (${formData.weight} kg).`);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Failed to save profile');
      }

      onComplete(data.user);
    } catch (err) {
      setError(err.message || 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="wizard-container animate-fade-in">
      <div className="wizard-card">
        {/* Progress Bar */}
        <div className="wizard-progress">
          <div className={`wizard-progress-bar ${step >= 1 ? 'active' : ''}`} />
          <div className={`wizard-progress-bar ${step >= 2 ? 'active' : ''}`} />
          <div className={`wizard-progress-bar ${step >= 3 ? 'active' : ''}`} />
        </div>

        {error && <div className="alert-popup error" style={{ position: 'relative', bottom: '0', right: '0', marginBottom: '20px' }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          {/* STEP 1: Physiological Stats */}
          {step === 1 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                <User size={24} className="text-secondary" style={{ color: 'var(--secondary-color)' }} />
                <h2 className="wizard-step-title">Physiological Stats</h2>
              </div>
              <p className="wizard-step-description">Tell us about yourself so we can calculate your metabolic requirements.</p>

              <div className="form-group">
                <label className="form-label">Gender</label>
                <div className="options-grid">
                  <div 
                    className={`option-card ${formData.gender === 'male' ? 'selected' : ''}`}
                    onClick={() => updateField('gender', 'male')}
                  >
                    <div className="option-card-title">Male</div>
                  </div>
                  <div 
                    className={`option-card ${formData.gender === 'female' ? 'selected' : ''}`}
                    onClick={() => updateField('gender', 'female')}
                  >
                    <div className="option-card-title">Female</div>
                  </div>
                  <div 
                    className={`option-card ${formData.gender === 'other' ? 'selected' : ''}`}
                    onClick={() => updateField('gender', 'other')}
                  >
                    <div className="option-card-title">Other</div>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Age <span className="slider-val">{formData.age} yrs</span></label>
                <input 
                  type="range" 
                  min="15" 
                  max="80" 
                  value={formData.age}
                  onChange={(e) => updateField('age', parseInt(e.target.value))}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div className="form-group">
                  <label className="form-label">Height (cm)</label>
                  <input 
                    type="number" 
                    className="form-input"
                    value={formData.height}
                    onChange={(e) => updateField('height', parseInt(e.target.value) || 0)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Weight (kg)</label>
                  <input 
                    type="number" 
                    className="form-input"
                    value={formData.weight}
                    onChange={(e) => updateField('weight', parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '30px' }}>
                <button type="button" className="btn btn-primary" onClick={handleNext}>
                  Next <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Lifestyle & Preferences */}
          {step === 2 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                <Dumbbell size={24} className="text-secondary" style={{ color: 'var(--secondary-color)' }} />
                <h2 className="wizard-step-title">Lifestyle & Diet</h2>
              </div>
              <p className="wizard-step-description">Your training routine and diet dictate your meal plan structure and calorie expenditure.</p>

              <div className="form-group">
                <label className="form-label">Workouts per Week <span className="slider-val">{formData.workoutsPerWeek} days</span></label>
                <input 
                  type="range" 
                  min="0" 
                  max="7" 
                  value={formData.workoutsPerWeek}
                  onChange={(e) => updateField('workoutsPerWeek', parseInt(e.target.value))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Dietary Preference</label>
                <div className="options-grid">
                  <div 
                    className={`option-card ${formData.dietType === 'nonveg' ? 'selected' : ''}`}
                    onClick={() => updateField('dietType', 'nonveg')}
                  >
                    <div className="option-card-title">Non-Vegetarian</div>
                    <div className="option-card-subtitle">Includes poultry, fish, eggs, meat</div>
                  </div>
                  <div 
                    className={`option-card ${formData.dietType === 'veg' ? 'selected' : ''}`}
                    onClick={() => updateField('dietType', 'veg')}
                  >
                    <div className="option-card-title">Vegetarian</div>
                    <div className="option-card-subtitle">Plant-based, no meat</div>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Dairy Products</label>
                <div className="options-grid">
                  <div 
                    className={`option-card ${formData.consumeDairy === true ? 'selected' : ''}`}
                    onClick={() => updateField('consumeDairy', true)}
                  >
                    <div className="option-card-title">Yes</div>
                    <div className="option-card-subtitle">Consume milk, yogurt, paneer, whey</div>
                  </div>
                  <div 
                    className={`option-card ${formData.consumeDairy === false ? 'selected' : ''}`}
                    onClick={() => updateField('consumeDairy', false)}
                  >
                    <div className="option-card-title">No</div>
                    <div className="option-card-subtitle">Exclude all dairy products</div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '30px' }}>
                <button type="button" className="btn btn-secondary" onClick={handleBack}>
                  <ArrowLeft size={18} /> Back
                </button>
                <button type="button" className="btn btn-primary" onClick={handleNext}>
                  Next <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Goals & Forecasts */}
          {step === 3 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                <Compass size={24} className="text-secondary" style={{ color: 'var(--secondary-color)' }} />
                <h2 className="wizard-step-title">Goals & Targets</h2>
              </div>
              <p className="wizard-step-description">Select your focus and target weight to generate your target duration and plans.</p>

              <div className="form-group">
                <label className="form-label">Goal</label>
                <div className="options-grid">
                  <div 
                    className={`option-card ${formData.goal === 'cut' ? 'selected' : ''}`}
                    onClick={() => updateField('goal', 'cut')}
                  >
                    <div className="option-card-title">Cut</div>
                    <div className="option-card-subtitle">Fat loss & muscle definition</div>
                  </div>
                  <div 
                    className={`option-card ${formData.goal === 'bulk' ? 'selected' : ''}`}
                    onClick={() => updateField('goal', 'bulk')}
                  >
                    <div className="option-card-title">Bulk</div>
                    <div className="option-card-subtitle">Muscle gain & strength focus</div>
                  </div>
                  <div 
                    className={`option-card ${formData.goal === 'recomp' ? 'selected' : ''}`}
                    onClick={() => updateField('goal', 'recomp')}
                  >
                    <div className="option-card-title">Recomposition</div>
                    <div className="option-card-subtitle">Lose fat & gain muscle at once</div>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Target Weight (kg)</label>
                <input 
                  type="number" 
                  className="form-input"
                  value={formData.targetWeight}
                  onChange={(e) => updateField('targetWeight', parseFloat(e.target.value) || 0)}
                />
              </div>

              {/* Dynamic feedback on timeline */}
              <div className="motivation-card" style={{ marginBottom: '30px' }}>
                <div className="motivation-icon">
                  <Sparkles size={20} />
                </div>
                <div className="motivation-content">
                  <h4>Timeline Forecast</h4>
                  {formData.goal === 'recomp' ? (
                    <p>Body recomposition is a long-term journey where weight remains relatively stable. Expect optimal visual results in <strong>12-16 weeks</strong>.</p>
                  ) : formData.goal === 'cut' ? (
                    formData.targetWeight < formData.weight ? (
                      <p>Losing {Math.abs(formData.weight - formData.targetWeight).toFixed(1)} kg at a healthy rate of 0.5 kg/week will take approximately <strong>{Math.max(4, Math.round(Math.abs(formData.weight - formData.targetWeight) / 0.5))} weeks</strong>.</p>
                    ) : (
                      <p style={{ color: '#ef4444' }}>Warning: Target weight must be less than current weight for a cutting cycle.</p>
                    )
                  ) : (
                    formData.targetWeight > formData.weight ? (
                      <p>Gaining {Math.abs(formData.targetWeight - formData.weight).toFixed(1)} kg of lean mass at a rate of 0.25 kg/week will take approximately <strong>{Math.max(4, Math.round(Math.abs(formData.targetWeight - formData.weight) / 0.25))} weeks</strong>.</p>
                    ) : (
                      <p style={{ color: '#ef4444' }}>Warning: Target weight must be greater than current weight for a bulking cycle.</p>
                    )
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '30px' }}>
                <button type="button" className="btn btn-secondary" onClick={handleBack} disabled={loading}>
                  <ArrowLeft size={18} /> Back
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Generating Plan...' : 'Generate My Custom Plan!'} <Check size={18} />
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
