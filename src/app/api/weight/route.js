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

// POST: Add new weight log entry
export async function POST(req) {
  try {
    await connectToDatabase();
    const userId = await authenticate(req);
    
    const { weight, date } = await req.json();

    if (weight === undefined || isNaN(weight) || weight <= 0) {
      return NextResponse.json({ message: 'Valid weight is required' }, { status: 400 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    const logDate = date ? new Date(date) : new Date();

    // Push new weight log
    user.weightHistory.push({
      date: logDate,
      weight: parseFloat(weight),
    });

    // Sort weight history by date
    user.weightHistory.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Update current weight in profile to the latest logged weight
    if (user.profile && user.profile.weight !== undefined) {
      user.profile.weight = parseFloat(weight);

      // Re-run the calorie/protein/timeline calculation with the new current weight!
      // Mifflin-St Jeor
      let bmr = 0;
      const { gender, age, height, workoutsPerWeek, goal, targetWeight } = user.profile;
      
      if (gender === 'male') {
        bmr = 10 * weight + 6.25 * height - 5 * age + 5;
      } else if (gender === 'female') {
        bmr = 10 * weight + 6.25 * height - 5 * age - 161;
      } else {
        bmr = 10 * weight + 6.25 * height - 5 * age - 78;
      }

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

      let caloriesTarget = tdee;
      let proteinTarget = 0;
      
      if (goal === 'cut') {
        caloriesTarget = tdee - 500;
        proteinTarget = Math.round(2.1 * weight);
      } else if (goal === 'bulk') {
        caloriesTarget = tdee + 300;
        proteinTarget = Math.round(1.8 * weight);
      } else if (goal === 'recomp') {
        caloriesTarget = tdee - 150;
        proteinTarget = Math.round(2.2 * weight);
      }

      const minCalories = gender === 'female' ? 1200 : 1500;
      if (caloriesTarget < minCalories) {
        caloriesTarget = minCalories;
      }

      const weightDiff = targetWeight - weight;
      let timelineWeeks = 12;
      let timelineStatus = 'maintain';

      if (weightDiff > 0) {
        timelineStatus = 'gain';
        timelineWeeks = Math.max(4, Math.round(weightDiff / 0.25));
      } else if (weightDiff < 0) {
        timelineStatus = 'loss';
        timelineWeeks = Math.max(4, Math.round(Math.abs(weightDiff) / 0.5));
      }

      user.plan.caloriesTarget = caloriesTarget;
      user.plan.proteinTarget = proteinTarget;
      user.plan.timelineWeeks = timelineWeeks;
      user.plan.timelineStatus = timelineStatus;

      // Update meals with new calories/proteins
      const isVeg = user.profile.dietType === 'veg';
      const hasDairy = user.profile.consumeDairy;
      if (isVeg) {
        if (hasDairy) {
          user.plan.meals = [
            `🍳 Breakfast: High-protein overnight oats with 1 scoop whey protein, Greek yogurt, chia seeds, and half banana (~${Math.round(caloriesTarget * 0.25)} kcal, ${Math.round(proteinTarget * 0.25)}g protein)`,
            `🥗 Lunch: Paneer tikka salad with 150g grilled paneer, mixed greens, cucumbers, cherry tomatoes, and light olive oil dressing (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`,
            `🥤 Snack: Roasted chickpeas (100g) with 1 glass low-fat milk or a protein shake (~${Math.round(caloriesTarget * 0.15)} kcal, ${Math.round(proteinTarget * 0.15)}g protein)`,
            `🍲 Dinner: Lentil curry (daal) with tofu scramble (100g), 1 cup cooked brown rice, and steamed broccoli (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`
          ];
        } else {
          user.plan.meals = [
            `🥣 Breakfast: Vegan protein bowl with 1.5 scoops pea/soy protein, almond milk, rolled oats, hemp seeds, and blueberries (~${Math.round(caloriesTarget * 0.25)} kcal, ${Math.round(proteinTarget * 0.25)}g protein)`,
            `🥗 Lunch: Grilled tofu salad (200g tofu) with quinoa, edamame, spinach, bell peppers, and sesame dressing (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`,
            `🥜 Snack: Roasted pumpkin seeds (40g) and vegan protein shake with water (~${Math.round(caloriesTarget * 0.15)} kcal, ${Math.round(proteinTarget * 0.15)}g protein)`,
            `🍲 Dinner: Tempeh stir-fry (150g tempeh) with brown rice, snap peas, mushrooms, carrots, and low-sodium soy sauce (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`
          ];
        }
      } else {
        if (hasDairy) {
          user.plan.meals = [
            `🥚 Breakfast: Scrambled eggs (3 whole eggs + 2 whites) with baby spinach, whole-wheat toast, and 150g Greek yogurt (~${Math.round(caloriesTarget * 0.25)} kcal, ${Math.round(proteinTarget * 0.25)}g protein)`,
            `🍗 Lunch: Grilled chicken breast (200g) with sweet potato mash, steamed asparagus, and light feta cheese (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`,
            `🥤 Snack: Scoop of whey protein in water with a handful of almonds (30g) (~${Math.round(caloriesTarget * 0.15)} kcal, ${Math.round(proteinTarget * 0.15)}g protein)`,
            `🐟 Dinner: Baked salmon filet (180g) with quinoa, roasted zucchini, and olive oil glaze (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`
          ];
        } else {
          user.plan.meals = [
            `🥑 Breakfast: Scrambled eggs (3 whole eggs + 2 whites) with sliced avocado, cherry tomatoes, and sautéed mushrooms (~${Math.round(caloriesTarget * 0.25)} kcal, ${Math.round(proteinTarget * 0.25)}g protein)`,
            `🍗 Lunch: Grilled chicken breast (200g) with quinoa bowl, black beans, salsa, and mixed bell peppers (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`,
            `🥜 Snack: Premium beef jerky (50g) or vegan protein shake with water, and walnut halves (~${Math.round(caloriesTarget * 0.15)} kcal, ${Math.round(proteinTarget * 0.15)}g protein)`,
            `🐟 Dinner: Grilled white fish or tuna steak (200g) with baked sweet potato and steamed green beans (~${Math.round(caloriesTarget * 0.3)} kcal, ${Math.round(proteinTarget * 0.3)}g protein)`
          ];
        }
      }
    }

    await user.save();

    return NextResponse.json({
      message: 'Weight logged and plans updated successfully',
      weightHistory: user.weightHistory,
      profile: user.profile,
      plan: user.plan,
    }, { status: 200 });

  } catch (error) {
    if (error.message === 'Unauthorized') {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }
    console.error('Error logging weight:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}
