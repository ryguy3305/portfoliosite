// My ten most valuable Pokémon cards from childhood (sets up to about 2017) and from recently (2022 on),
// by PriceCharting's ungraded prices on December 20, 2026.
// Pictures are official scans from pokemontcg.io and Limitless TCG. Kyogre, Groudon and Rayquaza are Japanese cards shown in their
// English printings, which share the art; stamps and holo patterns, like the Toys R Us stamp and Master Ball pattern, aren't shown.
export const piles = ["childhood", "recently"] as const;

export const cards = [
  { pile: "childhood", id: "kyogre-ex", name: "Team Aqua’s Kyogre EX", set: "Japanese Double Crisis #6", value: 321.4, width: 637 },
  { pile: "childhood", id: "groudon-ex", name: "Team Magma’s Groudon EX", set: "Japanese Double Crisis #15, 1st Edition", value: 260.93, width: 637 },
  { pile: "childhood", id: "m-gengar-ex", name: "M Gengar EX", set: "Phantom Forces #121", value: 208.13 },
  { pile: "childhood", id: "kyogre-groudon-legend", name: "Kyogre & Groudon LEGEND", set: "Undaunted #88", value: 152.5 },
  { pile: "childhood", id: "mew", name: "Mew", set: "XY Promo #XY110", value: 140.97 },
  { pile: "childhood", id: "pikachu", name: "Pikachu", set: "Generations #26, Toys R Us stamp", value: 122.56 },
  { pile: "childhood", id: "rayquaza-ex", name: "Rayquaza EX", set: "Japanese Best of XY #104", value: 114.44 },
  { pile: "childhood", id: "m-mewtwo-ex", name: "M Mewtwo EX", set: "BREAKthrough #159", value: 98.26 },
  { pile: "childhood", id: "ditto", name: "Ditto", set: "XY Promo #XY40", value: 95 },
  { pile: "childhood", id: "magikarp-generations", name: "Magikarp", set: "Generations #22, Toys R Us stamp", value: 84.92 },
  { pile: "recently", id: "zekrom-ex", name: "Zekrom ex", set: "Black Bolt #166", value: 186.59, width: 645 },
  { pile: "recently", id: "samurott", name: "Samurott", set: "White Flare #107", value: 39.99, width: 645 },
  { pile: "recently", id: "earthen-vessel", name: "Earthen Vessel", set: "Shrouded Fable #96", value: 14.99 },
  { pile: "recently", id: "tornadus", name: "Tornadus", set: "Scarlet & Violet Promo #210, Pokémon Center stamp", value: 12.5, width: 460, height: 640 },
  { pile: "recently", id: "fezandipiti", name: "Fezandipiti", set: "Shrouded Fable #73", value: 9.99 },
  { pile: "recently", id: "sigilyph", name: "Sigilyph", set: "White Flare #38, Master Ball", value: 8, width: 645 },
  { pile: "recently", id: "totodile", name: "Totodile", set: "Mega Evolution Promo #48", value: 7.79, width: 460, height: 640 },
  { pile: "recently", id: "cyndaquil", name: "Cyndaquil", set: "Mega Evolution Promo #47, First Partner", value: 6.78, width: 460, height: 640 },
  { pile: "recently", id: "chikorita", name: "Chikorita", set: "Mega Evolution Promo #46", value: 5.47, width: 460, height: 640 },
  { pile: "recently", id: "sylveon-ex", name: "Sylveon ex", set: "Japanese Start Deck 100 Battle Collection #299, Mirror Holo", value: 4.99, width: 460, height: 640 },
].map(card => ({ ...card, src: `/cards/${card.id}.webp`, width: card.width ?? 646, height: card.height ?? 900 }));

// A card on top of its pile, and the few under it, in order.
export const stackFrom = (id: string, depth = 4) => {
  const card = cards.find(c => c.id === id)!, pile = cards.filter(c => c.pile === card.pile), i = pile.indexOf(card);
  return Array.from({ length: depth }, (_, k) => pile[(i + k) % pile.length]);
};
