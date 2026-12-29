export type TriviaPack = 'general' | 'pop-tech' | 'science-geo'

export type TriviaQuestion = {
  id: string
  pack: TriviaPack
  kidSafe: boolean
  prompt: string
  options: [string, string, string, string]
  correctIndex: 0 | 1 | 2 | 3
}

export const QUIZ_QUESTIONS: ReadonlyArray<TriviaQuestion> = [
  // Pack 1: General (12)
  { id: 'g1', pack: 'general', kidSafe: true, prompt: 'How many days are in a leap year?', options: ['364', '365', '366', '367'], correctIndex: 2 },
  { id: 'g2', pack: 'general', kidSafe: true, prompt: 'Which fruit is known for keeping the doctor away?', options: ['Pear', 'Apple', 'Mango', 'Peach'], correctIndex: 1 },
  { id: 'g3', pack: 'general', kidSafe: true, prompt: 'How many sides does a hexagon have?', options: ['5', '6', '7', '8'], correctIndex: 1 },
  { id: 'g4', pack: 'general', kidSafe: true, prompt: 'What color do you get by mixing blue and yellow?', options: ['Purple', 'Orange', 'Green', 'Brown'], correctIndex: 2 },
  { id: 'g5', pack: 'general', kidSafe: true, prompt: 'Which animal is called the king of the jungle?', options: ['Tiger', 'Elephant', 'Lion', 'Cheetah'], correctIndex: 2 },
  { id: 'g6', pack: 'general', kidSafe: true, prompt: 'How many players are on a soccer team on the field?', options: ['9', '10', '11', '12'], correctIndex: 2 },
  { id: 'g7', pack: 'general', kidSafe: true, prompt: 'Which month has the fewest days?', options: ['April', 'February', 'June', 'November'], correctIndex: 1 },
  { id: 'g8', pack: 'general', kidSafe: true, prompt: 'How many strings does a standard guitar have?', options: ['4', '5', '6', '8'], correctIndex: 2 },
  { id: 'g9', pack: 'general', kidSafe: false, prompt: 'Which country gifted the Statue of Liberty to the USA?', options: ['UK', 'France', 'Italy', 'Spain'], correctIndex: 1 },
  { id: 'g10', pack: 'general', kidSafe: true, prompt: 'What is the tallest land animal?', options: ['Elephant', 'Giraffe', 'Camel', 'Horse'], correctIndex: 1 },
  { id: 'g11', pack: 'general', kidSafe: false, prompt: 'Which board game uses property deeds like Boardwalk?', options: ['Clue', 'Risk', 'Monopoly', 'Scrabble'], correctIndex: 2 },
  { id: 'g12', pack: 'general', kidSafe: true, prompt: 'How many minutes are in two hours?', options: ['90', '100', '120', '140'], correctIndex: 2 },
  // Pack 2: Pop Culture & Tech (12)
  { id: 'p1', pack: 'pop-tech', kidSafe: true, prompt: 'What does CPU stand for?', options: ['Central Processing Unit', 'Computer Power Utility', 'Core Program Unit', 'Central Print Unit'], correctIndex: 0 },
  { id: 'p2', pack: 'pop-tech', kidSafe: true, prompt: 'Which plumber wears red and jumps on mushrooms?', options: ['Luigi', 'Mario', 'Sonic', 'Link'], correctIndex: 1 },
  { id: 'p3', pack: 'pop-tech', kidSafe: true, prompt: 'Which company makes the iPhone?', options: ['Samsung', 'Google', 'Apple', 'Sony'], correctIndex: 2 },
  { id: 'p4', pack: 'pop-tech', kidSafe: true, prompt: 'What color is Pikachu?', options: ['Blue', 'Red', 'Yellow', 'Green'], correctIndex: 2 },
  { id: 'p5', pack: 'pop-tech', kidSafe: true, prompt: 'How many bits are in a byte?', options: ['4', '8', '16', '32'], correctIndex: 1 },
  { id: 'p6', pack: 'pop-tech', kidSafe: false, prompt: 'Which film won Best Picture for its Seoul basement plot?', options: ['Parasite', 'Minari', 'Nomadland', 'Dune'], correctIndex: 0 },
  { id: 'p7', pack: 'pop-tech', kidSafe: true, prompt: 'Which sandbox game is made of blocks and Creepers?', options: ['Roblox', 'Minecraft', 'Fortnite', 'Terraria'], correctIndex: 1 },
  { id: 'p8', pack: 'pop-tech', kidSafe: true, prompt: 'What does HTML stand for?', options: ['HyperText Markup Language', 'HighTech Media Link', 'Home Tool Mode List', 'Hyperlink Transfer Mode'], correctIndex: 0 },
  { id: 'p9', pack: 'pop-tech', kidSafe: false, prompt: 'Which streaming service began by mailing DVDs?', options: ['Hulu', 'Disney+', 'Netflix', 'Prime'], correctIndex: 2 },
  { id: 'p10', pack: 'pop-tech', kidSafe: true, prompt: 'Which superhero uses a vibranium shield?', options: ['Thor', 'Iron Man', 'Captain America', 'Hulk'], correctIndex: 2 },
  { id: 'p11', pack: 'pop-tech', kidSafe: false, prompt: 'In Star Wars, what is Han Solo’s ship called?', options: ['X-Wing', 'Millennium Falcon', 'Razor Crest', 'Enterprise'], correctIndex: 1 },
  { id: 'p12', pack: 'pop-tech', kidSafe: true, prompt: 'What shortcut copies selected text on most laptops?', options: ['Ctrl+V', 'Ctrl+X', 'Ctrl+C', 'Ctrl+Z'], correctIndex: 2 },
  // Pack 3: Science & Geography (12)
  { id: 's1', pack: 'science-geo', kidSafe: true, prompt: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Mercury'], correctIndex: 1 },
  { id: 's2', pack: 'science-geo', kidSafe: true, prompt: 'What gas do plants absorb from the air?', options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Helium'], correctIndex: 2 },
  { id: 's3', pack: 'science-geo', kidSafe: true, prompt: 'What is the largest ocean on Earth?', options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], correctIndex: 3 },
  { id: 's4', pack: 'science-geo', kidSafe: true, prompt: 'What is the capital of Japan?', options: ['Osaka', 'Kyoto', 'Tokyo', 'Seoul'], correctIndex: 2 },
  { id: 's5', pack: 'science-geo', kidSafe: true, prompt: 'At what temperature does water freeze (Celsius)?', options: ['-10°C', '0°C', '32°C', '100°C'], correctIndex: 1 },
  { id: 's6', pack: 'science-geo', kidSafe: true, prompt: 'Which continent is the Sahara Desert on?', options: ['Asia', 'Africa', 'Australia', 'South America'], correctIndex: 1 },
  { id: 's7', pack: 'science-geo', kidSafe: true, prompt: 'How many legs does a spider have?', options: ['6', '8', '10', '12'], correctIndex: 1 },
  { id: 's8', pack: 'science-geo', kidSafe: false, prompt: 'What chemical symbol stands for Gold?', options: ['Gd', 'Go', 'Ag', 'Au'], correctIndex: 3 },
  { id: 's9', pack: 'science-geo', kidSafe: true, prompt: 'Which country is famous for the Taj Mahal?', options: ['Egypt', 'India', 'Turkey', 'Iran'], correctIndex: 1 },
  { id: 's10', pack: 'science-geo', kidSafe: true, prompt: 'Which organ pumps blood through your body?', options: ['Lung', 'Brain', 'Heart', 'Liver'], correctIndex: 2 },
  { id: 's11', pack: 'science-geo', kidSafe: false, prompt: 'Which mountain range separates Europe and Asia?', options: ['Alps', 'Andes', 'Ural', 'Rockies'], correctIndex: 2 },
  { id: 's12', pack: 'science-geo', kidSafe: true, prompt: 'What is the closest star to Earth?', options: ['Sirius', 'The Sun', 'Polaris', 'Alpha Centauri'], correctIndex: 1 },
]
