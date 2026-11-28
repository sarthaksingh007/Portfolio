/**
 * Colours of the point cloud. Shared by the legend (build time) and the shader.
 *
 * One colour per topic cluster, indexed by cluster id. Nine categories cannot all be
 * told apart by colour alone, so the hues were assigned to keep clusters that touch
 * in the projection far apart (OKLab distance 15+ for normal vision and 8+ under
 * protan and deutan simulation for every pair that shares a long border). The legend
 * isolates a topic and the tooltip names it, so colour is never the only cue.
 * Amber is kept out of the set: it marks search hits only.
 */
export const CLUSTER_COLORS = [
  '#d084d5', // 0 Arbitration & insolvency
  '#4a81dc', // 1 Criminal procedure & bail
  '#4eb068', // 2 Tax & customs
  '#e26c8c', // 3 Murder trials & evidence
  '#9271de', // 4 Recruitment & promotion
  '#b2c977', // 5 Appeals & writs
  '#73cbf0', // 6 Constitutional law
  '#7a8798', // 7 Land & property
  '#35b4a7', // 8 Pension & labour
] as const;

/** Search hits, cited sources and the lines to them. Same as --amber. */
export const AMBER = '#ffb224';
/** Paragraphs before they are embedded (pipeline steps 01 and 02). Same as --muted. */
export const NEUTRAL = '#8794a6';
/** Lines between paragraphs of one judgment. Same as --blue. */
export const BLUE = '#5cc8ff';
