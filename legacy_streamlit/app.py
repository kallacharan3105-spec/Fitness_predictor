
import streamlit as st
import pandas as pd
import numpy as np
import plotly.graph_objects as go
import plotly.express as px
from model_logic import train_recomp_models, get_prediction

# Page config
st.set_page_config(
    page_title="Fitness Recomp Predictor",
    page_icon="💪",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Custom CSS for high-end look
st.markdown("""
<style>
    .main {
        background-color: #0e1117;
    }
    .stMetric {
        background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
        border: 1px solid #334155;
        border-radius: 12px;
        padding: 20px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    }
    .stMetric label {
        color: #94a3b8 !important;
        font-weight: 600 !important;
        font-size: 0.9rem !important;
    }
    .stMetric .css-1x0x5w2 {
        color: #f8fafc !important;
        font-size: 1.8rem !important;
        font-weight: 800 !important;
    }
    div[data-testid="stSidebar"] {
        background-color: #1a1c24;
    }
    .coach-card {
        background-color: #1e293b;
        border-left: 5px solid #3b82f6;
        padding: 25px;
        border-radius: 10px;
        margin-top: 20px;
    }
    h1, h2, h3 {
        color: #f1f5f9;
        font-family: 'Inter', sans-serif;
    }
</style>
""", unsafe_allow_html=True)

# Train or get models
rf_weight, rf_fat, feature_list = train_recomp_models()

# Sidebar: Inputs
with st.sidebar:
    st.image("https://img.icons8.com/isometric/100/dumbbell.png")
    st.title("👤 User Profile")
    
    age = st.slider("Age", 18, 65, 25)
    weight = st.number_input("Weight (kg)", 40, 180, 85)
    height = st.number_input("Height (cm)", 140, 220, 178)
    
    st.markdown("---")
    st.subheader("🍲 Nutrition & Lifestyle")
    
    calories = st.number_input("Daily Calories (kcal)", 1000, 5000, 2200)
    protein = st.number_input("Daily Protein (g)", 40, 300, 160)
    sleep = st.slider("Sleep (hrs)", 4, 10, 7)
    
    workouts = st.slider("Workouts / Week", 0, 7, 4)
    steps = st.number_input("Avg Steps / Day", 0, 30000, 8000)

# Calculations
maintenance = weight * 30
deficit = maintenance - calories
protein_per_kg = protein / weight
activity_score = (workouts * 0.6 + (steps / 10000) * 0.4)

# Header
st.title("💪 Fitness Recomposition Predictor")
st.markdown("Predict how your nutrition and training will impact your weight and body composition over the next month.")

# Dynamic Metrics Row
col1, col2, col3, col4 = st.columns(4)

weight_pred, fat_pred = get_prediction(rf_weight, rf_fat, feature_list, {
    "age": age, "height": height, "weight": weight,
    "calories": calories, "protein": protein,
    "workouts": workouts, "steps": steps, "sleep": sleep
})

with col1:
    st.metric(
        label="Maintenance Calories",
        value=f"{maintenance} kcal",
        delta=f"{-deficit} kcal",
        delta_color="normal" if deficit >= 0 else "inverse"
    )

with col2:
    st.metric(
        label="Predicted Weight Change",
        value=f"{weight_pred:.2f} kg/wk",
        delta=f"{weight_pred:.2f} kg",
        delta_color="inverse" if weight_pred > 0 else "normal"
    )

with col3:
    recomp_score = fat_pred * 100
    st.metric(
        label="Recomposition Efficiency",
        value=f"{recomp_score:.1f}%",
        delta=f"{(1.6 - protein_per_kg):.2f} g/kg gap",
        delta_color="inverse" if protein_per_kg < 1.6 else "normal"
    )

with col4:
    status = "Cutting" if deficit > 100 else ("Bulking" if deficit < -100 else "Maintenance")
    st.metric("Body Status", status)

st.markdown("---")

# Visualizations Row
left_chart, right_chart = st.columns([2, 1])

with left_chart:
    st.subheader("📈 4-Week Weight Projection")
    weeks = [0, 1, 2, 3, 4]
    weight_projection = [weight + (weight_pred * w) for w in weeks]
    
    fig_line = go.Figure()
    fig_line.add_trace(go.Scatter(
        x=[f"Week {i}" for i in weeks],
        y=weight_projection,
        mode='lines+markers',
        line=dict(color='#3b82f6', width=4),
        marker=dict(size=10, color='#60a5fa'),
        fill='tozeroy',
        fillcolor='rgba(59, 130, 246, 0.1)'
    ))
    
    fig_line.update_layout(
        paper_bgcolor='rgba(0,0,0,0)',
        plot_bgcolor='rgba(0,0,0,0)',
        font=dict(color='#94a3b8'),
        margin=dict(l=0, r=0, t=20, b=0),
        xaxis=dict(showgrid=False),
        yaxis=dict(gridcolor='#1e293b')
    )
    st.plotly_chart(fig_line, use_container_width=True)

with right_chart:
    st.subheader("📊 Recomp Blueprint")
    
    # Radar Chart Data
    categories = ['Protein Intake', 'Sleep Quality', 'Workout Volume', 'N.E.A.T (Steps)', 'Calorie Deficit']
    
    # Normalize scores 0-1
    s_protein = min(protein_per_kg / 2.2, 1.0)
    s_sleep = min(sleep / 8.5, 1.0)
    s_workouts = min(workouts / 5.0, 1.0)
    s_steps = min(steps / 10000.0, 1.0)
    
    # Deficit score: highest when deficit is ~500 kcal
    s_deficit = 1.0 - min(abs(500 - deficit) / 1000, 1.0) if deficit > 0 else 0.5
    
    fig_radar = go.Figure()
    fig_radar.add_trace(go.Scatterpolar(
        r=[s_protein, s_sleep, s_workouts, s_steps, s_deficit],
        theta=categories,
        fill='toself',
        fillcolor='rgba(139, 92, 246, 0.4)',
        line=dict(color='#8b5cf6')
    ))
    
    fig_radar.update_layout(
        polar=dict(
            bgcolor="#1e293b",
            radialaxis=dict(visible=False, range=[0, 1]),
            angularaxis=dict(gridcolor='#334155', linecolor='#334155')
        ),
        showlegend=False,
        paper_bgcolor='rgba(0,0,0,0)',
        margin=dict(l=60, r=60, t=20, b=20)
    )
    st.plotly_chart(fig_radar, use_container_width=True)

st.markdown("---")

# Coach's Corner
st.header("🧠 Coach's Corner")
c1, c2 = st.columns(2)

with c1:
    st.markdown('<div class="coach-card">', unsafe_allow_html=True)
    st.subheader("💡 Training & Sleep Advice")
    
    if sleep < 7:
        st.error("- ⚠️ **Sleep Debt Detected:** Your sleep is below 7 hours. This inhibits muscle recovery and increases cortisol, likely slowing your recomp.")
    else:
        st.success("- ✅ **Optimal Sleep:** Great job on the 7+ hours of sleep. This will keep your anabolic hormones high.")
        
    if workouts < 3:
        st.warning("- ⚠️ **Volume Low:** Aim for at least 3 weightlifting sessions to signal muscle retention during a recomp.")
    elif workouts > 5:
        st.info("- ℹ️ **High Recovery Load:** Training 6+ days requires perfect nutrition. Ensure your CNS isn't burning out.")
    else:
        st.success("- ✅ **Sweet Spot:** 3-5 sessions per week is the gold standard for muscle retention.")

    if steps < 6000:
        st.warning("- ⚠️ **Inactive Lifestyle:** Your NEAT is low. Increasing steps to 8k+ can help burn fat without affecting recovery.")
    
    st.markdown('</div>', unsafe_allow_html=True)

with c2:
    st.markdown('<div class="coach-card">', unsafe_allow_html=True)
    st.subheader("🍽️ Nutritional Insights")
    
    if protein_per_kg < 1.6:
        st.error(f"- 🥩 **Protein Deficiency:** Your intake is {protein_per_kg:.1f}g/kg. You risk losing muscle mass. Aim for at least 1.6g/kg.")
    elif protein_per_kg > 2.4:
        st.info("- ℹ️ **Diminishing Returns:** High protein intake is safe, but above 2.4g/kg rarely provides additional muscle mass benefits.")
    else:
        st.success("- ✅ **Pro-Muscle Intake:** Your protein is in the optimal range (1.6 - 2.2 g/kg).")

    if deficit > 750:
        st.error(f"- 🍎 **Aggressive Deficit:** A {deficit} kcal deficit is steep! You might experience strength loss and fatigue.")
    elif 300 <= deficit <= 500:
        st.success("- ✅ **Sustainable Loss:** 300-500 kcal is the 'Recomp Zone' for losing fat slowly while holding muscle.")
    elif deficit < 0:
        st.warning(f"- 🥤 **Caloric Surplus:** You are in a {-deficit} kcal surplus. This is ideal for lean bulking, but watch out for fat gain.")

    st.markdown('</div>', unsafe_allow_html=True)

# Footer
st.markdown("<br><br>", unsafe_allow_html=True)
st.markdown("<p style='text-align: center; color: #64748b;'>Antigravity Fitness Recomp AI v1.0 | Data-driven physiological modeling</p>", unsafe_allow_html=True)
