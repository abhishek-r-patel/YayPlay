// Accepted answers for each category and starting letter used by Word Rush and Category Crunch.
// These are not exhaustive: anything missing goes to the host to accept or reject.
const LISTS: Record<string, string> = {
  'Animals|C': 'camel,cat,caterpillar,cheetah,chicken,chimpanzee,chinchilla,chipmunk,cow,coyote,crab,crane,cricket,crocodile,crow,cobra,cockroach,cougar,cub,calf,canary,cardinal,caribou,carp,centipede,chameleon,clam,clownfish,cockatoo,cod,condor,coral,cuckoo,cuttlefish,colt,collie,corgi,civet,catfish,cassowary,chough',
  'Fruits|M': 'mango,melon,mandarin,mulberry,mangosteen,marionberry,muskmelon,mirabelle,medlar,miracle fruit,monk fruit,mamey,morello cherry,muscat grape,musk melon,mountain apple,maracuja',
  'Countries|S': 'spain,sweden,switzerland,singapore,south africa,south korea,south sudan,sudan,somalia,senegal,serbia,slovakia,slovenia,sri lanka,suriname,syria,saudi arabia,samoa,san marino,saint lucia,saint kitts and nevis,saint vincent and the grenadines,sao tome and principe,seychelles,sierra leone,solomon islands',
  'Sports|B': 'badminton,baseball,basketball,bowling,boxing,billiards,biathlon,bobsleigh,bobsled,bouldering,bmx,bodybuilding,bandy,bocce,bowls,breakdancing,bungee jumping,beach volleyball,bullfighting,backpacking,base jumping,boules,bridge',
  'Foods|P': 'pasta,pizza,pancake,paneer,paratha,pakora,pie,popcorn,porridge,potato,pretzel,pudding,pumpkin,peanut,pea,pear,peach,pineapple,papaya,plum,pomegranate,pepper,pickle,pita,poha,puri,pulao,pilaf,pesto,pepperoni,pork,prawn,pastry,paella,pho,pad thai,pierogi,pistachio,parsnip,pecan',
  'Colors|B': 'blue,black,brown,beige,burgundy,bronze,blush,brick,buff,burnt orange,burnt sienna,baby blue,baby pink,bottle green,brass,burlywood,byzantium,bisque',
  'Things in a kitchen|S': 'spoon,sink,stove,saucepan,spatula,strainer,sieve,sponge,scissors,salt,sugar,spice,skillet,scale,steamer,soap,shelf,saucer,skewer,stool,scourer,scrubber,sauce,spinach,spice rack,soup ladle,slow cooker,sandwich maker,stockpot',
  'Jobs|D': 'doctor,dentist,driver,designer,dancer,detective,director,diver,dietitian,dermatologist,developer,docker,dealer,decorator,delivery driver,deckhand,dispatcher,dog walker,doorman,draughtsman,dj,diplomat,data scientist,dean,deputy,drummer',
  'Movies or shows|T': 'titanic,toy story,tangled,tarzan,the lion king,the office,the crown,the simpsons,the matrix,the batman,the avengers,the godfather,the incredibles,the jungle book,the flash,the mandalorian,thor,top gun,transformers,tenet,ted lasso,taxi,teen titans,thomas and friends,twilight,true detective,tom and jerry,tintin,terminator,taarak mehta ka ooltah chashmah,three idiots,tumbbad,the boys,the witcher,the queens gambit',
  'Cities|L': 'london,lisbon,los angeles,lahore,lagos,lima,lyon,liverpool,leeds,leicester,lucknow,ludhiana,las vegas,la paz,ljubljana,luanda,lusaka,leipzig,lille,limerick,lhasa,louisville,luxor,luxembourg,lviv,leon,lille,lucerne,livingstone,lancaster,lincoln,lexington,long beach',
  'Musical instruments|G': 'guitar,gong,glockenspiel,gamelan,gittern,ghatam,guqin,guzheng,gayageum,gemshorn,grand piano,gudok,guiro,gopichand,geomungo',
  'Weather words|R': 'rain,rainbow,raindrop,rainfall,rainstorm,rime,rainy,roar,ridge,rumble,radar,relative humidity,rainforest,red sky',
  'Vehicles|T': 'truck,train,tractor,taxi,tram,trolley,tricycle,tank,tanker,trailer,tandem,tuk tuk,tempo,tugboat,trimaran,toboggan,tow truck,trolleybus,transporter,tipper,toto,triplane',
  'Clothing|S': 'shirt,shorts,socks,skirt,sweater,sweatshirt,suit,scarf,sari,saree,sandals,shoes,slippers,sneakers,shawl,sherwani,salwar,stockings,swimsuit,sunhat,sash,singlet,smock,sarong,snood,sweatpants,sleeveless top,sports bra',
  'Animals|E': 'elephant,eagle,eel,elk,emu,echidna,egret,earthworm,earwig,eland,ermine,elephant seal,emperor penguin,egyptian mau,english setter',
  'Hobbies|P': 'painting,photography,pottery,puzzles,pilates,poetry,programming,pickleball,parkour,paragliding,piano,puppetry,philately,pyrography,papercraft,paintball,pet care,picnicking,planting,printing,pool,poker,pressed flowers,podcasting',
  'Animals|A': 'ant,anteater,antelope,ape,armadillo,alligator,alpaca,albatross,axolotl,aardvark,addax,aardwolf,anaconda,angelfish,anglerfish,arctic fox,arctic wolf,asp,ass,auk,african elephant,albacore,anchovy,adder,akita,ayeaye,avocet',
  'Fruits|B': 'banana,blueberry,blackberry,blackcurrant,boysenberry,bilberry,breadfruit,bael,bergamot,barberry,blood orange,bramble,buddhas hand,ber',
  'Colors|G': 'green,gold,golden,grey,gray,garnet,ginger,goldenrod,grape,gunmetal,gainsboro,ghost white,grass green,gamboge,glaucous,ginger brown',
  'Sports|S': 'soccer,swimming,squash,surfing,skiing,skating,snooker,softball,sailing,shooting,sumo,snowboarding,skateboarding,sprinting,steeplechase,sepak takraw,sculling,skydiving,sport climbing,synchronized swimming,shot put,speed skating,sledding,skeleton,sambo,shinty',
  'Foods|C': 'cake,cheese,chips,chocolate,curry,chapati,chicken,carrot,cabbage,cauliflower,cucumber,corn,cereal,cookie,cracker,croissant,cupcake,custard,coconut,cherry,cashew,chickpea,chutney,candy,caramel,crepe,couscous,calzone,casserole,chow mein,cottage cheese,chilli,clam chowder,churros,crab',
  'Countries|I': 'india,indonesia,iran,iraq,ireland,iceland,israel,italy,ivory coast',
  'Cities|M': 'mumbai,madrid,melbourne,manchester,milan,moscow,munich,montreal,mexico city,manila,miami,madurai,mysore,mysuru,mangalore,marrakesh,medina,mecca,memphis,minneapolis,monaco,montevideo,muscat,maputo,male,managua,marseille,mombasa,meerut,malaga',
  'Jobs|T': 'teacher,tailor,technician,therapist,translator,trainer,taxi driver,tutor,teller,tiler,toolmaker,trader,treasurer,tattoo artist,taxidermist,teaching assistant,telephonist,test pilot,theatre director,town planner,travel agent,tree surgeon,truck driver',
  'Vehicles|B': 'bus,bike,bicycle,boat,barge,bulldozer,buggy,blimp,balloon,battleship,biplane,bullet train,bullock cart,backhoe,brougham,bathyscaphe',
  'Musical instruments|P': 'piano,piccolo,pan pipes,panpipes,percussion,pipe organ,pipa,pungi,pakhawaj,psaltery,pennywhistle,pedal steel guitar,pan flute,pianola',
  'Weather words|S': 'sun,sunny,sunshine,snow,snowy,snowflake,snowstorm,storm,stormy,sleet,shower,smog,squall,sandstorm,sultry,scorcher,sirocco,supercell,summer,spring,season,sky,solstice,slush,sunburn,sunrise,sunset',
  'Clothing|J': 'jacket,jeans,jumper,jersey,jumpsuit,jodhpurs,joggers,jeggings,jerkin,jilbab,jockstrap,jubbah',
  'Kitchen items|P': 'pan,pot,plate,peeler,pressure cooker,pitcher,pestle,pizza cutter,pan lid,pot holder,pepper mill,pepper grinder,pie dish,parchment paper,paper towel,potato masher,pastry brush,platter,percolator,pasta maker,plastic wrap,processor,pantry,presser',
  'Body parts|E': 'ear,eye,elbow,eyebrow,eyelash,eyelid,earlobe,esophagus,eardrum,enamel,epidermis,eyeball,endocrine gland,epiglottis',
  'Hobbies|D': 'drawing,dancing,dance,diving,drumming,debating,dominoes,darts,decoupage,diy,digital art,dog training,doodling,driving,dungeons and dragons',
  'Vegetables|C': 'carrot,cabbage,cauliflower,cucumber,celery,corn,courgette,chilli,capsicum,cress,chard,chives,collard greens,cassava,celeriac,chicory,choy sum,chayote,cluster beans,coriander,colocasia',
  'Desserts|I': 'ice cream,ice lolly,icing,imarti,indian pudding,italian ice,irish cream cake,ile flottante',
  'Drinks|L': 'lemonade,lassi,latte,lime juice,lemon tea,lager,limeade,liqueur,lychee juice,lemon water,limca,lungo,long black,liquor',
  'Animals|D': 'dog,deer,dolphin,donkey,duck,dove,dragonfly,dingo,dodo,dromedary,dugong,dachshund,dalmatian,damselfly,dhole,doberman,dormouse,duckling,dung beetle',
  'Fruits|P': 'papaya,peach,pear,pineapple,plum,pomegranate,passion fruit,persimmon,pomelo,prune,plantain,pawpaw,pitaya,prickly pear,pluot,peanut,physalis,pumpkin',
  'School subjects|M': 'math,maths,mathematics,music,media studies,marathi,malayalam,mandarin,mechanics,moral science,metalwork,marketing,management,modern history',
  'Tools|H': 'hammer,hacksaw,handsaw,hatchet,hoe,hex key,hand drill,heat gun,hole punch,hook,hand plane,hedge trimmer,hose,hydraulic jack',
  'Flowers|R': 'rose,rhododendron,ranunculus,rafflesia,rosemary,rudbeckia,red hot poker,rain lily,rockrose',
  'Toys|B': 'ball,balloon,blocks,building blocks,bicycle,bat,boat,bear,barbie,bubbles,bow and arrow,beanbag,beyblade,bouncy ball,board game,bucket,boomerang,bricks,buzz lightyear',
  'Books or stories|H': 'harry potter,heidi,hamlet,hansel and gretel,holes,hatchet,huckleberry finn,hidden figures,hard times,heart of darkness,horton hears a who,humpty dumpty,hercules,how to train your dragon,half blood prince,hobbit',
  'Movies or shows|S': 'shrek,sholay,superman,spiderman,spider man,star wars,star trek,stranger things,suits,sherlock,seinfeld,soul,sing,scooby doo,south park,succession,squid game,speed,skyfall,split,se7en,shark tank,sacred games,scam 1992,shaun the sheep',
  'Famous brands|A': 'apple,adidas,amazon,audi,airbnb,asus,acer,armani,asics,amul,airtel,adobe,aldi,american express,alibaba,amd,aston martin,allen solly,asian paints,airbus',
  'Space words|M': 'moon,mars,meteor,meteorite,meteoroid,mercury,milky way,module,mission,magnetar,matter,mass,messier object,moonlight,moonwalk,mission control,magnetosphere,main sequence',
  'Ocean creatures|S': 'shark,seal,sea lion,sea horse,seahorse,starfish,stingray,squid,sponge,shrimp,sardine,salmon,swordfish,sea turtle,sea urchin,sea cucumber,sea anemone,sea otter,sea snake,scallop,sailfish,sawfish,sunfish,snapper,sole,sperm whale',
  'Board games|C': 'chess,checkers,carrom,cluedo,clue,catan,candy land,chinese checkers,connect four,codenames,carcassonne,cranium,cribbage,chutes and ladders',
  'Vacation spots|P': 'paris,prague,phuket,pattaya,pisa,porto,patagonia,peru,philippines,portugal,poland,palawan,palm springs,pondicherry,puducherry,pushkar,pahalgam,petra,positano,provence,puerto rico,punta cana,park city,pokhara,panama',
  'Cartoon characters|S': 'spongebob,scooby doo,shrek,simba,snoopy,sonic,sylvester,stewie,stitch,squidward,sandy,shinchan,shin chan,superman,spiderman,snow white,shaggy,scrooge mcduck,sheldon j plankton,shaun the sheep,smurfette,sailor moon,sasuke',
}

const compact = (word: string): string => word.toLowerCase().replace(/[^a-z0-9]/g, '')

const WORDS = new Map(Object.entries(LISTS).map(([key, list]) => [key, new Set(list.split(',').map(compact))]))

/** The list entry this answer matches, allowing for plurals, or null when it is not listed. */
export function listedWord(category: string, letter: string, answer: string): string | null {
  const words = WORDS.get(`${category}|${letter}`)
  const word = compact(answer)
  if (!words) return null
  const forms = [word, word.replace(/s$/, ''), word.replace(/es$/, ''), word.replace(/ies$/, 'y')]
  return forms.find((form) => words.has(form)) ?? null
}

/** Two answers with the same key count as the same word. */
export function answerKey(category: string, letter: string, answer: string): string {
  return listedWord(category, letter, answer) ?? compact(answer)
}
