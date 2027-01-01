const list = (text: string): string[] => text.split(',').map((word) => word.trim()).filter(Boolean)

/** Safe for Kids mode. */
export const KID_WORDS = list(`
  cat, dog, cow, pig, horse, sheep, goat, duck, hen, owl, parrot, penguin, peacock, frog, fish,
  shark, whale, dolphin, octopus, crab, turtle, snail, bee, butterfly, spider, ant, snake,
  lion, tiger, bear, panda, monkey, elephant, giraffe, zebra, camel, kangaroo, crocodile, rabbit,
  mouse, bat, wolf, dinosaur, dragon, unicorn,
  apple, banana, orange, grapes, pineapple, watermelon, strawberry, cherry, lemon,
  carrot, potato, onion, tomato, corn, pumpkin, mushroom, bread, cheese, egg,
  pizza, burger, sandwich, noodles, soup, cake, cookie, doughnut, ice cream,
  popcorn, honey, milk, juice,
  house, castle, tent, igloo, lighthouse, windmill, bridge, tower, school, hospital, library,
  pyramid, fence, door, window, stairs, ladder,
  chair, table, bed, lamp, clock, mirror, television, telephone, computer, keyboard, camera,
  radio, fan, fridge, oven, teapot, cup, plate, spoon, fork, bottle, bucket, broom, brush,
  comb, towel, toothbrush, umbrella, key, lock, candle, torch, scissors, pencil, pen, book,
  notebook, backpack, envelope, stamp, map, globe, magnet,
  hat, cap, crown, shirt, dress, shoe, boot, sock, glove, scarf, glasses, watch, ring, necklace,
  belt, button,
  car, bus, truck, train, bicycle, scooter, aeroplane, helicopter, rocket, boat,
  ship, submarine, tractor, ambulance, fire engine, balloon, parachute, skateboard,
  sun, moon, star, cloud, rain, rainbow, snow, snowman, lightning, tornado, mountain, volcano,
  river, waterfall, island, beach, desert, forest, tree, flower, leaf, cactus, grass, fire,
  wave,
  ball, football, cricket bat, tennis, kite, drum, guitar, piano, violin, flute, trumpet, bell,
  whistle, puzzle, robot, doll, teddy bear, swing, slide, roller coaster,
  eye, ear, nose, mouth, tooth, hand, foot, heart,
  king, queen, pirate, clown, wizard, astronaut, doctor, chef, farmer, firefighter,
  ghost, mermaid, alien,
  hammer, saw, nail, screw, shovel, rope, anchor, wheel, flag, trophy, medal, gift,
  treasure, telescope, battery, light bulb, sofa, kettle, compass
`)

/** Left out in Kids mode: grown-up, scary or harder to draw. */
export const OTHER_WORDS = list(`
  beer, wine, cocktail, casino, dice, playing cards, sword, dagger, cannon, bomb, skeleton, skull,
  grave, coffin, vampire, zombie, witch, scorpion, dynamite, handcuffs, prison, thief, detective,
  wedding, honeymoon, passport, salary, bank, election, traffic jam, deadline, meeting, recycling,
  gravity, electricity, earthquake, eclipse, shadow, echo, nightmare, snoring, sneeze, hiccups,
  sunburn
`)
