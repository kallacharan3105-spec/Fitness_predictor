
import pandas as pd
import numpy as np
import random
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
import streamlit as st

def generate_synthetic_data(n_rows=500):
    rows = []
    for _ in range(n_rows):
        age = random.randint(18, 55)
        height = random.randint(155, 195)
        weight = random.randint(60, 120)

        # Maintenance varies slightly per person but center around 30 * weight
        maintenance = weight * random.randint(28, 32)
        calories = maintenance - random.randint(-400, 800)

        protein = random.randint(60, 200)
        workouts = random.randint(1, 6)
        steps = random.randint(3000, 15000)
        sleep = random.randint(4, 9)

        deficit = maintenance - calories

        protein_factor = 1.0 if protein / weight >= 1.6 else 0.7
        sleep_factor = sleep / 8.0
        activity_factor = (workouts/5*0.6) + (steps/10000*0.4)

        # Base loss: 7700 calories = 1kg
        base_change = -deficit / 7700
        
        # Modifier weighted by Protein (50%), Sleep (30%), and Activity (20%)
        # Note: In the user request weight loss was (deficit / 7700) * modifier
        # We'll use the provided snippet logic
        modifier = (
            0.5 * protein_factor +
            0.3 * sleep_factor +
            0.2 * activity_factor
        )

        weight_change = base_change * modifier
        weight_change += random.uniform(-0.05, 0.05) # noise

        # Fat Recomp Efficiency (0 to 1)
        fat_ratio = (
            0.6 * protein_factor +
            0.25 * (sleep / 8.0) +
            0.15 * (min(activity_factor, 1.2))
        )
        fat_ratio += random.uniform(-0.1, 0.1)
        fat_ratio = max(0.0, min(1.0, fat_ratio))

        rows.append([
            age, height, weight, calories, protein,
            workouts, steps, sleep, weight_change, fat_ratio
        ])

    df = pd.DataFrame(rows, columns=[
        "age", "height", "weight", "calories", "protein",
        "workouts", "steps", "sleep", "weight_change", "fat_ratio"
    ])

    # Feature Engineering
    df["maintenance"] = df["weight"] * 30
    df["deficit"] = df["maintenance"] - df["calories"]
    df["protein_per_kg"] = df["protein"] / df["weight"]
    df["activity_score"] = (df["workouts"] * 0.6 + (df["steps"] / 10000) * 0.4)
    df["deficit_ratio"] = df["deficit"] / df["maintenance"]
    df["high_protein"] = (df["protein_per_kg"] >= 1.6).astype(int)

    return df

@st.cache_resource
def train_recomp_models():
    df = generate_synthetic_data(1000)
    
    features = [
        "age", "height", "weight",
        "calories", "protein_per_kg",
        "activity_score", "sleep",
        "deficit", "deficit_ratio", "high_protein"
    ]
    
    X = df[features]
    y_weight = df["weight_change"]
    y_fat = df["fat_ratio"]

    rf_weight = RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42)
    rf_weight.fit(X, y_weight)

    rf_fat = RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42)
    rf_fat.fit(X, y_fat)

    return rf_weight, rf_fat, features

def get_prediction(model_weight, model_fat, features, input_dict):
    # Process inputs into feature vector
    maintenance = input_dict["weight"] * 30
    deficit = maintenance - input_dict["calories"]
    protein_per_kg = input_dict["protein"] / input_dict["weight"]
    activity_score = (input_dict["workouts"] * 0.6 + (input_dict["steps"] / 10000) * 0.4)
    
    data = pd.DataFrame([{
        "age": input_dict["age"],
        "height": input_dict["height"],
        "weight": input_dict["weight"],
        "calories": input_dict["calories"],
        "protein_per_kg": protein_per_kg,
        "activity_score": activity_score,
        "sleep": input_dict["sleep"],
        "deficit": deficit,
        "deficit_ratio": deficit / maintenance,
        "high_protein": 1 if protein_per_kg >= 1.6 else 0
    }])
    
    # Ensure correct feature order
    data = data[features]
    
    weight_pred = model_weight.predict(data)[0]
    fat_pred = model_fat.predict(data)[0]
    
    return weight_pred, fat_pred
