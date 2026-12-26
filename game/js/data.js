// Game data: prices, texts, chapters, events. Difficulty is tuned here.
const VERSION = '4.4.2', STORY = 6; // game version, number of story chapters
const N = 30, HALF = 15, PARCEL = 10;
const HOUR = 6;            // real seconds per in-game hour (at 1× speed)
const SEASON_DAYS = 3, YEAR = 12;
const SEASONS = ['Jaro', 'Léto', 'Podzim', 'Zima'];
const AGE = { infant: 1.5, cub: 5, young: 10 }; // ages in days at which the next stage begins

const CATS = [
  { id: 'home', name: 'Obydlí' }, { id: 'food', name: 'Jídlo' }, { id: 'play', name: 'Hry a voda' },
  { id: 'nature', name: 'Příroda' }, { id: 'work', name: 'Provoz' }, { id: 'lux', name: 'Velkolepé' },
];

// w,h = footprint; up = daily upkeep; solid = obstacle; decor = cosiness of the surroundings
const B = {
  den: { cat: 'home', name: 'Obydlí pandy', w: 3, h: 3, cost: 600, up: 8, solid: 1,
    info: 'Vlastní pelech. Vylepšením vznikne domek a potom pavilon pro víc pand.' },
  nursery: { cat: 'home', name: 'Jesle', w: 3, h: 3, cost: 1900, up: 45, solid: 1, max: 1,
    info: 'Častější dvojčata, mláďata rychleji rostou a mají lepší náladu.' },
  arrow: { cat: 'food', name: 'Šípový bambus', w: 1, h: 1, cost: 35, up: 0, brush: 1, food: 26, grow: 1 / 11, winter: .22,
    info: 'Roste rychle, v zimě skoro vůbec.' },
  umbrella: { cat: 'food', name: 'Deštníkový bambus', w: 1, h: 1, cost: 80, up: 0, brush: 1, food: 38, grow: 1 / 16, winter: .75,
    info: 'Pomalejší, ale výživný a vydrží i zimu.' },
  feeder: { cat: 'food', name: 'Krmítko', w: 1, h: 1, cost: 220, up: 0, solid: 1, food: 34, cap: 12, refill: 11,
    info: 'Jablka a pandí chléb na 12 porcí. Doplňuješ ty, nebo ošetřovatel.' },
  pond: { cat: 'play', name: 'Jezírko', w: 3, h: 3, cost: 700, up: 10, solid: 1, decor: 6, slots: 2, bath: 1,
    info: 'Koupání pro dvě pandy. Čistý kožich a hezčí okolí.' },
  ball: { cat: 'play', name: 'Míč', w: 1, h: 1, cost: 150, up: 1, solid: 1, fun: 22, slots: 1, info: 'Nejlevnější radost v údolí.' },
  log: { cat: 'play', name: 'Houpací kláda', w: 2, h: 1, cost: 260, up: 1, solid: 1, fun: 24, slots: 1, info: 'Dá se na ní ležet, viset i padat.' },
  swing: { cat: 'play', name: 'Houpačka', w: 2, h: 1, cost: 480, up: 3, solid: 1, fun: 32, slots: 1, info: 'Pneumatika na provaze. Návštěvníci ji milují.' },
  hammock: { cat: 'play', name: 'Houpací síť', w: 2, h: 1, cost: 420, up: 2, solid: 1, fun: 22, rest: 9, slots: 1, info: 'Zábava i odpočinek najednou.' },
  slide: { cat: 'play', name: 'Skluzavka', w: 1, h: 3, cost: 760, up: 5, solid: 1, fun: 38, slots: 1, info: 'Nahoru po žebříku, dolů po břiše.' },
  tower: { cat: 'play', name: 'Prolézačka', w: 2, h: 2, cost: 1100, up: 8, solid: 1, fun: 40, slots: 2, info: 'Dvě patra pro dvě pandy s výhledem.' },
  path: { cat: 'nature', name: 'Kamenná cesta', w: 1, h: 1, cost: 8, up: 0, brush: 1, decor: 1, info: 'Po cestě se chodí rychleji.' },
  flowers: { cat: 'nature', name: 'Květiny', w: 1, h: 1, cost: 25, up: 0, brush: 1, decor: 3, info: 'Zútulní obydlí do vzdálenosti pěti polí.' },
  rock: { cat: 'nature', name: 'Skalka', w: 1, h: 1, cost: 60, up: 0, solid: 1, decor: 4, info: 'Kámen s mechem. Nic nechce, nic nepotřebuje.' },
  pine: { cat: 'nature', name: 'Borovice', w: 1, h: 1, cost: 90, up: 0, solid: 1, decor: 5, info: 'Zelená po celý rok.' },
  maple: { cat: 'nature', name: 'Javor', w: 1, h: 1, cost: 140, up: 0, solid: 1, decor: 7, info: 'Na podzim zlátne.' },
  plum: { cat: 'nature', name: 'Slivoň', w: 1, h: 1, cost: 180, up: 0, solid: 1, decor: 8, info: 'Růžové květy, na jaře padají okvětní lístky.' },
  lantern: { cat: 'nature', name: 'Kamenná lucerna', w: 1, h: 1, cost: 110, up: 1, solid: 1, decor: 5, info: 'V noci svítí.' },
  // Grand items: something to spend on once money stops being a problem. Mostly for beauty.
  hedge: { cat: 'lux', name: 'Keř ve tvaru pandy', w: 1, h: 1, cost: 900, up: 1, solid: 1, decor: 9, info: 'Stříhá se jednou týdně. Ouška dvakrát.' },
  gazebo: { cat: 'lux', name: 'Altán', w: 2, h: 2, cost: 3200, up: 3, solid: 1, decor: 13, info: 'Stín, klid a krásná střecha.' },
  lampions: { cat: 'lux', name: 'Lampionová alej', w: 3, h: 1, cost: 4500, up: 4, solid: 1, decor: 14, info: 'Barevné lampiony, které se v noci rozsvítí.' },
  statue: { cat: 'lux', name: 'Zlatá socha pandy', w: 2, h: 2, cost: 8000, up: 2, solid: 1, decor: 16, info: 'Naprosto zbytečná a naprosto nádherná.' },
  waterfall: { cat: 'lux', name: 'Skalní vodopád', w: 3, h: 3, cost: 12000, up: 12, solid: 1, decor: 20, info: 'Skutečná tekoucí voda a okolí útulnější než cokoli jiného.' },
  onsen: { cat: 'lux', name: 'Horké prameny', w: 4, h: 3, cost: 14000, up: 20, solid: 1, decor: 12, bath: 9, rest: 18, slots: 4, info: 'Koupel pro čtyři pandy. Čistý kožich, zábava i odpočinek. Nejkrásnější ve sněhu.' },
  pagoda: { cat: 'lux', name: 'Velká pagoda', w: 3, h: 3, cost: 25000, up: 15, solid: 1, decor: 24, info: 'Pět pater, zlatá špička. Dominanta celého údolí.' },
  lookout: { cat: 'work', name: 'Vyhlídka', w: 2, h: 2, cost: 650, up: 15, solid: 1, cap: 50,
    info: 'Až 50 návštěvníků denně. Pandy do čtyř polí ruší hluk.' },
  hut: { cat: 'work', name: 'Chýše ošetřovatele', w: 2, h: 2, cost: 800, up: 85, solid: 1,
    info: 'Ošetřovatel uklízí, doplňuje krmítka a zalévá bambus.' },
  clinic: { cat: 'work', name: 'Veterina', w: 3, h: 3, cost: 2200, up: 70, solid: 1, max: 1,
    info: 'Levná léčba, genetické testy a vyšší šance na zabřeznutí.' },
  tea: { cat: 'work', name: 'Čajovna', w: 3, h: 3, cost: 1600, up: 40, solid: 1, max: 1, decor: 4, spend: 8,
    info: 'Každý návštěvník tu nechá dalších 8 ¥.' },
  shop: { cat: 'work', name: 'Prodejna suvenýrů', w: 3, h: 3, cost: 2000, up: 50, solid: 1, max: 1, decor: 3, spend: 10,
    info: 'Plyšové pandy, hrnky s pandami, ponožky s pandami. Každý návštěvník tu nechá dalších 10 ¥.' },
  edu: { cat: 'work', name: 'Naučné centrum', w: 4, h: 3, cost: 3800, up: 60, solid: 1, max: 1, decor: 3, spend: 0,
    info: 'Výstava o životě pand. Přiláká o pětinu víc návštěvníků.' },
  release: { cat: 'work', name: 'Stanice návratu', w: 3, h: 3, cost: 3200, up: 50, solid: 1, max: 1, chapter: 5,
    info: 'Připraví dospělé pandy narozené v údolí na život v horách.' },
};
const DEN = [
  { name: 'Doupě', cap: 1, base: 42 },
  { name: 'Bambusový domek', cap: 2, base: 62, cost: 950 },
  { name: 'Pavilon', cap: 3, base: 80, cost: 2100 },
  { name: 'Císařský palác', cap: 4, base: 94, cost: 9000 },
];
// Upgrades of service buildings (second level)
const UP = {
  lookout: { name: 'Tichá galerie', cost: 4500, cap: 90, t: '90 návštěvníků denně a poloviční hluk.' },
  tea: { name: 'Čajový dům', cost: 5000, spend: 14, t: 'Návštěvník tu nechá 14 ¥ místo 8 ¥.' },
  edu: { name: 'Naučné centrum s VIP patrem', add: 'VIP patro', cost: 8500, spend: 12, t: 'Setkání s pandou zblízka: každý návštěvník tu nechá v průměru 12 ¥.' },
  shop: { name: 'Obchodní dům U Pandy', cost: 6000, spend: 18, t: 'Návštěvník tu nechá 18 ¥ místo 10 ¥.' },
};
const FEST = { cost: 5000, gap: 72 };
const ROOFS = ['#b8433a', '#2f6f73', '#5a4a86', '#c98a2b', '#3d4a52'];

const NEEDS = [
  { k: 'food', name: 'Jídlo', w: .27, ic: 'bamboo' }, { k: 'energy', name: 'Energie', w: .13, ic: 'moon' },
  { k: 'fun', name: 'Zábava', w: .2, ic: 'ball' }, { k: 'clean', name: 'Čistota', w: .12, ic: 'drop' },
  { k: 'peace', name: 'Klid', w: .13, ic: 'leaf' }, { k: 'home', name: 'Domov', w: .15, ic: 'house' },
];
const TRAITS = {
  jedlik: { name: 'Jedlík', t: 'Hladoví rychleji, ale jídlo miluje.' },
  lenoch: { name: 'Lenoch', t: 'Málo se nudí, hodně spí.' },
  hravy: { name: 'Hravá povaha', t: 'Rychle se nudí, z her má víc radosti.' },
  samotar: { name: 'Samotář', t: 'Ostatní pandy snáší jen z dálky.' },
  druzny: { name: 'Družná povaha', t: 'Společnost jí nevadí, přátelí se rychleji.' },
  plachy: { name: 'Plachá povaha', t: 'Hluk z vyhlídek ji ruší dvojnásob.' },
  cistotny: { name: 'Pořádkumilovnost', t: 'Špinavý kožich ji trápí víc.' },
  odolny: { name: 'Tuhý kořínek', t: 'Skoro nikdy neonemocní.' },
};
const NAMES = {
  f: ['Mej', 'Lotos', 'Sin-sin', 'Broskev', 'Jü', 'Perla', 'Sojka', 'Li-li', 'Kapka', 'Mandle', 'Rosa', 'Jarmila', 'Mlha', 'Čchun', 'Tapioka', 'Švestka', 'Ofélie', 'Nudle'],
  m: ['Tofu', 'Bambouch', 'Pao', 'Oolong', 'Knedlík', 'Šen', 'Mistr', 'Čaj', 'Bohouš', 'Kaštan', 'Long', 'Mrak', 'Sezam', 'Tchaj', 'Ferda', 'Zázvor', 'Vilém', 'Rýže'],
};
// Where pandas come from (family tree, adoption offers)
const ORIGINS = ['Wo-lung', 'Čcheng-tu', 'Ja-an', 'Tu-ťiang-jen'], ORIGIN_BROWN = 'Čchin-ling';
const FURS = {
  black: { name: 'Černobílá', dark: '#23252b', light: '#f6f2ea' },
  brown: { name: 'Hnědá čchinlingská', dark: '#6d4128', light: '#f3e4cf' },
  caramel: { name: 'Karamelová', dark: '#b9743c', light: '#fbeed9' },
  white: { name: 'Bílá', dark: '#e9d9d2', light: '#fffaf5' },
};
const TICKETS = [
  { name: 'Lidové', price: 11, dem: 1.4, rep: 2 }, { name: 'Běžné', price: 19, dem: 1, rep: 0 }, { name: 'Prémiové', price: 31, dem: .58, rep: -4 },
];

// Chapters. test returns [done, target]
const cnt = t => S.buildings.filter(b => b.type === t).length;
const CHAPTERS = [
  { name: 'Zarostlá brána', reward: 900,
    text: 'Bao tu zůstala sama se synem Močim. Mají jedno doupě, pár stvolů bambusu a hodně trpělivosti. Začni tím, co potřebuje každý: jídlem a střechou.',
    goals: [
      { t: 'Zasaď bambus (celkem 10 polí)', test: () => [cnt('arrow') + cnt('umbrella'), 10] },
      { t: 'Postav druhé obydlí pro Močiho', test: () => [cnt('den'), 2] },
      { t: 'Postav jezírko', test: () => [cnt('pond'), 1] },
      { t: 'Pohlaď pandu', test: () => [S.stat.pet, 1] },
    ] },
  { name: 'První návštěvníci', reward: 1600,
    text: 'Nadace platí rozjezd, provoz už ne. Lidé přijdou, když budou mít odkud koukat – a na co. Pandy si ale hluku všimnou, tak přemýšlej, kam vyhlídku dáš.',
    goals: [
      { t: 'Postav vyhlídku', test: () => [cnt('lookout'), 1] },
      { t: 'Měj dvě různé hračky', test: () => [['ball', 'log', 'swing', 'hammock', 'slide', 'tower'].filter(t => cnt(t)).length, 2] },
      { t: 'Přiveď pandu z jiné linie', test: () => [S.stat.adopted, 1] },
      { t: 'Zvedni průměrnou spokojenost na 70 %', test: () => [Math.round(avgMood()), 70] },
    ] },
  { name: 'Jaro v údolí', reward: 2600,
    text: 'Panda je plodná jednou za rok, a to jen na pár dní. Zbytek roku je příprava: klid, plné břicho a někdo, s kým se zná. Moči je Baoin syn, takže partnera hledej jinde.',
    goals: [
      { t: 'Vylepši obydlí na bambusový domek', test: () => [S.buildings.filter(b => b.type === 'den' && b.lvl > 0).length, 1] },
      { t: 'Zútulni okolí: 10 květin nebo stromů', test: () => [cnt('flowers') + cnt('pine') + cnt('maple') + cnt('plum'), 10] },
      { t: 'Přiveď na svět první mládě', test: () => [S.stat.born, 1] },
    ] },
  { name: 'Než bambus vykvete', reward: 3200,
    text: 'Bambus kvete jednou za desítky let, celý druh najednou, a pak uhyne. V osmdesátých letech to stálo život stovky pand. Tohle údolí má mít v záloze druhý druh.',
    goals: [
      { t: 'Pěstuj 12 polí deštníkového bambusu', test: () => [cnt('umbrella'), 12] },
      { t: 'Zaměstnej ošetřovatele', test: () => [cnt('hut'), 1] },
      { t: 'Postav veterinu', test: () => [cnt('clinic'), 1] },
      { t: 'Vykup další pozemek', test: () => [S.parcels.filter(Boolean).length - 2, 1] },
    ] },
  { name: 'Rodokmen', reward: 4500,
    text: 'Pár šťastných pand ještě není populace. K tomu je potřeba rozmanitost: víc rodů, víc povah, víc mláďat, která si nejsou sestřenicemi.',
    goals: [
      { t: 'Starej se o 8 pand najednou', test: () => [S.pandas.length + S.away.length, 8] },
      { t: 'Přiveď na svět 4 mláďata', test: () => [S.stat.born, 4] },
      { t: 'Získej pověst 60', test: () => [Math.round(S.rep), 60] },
      { t: 'Postav pavilon', test: () => [S.buildings.filter(b => b.type === 'den' && b.lvl > 1).length, 1] },
    ] },
  { name: 'Zpátky do hor', reward: 6000,
    text: 'Kvůli tomuhle stanice vznikla. Vychovat pandu tak dobře, že tě přestane potřebovat. Postav stanici návratu a otevři jim cestu vzhůru.',
    goals: [
      { t: 'Postav stanici návratu', test: () => [cnt('release'), 1] },
      { t: 'Vypusť do hor 3 pandy narozené v údolí', test: () => [S.stat.released, 3] },
    ] },
  { name: 'Legenda údolí', reward: 20000,
    text: 'Příběh je u konce, údolí ne. Nadace má poslední přání: ať o tomhle místě jednou vyprávějí i ti, kdo tu nikdy nebyli. Počítá se všechno od chvíle, kdy skončil příběh.',
    goals: [
      { t: 'Vydělej 300 000 ¥', test: () => [Math.floor(S.post.earned), 300000] },
      { t: 'Přivítej 5 000 návštěvníků', test: () => [Math.floor(S.post.vis), 5000] },
      { t: 'Přiveď na svět 3 mláďata', test: () => [S.post.born, 3] },
      { t: 'Zapůjč 3 pandy do jiných zoo', test: () => [S.post.loaned, 3] },
      { t: 'Uspořádej 3 slavnosti lampionů', test: () => [S.post.fest, 3] },
    ] },
];

// Events: when() decides whether it may happen; a/b are the choices
const EVENTS = [
  { id: 'bloom', title: 'Bambus kvete', when: () => day() > 13 && (cnt('arrow') > 5 || cnt('umbrella') > 5),
    text: () => { const s = cnt('arrow') >= cnt('umbrella') ? 'arrow' : 'umbrella'; S.bloom = s; return `Na stéblech se objevily drobné květy. ${B[s].name} v celém údolí během chvíle odumře a zbudou jen holé pahýly, které znovu obrostou až za několik dní.`; },
    a: { t: 'Objednat náhradní krmení (900 ¥)', cost: 900, f: () => { bloomKill(); S.pandas.forEach(p => p.needs.food = 100); S.buildings.filter(b => b.type === 'feeder').forEach(b => { b.stock = B.feeder.cap; refreshB(b); }); return 'Náklaďák s čerstvým bambusem dorazil ještě před setměním.'; } },
    b: { t: 'Zvládneme to s tím, co máme', f: () => { bloomKill(); return 'Teď se ukáže, jak pestré háje v údolí rostou.'; } } },
  { id: 'photo', title: 'Fotky s pandami', when: () => S.pandas.length > 2,
    text: () => 'Cestovní kancelář nabízí balíček „Obejmi pandu“. Platí předem a velmi dobře. Pandy na objímání cizích lidí nemají názor. Vlastně mají.',
    a: { t: 'Přijmout 2 200 ¥', f: () => { earn(2200, 'other'); S.rep -= 5; S.pandas.forEach(p => { p.needs.peace -= 45; p.needs.energy -= 20; }); return 'Peníze jsou na účtu. Pandy se celé odpoledne otáčejí zády.'; } },
    b: { t: 'Zdvořile odmítnout', f: () => { S.rep += 4; return 'Místní noviny o odmítnutí napsaly hezký sloupek. Pověst roste.'; } } },
  { id: 'storm', title: 'Přívalový déšť', when: () => season() < 3,
    text: () => 'Od západu se žene fronta. Příkopy jsou ucpané listím a svah nad údolím je nasáklý.',
    a: { t: 'Vyčistit odtoky (450 ¥)', cost: 450, f: () => { rain(14); S.buildings.forEach(b => { if (B[b.type].grow) b.stock = Math.min(4, b.stock + 1.5); }); return 'Voda odtekla, kam měla, a bambus po dešti povyrostl.'; } },
    b: { t: 'Přečkat to', f: () => { rain(14); S.pandas.forEach(p => { p.needs.clean -= 50; p.needs.energy -= 15; }); return 'Údolí je samé bláto. Pandy taky.'; } } },
  { id: 'orphan', title: 'Panda bez domova', when: () => S.pandas.length > 3 && S.pandas.length < 16,
    text: () => 'Celníci zabavili mladou pandu z nelegálního převozu. Je vyhublá a nikomu nevěří. Ptají se, jestli máš místo.',
    a: { t: 'Vzít ji k nám', f: () => { const p = mkPanda({ age: 6, trait: ['plachy', pick(['hravy', 'jedlik', 'odolny'])] }); p.from = 'z celnice'; p.needs.food = 15; p.needs.clean = 15; p.sick = 1; addPanda(p, -1, 13.5); S.rep += 6; S.stat.adopted++; return `Jmenuje se ${p.name}. Potřebuje veterináře, jídlo a vlastní pelech.`; } },
    b: { t: 'Teď to nejde', f: () => 'Pandu převezli do stanice o tři údolí dál. Občas na ni pomyslíš.' } },
  { id: 'sponsor', title: 'Štědrý sponzor', when: () => S.pandas.length > 2,
    text: () => { let L = SPONSORS.filter(s => !S.spUsed.includes(s.id)); if (!L.length) { S.spUsed = []; L = SPONSORS; } const s = pick(L); S.spUsed.push(s.id); S.spon = pick(S.pandas).id; S.sp = s.id; return _t(s.pitch, { n: panda(S.spon).name, m: fmt(s.pay), x: _t(s.name) }); },
    a: { t: 'Umění kompromisu', f: () => { const s = SPONSORS.find(q => q.id === S.sp), p = panda(S.spon); if (p) rename(p, s.name); earn(s.pay, 'other'); S.rep -= 3; return s.yes; } },
    b: { t: 'Jméno není na prodej', f: () => { S.rep += 3; return pick(SPONSOR_NO); } } },
  { id: 'epidemic', title: 'Pandí epidemie', when: () => S.pandas.length >= 8 && S.t - S.epiLast > 24 * 24,
    text: () => { S.epiLast = S.t; const L = S.pandas.filter(p => stage(p) !== 'infant' && !p.sick).sort(() => rand() - .5).slice(0, Math.ceil(S.pandas.length / 2)); L.forEach(p => { p.sick = 1; stop(p); }); log('cross', `Pandí epidemie. Onemocněly: ${L.map(p => p.name).join(', ')}.`); return `Ráno nikdo nevyběhl k bambusu. Kýchá polovina údolí: ${L.map(p => p.name).join(', ')}. Je to pandí chřipka, ošklivá, ale léčitelná. Záleží na rychlosti.`; },
    a: { t: 'Vyhlásit karanténu (1 200 ¥)', cost: 1200, f: () => { S.epi = { end: S.t + 72, free: 1 }; return 'Tři dny je tu veterinární tým ve dne v noci. Nákaza se dál nešíří a léčení je po tu dobu zdarma. Nemocné najdeš v seznamu pand.'; } },
    b: { t: 'Léčit je postupně', f: () => { S.epi = { end: S.t + 72, free: 0 }; return 'Tři dny se nákaza může šířit dál. Čím dřív nemocné vyléčíš, tím líp. Najdeš je v seznamu pand.'; } } },
  { id: 'heat', title: 'Vlna veder', when: () => season() === 1,
    text: () => 'Pandy mají kožich stavěný do mrazu a předpověď ukazuje tři dny přes třicet stupňů.',
    a: { t: 'Koupit ledové bloky (350 ¥)', cost: 350, f: () => { S.pandas.forEach(p => { p.needs.fun += 45; p.needs.energy += 20; }); return 'Panda, která objímá metrový kus ledu, je zřejmě nejšťastnější tvor na planetě.'; } },
    b: { t: 'Mají přece stín', f: () => { S.pandas.forEach(p => { p.needs.energy -= 35; if (!cnt('pond')) p.needs.clean -= 30; }); return 'Údolí na tři dny ztichlo. Všichni leží.'; } } },
  { id: 'audit', title: 'Inspekce z nadace', when: () => day() > 8,
    text: () => 'Paní Čou z nadace přijela bez ohlášení, s deskami a bez úsměvu. Chce vidět pandy, ne tabulky.',
    a: { t: 'Provést ji údolím', f: () => { if (avgMood() >= 68) { earn(1800, 'grant'); S.rep += 5; return 'Odjela s chlupy na saku a schválila mimořádnou dotaci 1 800 ¥.'; } S.rep -= 6; return '„Vrátím se,“ řekla a něco si dlouho psala. Pandám se tu nedaří dost dobře.'; } } },
  { id: 'film', title: 'Dokumentaristé', when: () => S.pandas.length > 3,
    text: () => 'Televizní štáb chce týden natáčet z houští. Slibují, že o nich nebudete vědět. To slibují vždycky.',
    a: { t: 'Pustit je dovnitř', f: () => { S.rep += 9; S.pandas.forEach(p => p.needs.peace -= 30); return 'Díl vidělo devět milionů lidí. Pověst stanice výrazně vzrostla, klid utrpěl.'; } },
    b: { t: 'Dát přednost klidu', f: () => { S.pandas.forEach(p => p.needs.peace += 20); return 'Štáb odjel natáčet jeřáby. V údolí je ticho.'; } } },
  { id: 'volun', title: 'Dobrovolníci', when: () => day() > 4,
    text: () => 'Skupina studentek a studentů lesnictví má volný víkend a vlastní rýče.',
    a: { t: 'Ať zalijí bambus', f: () => { S.buildings.forEach(b => { if (B[b.type].grow) { b.stock = 4; refreshB(b); } }); return 'Všechen bambus je v plné síle.'; } },
    b: { t: 'Ať uklidí a pohrají si', f: () => { S.poops = []; S.pandas.forEach(p => { p.needs.fun += 30; p.needs.clean += 25; }); return 'Údolí se blýská a pandy jsou příjemně unavené.'; } } },
];
// Sponsors: {n} panda, {m} amount, {x} new name. None repeats until all of them have appeared.
const SPONSORS = [
  { id: 'noodle', pay: 2600, name: 'Turbo Nudle', pitch: 'Výrobce instantních nudlí dá {m} ¥, když se {n} bude nově jmenovat „{x}“.', yes: 'Smlouva podepsána. Panda si změny nevšimla. Přejmenovat ji můžeš kdykoli, smlouvu nikdo nečetl.' },
  { id: 'bank', pay: 3400, name: 'Fixní Sazba', pitch: 'Banka Jistota a syn hledá tvář hypoték. Nabízí {m} ¥ a jméno „{x}“ pro pandu, která teď slyší na {n}.', yes: 'Banka je nadšená. Panda se stala nejstabilnějším prvkem jejich portfolia.' },
  { id: 'bed', pay: 2900, name: 'Paměťová Pěna', pitch: 'Matrace Dřímota sledují, jak {n} spí, a pláčou dojetím. Dají {m} ¥, když se bude jmenovat „{x}“.', yes: 'K platbě přibalili matraci pro velikost XXL. Během hodiny byla rozkousaná.' },
  { id: 'phone', pay: 3100, name: 'Neomezená Data', pitch: 'Operátor Signálek slibuje {m} ¥ a plné pokrytí údolí. Stačí, aby se {n} jmenovala „{x}“.', yes: 'Peníze přišly hned, signál prý příští rok.' },
  { id: 'cat', pay: 2400, name: 'Kočka', pitch: 'Granule Mňamka si spletly databázi zvířat. Trvají na tom, že {n} se má za {m} ¥ jmenovat „{x}“.', yes: 'V kampani stojí: „I vaše kočka může vyrůst.“ Právníci jsou nervózní.' },
  { id: 'paper', pay: 3600, name: 'Třívrstvá Něha', pitch: 'Toaletní papír Obláček nabízí nejvíc ze všech: {m} ¥. Má to háček, {n} by se jmenovala „{x}“.', yes: 'Dostali jste i zásobu papíru na dvanáct let. Ošetřovatelé mají slzy v očích.' },
  { id: 'robot', pay: 3000, name: 'Šmejďa 3000', pitch: 'Výrobce robotických vysavačů tvrdí, že {n} se po údolí pohybuje úplně stejně jako jejich výrobek. Za {m} ¥ by to byl „{x}“.', yes: 'Přivezli i jeden vysavač na zkoušku. Vydržel čtyři minuty, pak si na něj panda sedla.' },
  { id: 'energy', pay: 2800, name: 'Zubr Max', pitch: 'Energetický nápoj Zubr Max hledá sportovní hvězdu. {n} zrovna spí. Přesto nabízejí {m} ¥ za jméno „{x}“.', yes: 'Reklama má spící pandu a nápis „Ještě pět minut“. Prodeje se zdvojnásobily.' },
  { id: 'realty', pay: 3300, name: 'Dva Plus Kk', pitch: 'Realitka Čtyři stěny viděla tvoje obydlí a chce {n} do inzerátů. {m} ¥, jméno „{x}“, provize v ceně.', yes: 'V inzerátu stojí „klidná lokalita, sousedé žvýkají“. Volalo už osmdesát zájemců.' },
  { id: 'lock', pay: 2700, name: 'Heslo123', pitch: 'Firma Pevný Zámek dělá osvětu o bezpečných heslech. Za {m} ¥ chce, aby {n} dostala odstrašující jméno „{x}“.', yes: 'Kampaň funguje. Hned po ní si heslo změnilo dvacet tisíc lidí. Většinou na Panda123.' },
  { id: 'stream', pay: 3200, name: 'Další Díl', pitch: 'Streamovací služba chce živý přenos toho, jak {n} žvýká. Dají {m} ¥ a jméno „{x}“.', yes: 'Přenos má lepší sledovanost než jejich seriály. Kritici chválí pomalé tempo.' },
  { id: 'tooth', pay: 2500, name: 'Bílý Úsměv', pitch: 'Zubní pasta Perlička obdivuje, co {n} dokáže s bambusem. {m} ¥ za jméno „{x}“ a jednu fotku se zuby.', yes: 'Fotka se povedla na sto dvanáctý pokus. Fotografka si vzala dovolenou.' },
];
const SPONSOR_NO = ['Zástupce firmy odešel s nepořízenou a s magnetkou pandy. Pověst stanice o kousek vzrostla.', 'Místní noviny otiskly titulek „Panda, kterou nekoupíš“. Pěkné.', 'Dárkový koš dorazil stejně. Prý se to u slušných lidí tak dělá.'];
const ZOOS = ['Zoo U Tří lip', 'Zoo Severní přístav', 'Zoo Zelený ostrov', 'Safari Sluneční pláň', 'Horská zoo Sněženka', 'Zoo Stříbrné jezero'];
const LOAN = { max: 2, chapter: 3 }; // unlocks at the start of chapter four
const WILD = [
  n => `Fotopast ve 2 400 metrech zachytila pandu ${n}. Zírá přímo do objektivu a žvýká.`,
  n => `Strážci našli čerstvé stopy. Podle vysílačky patří pandě ${n}. Daří se jí dobře.`,
  n => `${n} si prý zabrala jeskyni s výhledem na celé údolí. Vaše údolí.`,
];
