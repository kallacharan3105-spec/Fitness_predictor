const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb://127.0.0.1:27017/fitness_predictor_db';

async function main() {
  console.log('Connecting to MongoDB at:', MONGODB_URI);
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected successfully!');

    // Get collections
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log('\nAvailable Collections:', collections.map(c => c.name));

    // Fetch user details
    const db = mongoose.connection.db;
    const usersCollection = db.collection('users');
    const users = await usersCollection.find({}).toArray();

    console.log(`\nFound ${users.length} user(s) in the database:\n`);
    
    users.forEach((user, index) => {
      console.log(`--- [User #${index + 1}] ---`);
      console.log(`ID:       ${user._id}`);
      console.log(`Username: ${user.username}`);
      console.log(`Profile completed: ${user.hasCompletedProfile}`);
      
      if (user.hasCompletedProfile && user.profile) {
        console.log('Profile details:');
        console.log(`  - Gender: ${user.profile.gender}`);
        console.log(`  - Age: ${user.profile.age}`);
        console.log(`  - Height: ${user.profile.height} cm`);
        console.log(`  - Weight: ${user.profile.weight} kg`);
        console.log(`  - Workouts/week: ${user.profile.workoutsPerWeek}`);
        console.log(`  - Diet: ${user.profile.dietType} (dairy: ${user.profile.consumeDairy})`);
        console.log(`  - Goal: ${user.profile.goal} (target: ${user.profile.targetWeight} kg)`);
      }

      if (user.plan) {
        console.log('Plan targets:');
        console.log(`  - Calorie goal: ${user.plan.caloriesTarget} kcal`);
        console.log(`  - Protein goal: ${user.plan.proteinTarget} g`);
        console.log(`  - Workout Split: ${user.plan.workoutSplitName}`);
        console.log(`  - Estimated Timeline: ${user.plan.timelineWeeks} weeks`);
      }

      if (user.weightHistory && user.weightHistory.length > 0) {
        console.log('Weight History Logs:');
        user.weightHistory.forEach((log) => {
          console.log(`  - ${new Date(log.date).toLocaleDateString()}: ${log.weight} kg`);
        });
      }
      console.log();
    });

  } catch (err) {
    console.error('Error querying MongoDB:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Connection closed.');
  }
}

main();
