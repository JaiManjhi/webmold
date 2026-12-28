// The honest numbers of a scan, counted the same way in the terminal, the report and the video.
/** `views` is the coverage of each screen size. What both sizes share counts once. */
export function tally(views) {
  const all = Object.values(views), most = fn => Math.max(...all.map(fn)), sum = fn => all.reduce((n, q) => n + fn(q), 0), p = q => q.not_promised, u = q => q.unmoldable;
  return {
    found: sum(q => q.all_scenes.detected), proven: sum(q => q.all_scenes.proven), anyHeight: sum(q => q.all_scenes.height_resilient), odd: sum(q => q.unclassified_movers),
    never: { total: most(q => u(q).total), canvas: most(q => u(q).canvas), video: most(q => u(q).video), rest: most(q => u(q).embed + u(q).moving_picture + u(q).decoration) },
    later: { total: most(q => p(q).total), illustration: most(q => p(q).card_illustrations), pattern: most(q => p(q).decorative_patterns), demo: most(q => p(q).self_running_demos), loop: most(q => p(q).loops), unseen: most(q => p(q).plays_out_of_sight) },
  };
}
