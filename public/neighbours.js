import { flatiron, LOT } from "./flatiron.js?v=town1";
import { fifth200, LOT as TOYS } from "./fifth200.js?v=town1";
import { madisonGreen, LOT as GREEN } from "./madison-green.js?v=town1";
import { fifth186, LOT as UNION } from "./fifth186.js?v=town1";
import { fifth172, fifth174, fifth180, fifth182, fifth184, LOTS } from "./fifth-row.js?v=town1";
// Real buildings around the spawn block. A detailed model stands until a
// shared edit rebuilds its lot; the others get their true material and tone.
export const MODELS = [[LOT, flatiron], [TOYS, fifth200], [GREEN, madisonGreen], [UNION, fifth186],
  [LOTS[184], fifth184], [LOTS[182], fifth182], [LOTS[180], fifth180],
  [LOTS[174], fifth174], [LOTS[172], fifth172]];
// Lot: [wall style in textures.js, tint], judged from street photographs.
export const LOOKS = {
  407381: [0, "#a8503c"], // red brick, 5 Ave and 23 St
  542401: [3, "#d2cdc0"], // pale stone, 5 Ave
  232206: [1, "#a3b3a2"], // mint cast iron
  157961: [1, "#d6d1c5"], // white stone
  414606: [1, "#aaa392"], // concrete frame
  329611: [0, "#7d5a47"], // brown brick, 5 Ave and 22 St
  367791: [4, "#c4a988"], // seen only after a player rebuilds the tower
  367681: [3, "#e4d8c4"], // pale brick, Madison Square West
  185474: [1, "#d6bd8e"], // yellow stone, 22 St
  814296: [1, "#c6ccd2"], // pale grey, Broadway below 22 St
  191911: [3, "#b39c84"],
};
