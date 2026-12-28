// Which fonts are free, which are not, and what to use instead of one that costs money.
// The table was measured in Chrome: how wide a line of English runs, and how tall an x and an H are. So a stand-in comes with the
// exact size and tracking that make a headline break where the original breaks. Nothing is loaded from the internet.

/** name | kind | tone | x-height | cap height | width of an average letter at weight 300, 400, 500, 600, 700, 800. In 1/1000 and 1/10000 of the size. */
const TABLE = `Hanken Grotesk|sans|neo|495|700|4633,4681,4703,4727,4747,4770
Schibsted Grotesk|sans|neo|530|705|,4860,4917,4989,5071,5156
Instrument Sans|sans|neo|510|720|,4756,4813,4867,4924,
Public Sans|sans|neo|520|725|4809,4833,4857,4882,4923,4965
Archivo|sans|neo|530|690|4500,4579,4658,4745,4894,5118
Work Sans|sans|neo|500|660|4955,5195,5196,5192,5193,5191
Albert Sans|sans|neo|500|700|4800,4830,4841,4854,4875,4899
Host Grotesk|sans|neo|500|700|4877,4877,4877,4877,4877,4877
Mona Sans|sans|neo|525|730|4805,4874,4950,5022,5098,5171
Hubot Sans|sans|neo|525|730|4590,4718,4871,5022,5176,5328
Radio Canada Big|sans|neo|530|690|,4649,4674,4704,4730,
Golos Text|sans|neo|530|700|,5005,5010,5022,5050,5089
Wix Madefor Display|sans|neo|495|715|,4811,4871,4934,4998,5118
Funnel Sans|sans|neo|500|675|4674,4699,4734,4751,4776,4802
Libre Franklin|sans|neo|530|745|4779,4810,4850,4894,4937,4980
Rethink Sans|sans|neo|500|700|,4845,4753,4719,4655,4515
Special Gothic|sans|neo|505|710|,4385,4515,4556,4641,
Inter|sans|neo|550|730|4919,4990,5030,5071,5111,5160
Inter Tight|sans|neo|550|730|4586,4496,4591,4685,4780,4874
Geist|sans|neo|530|710|4721,4786,4887,4986,5086,5185
Roboto|sans|neo|530|710|4592,4654,4685,4698,4710,4724
Figtree|sans|geo|500|700|4626,4674,4705,4746,4794,4854
Onest|sans|geo|530|710|4890,4899,4948,4995,5046,5093
Manrope|sans|geo|540|720|4672,4748,4825,4902,4979,5056
Plus Jakarta Sans|sans|geo|540|745|4812,4820,4872,4920,4971,5019
DM Sans|sans|geo|505|700|4777,4834,4911,5007,5081,5105
Outfit|sans|geo|475|695|4589,4593,4593,4664,4733,4802
Urbanist|sans|geo|505|700|4574,4618,4657,4710,4759,4803
Sora|sans|geo|535|730|5193,5239,5276,5309,5344,5376
Red Hat Display|sans|geo|505|700|4413,4573,4634,4711,4796,4904
Be Vietnam Pro|sans|geo|530|740|4985,5046,5103,5161,5221,5279
Lexend|sans|geo|525|700|4958,5105,5223,5332,5439,5589
Jost|sans|geo|460|700|4368,4482,4660,4785,4922,5053
Poppins|sans|geo|550|700|5224,5264,5310,5343,5379,5412
Montserrat|sans|geo|525|700|5227,5290,5369,5456,5551,5653
Kumbh Sans|sans|geo|490|735|4878,4884,4902,4918,4936,4952
Gantari|sans|geo|470|670|4763,4770,4773,4774,4775,4781
Space Grotesk|sans|quirky|490|700|5063,5066,5068,5069,5071,
Bricolage Grotesque|sans|quirky|520|660|4856,4917,4982,5043,5103,5168
Familjen Grotesk|sans|quirky|500|650|,4407,4519,4577,4630,
Funnel Display|sans|quirky|500|675|4923,4966,5024,5054,5095,5138
Syne|sans|quirky|500|650|,4572,4925,5294,5713,8241
Epilogue|sans|quirky|535|740|5044,5092,5163,5235,5308,5379
Darker Grotesque|sans|quirky|410|565|3726,3795,3863,3933,3997,4065
Parkinsans|sans|quirky|550|695|5244,5291,5334,5362,5392,5419
Anybody|sans|quirky|595|675|4720,5063,5235,5407,5647,5922
Unbounded|sans|quirky|570|750|6048,6202,6353,6430,6506,6607
IBM Plex Sans|sans|human|515|700|4610,4667,4763,4825,4890,
Source Sans 3|sans|human|490|660|4222,4356,4414,4474,4586,4631
Nunito Sans|sans|human|490|705|4626,4706,4744,4785,4880,4984
Reddit Sans|sans|human|520|720|4618,4664,4712,4759,4832,4904
Open Sans|sans|human|535|715|4726,4909,4992,5074,5237,5407
SUSE|sans|human|485|700|4520,4554,4587,4620,4656,4689
Afacad|sans|human|420|625|,4146,4123,4111,4099,
Mulish|sans|human|505|705|4783,4860,4899,4938,5030,5130
Barlow Condensed|sans|narrow|505|700|3499,3560,3641,3707,3790,3873
Oswald|sans|narrow|580|810|3506,3747,4005,4141,4248,
Anton|sans|narrow|730|860|,4226,,,,
Bebas Neue|sans|narrow|700|700|,3479,,,,
Big Shoulders Display|sans|narrow|600|800|2845,3106,3238,3365,3621,3879
Archivo Narrow|sans|narrow|530|690|,3849,3938,4035,4130,
Sofia Sans Condensed|sans|narrow|490|655|3415,3432,3483,3536,3612,3693
League Gothic|sans|narrow|550|735|,2713,,,,
Nunito|sans|round|495|715|4631,4713,4753,4794,4892,4997
Quicksand|sans|round|520|700|4837,4906,4974,5042,5108,
Varela Round|sans|round|510|700|,4983,,,,
M PLUS Rounded 1c|sans|round|520|730|4759,4843,4929,,5080,5235
Instrument Serif|serif|display|510|720|,3568,,,,
Fraunces|serif|display|470|700|4759,4902,4974,5045,5189,5260
Playfair Display|serif|display|515|710|,4717,4755,4791,4828,4864
DM Serif Display|serif|display|480|660|,4655,,,,
Young Serif|serif|display|500|755|,5232,,,,
Gloock|serif|display|510|755|,4808,,,,
Bodoni Moda|serif|display|460|750|,4870,4937,5012,5108,5217
Noto Serif Display|serif|display|540|715|4838,4996,5073,5169,5276,5387
Cormorant Garamond|serif|display|390|625|4077,4090,4107,4124,4143,
Gilda Display|serif|display|475|705|,4737,,,,
Newsreader|serif|text|440|680|4350,4447,4543,4648,4755,4921
Source Serif 4|serif|text|495|670|4976,5003,5033,5069,5146,5178
Lora|serif|text|500|700|,4883,4924,4963,5004,
EB Garamond|serif|text|405|655|,4012,4149,4271,4399,4484
Libre Caslon Text|serif|text|530|770|,4992,,,5446,
Libre Baskerville|serif|text|530|770|,5442,5504,5537,5580,
Crimson Pro|serif|text|420|575|4107,4175,4251,4337,4437,4542
Literata|serif|text|510|705|4796,4941,5045,5137,5267,5465
Spectral|serif|text|450|660|4564,4653,4694,4753,4823,4932
STIX Two Text|serif|text|475|660|,4463,4604,4745,4911,
Hedvig Letters Serif|serif|text|520|700|,4833,,,,
Merriweather|serif|text|555|745|4986,5070,5086,5119,5199,5242
Roboto Serif|serif|text|540|710|5299,5385,5478,5572,5667,5762
IBM Plex Serif|serif|text|515|700|4825,4936,5026,5086,5157,
JetBrains Mono|mono|mono|550|730|6000,6000,6000,6000,6000,6000
IBM Plex Mono|mono|mono|515|700|6000,6000,6000,6000,6000,
Geist Mono|mono|mono|530|710|6000,6000,6000,6000,6000,6000
Space Mono|mono|mono|495|700|,6120,,,6120,
DM Mono|mono|mono|500|705|6000,6000,6000,,,
Fira Code|mono|mono|530|690|6000,6000,6000,6000,6000,
Roboto Mono|mono|mono|530|715|6001,6001,6001,6001,6001,
Martian Mono|mono|mono|600|800|7000,7000,7000,7000,7000,7000
Source Code Pro|mono|mono|490|660|6000,6000,6000,6000,6000,6000
Azeret Mono|mono|mono|550|700|6500,6500,6500,6500,6500,6500
Red Hat Mono|mono|mono|490|700|6000,6000,6000,6000,6000,
Spline Sans Mono|mono|mono|545|730|6000,6000,6000,6000,6000,
Fragment Mono|mono|mono|525|700|,6180,,,,
Sometype Mono|mono|mono|470|650|,5800,5800,5800,5800,
Reddit Mono|mono|mono|520|720|5625,5625,5625,5625,5625,5625
Inconsolata|mono|mono|455|625|5000,5000,5000,5000,5000,5000
Chivo Mono|mono|mono|515|690|6000,6000,6000,6000,6000,6000`.split('\n').map(row => { const [name, kind, tone, x, cap, widths] = row.split('|'); return { name, kind, tone, x: x / 1000, cap: cap / 1000, widths: widths.split(',').map(w => w ? w / 10000 : null) }; });
const WEIGHTS = [300, 400, 500, 600, 700, 800];
/** The line every font is measured with. The page reader uses the same one. */
export const SAMPLE = 'The quick brown fox jumps over the lazy dog and runs home again';

/** Well-known fonts that need a licence, by their character. */
const PAID = {
  neo: 'sohne|suisse|neue haas|helvetica|neue montreal|gt america|graphik|tt hoves|diatype|untitled sans|calibre|maison neue|scto|basier|haffer|unica|akkurat|aktiv|acumin|sf pro|san francisco|neue world|aeonik|messina sans|international|monument grotesk|labil grotesk|sharp sans|matter|whyte|moderat|camera',
  geo: 'circular|gotham|proxima|avenir|futura|euclid|cera|roobert|gt walsheim|gilroy|brown|sofia pro|airbnb cereal|cereal|google sans|product sans|campton|axiforma|mark pro|eina|codec|satoshi|general sans|switzer|clash|cabinet|gellix|centra',
  quirky: 'favorit|oracle|founders|styrene|beausite|whitney|national|knockout|druk|sharp grotesk|grotesk remix|agrandir|neue machina|formula|obviously|gt flexa|abc |pp ',
  human: 'freight sans|frutiger|myriad|segoe|gill sans|optima|fs me|brandon|benton',
  round: 'sf pro rounded|vag|din round|gotham rounded|cera round|sf rounded|sf compact rounded',
  display: 'canela|gt super|ogg|editorial|recoleta|reckless|gt sectra display|domaine|noe|chronicle display|romana|exposure|saol|ivy|bagnard|migra|gt alpina',
  text: 'tiempos|lyon|freight text|gt sectra|georgia|times|chronicle|mercury|signifier|heldane|publico|new york|martina|untitled serif|caslon|miller|copernicus',
  mono: 'berkeley|sohne mono|gt america mono|favorit mono|operator|md io|input mono|monolisa|sf mono|diatype mono|suisse mono|menlo|monaco|consolas|courier|akkurat mono|maison mono|supply',
};
/** Free under a licence that allows websites, but not on Google Fonts. */
const FREE_ELSEWHERE = /^(satoshi|general sans|switzer|clash (display|grotesk)|cabinet grotesk|commit mono|departure mono|uncut sans|public sans|ibm plex|cascadia)/;
const SYSTEM = /^(-apple-system|blinkmacsystemfont|system-ui|ui-|sf |sf-|san francisco|segoe|helvetica$|arial|roboto$|times|georgia|courier|menlo|monaco|consolas|sans-serif|serif|monospace|new york)/;
/** Fonts that a page gets when nobody chose one. They are never suggested. */
export const DEFAULTS = /^(inter( tight| display| variable)?|geist( sans| mono)?|roboto|arial|helvetica|helvetica neue|system-ui|-apple-system|blinkmacsystemfont|segoe ui|sans-serif|open sans)$/i;

/** Build tools rename fonts: "__Inter_a1b2c3" and "soehne-var" are Inter and Sohne. */
export const plainName = family => family.replace(/["']/g, '').replace(/^_+/, '').replace(/_?_?Fallback.*$/i, '').replace(/[_-][0-9a-f]{5,}$/i, '').replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b(variable|var|vf|web|webfont|woff2?|regular|medium|bold|book|roman)\b/gi, '').replace(/\s+/g, ' ').trim() || family;
const bare = name => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/oe/g, 'o');
const known = name => TABLE.find(f => bare(f.name) === bare(name));

/** Is this font free to use, and what kind of font is it? `look` is what was measured: { mono, serif }. */
export function licence(family, look = {}) {
  const name = plainName(family), low = bare(name), hit = known(name); if (hit) return { name: hit.name, licence: 'open', kind: hit.kind, tone: hit.tone };
  const tones = Object.entries(PAID).filter(([, list]) => list.split('|').some(q => low.startsWith(q) || (q.length > 5 && low.includes(q)))).map(([tone]) => tone), mono = look.mono || /mono|code/.test(low), tone = mono ? 'mono' : tones.find(t => t === 'round') ?? tones.find(t => t !== 'mono') ?? null;
  const kind = mono ? 'mono' : tone === 'display' || tone === 'text' || (!tone && (look.serif || /serif|antiqua|roman|times/.test(low.replace('sans serif', '')))) ? 'serif' : 'sans';
  return { name, licence: SYSTEM.test(low) ? 'system' : FREE_ELSEWHERE.test(low) ? 'open' : tones.length ? 'paid' : 'unknown', kind, tone: tone ?? (kind === 'sans' ? 'neo' : kind === 'serif' ? 'text' : 'mono') };
}

/** The average letter of a table font at any weight. */
export function widthAt(font, weight) {
  const at = WEIGHTS.map((w, i) => [w, font.widths[i]]).filter(q => q[1]); if (weight <= at[0][0]) return at[0][1]; if (weight >= at.at(-1)[0]) return at.at(-1)[1];
  const i = at.findIndex(q => q[0] >= weight), [a, b] = [at[i - 1], at[i]]; return a[1] + (b[1] - a[1]) * (weight - a[0]) / (b[0] - a[0]);
}
const nearestWeight = (font, weight) => WEIGHTS.filter((_, i) => font.widths[i]).reduce((best, w) => Math.abs(w - weight) < Math.abs(best - weight) ? w : best, 1e4);

/**
 * Free fonts that can stand in for one that was measured on the page as { x, width, weight, track, weights }: x-height and letter width as shares of the size,
 * the tracking it is set with, and every weight the page uses. Each comes with `size`, the factor for the font size, and `track`, the tracking that keeps the same line breaks.
 */
export function standIns(measured, { kind, tone }, most = 3) {
  if (!measured?.x || !measured.width) return [];
  return TABLE.filter(f => f.kind === kind && !DEFAULTS.test(f.name)).map(f => {
    const size = Math.min(1.12, Math.max(.9, measured.x / f.x)), weight = nearestWeight(f, measured.weight), own = widthAt(f, weight), track = (measured.width + measured.track) / size - own;
    // How far the letters have to be pushed together or apart says how different the two fonts are.
    const forced = Math.abs(track - measured.track), off = forced * 9 + Math.abs(size - 1) * 1.6 + (measured.weights ?? [measured.weight]).reduce((n, w) => n + Math.abs(nearestWeight(f, w) - w), 0) / (measured.weights?.length ?? 1) / 450 + (f.tone === tone ? 0 : tone === 'narrow' || f.tone === 'narrow' ? .5 : .16);
    return { name: f.name, weight, size: +size.toFixed(3), track: +track.toFixed(4), off };
  }).sort((a, b) => a.off - b.off).slice(0, most).map(({ off, ...f }) => ({ ...f, close: off < .22 ? 'close' : off < .42 ? 'near' : 'loose' }));
}
standIns.table = TABLE;
export const googleLink = (name, weights) => `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}:wght@${[...new Set(weights)].sort((a, b) => a - b).join(';')}&display=swap`;
