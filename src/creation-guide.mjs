const GUIDES = {
  human: {
    questions: ["What face style and expression should the skin use?", "Which hairstyle or clothing details are essential?"],
    search_terms: ["human Minecraft skin", "matching hairstyle", "matching outfit style"],
    review: ["Check eye and fringe placement", "Check whether the hairstyle and outfit read from the front, sides and back"],
  },
  animal: {
    questions: ["Which species and markings should be recognizable?", "Should it look like a mascot or an upright animal?"],
    search_terms: ["animal Minecraft skin", "matching species", "muzzle and fur markings"],
    review: ["Check ears, muzzle and fur markings", "Check whether the belly, back and any tail motif read on the player model"],
  },
  robot: {
    questions: ["Which armor panels or mechanical features are essential?", "What accent color should the visor or lights use?"],
    search_terms: ["robot Minecraft skin", "armor panels", "visor and joints"],
    review: ["Check panel edges and joints across face boundaries", "Check visor and light accents against the armor"],
  },
  monster: {
    questions: ["Which features define the creature, such as eyes, fangs or horns?", "Should it feel playful, eerie or imposing?"],
    search_terms: ["monster Minecraft skin", "matching creature features", "matching surface texture"],
    review: ["Check eye count and placement and any teeth or horns", "Check distinctive textures and markings on all sides"],
  },
  object: {
    questions: ["What object or material should read first?", "Which part of it should become the front of the skin?"],
    search_terms: ["object Minecraft skin", "matching object or material", "pixel art motifs"],
    review: ["Check whether the object reads from its colors and shapes", "Check label or material continuity across the player model"],
  },
  custom: {
    questions: ["What visual features matter most?", "Where should those features appear on the player model?"],
    search_terms: ["Minecraft skin", "distinctive visual traits", "matching pixel art techniques"],
    review: ["Check the requested features and placements from multiple angles"],
  },
};

export const CHARACTER_TYPES = ["auto", ...Object.keys(GUIDES)];

export function getCreationGuide(characterType = "auto") {
  if (characterType === "auto") {
    return {
      character_type: "auto",
      available_types: Object.keys(GUIDES),
      next_step: "Choose the closest type from the reference and request the matching guide. Ask only if the choice would change the design and is unclear.",
    };
  }

  const guide = GUIDES[characterType];
  return {
    character_type: characterType,
    questions: [...guide.questions, "If unspecified, should the arms be Classic or Slim?"],
    search_terms: guide.search_terms,
    review: [...guide.review, "Inspect the four-view preview. Review unexpected empty or solid faces and patch only what needs changing."],
    face_templates: characterType === "human" ? ["human_standard"] : [],
  };
}
