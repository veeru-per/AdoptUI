/* =============================================
   GRID CONFIGURATIONS
   Per-user, per-grid named view configurations.
   This file provides factory defaults that are
   seeded into localStorage on first load.
   User-saved configs persist in localStorage
   under the key: gridcfg:<userId>:<gridId>
   ============================================= */

const GRID_CONFIGURATIONS_DEFAULTS = {
  // Structure: { userId: { gridId: { configName: { visibleCols: [] } } } }
  // Add factory defaults here for any user/grid combination.
  // Example:
  // "user_v": {
  //   "lines": {
  //     "Compact View": { visibleCols: ["lineNo","material","desc","qty","uom","netAmt"] },
  //     "Finance View": { visibleCols: ["lineNo","desc","qty","unitPrice","discount","netAmt","profitCtr"] }
  //   }
  // }
};
