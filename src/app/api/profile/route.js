import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';

const JWT_SECRET = process.env.JWT_SECRET || 'fitness_secret_key_123';

// Helper to verify auth token and get user ID
async function authenticate(req) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Unauthorized');
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded.userId;
  } catch (err) {
    throw new Error('Unauthorized');
  }
}

// GET: Retrieve user profile and plan
export async function GET(req) {
  try {
    await connectToDatabase();
    const userId = await authenticate(req);
    
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }
    console.error('Error fetching profile:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Save/update profile and generate plan
export async function POST(req) {
  try {
    await connectToDatabase();
    const userId = await authenticate(req);
    
    const body = await req.json();
    const { gender, age, height, weight, workoutsPerWeek, dietType, consumeDairy, goal, targetWeight } = body;

    // Validate inputs
    if (!gender || !age || !height || !weight || workoutsPerWeek === undefined || !dietType || consumeDairy === undefined || !goal || !targetWeight) {
      return NextResponse.json({ message: 'All profile inputs are required' }, { status: 400 });
    }

    // 1. Calculate BMR (Mifflin-St Jeor)
    let bmr = 0;
    if (gender === 'male') {
      bmr = 10 * weight + 6.25 * height - 5 * age + 5;
    } else if (gender === 'female') {
      bmr = 10 * weight + 6.25 * height - 5 * age - 161;
    } else {
      bmr = 10 * weight + 6.25 * height - 5 * age - 78; // average offset
    }

    // 2. Calculate TDEE (based on activity level)
    let activityMultiplier = 1.2;
    if (workoutsPerWeek === 2) {
      activityMultiplier = 1.375;
    } else if (workoutsPerWeek >= 3 && workoutsPerWeek <= 4) {
      activityMultiplier = 1.55;
    } else if (workoutsPerWeek >= 5 && workoutsPerWeek <= 6) {
      activityMultiplier = 1.725;
    } else if (workoutsPerWeek >= 7) {
      activityMultiplier = 1.9;
    }
    const tdee = Math.round(bmr * activityMultiplier);

    // 3. Goal Calorie and Protein adjustment
    let caloriesTarget = tdee;
    let proteinTarget = 0;
    
    if (goal === 'cut') {
      caloriesTarget = tdee - 500;
      proteinTarget = Math.round(2.1 * weight); // Higher protein to spare lean muscle
    } else if (goal === 'bulk') {
      caloriesTarget = tdee + 300;
      proteinTarget = Math.round(1.8 * weight); // High but optimal for synthesis
    } else if (goal === 'recomp') {
      caloriesTarget = tdee - 150; // Moderate deficit
      proteinTarget = Math.round(2.2 * weight); // Maximum protein for recomposition
    }

    // Ensure we don't drop below absolute safe limits (1200 kcal for women, 1500 kcal for men/others)
    const minCalories = gender === 'female' ? 1200 : 1500;
    if (caloriesTarget < minCalories) {
      caloriesTarget = minCalories;
    }

    // 4. Calculate Timeline
    const weightDiff = targetWeight - weight;
    let timelineWeeks = 12; // default fallback
    let timelineStatus = 'maintain';

    if (weightDiff > 0) {
      // Bulking / Weight Gain
      timelineStatus = 'gain';
      // Safe, sustainable muscle-focused weight gain is ~0.25 kg per week
      timelineWeeks = Math.max(4, Math.round(weightDiff / 0.25));
    } else if (weightDiff < 0) {
      // Cutting / Weight Loss
      timelineStatus = 'loss';
      // Safe, sustainable weight loss is ~0.5 kg per week
      timelineWeeks = Math.max(4, Math.round(Math.abs(weightDiff) / 0.5));
    }

    // 5. Generate Diet Plan (customized to calories, dietType, and dairy)
    let meals = [];
    const isVeg = dietType === 'veg';
    const hasDairy = consumeDairy;

    if (isVeg) {
      if (hasDairy) {
        meals = [
          `🍳 Breakfast: High-protein overnight oats with 1 scoop whey protein, Greek yogurt, chia seeds, and half banana (~${Math.round(caloriesTarget * 0.25)} kcal, ${Math.round(proteinTarget * 0.25)}g protein)`,
          `🥗 Lunch: Paneer tikka salad with 150g grilled paneer, mixed greens, cucumbers, cherry tomatoes, and light olive oil dressing (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`,
          `🥤 Snack: Roasted chickpeas (100g) with 1 glass low-fat milk or a protein shake (~${Math.round(caloriesTarget * 0.15)} kcal, ${Math.round(proteinTarget * 0.15)}g protein)`,
          `🍲 Dinner: Lentil curry (daal) with tofu scramble (100g), 1 cup cooked brown rice, and steamed broccoli (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`
        ];
      } else {
        meals = [
          `🥣 Breakfast: Vegan protein bowl with 1.5 scoops pea/soy protein, almond milk, rolled oats, hemp seeds, and blueberries (~${Math.round(caloriesTarget * 0.25)} kcal, ${Math.round(proteinTarget * 0.25)}g protein)`,
          `🥗 Lunch: Grilled tofu salad (200g tofu) with quinoa, edamame, spinach, bell peppers, and sesame dressing (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`,
          `🥜 Snack: Roasted pumpkin seeds (40g) and vegan protein shake with water (~${Math.round(caloriesTarget * 0.15)} kcal, ${Math.round(proteinTarget * 0.15)}g protein)`,
          `🍲 Dinner: Tempeh stir-fry (150g tempeh) with brown rice, snap peas, mushrooms, carrots, and low-sodium soy sauce (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`
        ];
      }
    } else {
      if (hasDairy) {
        meals = [
          `🥚 Breakfast: Scrambled eggs (3 whole eggs + 2 whites) with baby spinach, whole-wheat toast, and 150g Greek yogurt (~${Math.round(caloriesTarget * 0.25)} kcal, ${Math.round(proteinTarget * 0.25)}g protein)`,
          `🍗 Lunch: Grilled chicken breast (200g) with sweet potato mash, steamed asparagus, and light feta cheese (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`,
          `🥤 Snack: Scoop of whey protein in water with a handful of almonds (30g) (~${Math.round(caloriesTarget * 0.15)} kcal, ${Math.round(proteinTarget * 0.15)}g protein)`,
          `🐟 Dinner: Baked salmon filet (180g) with quinoa, roasted zucchini, and olive oil glaze (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`
        ];
      } else {
        meals = [
          `🥑 Breakfast: Scrambled eggs (3 whole eggs + 2 whites) with sliced avocado, cherry tomatoes, and sautéed mushrooms (~${Math.round(caloriesTarget * 0.25)} kcal, ${Math.round(proteinTarget * 0.25)}g protein)`,
          `🍗 Lunch: Grilled chicken breast (200g) with quinoa bowl, black beans, salsa, and mixed bell peppers (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`,
          `🥜 Snack: Premium beef jerky (50g) or vegan protein shake with water, and walnut halves (~${Math.round(caloriesTarget * 0.15)} kcal, ${Math.round(proteinTarget * 0.15)}g protein)`,
          `🐟 Dinner: Grilled white fish or tuna steak (200g) with baked sweet potato and steamed green beans (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`
        ];
      }
    }

    // 6. Generate Workout Split & Exercises based on workoutsPerWeek
    let workoutSplitName = '';
    let workoutSplitDetails = [];

    if (workoutsPerWeek <= 2) {
      workoutSplitName = 'Full Body';
      workoutSplitDetails = [
        'Day 1: Full Body Strength (Squats, Bench Press, Lat Pulldowns, Romanian Deadlifts, Planks)',
        'Day 2: Rest & NEAT (Active walking, light stretching)',
        'Day 3: Full Body Hypertrophy (Leg Press, Overhead Dumbbell Press, Seated Rows, Leg Curls, Incline Dumbbell Flyes)',
        'Days 4-7: Rest & Active Recovery'
      ];
    } else if (workoutsPerWeek === 3) {
      workoutSplitName = 'Push / Pull / Legs (PPL)';
      workoutSplitDetails = [
        'Day 1 - Push: Bench Press, Overhead Press, Incline Dumbbell Press, Lateral Raises, Tricep Pushdowns',
        'Day 2 - Pull: Deadlifts, Barbell Rows, Lat Pulldowns, Face Pulls, Bicep Hammer Curls',
        'Day 3 - Legs: Barbell Squats, Romanian Deadlifts, Leg Extensions, Calf Raises, Hanging Knee Raises',
        'Days 4-7: Active rest and mobility drills'
      ];
    } else if (workoutsPerWeek === 4) {
      workoutSplitName = 'Upper / Lower Split';
      workoutSplitDetails = [
        'Day 1 - Upper A: Bench Press, Barbell Rows, Dumbbell Shoulder Press, Pull-Ups, Tricep Dips',
        'Day 2 - Lower A: Squats, Leg Curls, Calf Raises, Abdominal Rollouts',
        'Day 3 - Rest: Focus on nutrition, sleep, and steps',
        'Day 4 - Upper B: Incline Dumbbell Press, Lat Pulldowns, Lateral Raises, Face Pulls, Bicep Curls',
        'Day 5 - Lower B: Romanian Deadlifts, Leg Press, Leg Extensions, Standing Calf Raises, Planks',
        'Days 6-7: Rest / Cardio / Active recovery'
      ];
    } else {
      // 5 or 6 days
      workoutSplitName = 'Push / Pull / Legs (PPL) High Volume';
      workoutSplitDetails = [
        'Day 1 - Push A: Flat Bench Press, Dumbbell Shoulder Press, Tricep Overhead Extension, Lateral Raises',
        'Day 2 - Pull A: Pull-Ups, Barbell Rows, Face Pulls, Bicep Curls, Hammer Curls',
        'Day 3 - Legs A: Back Squats, Romanian Deadlifts, Leg Extensions, Seated Calf Raises',
        'Day 4 - Push B: Incline Barbell Press, Overhead Press, Cable Lateral Raises, Cable Tricep Pushdowns',
        'Day 5 - Pull B: Lat Pulldowns, Cable Rows, Rear Delt Flyes, Incline Bicep Curls',
        'Day 6 - Legs B: Leg Press, Lying Leg Curls, Standing Calf Raises, Planks',
        'Day 7 - Rest: Active walking (NEAT) and heavy focus on stretching/sleep'
      ];
    }

    // Find the user
    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    // Save profile and generated plan
    user.profile = { gender, age, height, weight, workoutsPerWeek, dietType, consumeDairy, goal, targetWeight };
    user.plan = {
      caloriesTarget,
      proteinTarget,
      workoutSplitName,
      workoutSplitDetails,
      meals,
      timelineWeeks,
      timelineStatus,
    };
    user.hasCompletedProfile = true;

    // Check if weight history is empty, if so, push initial weight
    if (user.weightHistory.length === 0) {
      user.weightHistory.push({
        date: new Date(),
        weight: weight,
      });
    }

    await user.save();

    return NextResponse.json({
      message: 'Profile updated and plan generated successfully',
      user: {
        id: user._id,
        username: user.username,
        hasCompletedProfile: user.hasCompletedProfile,
        profile: user.profile,
        plan: user.plan,
        weightHistory: user.weightHistory,
      }
    }, { status: 200 });

  } catch (error) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }
    console.error('Error saving profile:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}
