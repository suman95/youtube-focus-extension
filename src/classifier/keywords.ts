/**
 * English keyword rules (PRD §8.1, §8.5). Strong terms only: each term should,
 * on its own, be good evidence for the category. Generic words ("game",
 * "play", "music", "news") are deliberately excluded so that, for example,
 * "Game theory explained" or "Playing with matrices" don't misfire.
 *
 * Terms are matched case-insensitively on word boundaries. Multi-word terms
 * match with flexible whitespace. `#tag` terms match hashtags.
 */
import type { CategoryId } from '../shared/types';

export const KEYWORDS: Record<CategoryId, readonly string[]> = {
  education: [
    'lecture', 'lectures', 'full course', 'crash course', 'course', 'tutorial', 'tutorials', 'lesson', 'lessons',
    'explained', 'explainer', 'for beginners', 'beginner\'s guide', 'step by step', 'how to solve', 'study with me',
    'exam prep', 'exam revision', 'revision', 'syllabus', 'homework', 'worked example', 'worked examples',
    'practice problems', 'calculus', 'algebra', 'linear algebra', 'geometry', 'trigonometry', 'statistics',
    'probability', 'differential equations', 'eigenvalues', 'eigenvectors', 'derivatives', 'integrals', 'theorem',
    'proof', 'grammar', 'vocabulary', 'learn english', 'ielts', 'toefl', 'sat prep', 'gcse', 'a level', 'jee', 'neet',
    'upsc', 'mcat', 'lsat', 'gmat', 'gre', 'khan academy', 'mit opencourseware', 'chapter', 'class 10', 'class 12',
    'university', 'professor', 'semester', 'masterclass',
  ],
  science_tech: [
    'physics', 'quantum', 'chemistry', 'biology', 'neuroscience', 'astronomy', 'astrophysics', 'cosmology',
    'black hole', 'black holes', 'relativity', 'thermodynamics', 'molecule', 'molecules', 'dna', 'genetics',
    'evolution', 'experiment', 'scientists', 'science', 'engineering', 'electronics', 'circuit', 'semiconductor',
    'robotics', 'nasa', 'spacex', 'rocket', 'telescope', 'climate science', 'geology', 'artificial intelligence',
    'machine learning', 'deep learning', 'neural network', 'neural networks', 'llm', 'gpu', 'cpu', 'smartphone review',
    'tech review', 'unboxing', 'benchmark',
  ],
  programming: [
    'programming', 'coding', 'developer', 'software engineering', 'software engineer', 'javascript',
    'typescript', 'python', 'java', 'c\\+\\+', 'c#', 'golang', 'rust lang', 'rustlang', 'kotlin', 'swift ui', 'swiftui',
    'reactjs', 'react.js', 'react hooks', 'react native', 'node.js', 'nodejs', 'next.js', 'vue.js', 'angular', 'django', 'flask', 'spring boot', 'sql',
    'postgres', 'mongodb', 'docker', 'kubernetes', 'devops', 'aws', 'azure', 'gcp', 'api', 'rest api', 'graphql',
    'algorithms', 'algorithm', 'data structures', 'leetcode', 'system design', 'git', 'github', 'linux', 'bash',
    'compiler', 'web development', 'web dev', 'frontend', 'backend', 'full stack', 'fullstack', 'css', 'html',
    'unit testing', 'debugging', 'vs code', 'vscode', 'neovim', 'regex', 'game dev', 'gamedev', 'unity tutorial',
    'unreal engine tutorial', 'godot',
    'developers',
  ],
  business: [
    'business', 'startup', 'startups', 'entrepreneur', 'entrepreneurship', 'marketing', 'sales', 'leadership',
    'management', 'productivity', 'career', 'careers', 'interview tips', 'job interview', 'resume', 'cv', 'linkedin',
    'personal finance', 'investing', 'investment', 'stock market', 'stocks', 'economics', 'economy', 'finance',
    'accounting', 'negotiation', 'mba', 'venture capital', 'product management', 'case study',
    'public speaking',
  ],
  documentary: [
    'documentary', 'documentaries', 'history of', 'history', 'historical', 'ancient', 'medieval', 'world war',
    'ww1', 'ww2', 'wwii', 'empire', 'civilization', 'civilisation', 'archaeology', 'biography', 'the rise and fall',
    'rise and fall', 'untold story', 'true story', 'investigation', 'cold war', 'revolution',
  ],
  news: [
    'breaking news', 'news', 'headlines', 'live updates', 'election', 'elections', 'president', 'prime minister',
    'parliament', 'congress', 'senate', 'politics', 'political', 'geopolitics', 'war in', 'ceasefire', 'press conference',
    'cnn', 'bbc news', 'fox news', 'msnbc', 'al jazeera', 'reuters', 'nbc news', 'abc news', 'cbs news', 'sky news',
    ],
  health: [
    'workout', 'workouts', 'fitness', 'exercise', 'gym', 'yoga', 'pilates', 'hiit', 'cardio', 'weight loss',
    'lose weight', 'fat loss', 'muscle', 'strength training', 'bodybuilding', 'nutrition', 'diet', 'keto',
    'intermittent fasting', 'healthy', 'health', 'mental health', 'anxiety', 'depression', 'sleep', 'meditation',
    'physiotherapy', 'stretching', 'doctor explains', 'medical', 'medicine', 'symptoms',
    'diets', 'gym workout',
  ],
  lifestyle: [
    'vlog', 'vlogs', 'day in my life', 'a day in the life', 'day in the life', 'morning routine', 'night routine',
    'get ready with me', 'grwm', 'haul', 'what i eat in a day', 'room tour', 'house tour', 'apartment tour',
    'travel vlog', 'fashion', 'outfit', 'outfits', 'makeup', 'skincare', 'beauty', 'recipe', 'recipes',
    'cooking', 'mukbang', 'asmr', 'shopping', 'minimalism', 'home decor', 'storytime', 'q&a', 'family vlog',
    // food & travel (signed-in feeds, 2026-11-30)
    'food', 'foods', 'street food', 'food tour', 'food review', 'foodie', 'restaurant', 'restaurants', 'chef',
    'sushi', 'taste test', 'i tried', 'tried every', 'diaries', 'travel', 'travelling', 'traveling', 'road trip',
    'studio tour',
    // vehicles (no dedicated category in §5.4; Lifestyle is the closest fit)
    'motorcycle', 'motorbike', 'motovlog', 'bike review', 'car review', 'test ride', 'test drive', 'first ride',
    'supercar', 'supercars', 'royal enfield',
  ],
  music: [
    'official music video', 'music video', 'official video', 'official audio', 'lyric video', 'lyrics',
    'official lyric video', 'live performance', 'acoustic', 'cover song', 'song cover', 'remix', 'playlist',
    'lofi', 'lo-fi', 'lo fi', 'beats to study', 'beats to relax', 'study music', 'relaxing music', 'piano music',
    'chill beats', 'album', 'full album', 'ft\\.', 'feat\\.', 'concert', 'mv', 'karaoke', 'instrumental', 'dj set',
    'mixtape', 'hip hop', 'rap', 'edm', 'k-pop', 'kpop',
  ],
  gaming: [
    'gameplay', 'let\'s play', 'lets play', 'playthrough', 'walkthrough', 'speedrun', 'speedrunning', 'minecraft',
    'fortnite', 'roblox', 'gta', 'gta 5', 'gta v', 'gta 6', 'call of duty', 'warzone', 'valorant', 'league of legends',
    'apex legends', 'pubg', 'free fire', 'genshin', 'elden ring', 'zelda', 'pokemon', 'pokémon', 'mario', 'among us',
    'overwatch', 'counter-strike', 'cs2', 'csgo', 'dota', 'twitch', 'streamer', 'gamer', 'gaming', 'esports',
    'boss fight', 'no commentary', 'ps5', 'xbox', 'nintendo switch', 'steam deck', 'fnaf',
    'chess', 'street fighter', 'tekken',
  ],
  comedy_reactions: [
    'prank', 'pranks', 'pranked', 'reaction', 'reacts', 'reacting', 'react to', 'reacting to', 'funny', 'funniest',
    'try not to laugh', 'comedy', 'stand-up', 'standup', 'stand up comedy', 'skit', 'sketch', 'memes', 'meme',
    'fails', 'fail compilation', 'roast', 'lol', 'hilarious', '24 hours', 'last to leave',
    'tier list', 'ranking the', 'cringe',
    'stand-up comedy', 'roast battle',
  ],
  movies_tv: [
    'trailer', 'official trailer', 'teaser', 'movie', 'movies', 'film', 'films', 'cinema', 'full episode', 'tv series', 'season finale', 'tv show', 'netflix', 'hbo', 'disney\\+', 'marvel', 'star wars', 'anime',
    'movie review', 'film review', 'recap', 'ending explained', 'behind the scenes', 'sitcom',
    'box office',
    'fight scene', 'full fight scene', 'movie clip', 'movie clips', 'deleted scenes', 'extended cut', 'cut scenes',
    'tv serial', 'tv serials', 'web series', 'bollywood', 'hollywood',
  ],
  celebrity: [
    'celebrity', 'celebrities', 'gossip', 'exposed', 'red carpet', 'interview with', 'talk show',
    'kardashian', 'scandal', 'beef', 'breakup', 'dating', 'paparazzi', 'met gala', 'oscars', 'grammys',
  ],
  sports: [
    'highlights', 'match highlights', 'goal', 'goals', 'football', 'soccer', 'premier league', 'champions league',
    'la liga', 'fifa', 'nba', 'nfl', 'mlb', 'nhl', 'ufc', 'mma', 'boxing', 'wwe', 'cricket', 'ipl', 'tennis',
    'wimbledon', 'golf', 'formula 1', 'f1', 'nascar', 'olympics', 'world cup', 'basketball', 'baseball', 'hockey',
    'rugby', 'transfer news', 'post match',
  ],
  kids: [
    'nursery rhymes', 'nursery rhyme', 'for kids', 'kids songs', 'kids song', 'children\'s songs', 'toddler',
    'toddlers', 'preschool', 'baby shark', 'cocomelon', 'peppa pig', 'paw patrol', 'cartoon', 'cartoons',
    'kids cartoon', 'abc song', 'learn colors', 'toy review', 'toys', 'surprise eggs', 'bedtime stories',
  ],
};

/**
 * Channel-name patterns that are strong on their own (High tier).
 * Applied to the channel display name only.
 */
export const CHANNEL_PATTERNS: readonly { re: RegExp; category: CategoryId }[] = [
  { re: / - topic$/i, category: 'music' },
  { re: /vevo$/i, category: 'music' },
  { re: /\b(records|recordings|music group)\b/i, category: 'music' },
  { re: /\bgaming\b/i, category: 'gaming' },
  { re: /\bgames\b$/i, category: 'gaming' },
  { re: /\b(news|tv news|news network)\b/i, category: 'news' },
  { re: /\b(university|college|academy|institute of technology)\b/i, category: 'education' },
  { re: /\bopencourseware\b/i, category: 'education' },
  { re: /\b(fc|f\.c\.)$/i, category: 'sports' },
  { re: /\bsports?\b/i, category: 'sports' },
  { re: /\b(nursery rhymes|kids tv)\b/i, category: 'kids' },
  // Personalised (signed-in) feeds surface many long-tail channels the seed
  // map can't cover; their display names are often self-describing.
  { re: /\bvlogs?\b/i, category: 'lifestyle' },
  { re: /\b(kitchen|recipes?|cooking|foods?|foodie|chef)\b/i, category: 'lifestyle' },
  { re: /\b(travels?|traveller|traveler|nomads?)\b/i, category: 'lifestyle' },
  { re: /\b(moto ?vlogs?|motovlogger|motors|motoring|autos|cars|bikes|bikers?|motorcycles?)\b/i, category: 'lifestyle' },
  { re: /\b(tv serials?|serials|movie ?clips|trailers?)\b/i, category: 'movies_tv' },
  { re: /\bcomedy\b/i, category: 'comedy_reactions' },
  { re: /(\bchess\b|chess(base|\.com|network))/i, category: 'gaming' },
];
