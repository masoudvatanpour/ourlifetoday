import { brisketImage, cheesecakeImage, koobidehImage } from "./cookbookImages.js";
// Generic cookbook chapters. Personal notes live in Supabase (cookbook_notes,
// owner-RLS) and are never stored in this public repo. Saved-post recipes are
// paraphrased with attribution and a source link.
export const chapters = [
  {
    id: "brisket",
    title: "Brisket",
    subtitle: "Smoke fat side down, finish wrapped fat side up",
    image: brisketImage,
    intro:
      "Cook at 250°F. Use the internal temperature to time the wrap and the feel of the probe to decide when to stop cooking. Allow about 2 hours for the wrapped rest.",
    sections: [
      {
        heading: "Primary method — 250°F",
        items: [
          "Trim the fat cap to about ¼ inch. Remove hard fat and square up thin edges.",
          "While the brisket is cold, coat it with mustard and steak sauce, then season with garlic rub, Montreal steak seasoning and black pepper.",
          "Smoke unwrapped at 250°F with the fat side down and the lean side up. Place the probe in the thickest part of the flat, away from the fat seam.",
          "At about 160°F internal, wrap tightly in foil or butcher paper. Turn the brisket fat side up and keep it that way through the rest. Allow roughly 4 hours to reach the wrap, but follow the thermometer.",
          "Finish in a 250°F oven on a rimmed pan. Allow roughly 3 more hours, checking sooner if the internal temperature reaches 195°F.",
          "Starting at 195°F, probe the thickest part of the flat through the wrap in a few places. Pull it when the probe slides in like soft butter, usually around 200–205°F. If it still feels tight, keep cooking and check again in 15 minutes. If tender sooner, pull it then.",
        ],
      },
      {
        heading: "Rest wrapped for 1–2 hours total",
        items: [
          "Leave the brisket wrapped on the pan, fat side up. Rest on the counter for 20–30 minutes while the oven cools to 160°F. If the oven only goes down to 170°F, use that setting.",
          "Return the wrapped brisket to the low oven for the rest of the time. Aim for 2 hours total, including the counter rest. Leave the probe in and keep the meat at or above 140°F.",
          "Unwrap only when ready to serve. Save the juices, separate the flat and point, and slice each across its grain.",
        ],
      },
      {
        heading: "Variations",
        items: [
          "Hot and fast — Smoke over apple wood at 350°F with the fat facing the heat. Spritz dry spots about hourly. When the bark is dark and set at 165–170°F, wrap with a little tallow. Cook until probe-tender and rest wrapped as above.",
          "Extra bark — Cook at 250°F without wrapping until tender. Allow extra time for the stall.",
          "Foil-pan crutch: set the brisket in a foil pan with a splash of broth and cover — faster, softer bark, juices saved for serving.",
          "Tallow wrap: smear rendered tallow on the paper before wrapping for a richer flat.",
          "Burnt ends: cube the point after resting, sauce lightly, and return to the heat until the edges caramelize.",
        ],
      },
      {
        heading: "Sources",
        items: [
          "BBQ Pit Boys brisket reference and a saved video reference are kept with the private notes for this chapter.",
          "Smoked brisket reel by @itscheffatty — https://www.instagram.com/reel/DaHUzlWNZeu/",
        ],
      },
    ],
  },
  {
    id: "cheesecakes",
    title: "Cheesecakes",
    subtitle: "Easy, mango, Basque, pistachio — grouped",
    image: cheesecakeImage,
    intro:
      "The cheesecake shelf: start with the easy air-fryer one, then mango two ways, Basque in a pumpkin, and a pistachio Basque for when it should feel special.",
    sections: [
      {
        heading: "Easy 3-ingredient air fryer",
        items: [
          "16 oz cream cheese, 14 oz sweetened condensed milk, 4 eggs; lemon zest or juice optional. Blend smooth.",
          "Air fry at 400°F about 30 minutes, until the edges set and the center still jiggles.",
          "Cool completely, then chill before slicing. Paraphrased from @lalecherausa — https://www.instagram.com/reel/DZYf9VIDplu/",
        ],
      },
      {
        heading: "Mango, no added sugar",
        items: [
          "10 oz mango, 250 g Greek yogurt, 250 g cream cheese, 5 eggs. Blend, pour into a lined pan.",
          "Bake at 340°F about 40 minutes; chill at least 4 hours. Paraphrased from @sensei__hiro — https://www.instagram.com/reel/DhDrBDroKPS/",
        ],
      },
      {
        heading: "Mango, water bath",
        items: [
          "16 oz cream cheese, 3 eggs, 1¼ cups cream, mango purée, ½ cup sugar.",
          "Bake in a water bath at 400°F about 45 minutes; chill 6 hours. Paraphrased from @succulentbite — https://www.instagram.com/reel/DGVy9IzOBIf/",
        ],
      },
      {
        heading: "Basque cheesecake in a pumpkin",
        items: [
          "700 g cream cheese, 400 g cream, 240 g sugar, 4 eggs, 2 Tbsp each flour and cornstarch.",
          "Pre-soften a hollowed pumpkin about 30 minutes, fill with batter, bake until deeply caramelized on top and wobbly in the center; chill for hours. Paraphrased from @sirwe_bahrami_ — https://www.instagram.com/reel/Df5CmhyuMSN/",
        ],
      },
      {
        heading: "Pistachio Basque",
        items: [
          "900 g cream cheese, 250 g sugar, 200–300 g pistachio paste, 360 ml cream, 5 eggs, a pinch of salt, 30 g flour optional.",
          "Line a 9-inch pan with crumpled parchment, pour, and bake at 425°F 50–60 minutes until deep brown with a wobbly center.",
          "Cool 1–2 hours, chill 8 hours or overnight, finish with crushed pistachios. Sibling idea: pistachio tiramisu by @ssscuisine — https://www.instagram.com/reel/Cu0Zvz-pG8w/",
        ],
      },
      {
        heading: "Classic",
        items: [
          "A saved classic cheesecake reel by @aryahungry_ is kept as a link card until its method is transcribed — https://www.instagram.com/reel/DWRe7F2BZ4Z/",
        ],
      },
    ],
  },
  {
    id: "koobideh",
    title: "Koobideh",
    subtitle: "کباب کوبیده — Persian minced-meat kabab",
    image: koobidehImage,
    intro:
      "Koobideh lives or dies on fat, dry onion, and kneading. The meat paste must turn sticky and pale, rest cold, and meet high heat on wide flat skewers so it sets before it can fall.",
    sections: [
      {
        heading: "Canonical technique",
        items: [
          "Use meat around 20% fat. Grate onion and squeeze it completely dry — onion juice is what makes koobideh fall off the skewer.",
          "Salt the meat and knead 5–10 minutes until it becomes a sticky, pale paste that clings to your hand.",
          "Chill the paste at least 1 hour (overnight is fine) so it firms up.",
          "With wet hands, mold 120–150 g per skewer onto wide flat skewers, pinching ridges along the length.",
          "Grill over high heat, turning every 30 seconds for the first 2 minutes so both sides set; 6–8 minutes total, to about 160°F inside.",
          "Brush with saffron butter. Serve with chelo rice, grilled tomato, sumac onion, and basil.",
        ],
      },
      {
        heading: "Variations",
        items: [
          "Restaurant formula: lamb flank and beef shoulder with a high onion-pulp ratio, a little baking soda, meat salted and kneaded then frozen 24 hours, onion rested separately, spices added to the onion only, ground fine twice, kneaded and chilled. Paraphrased from @iamchef_x — https://www.instagram.com/reel/Dd_dGWCOYGe/",
          "Argentine twist: fatty beef with onion and an equal volume of barbari dough, chimichurri, cooked over lower heat. Paraphrased from @merajcooktheory — https://www.instagram.com/reel/DOEXJKGDN7n/",
          "Common mistakes reel by @laziz_tv_test — https://www.instagram.com/reel/DRwLLTIjIJ_/",
        ],
      },
    ],
  },
];
