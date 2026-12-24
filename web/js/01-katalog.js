/* Einkauf – Bereiche, Abteilungen und Artikel. Die Kürzel der Abteilungen sind im LifePilot-Vertrag «*.shopping-list.v1» festgelegt. */
const BEREICHE = [['le', 'Lebensmittel'], ['hh', 'Haushalt'], ['dr', 'Drogerie und Apotheke'], ['kl', 'Kleider'], ['el', 'Elektronik'], ['bm', 'Baumarkt und Möbel'], ['so', 'Büro und anderes']];
// Kürzel: [Bereich, Name, Farbton, Symbol für unbekannte Artikel]
const ABT = {
  fg: ['le', 'Früchte und Gemüse', 145, '🥦'], bb: ['le', 'Brot und Backwaren', 62, '🥖'], mk: ['le', 'Milch, Käse und Eier', 240, '🧀'], ff: ['le', 'Fleisch und Fisch', 18, '🥩'],
  vk: ['le', 'Vorrat und Konserven', 45, '🥫'], gs: ['le', 'Gewürze und Saucen', 35, '🧂'], as: ['le', 'Asia und Tamil', 80, '🍛'], ss: ['le', 'Süsses und Snacks', 340, '🍫'],
  gt: ['le', 'Getränke', 200, '🥤'], tk: ['le', 'Tiefkühl', 225, '🧊'],
  hh: ['hh', 'Haushalt', 265, '🧽'], dh: ['dr', 'Drogerie und Hygiene', 310, '🧴'], ap: ['dr', 'Apotheke', 165, '💊'],
  kl: ['kl', 'Kleider und Schuhe', 290, '👕'], el: ['el', 'Elektronik und Geräte', 255, '🔌'], bm: ['bm', 'Baumarkt und Garten', 50, '🔨'], mo: ['bm', 'Möbel und Wohnen', 30, '🪑'],
  bu: ['so', 'Büro und Papeterie', 215, '✏️'], ti: ['so', 'Tier und Baby', 95, '🐾'], so: ['so', 'Sonstiges', 270, '📦'],
};
const ARTIKEL_TXT = `fg:🍎 Äpfel,🍐 Birnen,🍌 Bananen,🍊 Orangen,🍊 Mandarinen,🍋 Zitronen,🍋 Limetten,🍇 Trauben,🍓 Erdbeeren,🫐 Beeren,🥝 Kiwi,🍍 Ananas,🥭 Mango,🥑 Avocado,🍅 Tomaten,🥔 Kartoffeln,🥕 Rüebli,🧅 Zwiebeln,🧄 Knoblauch,🫚 Ingwer,🥬 Salat,🥬 Nüsslisalat,🥬 Spinat,🥬 Kabis,🥬 Lauch,🥦 Broccoli,🥦 Blumenkohl,🥒 Gurke,🥒 Zucchetti,🫑 Peperoni,🍆 Auberginen,🍄 Champignons,🎃 Kürbis,🌿 Kräuter
bb:🍞 Brot,🍞 Toastbrot,🥖 Bürli,🥐 Gipfeli,🥨 Zopf,🫓 Wraps,🥣 Mehl,🧁 Backpulver,🧁 Hefe
mk:🥛 Milch,🥣 Joghurt,🥣 Skyr,🥣 Quark,🧀 Käse,🧀 Reibkäse,🧀 Mozzarella,🧀 Feta,🧈 Butter,🥛 Rahm,🥚 Eier,🫘 Tofu
ff:🍗 Poulet,🥩 Rindfleisch,🥩 Hackfleisch,🥩 Schweinefleisch,🥩 Lamm,🥓 Speck,🥓 Schinken,🌭 Cervelat,🌭 Wurst,🐟 Fisch,🐟 Lachs,🐟 Thon,🦐 Crevetten
vk:🍚 Reis,🍝 Teigwaren,🍝 Spaghetti,🥣 Haferflocken,🥣 Müesli,🥣 Couscous,🫘 Linsen,🫘 Kichererbsen,🫘 Bohnen,🥫 Pelati,🥫 Tomatenpüree,🌽 Mais,🫒 Olivenöl,🫒 Rapsöl,🍯 Honig,🍓 Konfitüre,🥜 Erdnussbutter,🥜 Nüsse,🍬 Zucker
gs:🧂 Salz,🌶️ Pfeffer,🌶️ Paprika,🌿 Oregano,🍶 Essig,🍶 Sojasauce,🍅 Ketchup,🥫 Senf,🥫 Mayonnaise,🥣 Bouillon,🥗 Salatsauce
as:🥥 Kokosmilch,🍛 Currypulver,🌿 Curryblätter,🌶️ Chilipulver,🟡 Kurkuma,🌱 Kreuzkümmel,🌱 Senfkörner,🟤 Tamarinde,🫘 Urad Dal,🫘 Toor Dal,🍚 Idli-Reis,🍚 Reismehl,🫓 Roti,🧈 Ghee,🥭 Mango-Pickle
ss:🍫 Schokolade,🍪 Guetzli,🥔 Chips,🍿 Popcorn,🍬 Gummibärli,🍨 Glace
gt:💧 Mineralwasser,☕ Kaffee,🍵 Tee,🧃 Orangensaft,🧃 Apfelsaft,🥤 Cola,🍺 Bier,🍷 Wein,🍹 Sirup
tk:🥦 Tiefkühlgemüse,🫐 Tiefkühlbeeren,🍕 Pizza,🍟 Pommes frites,🐟 Fischstäbli
hh:🧻 WC-Papier,🧻 Haushaltpapier,🧼 Seife,🧽 Abwaschmittel,🧽 Schwämme,🫧 Geschirrspültabs,🧂 Regeneriersalz,🧺 Waschmittel,🧺 Weichspüler,🧴 Allzweckreiniger,🚽 WC-Reiniger,🚿 Badreiniger,🧴 Entkalker,🪟 Glasreiniger,🗑️ Abfallsäcke,🗑️ Kompostsäcke,🧤 Gummihandschuhe,🧹 Besen,🪣 Putzlappen,📃 Backpapier,🫙 Alufolie,🫙 Frischhaltefolie,🫙 Gefrierbeutel,🕯️ Kerzen,🔥 Zündhölzer
dh:🪥 Zahnpasta,🪥 Zahnbürste,🪥 Zahnseide,🧴 Shampoo,🧴 Duschgel,🧴 Deo,🧴 Handcreme,🧴 Bodylotion,☀️ Sonnencreme,🪒 Rasierklingen,🫧 Rasierschaum,🤧 Taschentücher,👂 Wattestäbchen,💇 Haargel
ap:💊 Schmerztabletten,🩹 Pflaster,🧴 Desinfektionsmittel,🤧 Nasenspray,🍬 Halstabletten,🌡️ Fiebermesser,💊 Vitamine,🩹 Verbandsmaterial
kl:👕 T-Shirt,👔 Hemd,🧥 Jacke,🧶 Pullover,👖 Hose,👖 Jeans,🩲 Unterwäsche,🧦 Socken,👟 Turnschuhe,👞 Halbschuhe,🥾 Wanderschuhe,🧤 Handschuhe,🧣 Schal,🧢 Mütze,👔 Krawatte,👖 Gürtel,🩳 Sporthose,🧥 Anzug
el:🔋 Batterien,💡 Glühbirne,🔌 Ladekabel,🔌 Ladegerät,🔌 Mehrfachstecker,🎧 Kopfhörer,💾 USB-Stick,💽 Externe Festplatte,🌐 Netzwerkkabel,🖨️ Druckerpatronen,🖱️ Maus,⌨️ Tastatur,📱 Handyhülle,🧊 Tiefkühler,☕ Wasserkocher,🌀 Staubsauger,🌀 Staubsaugerbeutel
bm:🔩 Schrauben,🔩 Dübel,🔨 Hammer,🪛 Schraubenzieher,📏 Meter,🧻 Klebeband,🧴 Leim,🎨 Farbe,🖌️ Pinsel,🪜 Leiter,🪴 Blumenerde,🪴 Zimmerpflanze,🪝 Haken
mo:🪑 Stuhl,🛋️ Sofa,🛏️ Matratze,🛏️ Bettwäsche,🛏️ Kissen,🛁 Frottiertücher,💡 Lampe,🗄️ Regal,🗄️ Aufbewahrungsbox,🪞 Spiegel,🖼️ Bilderrahmen,🍽️ Teller,🥛 Gläser,🍴 Besteck,🍳 Bratpfanne,🍲 Pfanne,🔪 Messer
bu:📄 Druckerpapier,✏️ Schreibzeug,📓 Notizheft,✉️ Couverts,✉️ Briefmarken,📎 Büroklammern,📁 Ordner
ti:🐾 Tierfutter,🍼 Windeln
so:🎁 Geschenk,🎁 Geschenkpapier,💐 Blumen,🎉 Karte`;
const ARTIKEL = ARTIKEL_TXT.split('\n').flatMap(z => { const [c, l] = [z.slice(0, 2), z.slice(3)]; return l.split(',').map(x => { const i = x.indexOf(' '); return { n: x.slice(i + 1), e: x.slice(0, i), c }; }); });
// Unbekannte Artikel: Abteilung aus dem Wort ableiten (erste passende Regel gilt); sonst «Sonstiges», jederzeit änderbar.
const RATEN = [[/schuh|stiefel|sandale|hemd|shirt|hose|jeans|jacke|mantel|pulli|pullover|socke|strumpf|mütze|gürtel|kleid|anzug|pyjama|unterhos|boxer/i, 'kl'],
  [/kabel|adapter|akku|batterie|usb|hdmi|laptop|tablet|drucker|router|fernseher|monitor|lautsprecher|kopfhörer|ssd|festplatte|gefrierschrank|kühlschrank|mixer|toaster|staubsauger/i, 'el'],
  [/tablette|salbe|verband|pflaster|medikament|tropfen|hustensirup|vitamin/i, 'ap'], [/zahn|shampoo|creme|lotion|rasier|deo|parfum|kosmetik|haar/i, 'dh'],
  [/putz|reinig|wasch|spül|abfall|kehricht|schwamm|lappen|besen|papier$/i, 'hh'], [/schraub|dübel|bohr|säge|hammer|zange|farbe|lack|silikon|dichtung|erde|dünger|werkzeug/i, 'bm'],
  [/stuhl|tisch|schrank|regal|matratze|kissen|decke|teppich|lampe|vorhang|pfanne|teller|tasse|glas$|gläser|besteck|box/i, 'mo'], [/stift|heft|couvert|ordner|toner|büro/i, 'bu'],
  [/tiefkühl|glace/i, 'tk'], [/brot|bürli|zopf|gipfel|mehl/i, 'bb'], [/milch|käse|joghurt|quark|rahm|butter|eier|mozzarella/i, 'mk'], [/poulet|fleisch|fisch|lachs|wurst|speck|schinken|filet|steak|braten|hack/i, 'ff'],
  [/masala|curry|dal\b|tamarind|kokos/i, 'as'], [/sauce|gewürz|salz|pfeffer|essig/i, 'gs'], [/schoggi|schoko|guetzli|chips|bonbon/i, 'ss'], [/wasser|saft|bier|wein|tee\b|kaffee|sirup/i, 'gt'],
  [/apfel|äpfel|salat|gemüse|beere|kohl|kraut|rüebli|tomate|kartoffel|zwiebel|frucht/i, 'fg'], [/reis|nudel|pasta|teigwaren|öl$|linsen|bohnen|nüsse|büchse/i, 'vk'], [/hund|katze|futter|baby|windel/i, 'ti']];
if (typeof module !== 'undefined') module.exports = { BEREICHE, ABT, ARTIKEL, RATEN };
