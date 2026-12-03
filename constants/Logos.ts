/**
 * This file maps school IDs to their specific image assets for the In-App UI.
 */
import { SCHOOL_CONFIG } from "./Config";

export const SCHOOL_LOGOS: Record<string, any> = {
  afahjoy: require("../assets/gilead.png"),
  beano: require("../assets/beano.png"),
  morgis: require("../assets/kings.png"),
  perfect: require("../assets/tapm.png"),
  bishops: require("../assets/bishop.png"),
  ibs: require("../assets/advent.png"),
  IBS: require("../assets/advent.png"),
  kent: require("../assets/sage.png"),
  creation: require("../assets/creation.png"),
  eagles: require("../assets/aps.png"),
  bms: require("../assets/bms.png"),
  cascom: require("../assets/cascom.png"),
  model: require("../assets/modelpower.png"),
  brain: require("../assets/brain.png"),
  clis: require("../assets/asaph.png"),
  stone: require("../assets/josepac.png"),
  lilies: require("../assets/lilies.png"),
  jewel: require("../assets/Jewel.png"),
  abijah: require("../assets/abijah.png"),
  advent: require("../assets/advent.png"),
  josepac: require("../assets/josepac.png"),
  gilead: require("../assets/gilead.png"),
  phec: require("../assets/phec.png"),
  sincere: require("../assets/sincere.png"),
  spring: require("../assets/spring.png"),
};

export const getSchoolLogo = (schoolId?: string) => {
  const rawId = (schoolId || SCHOOL_CONFIG.schoolId || "eagles").toLowerCase();

  // Strip common Firebase suffixes like -93b3a if present to find the base ID
  const baseId = rawId.split("-")[0];

  // Return the specific logo, the base ID logo, or use the Eagles logo as the ultimate fallback
  return SCHOOL_LOGOS[rawId] || SCHOOL_LOGOS[baseId] || SCHOOL_LOGOS.eagles;
};
