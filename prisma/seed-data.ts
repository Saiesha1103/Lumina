/** System vision categories and curated journal prompts, seeded into every environment. */

const COMMON_QUESTIONS = [
  "What do you want to change about this area of your life?",
  "What does your ideal situation look like?",
  "What exactly do you want to accomplish?",
  "Why is this important to you?",
  "How would achieving this make you feel?",
  "What is currently stopping you?",
  "How will you measure success?",
];

export const VISION_CATEGORIES = [
  {
    slug: "health-fitness",
    name: "Health & Fitness",
    description: "Body, energy, rest and a calm mind.",
    icon: "heart-pulse",
    accent: "#9D4E57",
    focusAreas: [
      "Physical fitness", "Weight management", "Strength and stamina", "Gym and exercise goals",
      "Nutrition and dietary habits", "Skin and hair care", "Sleep schedule",
      "Mental wellness and stress management", "Overall health improvements",
    ],
  },
  {
    slug: "career-finance",
    name: "Career, Skills & Finances",
    description: "Work, study, money and independence.",
    icon: "briefcase",
    accent: "#70343E",
    focusAreas: [
      "Career advancement", "Internships and jobs", "Academic performance", "Professional development",
      "Financial independence", "Savings and investments", "Income goals",
      "Certifications and courses", "Entrepreneurship",
    ],
  },
  {
    slug: "relationships",
    name: "Relationships",
    description: "Partners, family and the way you connect.",
    icon: "users",
    accent: "#C78E88",
    focusAreas: [
      "Romantic relationships", "Family relationships", "Communication", "Emotional maturity",
      "Building healthier connections", "Spending quality time with loved ones",
    ],
  },
  {
    slug: "personal-growth",
    name: "Personal Growth",
    description: "Confidence, discipline and becoming yourself.",
    icon: "sprout",
    accent: "#9D4E57",
    focusAreas: [
      "Confidence", "Discipline", "Self-esteem", "Personality development", "Reading books",
      "Emotional intelligence", "Self-care", "Becoming more independent",
    ],
  },
  {
    slug: "skills-creativity",
    name: "Skills & Creativity",
    description: "Make, play, perform and learn.",
    icon: "palette",
    accent: "#70343E",
    focusAreas: [
      "Learning musical instruments", "Dancing", "Art and painting", "Content creation",
      "Photography", "Writing", "Public speaking", "Learning languages", "Any other skill",
    ],
  },
  {
    slug: "friendships-social",
    name: "Friendships & Social Life",
    description: "Your people, your communities, your world.",
    icon: "messages",
    accent: "#C78E88",
    focusAreas: [
      "Making new friends", "Building meaningful friendships", "Networking", "Social confidence",
      "Meeting new people", "Exploring communities", "Attending events",
    ],
  },
  {
    slug: "miscellaneous",
    name: "Miscellaneous",
    description: "Everything else you want from this year.",
    icon: "sparkles",
    accent: "#38252B",
    focusAreas: ["Travel", "Home", "Adventures", "Experiences", "Anything else"],
  },
].map((c, i) => ({ ...c, sortOrder: i, questions: COMMON_QUESTIONS }));

export const JOURNAL_PROMPTS: { theme: string; text: string }[] = [
  // Self-discovery
  { theme: "Self-discovery", text: "What would make my life genuinely fulfilling?" },
  { theme: "Self-discovery", text: "What does my ideal ordinary day look like?" },
  { theme: "Self-discovery", text: "Which values do I refuse to compromise on, and why?" },
  { theme: "Self-discovery", text: "When do I feel most like myself?" },
  { theme: "Self-discovery", text: "What did I love doing as a child that I've stopped doing?" },
  // Personal growth
  { theme: "Personal growth", text: "What am I currently tolerating that I should change?" },
  { theme: "Personal growth", text: "Which habits are holding me back?" },
  { theme: "Personal growth", text: "What is one uncomfortable thing I could do this week to grow?" },
  { theme: "Personal growth", text: "What lesson keeps showing up in my life?" },
  // Confidence & self-esteem
  { theme: "Confidence and self-esteem", text: "What are five things I genuinely love about myself?" },
  { theme: "Confidence and self-esteem", text: "What would I do if I were not afraid of failure?" },
  { theme: "Confidence and self-esteem", text: "Which compliment have I received that I secretly agree with?" },
  { theme: "Confidence and self-esteem", text: "What is a challenge I've already overcome that I underestimate?" },
  // Gratitude
  { theme: "Gratitude", text: "What am I grateful for today?" },
  { theme: "Gratitude", text: "Who made my life easier recently, and how can I thank them?" },
  { theme: "Gratitude", text: "What small, ordinary thing brought me joy this week?" },
  { theme: "Gratitude", text: "Which part of my body or health am I thankful for today?" },
  // Relationships
  { theme: "Relationships", text: "How do I want the people closest to me to feel after spending time with me?" },
  { theme: "Relationships", text: "Which relationship deserves more of my attention right now?" },
  { theme: "Relationships", text: "What boundary would make my relationships healthier?" },
  { theme: "Relationships", text: "What conversation have I been avoiding, and what would I say?" },
  // Friendships
  { theme: "Friendships", text: "Which friend do I miss, and what's stopping me from reaching out?" },
  { theme: "Friendships", text: "What kind of friend am I, and what kind do I want to be?" },
  { theme: "Friendships", text: "Where could I meet people who share my interests?" },
  { theme: "Friendships", text: "Which friendship has shaped me the most, and how?" },
  // Career & ambition
  { theme: "Career and ambition", text: "What does success mean to me?" },
  { theme: "Career and ambition", text: "What work makes me lose track of time?" },
  { theme: "Career and ambition", text: "Which skill, if I mastered it this year, would change the most?" },
  { theme: "Career and ambition", text: "What would I attempt professionally if money weren't a concern?" },
  // Dreams & aspirations
  { theme: "Dreams and aspirations", text: "If this year went perfectly, what would I be celebrating on December 31st?" },
  { theme: "Dreams and aspirations", text: "Which dream have I quietly given up on, and does it still matter?" },
  { theme: "Dreams and aspirations", text: "What would I like to experience at least once in my life?" },
  { theme: "Dreams and aspirations", text: "What does a brave version of this year look like?" },
  // Emotional reflection
  { theme: "Emotional reflection", text: "What emotion have I felt most this week, and what was it telling me?" },
  { theme: "Emotional reflection", text: "What is weighing on my mind right now?" },
  { theme: "Emotional reflection", text: "How do I usually respond to stress, and is it serving me?" },
  { theme: "Emotional reflection", text: "What do I need more of right now — rest, connection, challenge or quiet?" },
  // Life experiences
  { theme: "Life experiences", text: "Which moment from the past year would I relive, and why?" },
  { theme: "Life experiences", text: "What did a recent mistake teach me?" },
  { theme: "Life experiences", text: "Which place has changed the way I see the world?" },
  { theme: "Life experiences", text: "What story from my life do I want to remember forever?" },
  // Happiness & fulfilment
  { theme: "Happiness and fulfilment", text: "What does a genuinely good day feel like in my body?" },
  { theme: "Happiness and fulfilment", text: "Which activities drain me, and which restore me?" },
  { theme: "Happiness and fulfilment", text: "What would I do with a completely free weekend?" },
  { theme: "Happiness and fulfilment", text: "When was the last time I felt truly at peace?" },
  // Future self
  { theme: "Future self", text: "What kind of person do I want to become?" },
  { theme: "Future self", text: "What would my future self thank me for doing today?" },
  { theme: "Future self", text: "Write a letter from yourself one year from now." },
  { theme: "Future self", text: "Which habit, kept for five years, would transform my life?" },
  { theme: "Future self", text: "What advice would my 80-year-old self give me today?" },
];
