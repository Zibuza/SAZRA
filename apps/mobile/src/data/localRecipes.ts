import type { Recipe } from "../../../../packages/core/src/recipes/schema";

const all: Recipe[] = [
  require("../../../../data/recipes/ajapsandali.json"),
  require("../../../../data/recipes/beef-kharcho.json"),
  require("../../../../data/recipes/buckwheat-with-mushrooms.json"),
  require("../../../../data/recipes/chakhokhbili.json"),
  require("../../../../data/recipes/chicken-roasted-potatoes.json"),
  require("../../../../data/recipes/chicken-vegetable-stir-fry.json"),
  require("../../../../data/recipes/chickpea-curry.json"),
  require("../../../../data/recipes/chikhirtma.json"),
  require("../../../../data/recipes/chili-con-carne.json"),
  require("../../../../data/recipes/egg-and-sulguni-scramble.json"),
  require("../../../../data/recipes/egg-fried-rice.json"),
  require("../../../../data/recipes/eggplant-with-walnuts.json"),
  require("../../../../data/recipes/imeretian-khachapuri.json"),
  require("../../../../data/recipes/lentil-soup.json"),
  require("../../../../data/recipes/lobio.json"),
  require("../../../../data/recipes/matsoni-with-fruit-and-oats.json"),
  require("../../../../data/recipes/mchadi.json"),
  require("../../../../data/recipes/minestrone.json"),
  require("../../../../data/recipes/mushroom-chashushuli.json"),
  require("../../../../data/recipes/oatmeal-with-apples.json"),
  require("../../../../data/recipes/ojakhuri.json"),
  require("../../../../data/recipes/pancakes.json"),
  require("../../../../data/recipes/pasta-tomato-tuna.json"),
  require("../../../../data/recipes/pasta-with-lentils.json"),
  require("../../../../data/recipes/potato-and-egg-skillet.json"),
  require("../../../../data/recipes/shakshuka.json"),
  require("../../../../data/recipes/spaghetti-bolognese.json"),
  require("../../../../data/recipes/spinach-pkhali.json"),
  require("../../../../data/recipes/tomato-and-cucumber-salad.json"),
  require("../../../../data/recipes/tomato-and-white-bean-soup.json"),
];

export const localRecipes: Recipe[] = all.filter(
  (r) => r.status === "PUBLISHED",
);
