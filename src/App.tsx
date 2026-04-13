import { useState, useEffect, useMemo } from 'react';
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import { 
  Dumbbell, 
  Calculator, 
  LineChart, 
  Settings as SettingsIcon,
  LayoutDashboard,
  Plus, 
  Play, 
  CheckCircle2, 
  ChevronRight, 
  ChevronDown,
  ChevronUp,
  Edit,
  Clipboard,
  Flame, 
  Target, 
  Calendar,
  Save,
  Trash2,
  Download,
  Upload,
  RefreshCw,
  Timer,
  X,
  PlusCircle,
  MinusCircle,
  Search,
  Apple,
  ClipboardCheck,
  TrendingUp,
  Scale,
  Moon,
  Zap,
  CheckSquare,
  Info,
  Barcode
} from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid,
  Cell
} from 'recharts';

// --- Types ---

type FitnessGoal = 'muscle_gain' | 'fat_loss' | 'maintenance' | 'strength';
type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
type ActivityLevel = 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extra_active';

interface UserProfile {
  name: string;
  age: number;
  weight: number; // lbs
  height: number; // inches
  gender: 'male' | 'female' | 'other';
  goal: FitnessGoal;
  experience: ExperienceLevel;
  activityLevel: ActivityLevel;
  frequency: number; // days per week
  equipment: string[];
}

interface Exercise {
  name: string;
  sets: number;
  reps: string;
  rest: number; // seconds
  notes?: string;
}

interface WorkoutDay {
  dayName: string;
  focus: string;
  exercises: Exercise[];
}

interface WorkoutPlan {
  id: string;
  createdAt: string;
  days: WorkoutDay[];
  nutrition: {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  };
}

interface SetLog {
  reps: number;
  weight: number;
}

interface ExerciseLog {
  exerciseName: string;
  sets: SetLog[];
}

interface WorkoutLog {
  id: string;
  date: string;
  dayName: string;
  exercises: ExerciseLog[];
  duration: number; // minutes
}

// --- Constants ---

const STORAGE_KEY = 'liftlogic_data_v1';

const INITIAL_PROFILE: UserProfile = {
  name: '',
  age: 25,
  weight: 165,
  height: 69,
  gender: 'male',
  goal: 'muscle_gain',
  experience: 'beginner',
  activityLevel: 'moderately_active',
  frequency: 3,
  equipment: ['Dumbbells', 'Barbell', 'Bench']
};

// --- Helper Functions ---

const calculateMacros = (profile: UserProfile) => {
  // Mifflin-St Jeor Equation (most accurate without body fat %)
  const weightKg = profile.weight / 2.20462;
  const heightCm = profile.height * 2.54;

  let bmr = 0;
  if (profile.gender === 'male') {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * profile.age + 5;
  } else {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * profile.age - 161;
  }

  // Activity Multipliers
  const activityMultipliers: Record<ActivityLevel, number> = {
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725,
    extra_active: 1.9
  };
  
  const multiplier = activityMultipliers[profile.activityLevel || 'moderately_active'];
  const tdee = bmr * multiplier;

  let calories = tdee;
  let proteinPerLb = 1.0;

  if (profile.goal === 'muscle_gain') {
    calories += 300; // Lean bulk
    proteinPerLb = 1.0;
  } else if (profile.goal === 'fat_loss') {
    calories -= 500; // ~1lb loss per week
    proteinPerLb = 1.2; // Higher protein during cut to preserve muscle
  } else if (profile.goal === 'strength') {
    calories += 150; // Maintenance / slight surplus
    proteinPerLb = 1.0;
  } else {
    // maintenance
    proteinPerLb = 0.8; // Standard maintenance
  }

  // Macros calculation
  const protein = profile.weight * proteinPerLb;
  // Fats: 25% of total calories is a good science-based baseline for hormonal health
  const fats = (calories * 0.25) / 9; 
  // Carbs: The remainder of the calories
  const carbs = (calories - (protein * 4 + fats * 9)) / 4;

  return {
    calories: Math.round(calories),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fats: Math.round(fats)
  };
};

// --- Barcode Scanner Component ---
const BarcodeScanner = ({ onScan, onClose }: { onScan: (code: string) => void, onClose: () => void }) => {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "reader",
      { 
        fps: 10, 
        qrbox: { width: 250, height: 150 },
        rememberLastUsedCamera: true,
        aspectRatio: 1.777778
      },
      /* verbose= */ false
    );

    scanner.render(
      (decodedText) => {
        scanner.clear().then(() => {
          onScan(decodedText);
        }).catch(err => {
          console.error(err);
          onScan(decodedText);
        });
      },
      () => {}
    );

    return () => {
      scanner.clear().catch(error => console.error("Failed to clear scanner", error));
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[60] flex items-center justify-center p-6">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-[2.5rem] p-8 max-w-md w-full relative shadow-2xl"
      >
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 p-2 hover:bg-slate-100 rounded-full transition-colors z-10"
        >
          <X className="w-5 h-5 text-slate-400" />
        </button>
        <h3 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <Barcode className="text-indigo-600" /> Scan Barcode
        </h3>
        <div id="reader" className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-50"></div>
        <p className="text-center text-slate-400 text-sm mt-6 font-medium">Point your camera at a product barcode</p>
      </motion.div>
    </div>
  );
};

// --- Nutrition View ---
const NutritionView = ({ plan }: { plan: WorkoutPlan | null }) => {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState<any>(null);
  const [isScanning, setIsScanning] = useState(false);
  
  const [generatingMealPlan, setGeneratingMealPlan] = useState(false);
  const [mealPlan, setMealPlan] = useState<any[] | null>(null);

  const handleSearch = async () => {
    if (!search) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/nutrition/search?query=${search}`);
      const data = await res.json();
      setResults(data.results || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const getFoodInfo = async (id: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/nutrition/info/${id}`);
      const data = await res.json();
      setSelectedFood(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleBarcodeScan = async (code: string) => {
    setIsScanning(false);
    setLoading(true);
    try {
      const res = await fetch(`/api/nutrition/barcode/${code}`);
      const data = await res.json();
      if (data.id || data.title) {
        // Product info might have title instead of name
        setSelectedFood({
          ...data,
          name: data.title || data.name,
          nutrition: data.nutrition || { nutrients: data.importantBadges?.map((b: string) => ({ name: b, amount: 0, unit: '' })) }
        });
      } else {
        console.error("Product not found");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const generateMealPlan = async () => {
    if (!plan) return;
    setGeneratingMealPlan(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: `Generate a highly varied daily meal plan that hits exactly ${plan.nutrition.calories} calories, ${plan.nutrition.protein}g protein, ${plan.nutrition.carbs}g carbs, and ${plan.nutrition.fats}g fats. 
        
        INSTRUCTIONS:
        1. Provide 4-5 distinct meals/snacks.
        2. Use a wide variety of healthy foods.
        3. Keep food descriptions extremely concise (e.g., "200g Grilled Chicken" instead of "200g of delicious grilled chicken breast").
        4. Make the meal names short and appetizing.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                mealName: { type: Type.STRING, description: "e.g., Meal 1, Shake, Dinner" },
                foods: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                calories: { type: Type.NUMBER },
                protein: { type: Type.NUMBER },
                carbs: { type: Type.NUMBER },
                fats: { type: Type.NUMBER }
              },
              required: ["mealName", "foods", "calories", "protein", "carbs", "fats"]
            }
          }
        }
      });
      setMealPlan(JSON.parse(response.text));
    } catch (error) {
      console.error("Meal plan generation failed", error);
    } finally {
      setGeneratingMealPlan(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 pb-24"
    >
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
        <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <Apple className="text-emerald-500" /> Nutrition
        </h2>
        
        {plan?.nutrition && (
          <div className="grid grid-cols-4 gap-2 mb-6">
            <div className="bg-slate-50 p-3 rounded-2xl text-center border border-slate-100">
              <p className="text-[8px] text-slate-400 uppercase font-bold">Calories</p>
              <p className="text-sm font-bold text-slate-900">{plan.nutrition.calories}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-2xl text-center border border-slate-100">
              <p className="text-[8px] text-slate-400 uppercase font-bold">Protein</p>
              <p className="text-sm font-bold text-slate-900">{plan.nutrition.protein}g</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-2xl text-center border border-slate-100">
              <p className="text-[8px] text-slate-400 uppercase font-bold">Carbs</p>
              <p className="text-sm font-bold text-slate-900">{plan.nutrition.carbs}g</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-2xl text-center border border-slate-100">
              <p className="text-[8px] text-slate-400 uppercase font-bold">Fats</p>
              <p className="text-sm font-bold text-slate-900">{plan.nutrition.fats}g</p>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input 
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search food..."
              className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-sm outline-none"
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            />
          </div>
          <button 
            onClick={() => setIsScanning(true)}
            className="p-3 bg-slate-50 text-slate-400 rounded-xl hover:bg-slate-100 transition-all border border-slate-100"
            title="Scan Barcode"
          >
            <Barcode className="w-5 h-5" />
          </button>
          <button 
            onClick={handleSearch}
            className="px-6 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all active:scale-95"
          >
            {loading ? '...' : <Search className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isScanning && (
        <BarcodeScanner 
          onScan={handleBarcodeScan} 
          onClose={() => setIsScanning(false)} 
        />
      )}

      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Target className="text-indigo-600 w-4 h-4" /> AI Meal Plan
          </h3>
          <button 
            onClick={generateMealPlan}
            disabled={generatingMealPlan || !plan}
            className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50 shadow-lg shadow-indigo-100"
          >
            {generatingMealPlan ? 'Generating...' : 'Generate Plan'}
          </button>
        </div>
        
        {mealPlan ? (
          <div className="space-y-4">
            {mealPlan.map((meal, idx) => (
              <div key={idx} className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="font-bold text-slate-900">{meal.mealName}</h4>
                  <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">{meal.calories} kcal</span>
                </div>
                <ul className="text-sm text-slate-500 mb-4 space-y-2">
                  {meal.foods.map((food: string, fIdx: number) => (
                    <li key={fIdx} className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                      {food}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-4 pt-3 border-t border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <span>P: {meal.protein}g</span>
                  <span>C: {meal.carbs}g</span>
                  <span>F: {meal.fats}g</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10 text-slate-400 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
            <p className="text-sm">Generate a custom meal plan based on your goals.</p>
          </div>
        )}
      </div>

      {results.length > 0 ? (
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Search Results</h3>
          <div className="grid gap-2">
            {results.map((food: any) => (
              <button 
                key={food.id}
                onClick={() => getFoodInfo(food.id)}
                className="w-full text-left p-4 hover:bg-slate-50 rounded-2xl transition-all flex items-center justify-between border border-transparent hover:border-slate-100"
              >
                <span className="font-bold text-slate-700">{food.name}</span>
                <Plus className="w-4 h-4 text-slate-300" />
              </button>
            ))}
          </div>
        </div>
      ) : !loading && search && (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 shadow-sm">
          <p className="text-sm text-slate-400">No foods found for "{search}".</p>
        </div>
      )}

      {selectedFood && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-6">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            className="bg-white rounded-[2.5rem] p-8 max-w-md w-full relative shadow-2xl"
          >
            <button 
              onClick={() => setSelectedFood(null)}
              className="absolute top-6 right-6 p-2 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5 text-slate-400" />
            </button>
            <h3 className="text-2xl font-bold text-slate-900 mb-6 pr-8">{selectedFood.name}</h3>
            <div className="grid grid-cols-2 gap-3">
              {selectedFood.nutrition?.nutrients?.slice(0, 6).map((n: any) => (
                <div key={n.name} className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">{n.name}</p>
                  <p className="text-lg font-bold text-slate-900">{Math.round(n.amount)}<span className="text-xs ml-0.5">{n.unit}</span></p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
};


// --- Weekly Check-In View ---
const WeeklyCheckInView = ({ checkIns, onSave }: { checkIns: any[], onSave: (c: any) => void }) => {
  const [weight, setWeight] = useState('');
  const [energy, setEnergy] = useState(3);
  const [sleep, setSleep] = useState(7);
  const [workouts, setWorkouts] = useState(3);
  const [notes, setNotes] = useState('');

  const handleSubmit = () => {
    if (!weight) return;
    onSave({ 
      weight: parseFloat(weight), 
      energy, 
      sleep,
      workouts,
      notes, 
      date: new Date().toISOString() 
    });
    setWeight('');
    setEnergy(3);
    setSleep(7);
    setWorkouts(3);
    setNotes('');
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 pb-24"
    >
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
        <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <CheckCircle2 className="text-indigo-600" /> Weekly Check-In
        </h2>
        
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Current Weight</label>
              <input 
                type="number" 
                value={weight}
                onChange={e => setWeight(e.target.value)}
                className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                placeholder="lbs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Workouts Done</label>
              <input 
                type="number" 
                value={workouts}
                onChange={e => setWorkouts(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase mb-3 block tracking-wider">Energy Level (1-5)</label>
            <div className="flex justify-between gap-2">
              {[1, 2, 3, 4, 5].map(i => (
                <button
                  key={i}
                  onClick={() => setEnergy(i)}
                  className={`flex-1 py-3 rounded-xl font-bold transition-all ${energy === i ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                >
                  {i}
                </button>
              ))}
            </div>
          </div>

          <button 
            onClick={handleSubmit}
            className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all"
          >
            Save Check-In
          </button>
        </div>
      </div>

      {checkIns.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-2">History</h3>
          {checkIns.map((c, i) => (
            <div key={i} className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <span className="text-xs font-bold text-slate-400">{new Date(c.date).toLocaleDateString()}</span>
                <span className="text-sm font-bold text-indigo-600">{c.weight} lbs</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-50 p-3 rounded-xl text-center border border-slate-100">
                  <p className="text-[8px] text-slate-400 uppercase font-bold">Energy</p>
                  <p className="text-sm font-bold text-slate-700">{c.energy}/5</p>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl text-center border border-slate-100">
                  <p className="text-[8px] text-slate-400 uppercase font-bold">Sleep</p>
                  <p className="text-sm font-bold text-slate-700">{c.sleep}h</p>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl text-center border border-slate-100">
                  <p className="text-[8px] text-slate-400 uppercase font-bold">Gym</p>
                  <p className="text-sm font-bold text-slate-700">{c.workouts}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

// --- Exercise Search ---
const ExerciseSearch = ({ onAddExercise, plan }: { onAddExercise: (dayIdx: number, exercise: Exercise) => void, plan: WorkoutPlan | null }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [addingToDay, setAddingToDay] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    const fetchInitial = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/exercises');
        const data = await res.json();
        setResults(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchInitial();
  }, []);

  const handleSearch = async () => {
    if (!query) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/exercises?name=${query}`);
      const data = await res.json();
      setResults(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const addExercise = (ex: any, dayIdx: number) => {
    const newEx: Exercise = {
      name: ex.name,
      sets: 3,
      reps: "10-12",
      rest: 60,
      notes: ex.muscle
    };
    onAddExercise(dayIdx, newEx);
    setAddingToDay(null);
    setSuccessMessage(`Added ${ex.name} to ${plan?.days[dayIdx].dayName}`);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 pb-24 relative"
    >
      <AnimatePresence>
        {successMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 20, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
            className="fixed top-0 left-1/2 z-[100] bg-emerald-600 text-white px-6 py-3 rounded-full shadow-2xl font-bold text-sm flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {successMessage}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
        <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <Dumbbell className="text-indigo-600" /> Exercise Library
        </h2>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input 
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exercises..."
              className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            />
          </div>
          <button 
            onClick={handleSearch}
            className="px-6 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all active:scale-95"
          >
            {loading ? '...' : <Search className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {results.length > 0 ? (
        <div className="space-y-4">
          {results.map((ex, i) => (
            <div key={i} className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 relative">
              <div className="flex justify-between items-start mb-4">
                <div className="flex gap-4">
                  {ex.image && (
                    <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 flex-shrink-0">
                      <img 
                        src={ex.image} 
                        alt={ex.name} 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-lg text-slate-900 mb-1">{ex.name}</h3>
                    <div className="flex gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-md">
                        {ex.muscle}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md">
                        {ex.difficulty}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="bg-slate-50 p-2 rounded-xl">
                    <Dumbbell className="w-4 h-4 text-slate-400" />
                  </div>
                  {plan && (
                    <div className="relative">
                      <button 
                        onClick={() => setAddingToDay(addingToDay === i ? null : i)}
                        className={`p-3 rounded-2xl transition-all flex items-center gap-2 font-bold text-xs ${addingToDay === i ? 'bg-slate-900 text-white' : 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700'}`}
                      >
                        <Plus className="w-4 h-4" />
                        Add to Plan
                      </button>
                      
                      {addingToDay === i && (
                        <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-100 rounded-[2rem] shadow-2xl z-50 p-3 space-y-1 overflow-hidden">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest p-2 border-b border-slate-50 mb-1">Select Workout Day:</p>
                          {plan.days.map((day, dIdx) => (
                            <button
                              key={dIdx}
                              onClick={() => addExercise(ex, dIdx)}
                              className="w-full text-left px-4 py-3 hover:bg-indigo-50 rounded-2xl text-sm font-bold text-slate-700 transition-all flex justify-between items-center group"
                            >
                              <div className="flex flex-col">
                                <span>{day.dayName}</span>
                                <span className="text-[10px] text-slate-400 font-medium">{day.focus}</span>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              
              <div className="bg-slate-50 rounded-2xl p-4 mb-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Instructions</p>
                <p className="text-sm text-slate-600 leading-relaxed line-clamp-3 hover:line-clamp-none transition-all cursor-pointer">
                  {ex.instructions || "No instructions provided."}
                </p>
              </div>

              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                Equipment: <span className="text-slate-600">{ex.equipment}</span>
              </div>
            </div>
          ))}
        </div>
      ) : loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 animate-pulse">
              <div className="flex gap-4 mb-4">
                <div className="w-16 h-16 bg-slate-100 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                  <div className="h-3 bg-slate-100 rounded w-1/4" />
                </div>
              </div>
              <div className="h-20 bg-slate-50 rounded-2xl" />
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-[2rem] p-12 text-center border border-slate-100 shadow-sm">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Search className="w-8 h-8 text-slate-200" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-1">
            {query ? 'No exercises found' : 'Start Searching'}
          </h3>
          <p className="text-sm text-slate-400">
            {query ? 'Try searching for something else like "Bench Press" or "Squat".' : 'Search our library of hundreds of exercises to learn proper form.'}
          </p>
        </div>
      )}
    </motion.div>
  );
};

// --- Main Component ---

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'workout' | 'nutrition' | 'library' | 'progress' | 'checkin' | 'settings'>('dashboard');
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeWorkout, setActiveWorkout] = useState<WorkoutDay | null>(null);
  const [viewingDayIdx, setViewingDayIdx] = useState<number | null>(null);
  const [isPastingPlan, setIsPastingPlan] = useState(false);
  const [pastedPlanText, setPastedPlanText] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [currentSession, setCurrentSession] = useState<ExerciseLog[]>([]);
  const [timer, setTimer] = useState<number | null>(null);
  const [checkIns, setCheckIns] = useState<any[]>([]);

  // Load Data
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.profile) setProfile(data.profile);
        if (data.plan) setPlan(data.plan);
        if (data.logs) setLogs(data.logs);
        if (data.checkIns) setCheckIns(data.checkIns);
      } catch (e) {
        console.error("Failed to parse storage", e);
      }
    }
  }, []);

  // Save Data
  useEffect(() => {
    if (profile || plan || logs.length > 0 || checkIns.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile, plan, logs, checkIns }));
    }
  }, [profile, plan, logs, checkIns]);

  // Timer logic
  useEffect(() => {
    let interval: any;
    if (timer !== null && timer > 0) {
      interval = setInterval(() => setTimer(t => (t !== null ? t - 1 : null)), 1000);
    } else if (timer === 0) {
      setTimer(null);
      // Play sound or notify?
    }
    return () => clearInterval(interval);
  }, [timer]);

  const generatePlan = async () => {
    if (!profile) return;
    setIsGenerating(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Generate a personalized ${profile.frequency}-day workout plan for a ${profile.age} year old ${profile.gender} with a goal of ${profile.goal.replace('_', ' ')}. Experience level: ${profile.experience}. Available equipment: ${profile.equipment.join(', ')}.
        
        CRITICAL INSTRUCTIONS:
        1. 'dayName' MUST be very simple and short (e.g., "Chest & Tri", "Legs", "Back & Bi", "Shoulders"). 
        2. 'focus' should be a more detailed explanation of what the session targets (e.g., "Heavy compound movements for upper body push muscles").
        3. Keep exercise notes extremely brief (max 10 words).
        4. Match the intensity to the experience level.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayName: { type: Type.STRING },
                    focus: { type: Type.STRING },
                    exercises: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          sets: { type: Type.NUMBER },
                          reps: { type: Type.STRING },
                          rest: { type: Type.NUMBER },
                          notes: { type: Type.STRING }
                        },
                        required: ["name", "sets", "reps", "rest"]
                      }
                    }
                  },
                  required: ["dayName", "focus", "exercises"]
                }
              }
            },
            required: ["days"]
          }
        }
      });

      const result = JSON.parse(response.text);
      const newPlan: WorkoutPlan = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        days: result.days,
        nutrition: calculateMacros(profile)
      };
      setPlan(newPlan);
      setActiveTab('dashboard');
    } catch (error) {
      console.error("Generation failed", error);
      console.error("Failed to generate plan. Please check your API key.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePastePlan = async () => {
    if (!pastedPlanText.trim()) return;
    setIsGenerating(true);
    setIsPastingPlan(false);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: `You are an expert fitness AI. Convert the following messy workout description or list of exercises into a structured JSON WorkoutPlan.
        If the text is just a list of exercises, group them logically into days (e.g., Push/Pull/Legs or Upper/Lower) based on the exercises provided.
        If sets/reps/rest are missing, infer standard hypertrophy or strength values (e.g., 3 sets, 10 reps, 60s rest).
        
        Workout Description:
        ${pastedPlanText}
        
        Return ONLY the JSON.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayName: { type: Type.STRING },
                    focus: { type: Type.STRING },
                    exercises: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          sets: { type: Type.NUMBER },
                          reps: { type: Type.STRING },
                          rest: { type: Type.NUMBER },
                          notes: { type: Type.STRING }
                        },
                        required: ["name", "sets", "reps", "rest"]
                      }
                    }
                  },
                  required: ["dayName", "focus", "exercises"]
                }
              }
            },
            required: ["days"]
          }
        }
      });
      
      const parsedPlan = JSON.parse(response.text);
      const newPlan: WorkoutPlan = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        days: parsedPlan.days,
        nutrition: calculateMacros(profile!) // Use scientific calculation instead of AI hallucination
      };
      
      setPlan(newPlan);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile, plan: newPlan, logs, checkIns }));
      setPastedPlanText('');
    } catch (error) {
      console.error("Paste failed", error);
      // Fallback if parsing fails
    } finally {
      setIsGenerating(false);
    }
  };

  const startWorkout = (day: WorkoutDay) => {
    setActiveWorkout(day);
    setCurrentSession(day.exercises.map(ex => ({
      exerciseName: ex.name,
      sets: []
    })));
    setActiveTab('workout');
  };

  const logSet = (exerciseIndex: number, reps: number, weight: number) => {
    const newSession = [...currentSession];
    newSession[exerciseIndex].sets.push({ reps, weight });
    setCurrentSession(newSession);
    
    // Set rest timer if exercise specifies it
    if (activeWorkout) {
      setTimer(activeWorkout.exercises[exerciseIndex].rest);
    }
  };

  const finishWorkout = () => {
    if (!activeWorkout) return;
    
    const newLog: WorkoutLog = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      dayName: activeWorkout.dayName,
      exercises: currentSession,
      duration: 45 // Mock duration for now
    };

    setLogs([newLog, ...logs]);
    setActiveWorkout(null);
    setCurrentSession([]);
    setActiveTab('progress');
  };

  const applyAiAdjustments = (newCheckIn: any) => {
    if (!plan || !profile) return;

    let updatedPlan = { ...plan };
    let adjustmentsMade: string[] = [];

    // AI Logic based on goals and check-in data
    const prevCheckIn = checkIns[0];
    const weightChange = prevCheckIn ? newCheckIn.weight - prevCheckIn.weight : 0;

    // 1. Calories Adjustments
    if (profile.goal === 'fat_loss') {
      if (weightChange >= -0.1) { // Weight not dropping (or increasing)
        updatedPlan.nutrition.calories -= 150;
        adjustmentsMade.push("Reduced calories by 150 (Weight plateau)");
      }
    } else if (profile.goal === 'muscle_gain') {
      if (weightChange <= 0.1) { // Weight not increasing
        updatedPlan.nutrition.calories += 150;
        adjustmentsMade.push("Increased calories by 150 (Growth plateau)");
      }
    }

    // 2. Energy / Volume Adjustments
    if (newCheckIn.energy < 4) {
      // Reduce volume: reduce sets by 1 for all exercises (min 2)
      updatedPlan.days = updatedPlan.days.map(day => ({
        ...day,
        exercises: day.exercises.map(ex => ({
          ...ex,
          sets: Math.max(2, ex.sets - 1)
        }))
      }));
      adjustmentsMade.push("Reduced training volume (Low energy)");
    } else if (newCheckIn.energy > 8 && weightChange < 0.5) {
      // Progress good: slightly increase volume or maintain
      adjustmentsMade.push("Maintained volume (Optimal energy)");
    }

    // Recalculate macros based on new calorie target
    const { calories } = updatedPlan.nutrition;
    const protein = profile.weight * 1; // Keep protein high (1g/lb)
    const fats = (calories * 0.25) / 9;
    const carbs = (calories - (protein * 4 + fats * 9)) / 4;
    
    updatedPlan.nutrition = {
      calories: Math.round(calories),
      protein: Math.round(protein),
      carbs: Math.round(carbs),
      fats: Math.round(fats)
    };

    if (adjustmentsMade.length > 0) {
      setPlan(updatedPlan);
      console.log(`AI Adjustments Applied:\n- ${adjustmentsMade.join('\n- ')}`);
    }
  };

  const handleCheckIn = (newCheckIn: any) => {
    setCheckIns([newCheckIn, ...checkIns]);
    applyAiAdjustments(newCheckIn);
  };

  const handleAddExerciseToPlan = (dayIdx: number, exercise: Exercise) => {
    if (!plan) return;
    const newPlan = {
      ...plan,
      days: plan.days.map((day, idx) => 
        idx === dayIdx 
          ? { ...day, exercises: [...day.exercises, exercise] }
          : day
      )
    };
    setPlan(newPlan);
  };

  const handleRemoveExercise = (dayIdx: number, exIdx: number) => {
    if (!plan) return;
    const newPlan = {
      ...plan,
      days: plan.days.map((day, idx) => 
        idx === dayIdx 
          ? { ...day, exercises: day.exercises.filter((_, i) => i !== exIdx) }
          : day
      )
    };
    setPlan(newPlan);
  };

  // --- Render Helpers ---

  if (!profile) {
    return <ProfileSetup onComplete={setProfile} />;
  }

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-900 pb-24">
      <div className="app-container">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-md border-b border-slate-100 sticky top-0 z-30 px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2.5 rounded-2xl shadow-xl shadow-indigo-100">
              <Dumbbell className="text-white w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-slate-900 leading-none">LiftLogic</h1>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Personal AI Coach</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {timer !== null && (
              <div className="flex items-center gap-2 bg-orange-50 text-orange-600 px-4 py-2 rounded-full font-mono font-bold text-xs border border-orange-100 shadow-sm">
                <Timer className="w-3.5 h-3.5" />
                {Math.floor(timer / 60)}:{(timer % 60).toString().padStart(2, '0')}
              </div>
            )}
            <button 
              onClick={() => setActiveTab('settings')}
              className="p-2.5 hover:bg-slate-50 rounded-2xl transition-all text-slate-400 hover:text-indigo-600 border border-transparent hover:border-slate-100"
            >
              <SettingsIcon className="w-5 h-5" />
            </button>
          </div>
        </header>

        <main className="p-6">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* Nutrition Summary */}
              {plan && (
                <section className="grid grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm group hover:border-orange-200 transition-all">
                    <div className="flex items-center gap-2 text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-3">
                      <div className="p-1.5 bg-orange-50 rounded-lg">
                        <Flame className="w-3 h-3 text-orange-500" />
                      </div>
                      Calories
                    </div>
                    <div className="text-2xl font-black text-slate-900">{plan.nutrition.calories}</div>
                    <div className="w-full bg-slate-100 h-1 rounded-full mt-3 overflow-hidden">
                      <div className="bg-orange-500 h-full w-3/4 rounded-full" />
                    </div>
                  </div>
                  <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm group hover:border-red-200 transition-all">
                    <div className="flex items-center gap-2 text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-3">
                      <div className="p-1.5 bg-red-50 rounded-lg">
                        <Target className="w-3 h-3 text-red-500" />
                      </div>
                      Protein
                    </div>
                    <div className="text-2xl font-black text-slate-900">{plan.nutrition.protein}g</div>
                    <div className="w-full bg-slate-100 h-1 rounded-full mt-3 overflow-hidden">
                      <div className="bg-red-500 h-full w-2/3 rounded-full" />
                    </div>
                  </div>
                </section>
              )}

              {/* Workout Plan */}
              <section>
                <div className="flex justify-between items-center mb-6">

                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Your Program</h2>
                    <p className="text-xs text-slate-400 font-medium">Weekly training schedule</p>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setIsPastingPlan(true)}
                      className="p-2.5 bg-white border border-slate-100 text-slate-400 rounded-2xl hover:text-indigo-600 hover:border-indigo-100 transition-all shadow-sm"
                      title="Paste Plan"
                    >
                      <Clipboard className="w-4 h-4" />
                    </button>
                    {!plan && !isGenerating && (
                      <button 
                        onClick={generatePlan}
                        className="bg-indigo-600 text-white px-5 py-2.5 rounded-2xl font-bold text-sm shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all"
                      >
                        Generate
                      </button>
                    )}
                  </div>
                </div>

                {isGenerating ? (
                  <div className="bg-white border border-slate-100 rounded-[2.5rem] p-16 flex flex-col items-center justify-center text-center space-y-6 shadow-sm">
                    <div className="relative">
                      <div className="w-16 h-16 border-4 border-slate-100 rounded-full"></div>
                      <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin absolute top-0 left-0"></div>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-lg">Crafting your plan</p>
                      <p className="text-sm text-slate-400 mt-1">AI is analyzing your profile...</p>
                    </div>
                  </div>
                ) : plan ? (
                  <div className="grid gap-4">
                    {plan.days.map((day, idx) => (
                      <div 
                        key={idx} 
                        className="bg-white border border-slate-100 rounded-[2rem] p-5 flex justify-between items-center hover:border-indigo-200 transition-all shadow-sm group"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                            <Dumbbell className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-base font-bold text-slate-900 leading-tight">{day.dayName}</h3>
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setViewingDayIdx(idx);
                                }}
                                className="p-1 hover:bg-slate-100 rounded-full transition-colors"
                              >
                                <Info className="w-3.5 h-3.5 text-slate-300 hover:text-indigo-400" />
                              </button>
                            </div>
                            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-1">
                              {day.exercises.length} Exercises • {day.focus}
                            </p>
                          </div>
                        </div>
                        <button 
                          onClick={() => startWorkout(day)}
                          className="bg-slate-50 text-slate-400 p-4 rounded-2xl group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm group-hover:shadow-indigo-100"
                        >
                          <Play className="w-5 h-5 fill-current" />
                        </button>
                      </div>
                    ))}
                    <button 
                      onClick={generatePlan}
                      className="mt-4 text-slate-400 hover:text-indigo-600 text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-3 py-6 border-2 border-dashed border-slate-100 rounded-[2rem] hover:border-indigo-100 hover:bg-indigo-50/30 transition-all"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Regenerate Full Program
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-100 rounded-[2.5rem] p-16 text-center shadow-sm">
                    <div className="w-20 h-20 bg-slate-50 rounded-[2rem] flex items-center justify-center mx-auto mb-6">
                      <Target className="w-10 h-10 text-slate-200" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mb-2">No Plan Found</h3>
                    <p className="text-slate-400 mb-8 text-sm max-w-[200px] mx-auto">Generate a personalized plan or paste your own to start your journey.</p>
                    <div className="flex flex-col gap-3 max-w-[200px] mx-auto">
                      <button 
                        onClick={generatePlan}
                        className="bg-indigo-600 text-white w-full py-4 rounded-2xl font-bold text-sm shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all"
                      >
                        Generate AI Plan
                      </button>
                      <button 
                        onClick={() => setIsPastingPlan(true)}
                        className="bg-slate-50 text-slate-600 w-full py-4 rounded-2xl font-bold text-sm hover:bg-slate-100 transition-all border border-slate-100"
                      >
                        Paste My Own
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </motion.div>
          )}

          {activeTab === 'workout' && (
            <motion.div 
              key="workout"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              {activeWorkout ? (
                <div className="space-y-6 pb-24">
                  <div className="flex justify-between items-start">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900">{activeWorkout.dayName}</h2>
                      <p className="text-slate-500 text-sm">{activeWorkout.focus}</p>
                    </div>
                    <button 
                      onClick={() => {
                        if (confirm("End workout session?")) {
                          setActiveWorkout(null);
                          setCurrentSession([]);
                          setActiveTab('dashboard');
                        }
                      }}
                      className="p-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-4">
                    {activeWorkout.exercises.map((ex, exIdx) => (
                      <div key={exIdx} className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h3 className="font-bold text-lg text-slate-900">{ex.name}</h3>
                            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">{ex.sets} Sets × {ex.reps} Reps</p>
                          </div>
                          <div className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase">
                            {ex.rest}s Rest
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          {currentSession[exIdx].sets.map((set, setIdx) => (
                            <div key={setIdx} className="flex items-center gap-4 bg-slate-50 p-3 rounded-xl text-sm border border-slate-100">
                              <span className="font-bold text-slate-400 w-6">S{setIdx + 1}</span>
                              <span className="flex-1 font-medium text-slate-700">{set.weight} lbs × {set.reps} reps</span>
                              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                            </div>
                          ))}
                          
                          <SetLogger 
                            onLog={(reps, weight) => logSet(exIdx, reps, weight)} 
                            lastWeight={currentSession[exIdx].sets.length > 0 ? currentSession[exIdx].sets[currentSession[exIdx].sets.length - 1].weight : 0}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <button 
                    onClick={finishWorkout}
                    className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all sticky bottom-24"
                  >
                    Complete Session
                  </button>
                </div>
              ) : (
                <div className="text-center py-20 bg-white border border-dashed border-slate-200 rounded-3xl">
                  <Play className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                  <p className="text-slate-500 font-medium">No active session.</p>
                  <button onClick={() => setActiveTab('dashboard')} className="text-indigo-600 font-bold mt-2 hover:underline">Pick a workout</button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'nutrition' && (
            <NutritionView plan={plan} />
          )}

          {activeTab === 'library' && (
            <ExerciseSearch onAddExercise={handleAddExerciseToPlan} plan={plan} />
          )}

          {activeTab === 'checkin' && (
            <WeeklyCheckInView checkIns={checkIns} onSave={handleCheckIn} />
          )}

          {activeTab === 'progress' && (
            <motion.div 
              key="progress"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <h2 className="text-2xl font-bold">Progress Tracking</h2>
              
              {/* Charts */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                <h3 className="font-bold mb-6 flex items-center gap-2">
                  <LineChart className="w-5 h-5 text-indigo-600" /> Weekly Volume
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={processLogsForChart(logs)}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                      <YAxis hide />
                      <Tooltip 
                        cursor={{fill: '#f8fafc'}}
                        contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                      />
                      <Bar dataKey="volume" radius={[6, 6, 0, 0]}>
                        {processLogsForChart(logs).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={index === 6 ? '#4f46e5' : '#e2e8f0'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* History */}
              <div className="space-y-4">
                <h3 className="font-bold flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-indigo-600" /> Recent History
                </h3>
                {logs.length > 0 ? (
                  logs.map((log, idx) => (
                    <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-5 flex justify-between items-center">
                      <div>
                        <div className="text-xs text-slate-400 font-bold uppercase mb-1">
                          {new Date(log.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </div>
                        <h4 className="font-bold">{log.dayName}</h4>
                        <p className="text-slate-500 text-sm">{log.exercises.length} exercises completed</p>
                      </div>
                      <div className="text-right">
                        <div className="text-indigo-600 font-bold">{calculateVolume(log)} lbs</div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase">Total Volume</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="bg-slate-100 rounded-2xl p-12 text-center text-slate-400">
                    No workouts logged yet.
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div 
              key="settings"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6"
            >
              <h2 className="text-2xl font-bold">Settings</h2>

              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${process.env.GEMINI_API_KEY ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                  <div>
                    <p className="font-bold text-sm">Gemini AI Connection</p>
                    <p className="text-xs text-slate-500">{process.env.GEMINI_API_KEY ? 'Connected & Ready' : 'API Key Missing'}</p>
                  </div>
                </div>
                <Zap className={process.env.GEMINI_API_KEY ? 'text-yellow-500' : 'text-slate-300'} />
              </div>
              
              <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-2xl font-bold text-slate-900">Settings</h2>
                  <div className="flex items-center gap-2 bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
                    <div className={`w-1.5 h-1.5 rounded-full ${process.env.GEMINI_API_KEY ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                    {process.env.GEMINI_API_KEY ? 'AI Active' : 'AI Offline'}
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100">
                    <div className="flex justify-between items-center mb-4">
                      <div>
                        <p className="font-bold text-slate-900">{profile.name}</p>
                        <p className="text-xs text-slate-500">Profile Settings</p>
                      </div>
                      <button 
                        onClick={() => setIsEditingProfile(!isEditingProfile)}
                        className="text-indigo-600 font-bold text-sm hover:underline"
                      >
                        {isEditingProfile ? 'Cancel' : 'Edit'}
                      </button>
                    </div>
                    
                    {isEditingProfile ? (
                      <div className="space-y-4 pt-2">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Weight (lbs)</label>
                            <input 
                              type="number"
                              value={profile.weight}
                              onChange={(e) => setProfile({...profile, weight: parseFloat(e.target.value)})}
                              className="w-full p-4 bg-white rounded-2xl border-none focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Goal</label>
                            <select 
                              value={profile.goal}
                              onChange={(e) => setProfile({...profile, goal: e.target.value as any})}
                              className="w-full p-4 bg-white rounded-2xl border-none focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium appearance-none"
                            >
                              <option value="muscle_gain">Muscle Gain</option>
                              <option value="fat_loss">Fat Loss</option>
                              <option value="strength">Strength</option>
                              <option value="maintenance">Maintenance</option>
                            </select>
                          </div>
                        </div>
                        <button 
                          onClick={() => {
                            setIsEditingProfile(false);
                            localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile, plan, logs, checkIns }));
                          }}
                          className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all"
                        >
                          Save Changes
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3 pt-2">
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500">Current Goal</span>
                          <span className="font-bold text-indigo-600 capitalize">{profile.goal.replace('_', ' ')}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500">Weight</span>
                          <span className="font-bold text-slate-700">{profile.weight} lbs</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500">Activity</span>
                          <span className="font-bold text-slate-700 capitalize">{profile.activityLevel?.replace('_', ' ')}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      onClick={() => {
                        const data = JSON.stringify({ profile, plan, logs });
                        const blob = new Blob([data], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `liftlogic-backup-${new Date().toISOString().split('T')[0]}.json`;
                        a.click();
                      }}
                      className="flex flex-col items-center gap-3 p-6 bg-slate-50 border border-slate-100 rounded-3xl hover:border-indigo-200 transition-all group"
                    >
                      <div className="bg-white p-3 rounded-2xl shadow-sm group-hover:scale-110 transition-transform">
                        <Download className="w-6 h-6 text-indigo-600" />
                      </div>
                      <span className="font-bold text-xs text-slate-600">Export</span>
                    </button>
                    <button 
                      onClick={() => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.onchange = (e: any) => {
                          const file = e.target.files[0];
                          const reader = new FileReader();
                          reader.onload = (re) => {
                            try {
                              const data = JSON.parse(re.target?.result as string);
                              if (data.profile) setProfile(data.profile);
                              if (data.plan) setPlan(data.plan);
                              if (data.logs) setLogs(data.logs);
                            } catch (err) {
                              console.error("Import failed", err);
                            }
                          };
                          reader.readAsText(file);
                        };
                        input.click();
                      }}
                      className="flex flex-col items-center gap-3 p-6 bg-slate-50 border border-slate-100 rounded-3xl hover:border-indigo-200 transition-all group"
                    >
                      <div className="bg-white p-3 rounded-2xl shadow-sm group-hover:scale-110 transition-transform">
                        <Upload className="w-6 h-6 text-indigo-600" />
                      </div>
                      <span className="font-bold text-xs text-slate-600">Import</span>
                    </button>
                  </div>

                  <button 
                    onClick={() => {
                      localStorage.removeItem(STORAGE_KEY);
                      setProfile(null);
                      setPlan(null);
                      setLogs([]);
                      setActiveTab('dashboard');
                    }}
                    className="w-full flex items-center justify-center gap-2 p-4 text-red-600 font-bold bg-red-50 rounded-2xl hover:bg-red-100 transition-all border border-red-100"
                  >
                    <Trash2 className="w-5 h-5" /> Reset App Data
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => {
                    const data = JSON.stringify({ profile, plan, logs });
                    const blob = new Blob([data], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `liftlogic-backup-${new Date().toISOString().split('T')[0]}.json`;
                    a.click();
                  }}
                  className="flex flex-col items-center gap-2 p-6 bg-white border border-slate-200 rounded-3xl hover:border-indigo-200 transition-all"
                >
                  <Download className="w-6 h-6 text-indigo-600" />
                  <span className="font-bold text-sm">Export Data</span>
                </button>
                <button 
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.onchange = (e: any) => {
                      const file = e.target.files[0];
                      const reader = new FileReader();
                      reader.onload = (re) => {
                        try {
                          const data = JSON.parse(re.target?.result as string);
                          if (data.profile) setProfile(data.profile);
                          if (data.plan) setPlan(data.plan);
                          if (data.logs) setLogs(data.logs);
                          console.log("Data imported successfully!");
                        } catch (err) {
                          console.error("Invalid backup file.");
                        }
                      };
                      reader.readAsText(file);
                    };
                    input.click();
                  }}
                  className="flex flex-col items-center gap-2 p-6 bg-white border border-slate-200 rounded-3xl hover:border-indigo-200 transition-all"
                >
                  <Upload className="w-6 h-6 text-indigo-600" />
                  <span className="font-bold text-sm">Import Data</span>
                </button>
              </div>

              <button 
                onClick={() => {
                  if (confirm("Are you sure you want to reset everything? This cannot be undone.")) {
                    localStorage.removeItem(STORAGE_KEY);
                    setProfile(null);
                    setPlan(null);
                    setLogs([]);
                    setActiveTab('dashboard');
                  }
                }}
                className="w-full flex items-center justify-center gap-2 p-4 text-red-600 font-bold bg-red-50 rounded-2xl hover:bg-red-100 transition-all"
              >
                <Trash2 className="w-5 h-5" /> Reset All Data
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {viewingDayIdx !== null && plan && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-white rounded-[2.5rem] p-8 max-w-md w-full relative shadow-2xl"
              >
                <button 
                  onClick={() => setViewingDayIdx(null)}
                  className="absolute top-6 right-6 p-2 hover:bg-slate-100 rounded-full transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
                <h3 className="text-2xl font-bold text-slate-900 mb-1">{plan.days[viewingDayIdx].dayName}</h3>
                <p className="text-slate-500 text-sm mb-8">{plan.days[viewingDayIdx].focus}</p>
                
                <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Exercises in this session</h4>
                  {plan.days[viewingDayIdx].exercises.map((ex, i) => (
                    <div key={i} className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl border border-slate-100 group">
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{ex.name}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{ex.sets} sets • {ex.reps} reps</p>
                      </div>
                      <button 
                        onClick={() => handleRemoveExercise(viewingDayIdx, i)}
                        className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {plan.days[viewingDayIdx].exercises.length === 0 && (
                    <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <p className="text-xs text-slate-400">No exercises added yet.</p>
                    </div>
                  )}
                </div>
                
                <div className="grid grid-cols-2 gap-3 mt-8">
                  <button 
                    onClick={() => {
                      setActiveTab('library');
                      setViewingDayIdx(null);
                    }}
                    className="py-4 bg-slate-100 text-slate-600 font-bold rounded-2xl hover:bg-slate-200 transition-all text-sm"
                  >
                    Add More
                  </button>
                  <button 
                    onClick={() => {
                      startWorkout(plan.days[viewingDayIdx]);
                      setViewingDayIdx(null);
                    }}
                    disabled={plan.days[viewingDayIdx].exercises.length === 0}
                    className="py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all text-sm disabled:opacity-50"
                  >
                    Start Now
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isPastingPlan && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-white rounded-3xl p-8 max-w-lg w-full relative"
              >
                <button 
                  onClick={() => setIsPastingPlan(false)}
                  className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
                <h3 className="text-2xl font-bold text-slate-900 mb-2">Paste Your Plan</h3>
                <div className="bg-indigo-50/50 p-4 rounded-2xl mb-6 flex items-start gap-3 border border-indigo-100/50">
                  <Info className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-indigo-900 leading-relaxed font-medium">
                    Paste any workout text you have (from notes, a website, or a friend). Our AI will automatically organize it into days, exercises, sets, and reps.
                  </p>
                </div>
                
                <textarea 
                  value={pastedPlanText}
                  onChange={(e) => setPastedPlanText(e.target.value)}
                  placeholder="e.g.&#10;Monday: Push&#10;- Bench Press 3x10&#10;- Overhead Press 3x12&#10;&#10;Tuesday: Pull&#10;- Pullups 3x8..."
                  className="w-full h-48 p-5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:bg-white mb-6 resize-none outline-none text-sm text-slate-700 placeholder:text-slate-400 custom-scrollbar"
                />
                
                <button 
                  onClick={handlePastePlan}
                  disabled={!pastedPlanText.trim()}
                  className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all disabled:opacity-50"
                >
                  Import Plan
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>

        {/* Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-slate-100 px-4 py-3 z-40 max-w-lg mx-auto pb-safe">
          <div className="flex justify-between items-center">
            <NavButton 
              active={activeTab === 'dashboard'} 
              onClick={() => setActiveTab('dashboard')}
              icon={<LayoutDashboard className="w-5 h-5" />}
              label="Home"
            />
            <NavButton 
              active={activeTab === 'workout'} 
              onClick={() => setActiveTab('workout')}
              icon={<Dumbbell className="w-5 h-5" />}
              label="Train"
            />
            <NavButton 
              active={activeTab === 'library'} 
              onClick={() => setActiveTab('library')}
              icon={<Search className="w-5 h-5" />}
              label="Library"
            />
            <NavButton 
              active={activeTab === 'nutrition'} 
              onClick={() => setActiveTab('nutrition')}
              icon={<Apple className="w-5 h-5" />}
              label="Eat"
            />
            <NavButton 
              active={activeTab === 'settings'} 
              onClick={() => setActiveTab('settings')}
              icon={<SettingsIcon className="w-5 h-5" />}
              label="More"
            />
          </div>
        </nav>
      </div>
    </div>
  );
}

// --- Sub-components ---

function ProfileSetup({ onComplete }: { onComplete: (p: UserProfile) => void }) {
  const [step, setStep] = useState(1);
  const [data, setData] = useState<UserProfile>(INITIAL_PROFILE);

  const next = () => setStep(s => s + 1);
  const back = () => setStep(s => s - 1);

  return (
    <div className="min-h-screen bg-indigo-600 text-white flex items-center justify-center p-6 font-sans">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white text-slate-900 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-2 bg-slate-100">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${(step / 3) * 100}%` }}
            className="h-full bg-indigo-600"
          />
        </div>

        <div className="flex justify-between items-center mb-8 mt-4">
          <div className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
            Onboarding
          </div>
          <span className="text-xs font-bold text-slate-400">Step {step} of 3</span>
        </div>

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold mb-2 tracking-tight">Welcome!</h2>
              <p className="text-slate-500 leading-relaxed">Let's build your custom fitness profile.</p>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Your Name</label>
                <input 
                  type="text" 
                  value={data.name}
                  onChange={e => setData({...data, name: e.target.value})}
                  className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                  placeholder="e.g. Alex"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Age</label>
                  <input 
                    type="number" 
                    value={data.age || ''}
                    onChange={e => setData({...data, age: parseInt(e.target.value)})}
                    className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Gender</label>
                  <select 
                    value={data.gender}
                    onChange={e => setData({...data, gender: e.target.value as any})}
                    className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium appearance-none"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            </div>
            <button 
              onClick={next}
              disabled={!data.name}
              className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold mb-2 tracking-tight">Physicals</h2>
              <p className="text-slate-500 leading-relaxed">Used for nutrition calculations.</p>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Weight (lbs)</label>
                  <input 
                    type="number" 
                    value={data.weight || ''}
                    onChange={e => setData({...data, weight: parseFloat(e.target.value)})}
                    className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Height (in)</label>
                  <input 
                    type="number" 
                    value={data.height || ''}
                    onChange={e => setData({...data, height: parseFloat(e.target.value)})}
                    className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Experience</label>
                <div className="grid grid-cols-3 gap-2">
                  {['beginner', 'intermediate', 'advanced'].map(lvl => (
                    <button
                      key={lvl}
                      onClick={() => setData({...data, experience: lvl as any})}
                      className={`py-3 rounded-xl text-[10px] font-bold uppercase tracking-wider border-2 transition-all ${data.experience === lvl ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Activity Level</label>
                <select 
                  value={data.activityLevel}
                  onChange={e => setData({...data, activityLevel: e.target.value as any})}
                  className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium appearance-none"
                >
                  <option value="sedentary">Sedentary (Office job)</option>
                  <option value="lightly_active">Lightly Active (1-2 days)</option>
                  <option value="moderately_active">Moderately Active (3-5 days)</option>
                  <option value="very_active">Very Active (6-7 days)</option>
                  <option value="extra_active">Extra Active (Physical job)</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={back} className="flex-1 py-4 bg-slate-100 text-slate-600 font-bold rounded-2xl hover:bg-slate-200 transition-all">Back</button>
              <button onClick={next} className="flex-[2] py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all">Continue</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold mb-2 tracking-tight">Your Goal</h2>
              <p className="text-slate-500 leading-relaxed">What are we aiming for?</p>
            </div>
            <div className="space-y-4">
              <div className="grid gap-2">
                {[
                  { id: 'muscle_gain', label: 'Muscle Gain', icon: <PlusCircle className="w-4 h-4" /> },
                  { id: 'fat_loss', label: 'Fat Loss', icon: <Flame className="w-4 h-4" /> },
                  { id: 'strength', label: 'Pure Strength', icon: <Dumbbell className="w-4 h-4" /> },
                  { id: 'maintenance', label: 'Maintenance', icon: <Target className="w-4 h-4" /> }
                ].map(goal => (
                  <button
                    key={goal.id}
                    onClick={() => setData({...data, goal: goal.id as any})}
                    className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left ${data.goal === goal.id ? 'bg-indigo-50 border-indigo-600 text-indigo-600' : 'bg-white border-slate-100 text-slate-600 hover:border-slate-200'}`}
                  >
                    <div className={`p-2 rounded-lg ${data.goal === goal.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'}`}>{goal.icon}</div>
                    <span className="font-bold text-sm">{goal.label}</span>
                  </button>
                ))}
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 block tracking-wider">Training Frequency</label>
                <div className="flex items-center gap-4">
                  <input 
                    type="range" min="1" max="7" step="1"
                    value={data.frequency}
                    onChange={e => setData({...data, frequency: parseInt(e.target.value)})}
                    className="flex-1 accent-indigo-600"
                  />
                  <span className="font-bold text-xl w-8 text-center text-indigo-600">{data.frequency}</span>
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={back} className="flex-1 py-4 bg-slate-100 text-slate-600 font-bold rounded-2xl hover:bg-slate-200 transition-all">Back</button>
              <button onClick={() => onComplete(data)} className="flex-[2] py-4 bg-indigo-600 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all">Finish</button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function SetLogger({ onLog, lastWeight }: { onLog: (r: number, w: number) => void, lastWeight: number }) {
  const [reps, setReps] = useState(10);
  const [weight, setWeight] = useState(lastWeight || 20);

  return (
    <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-100">
      <div className="flex-1 flex items-center bg-slate-100 rounded-xl px-3 py-2">
        <button onClick={() => setWeight(w => Math.max(0, w - 5))} className="p-1"><MinusCircle className="w-4 h-4 text-slate-400" /></button>
        <div className="flex-1 text-center">
          <div className="text-[10px] font-bold text-slate-400 uppercase">Weight</div>
          <div className="font-bold">{weight} lbs</div>
        </div>
        <button onClick={() => setWeight(w => w + 5)} className="p-1"><PlusCircle className="w-4 h-4 text-slate-400" /></button>
      </div>
      <div className="flex-1 flex items-center bg-slate-100 rounded-xl px-3 py-2">
        <button onClick={() => setReps(r => Math.max(1, r - 1))} className="p-1"><MinusCircle className="w-4 h-4 text-slate-400" /></button>
        <div className="flex-1 text-center">
          <div className="text-[10px] font-bold text-slate-400 uppercase">Reps</div>
          <div className="font-bold">{reps}</div>
        </div>
        <button onClick={() => setReps(r => r + 1)} className="p-1"><PlusCircle className="w-4 h-4 text-slate-400" /></button>
      </div>
      <button 
        onClick={() => onLog(reps, weight)}
        className="bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-100"
      >
        <Plus className="w-5 h-5" />
      </button>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: any, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center gap-1 transition-all ${active ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
    >
      <div className={`p-1 rounded-lg transition-all ${active ? 'bg-indigo-50' : ''}`}>
        {icon}
      </div>
      <span className="text-[10px] font-bold uppercase tracking-tighter">{label}</span>
    </button>
  );
}

// --- Data Processing ---

function calculateVolume(log: WorkoutLog) {
  return log.exercises.reduce((total, ex) => {
    return total + ex.sets.reduce((setTotal, set) => setTotal + (set.reps * set.weight), 0);
  }, 0);
}

function processLogsForChart(logs: WorkoutLog[]) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const last7Days = Array.from({length: 7}, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return {
      name: days[d.getDay()],
      date: d.toISOString().split('T')[0],
      volume: 0
    };
  });

  logs.forEach(log => {
    const logDate = log.date.split('T')[0];
    const day = last7Days.find(d => d.date === logDate);
    if (day) {
      day.volume += calculateVolume(log);
    }
  });

  return last7Days;
}
