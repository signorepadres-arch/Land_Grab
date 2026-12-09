// Structured geography data. Prompts are generated from these tables so the
// answer lists stay consistent (e.g. "a country in Europe" and "a country that
// starts with S" both use the same spellings and aliases).
import type { Prompt } from "./types";

type Cont = "AF" | "AS" | "EU" | "NA" | "SA" | "OC";

// [name, continents, ...aliases]
const COUNTRIES: [string, Cont[], ...string[]][] = [
  ["Afghanistan", ["AS"]],
  ["Albania", ["EU"]],
  ["Algeria", ["AF"]],
  ["Andorra", ["EU"]],
  ["Angola", ["AF"]],
  ["Antigua and Barbuda", ["NA"], "Antigua"],
  ["Argentina", ["SA"]],
  ["Armenia", ["AS", "EU"]],
  ["Australia", ["OC"]],
  ["Austria", ["EU"]],
  ["Azerbaijan", ["AS", "EU"]],
  ["Bahamas", ["NA"], "The Bahamas"],
  ["Bahrain", ["AS"]],
  ["Bangladesh", ["AS"]],
  ["Barbados", ["NA"]],
  ["Belarus", ["EU"]],
  ["Belgium", ["EU"]],
  ["Belize", ["NA"]],
  ["Benin", ["AF"]],
  ["Bhutan", ["AS"]],
  ["Bolivia", ["SA"]],
  ["Bosnia and Herzegovina", ["EU"], "Bosnia", "Bosnia Herzegovina"],
  ["Botswana", ["AF"]],
  ["Brazil", ["SA"], "Brasil"],
  ["Brunei", ["AS"]],
  ["Bulgaria", ["EU"]],
  ["Burkina Faso", ["AF"]],
  ["Burundi", ["AF"]],
  ["Cabo Verde", ["AF"], "Cape Verde"],
  ["Cambodia", ["AS"]],
  ["Cameroon", ["AF"]],
  ["Canada", ["NA"]],
  ["Central African Republic", ["AF"], "CAR"],
  ["Chad", ["AF"]],
  ["Chile", ["SA"]],
  ["China", ["AS"], "People's Republic of China", "PRC"],
  ["Colombia", ["SA"]],
  ["Comoros", ["AF"]],
  ["Republic of the Congo", ["AF"], "Congo", "Congo-Brazzaville", "Congo Brazzaville"],
  ["Democratic Republic of the Congo", ["AF"], "DR Congo", "DRC", "Congo-Kinshasa", "Congo Kinshasa", "Zaire"],
  ["Costa Rica", ["NA"]],
  ["Côte d'Ivoire", ["AF"], "Ivory Coast", "Cote d'Ivoire"],
  ["Croatia", ["EU"]],
  ["Cuba", ["NA"]],
  ["Cyprus", ["EU", "AS"]],
  ["Czechia", ["EU"], "Czech Republic"],
  ["Denmark", ["EU"]],
  ["Djibouti", ["AF"]],
  ["Dominica", ["NA"]],
  ["Dominican Republic", ["NA"]],
  ["Ecuador", ["SA"]],
  ["Egypt", ["AF", "AS"]],
  ["El Salvador", ["NA"], "Salvador"],
  ["Equatorial Guinea", ["AF"]],
  ["Eritrea", ["AF"]],
  ["Estonia", ["EU"]],
  ["Eswatini", ["AF"], "Swaziland"],
  ["Ethiopia", ["AF"]],
  ["Fiji", ["OC"]],
  ["Finland", ["EU"]],
  ["France", ["EU"]],
  ["Gabon", ["AF"]],
  ["Gambia", ["AF"], "The Gambia"],
  ["Georgia", ["AS", "EU"]],
  ["Germany", ["EU"], "Deutschland"],
  ["Ghana", ["AF"]],
  ["Greece", ["EU"]],
  ["Grenada", ["NA"]],
  ["Guatemala", ["NA"]],
  ["Guinea", ["AF"]],
  ["Guinea-Bissau", ["AF"], "Guinea Bissau"],
  ["Guyana", ["SA"]],
  ["Haiti", ["NA"]],
  ["Honduras", ["NA"]],
  ["Hungary", ["EU"]],
  ["Iceland", ["EU"]],
  ["India", ["AS"]],
  ["Indonesia", ["AS"]],
  ["Iran", ["AS"], "Persia"],
  ["Iraq", ["AS"]],
  ["Ireland", ["EU"], "Republic of Ireland", "Eire"],
  ["Israel", ["AS"]],
  ["Italy", ["EU"], "Italia"],
  ["Jamaica", ["NA"]],
  ["Japan", ["AS"]],
  ["Jordan", ["AS"]],
  ["Kazakhstan", ["AS", "EU"]],
  ["Kenya", ["AF"]],
  ["Kiribati", ["OC"]],
  ["Kosovo", ["EU"]],
  ["Kuwait", ["AS"]],
  ["Kyrgyzstan", ["AS"], "Kyrgyz Republic"],
  ["Laos", ["AS"]],
  ["Latvia", ["EU"]],
  ["Lebanon", ["AS"]],
  ["Lesotho", ["AF"]],
  ["Liberia", ["AF"]],
  ["Libya", ["AF"]],
  ["Liechtenstein", ["EU"]],
  ["Lithuania", ["EU"]],
  ["Luxembourg", ["EU"]],
  ["Madagascar", ["AF"]],
  ["Malawi", ["AF"]],
  ["Malaysia", ["AS"]],
  ["Maldives", ["AS"]],
  ["Mali", ["AF"]],
  ["Malta", ["EU"]],
  ["Marshall Islands", ["OC"]],
  ["Mauritania", ["AF"]],
  ["Mauritius", ["AF"]],
  ["Mexico", ["NA"]],
  ["Micronesia", ["OC"]],
  ["Moldova", ["EU"]],
  ["Monaco", ["EU"]],
  ["Mongolia", ["AS"]],
  ["Montenegro", ["EU"]],
  ["Morocco", ["AF"]],
  ["Mozambique", ["AF"]],
  ["Myanmar", ["AS"], "Burma"],
  ["Namibia", ["AF"]],
  ["Nauru", ["OC"]],
  ["Nepal", ["AS"]],
  ["Netherlands", ["EU"], "Holland", "The Netherlands"],
  ["New Zealand", ["OC"]],
  ["Nicaragua", ["NA"]],
  ["Niger", ["AF"]],
  ["Nigeria", ["AF"]],
  ["North Korea", ["AS"], "DPRK"],
  ["North Macedonia", ["EU"], "Macedonia"],
  ["Norway", ["EU"]],
  ["Oman", ["AS"]],
  ["Pakistan", ["AS"]],
  ["Palau", ["OC"]],
  ["Palestine", ["AS"]],
  ["Panama", ["NA"]],
  ["Papua New Guinea", ["OC"], "PNG"],
  ["Paraguay", ["SA"]],
  ["Peru", ["SA"]],
  ["Philippines", ["AS"], "The Philippines"],
  ["Poland", ["EU"]],
  ["Portugal", ["EU"]],
  ["Qatar", ["AS"]],
  ["Romania", ["EU"]],
  ["Russia", ["EU", "AS"], "Russian Federation"],
  ["Rwanda", ["AF"]],
  ["Saint Kitts and Nevis", ["NA"], "St Kitts and Nevis", "St Kitts", "Saint Kitts"],
  ["Saint Lucia", ["NA"], "St Lucia"],
  ["Saint Vincent and the Grenadines", ["NA"], "St Vincent and the Grenadines", "Saint Vincent", "St Vincent"],
  ["Samoa", ["OC"]],
  ["San Marino", ["EU"]],
  ["São Tomé and Príncipe", ["AF"], "Sao Tome and Principe", "Sao Tome"],
  ["Saudi Arabia", ["AS"]],
  ["Senegal", ["AF"]],
  ["Serbia", ["EU"]],
  ["Seychelles", ["AF"]],
  ["Sierra Leone", ["AF"]],
  ["Singapore", ["AS"]],
  ["Slovakia", ["EU"]],
  ["Slovenia", ["EU"]],
  ["Solomon Islands", ["OC"]],
  ["Somalia", ["AF"]],
  ["South Africa", ["AF"]],
  ["South Korea", ["AS"], "Korea", "Republic of Korea"],
  ["South Sudan", ["AF"]],
  ["Spain", ["EU"], "España"],
  ["Sri Lanka", ["AS"], "Ceylon"],
  ["Sudan", ["AF"]],
  ["Suriname", ["SA"], "Surinam"],
  ["Sweden", ["EU"]],
  ["Switzerland", ["EU"]],
  ["Syria", ["AS"]],
  ["Taiwan", ["AS"]],
  ["Tajikistan", ["AS"]],
  ["Tanzania", ["AF"]],
  ["Thailand", ["AS"], "Siam"],
  ["Timor-Leste", ["AS"], "East Timor", "Timor Leste"],
  ["Togo", ["AF"]],
  ["Tonga", ["OC"]],
  ["Trinidad and Tobago", ["NA"], "Trinidad"],
  ["Tunisia", ["AF"]],
  ["Turkey", ["AS", "EU"], "Türkiye", "Turkiye"],
  ["Turkmenistan", ["AS"]],
  ["Tuvalu", ["OC"]],
  ["Uganda", ["AF"]],
  ["Ukraine", ["EU"]],
  ["United Arab Emirates", ["AS"], "UAE", "Emirates"],
  ["United Kingdom", ["EU"], "UK", "Great Britain", "Britain", "England", "Scotland", "Wales"],
  ["United States", ["NA"], "USA", "US", "United States of America", "America"],
  ["Uruguay", ["SA"]],
  ["Uzbekistan", ["AS"]],
  ["Vanuatu", ["OC"]],
  ["Vatican City", ["EU"], "Vatican", "Holy See"],
  ["Venezuela", ["SA"]],
  ["Vietnam", ["AS"], "Viet Nam"],
  ["Yemen", ["AS"]],
  ["Zambia", ["AF"]],
  ["Zimbabwe", ["AF"]],
];

const byName = new Map(COUNTRIES.map((c) => [c[0], c]));
const spellings = (name: string): string[] => {
  const c = byName.get(name);
  if (!c) throw new Error(`Unknown country in geo data: ${name}`);
  return [c[0], ...(c.slice(2) as string[])];
};
const entry = (names: string[]) => names.join("|");
const list = (names: string[], extra: Record<string, string[]> = {}) =>
  names.map((n) => entry([...spellings(n), ...(extra[n] ?? [])])).join("; ");

const CONTINENTS: [Cont, string, 1 | 2 | 3][] = [
  ["AF", "Africa", 1],
  ["AS", "Asia", 1],
  ["EU", "Europe", 1],
  ["NA", "North America (including Central America and the Caribbean)", 2],
  ["SA", "South America", 1],
  ["OC", "Oceania", 2],
];

// Land borders (plus well-known overseas-territory borders, e.g. France–Brazil).
const BORDERS: [string, string[], 1 | 2 | 3][] = [
  ["Russia", ["Norway", "Finland", "Estonia", "Latvia", "Lithuania", "Poland", "Belarus", "Ukraine", "Georgia", "Azerbaijan", "Kazakhstan", "China", "Mongolia", "North Korea"], 1],
  ["China", ["Russia", "Mongolia", "Kazakhstan", "Kyrgyzstan", "Tajikistan", "Afghanistan", "Pakistan", "India", "Nepal", "Bhutan", "Myanmar", "Laos", "Vietnam", "North Korea"], 1],
  ["Brazil", ["Uruguay", "Argentina", "Paraguay", "Bolivia", "Peru", "Colombia", "Venezuela", "Guyana", "Suriname", "France"], 1],
  ["Germany", ["Denmark", "Poland", "Czechia", "Austria", "Switzerland", "France", "Luxembourg", "Belgium", "Netherlands"], 1],
  ["Austria", ["Germany", "Czechia", "Slovakia", "Hungary", "Slovenia", "Italy", "Switzerland", "Liechtenstein"], 2],
  ["Turkey", ["Greece", "Bulgaria", "Georgia", "Armenia", "Azerbaijan", "Iran", "Iraq", "Syria"], 2],
  ["Democratic Republic of the Congo", ["Republic of the Congo", "Central African Republic", "South Sudan", "Uganda", "Rwanda", "Burundi", "Tanzania", "Zambia", "Angola"], 3],
  ["Argentina", ["Chile", "Bolivia", "Paraguay", "Brazil", "Uruguay"], 2],
  ["Peru", ["Ecuador", "Colombia", "Brazil", "Bolivia", "Chile"], 2],
  ["Afghanistan", ["Iran", "Turkmenistan", "Uzbekistan", "Tajikistan", "China", "Pakistan"], 3],
  ["Kazakhstan", ["Russia", "China", "Kyrgyzstan", "Uzbekistan", "Turkmenistan"], 3],
  ["South Africa", ["Namibia", "Botswana", "Zimbabwe", "Mozambique", "Eswatini", "Lesotho"], 2],
  ["Saudi Arabia", ["Jordan", "Iraq", "Kuwait", "Qatar", "United Arab Emirates", "Oman", "Yemen"], 2],
  ["Ukraine", ["Russia", "Belarus", "Poland", "Slovakia", "Hungary", "Romania", "Moldova"], 2],
  ["France", ["Belgium", "Luxembourg", "Germany", "Switzerland", "Italy", "Monaco", "Spain", "Andorra", "Brazil", "Suriname", "Netherlands"], 1],
  ["Serbia", ["Hungary", "Romania", "Bulgaria", "North Macedonia", "Kosovo", "Montenegro", "Bosnia and Herzegovina", "Croatia"], 2],
  ["Poland", ["Germany", "Czechia", "Slovakia", "Ukraine", "Belarus", "Lithuania", "Russia"], 2],
  ["Iran", ["Iraq", "Turkey", "Armenia", "Azerbaijan", "Turkmenistan", "Afghanistan", "Pakistan"], 2],
  ["Sudan", ["Egypt", "Libya", "Chad", "Central African Republic", "South Sudan", "Ethiopia", "Eritrea"], 3],
  ["Tanzania", ["Kenya", "Uganda", "Rwanda", "Burundi", "Democratic Republic of the Congo", "Zambia", "Malawi", "Mozambique"], 3],
  ["India", ["Pakistan", "China", "Nepal", "Bhutan", "Bangladesh", "Myanmar", "Afghanistan"], 1],
  ["Hungary", ["Austria", "Slovakia", "Ukraine", "Romania", "Serbia", "Croatia", "Slovenia"], 2],
  ["Switzerland", ["Germany", "France", "Italy", "Austria", "Liechtenstein"], 2],
  ["Spain", ["France", "Portugal", "Andorra", "Morocco", "United Kingdom"], 2],
  ["Mexico", ["United States", "Guatemala", "Belize"], 1],
  ["Chile", ["Peru", "Bolivia", "Argentina"], 2],
  ["Colombia", ["Venezuela", "Brazil", "Peru", "Ecuador", "Panama"], 2],
  ["Bolivia", ["Brazil", "Paraguay", "Argentina", "Chile", "Peru"], 2],
  ["Venezuela", ["Colombia", "Brazil", "Guyana"], 2],
  ["Italy", ["France", "Switzerland", "Austria", "Slovenia", "San Marino", "Vatican City"], 2],
  ["Belgium", ["France", "Luxembourg", "Germany", "Netherlands"], 2],
  ["Romania", ["Hungary", "Serbia", "Bulgaria", "Moldova", "Ukraine"], 2],
  ["Czechia", ["Germany", "Poland", "Slovakia", "Austria"], 2],
  ["Belarus", ["Russia", "Ukraine", "Poland", "Lithuania", "Latvia"], 2],
  ["Croatia", ["Slovenia", "Hungary", "Serbia", "Bosnia and Herzegovina", "Montenegro"], 2],
  ["Greece", ["Albania", "North Macedonia", "Bulgaria", "Turkey"], 2],
  ["Norway", ["Sweden", "Finland", "Russia"], 2],
  ["Finland", ["Sweden", "Norway", "Russia"], 2],
  ["Egypt", ["Libya", "Sudan", "Israel", "Palestine"], 2],
  ["Iraq", ["Iran", "Turkey", "Syria", "Jordan", "Saudi Arabia", "Kuwait"], 2],
  ["Israel", ["Lebanon", "Syria", "Jordan", "Egypt", "Palestine"], 2],
  ["Pakistan", ["India", "China", "Afghanistan", "Iran"], 2],
  ["Thailand", ["Myanmar", "Laos", "Cambodia", "Malaysia"], 2],
  ["Vietnam", ["China", "Laos", "Cambodia"], 2],
  ["Myanmar", ["Bangladesh", "India", "China", "Laos", "Thailand"], 3],
  ["Uzbekistan", ["Kazakhstan", "Kyrgyzstan", "Tajikistan", "Afghanistan", "Turkmenistan"], 3],
  ["Nigeria", ["Benin", "Niger", "Chad", "Cameroon"], 3],
  ["Kenya", ["Ethiopia", "Somalia", "South Sudan", "Uganda", "Tanzania"], 3],
  ["Ethiopia", ["Eritrea", "Djibouti", "Somalia", "Kenya", "South Sudan", "Sudan"], 3],
  ["Zambia", ["Democratic Republic of the Congo", "Tanzania", "Malawi", "Mozambique", "Zimbabwe", "Botswana", "Namibia", "Angola"], 3],
  ["Niger", ["Algeria", "Libya", "Chad", "Nigeria", "Benin", "Burkina Faso", "Mali"], 3],
  ["Mali", ["Algeria", "Niger", "Burkina Faso", "Côte d'Ivoire", "Guinea", "Senegal", "Mauritania"], 3],
  ["Libya", ["Egypt", "Sudan", "Chad", "Niger", "Algeria", "Tunisia"], 3],
  ["Algeria", ["Morocco", "Tunisia", "Libya", "Niger", "Mali", "Mauritania"], 3],
  ["Angola", ["Democratic Republic of the Congo", "Republic of the Congo", "Zambia", "Namibia"], 3],
  ["Mozambique", ["Tanzania", "Malawi", "Zambia", "Zimbabwe", "South Africa", "Eswatini"], 3],
  ["Cameroon", ["Nigeria", "Chad", "Central African Republic", "Republic of the Congo", "Gabon", "Equatorial Guinea"], 3],
];

// [name, ...aliases] in sets used by prompts below.
const EUROPE_CAPITALS =
  "Tirana; Andorra la Vella; Vienna|Wien; Minsk; Brussels; Sarajevo; Sofia; Zagreb; Nicosia; Prague|Praha; Copenhagen; Tallinn; Helsinki; Paris; Berlin; Athens; Budapest; Reykjavik; Dublin; Rome|Roma; Pristina; Riga; Vaduz; Vilnius; Luxembourg|Luxembourg City; Valletta; Chisinau; Monaco; Podgorica; Amsterdam; Skopje; Oslo; Warsaw|Warszawa; Lisbon|Lisboa; Bucharest; Moscow; San Marino; Belgrade; Bratislava; Ljubljana; Madrid; Stockholm; Bern|Berne; Kyiv|Kiev; London; Vatican City";
const SOUTH_AMERICA_CAPITALS =
  "Buenos Aires; Sucre; La Paz; Brasilia; Santiago; Bogota; Quito; Georgetown; Asuncion; Lima; Paramaribo; Montevideo; Caracas";
const ASIA_CAPITALS =
  "Kabul; Dhaka; Thimphu; Bandar Seri Begawan; Phnom Penh; Beijing|Peking; New Delhi|Delhi; Jakarta; Tehran; Baghdad; Jerusalem; Tokyo; Amman; Astana|Nur-Sultan; Kuwait City; Bishkek; Vientiane; Beirut; Kuala Lumpur; Male; Ulaanbaatar|Ulan Bator; Naypyidaw|Nay Pyi Taw; Kathmandu; Pyongyang; Muscat; Islamabad; Manila; Doha; Riyadh; Singapore; Seoul; Colombo|Sri Jayawardenepura Kotte; Damascus; Taipei; Dushanbe; Bangkok; Dili; Ashgabat; Abu Dhabi; Tashkent; Hanoi; Sanaa; Manama; Yerevan; Baku; Tbilisi";

const STATES: [string, ...string[]][] = [
  ["Alabama"], ["Alaska"], ["Arizona"], ["Arkansas"], ["California"], ["Colorado"], ["Connecticut"], ["Delaware"], ["Florida"], ["Georgia"],
  ["Hawaii"], ["Idaho"], ["Illinois"], ["Indiana"], ["Iowa"], ["Kansas"], ["Kentucky"], ["Louisiana"], ["Maine"], ["Maryland"],
  ["Massachusetts"], ["Michigan"], ["Minnesota"], ["Mississippi"], ["Missouri"], ["Montana"], ["Nebraska"], ["Nevada"], ["New Hampshire"], ["New Jersey"],
  ["New Mexico"], ["New York", "New York State"], ["North Carolina"], ["North Dakota"], ["Ohio"], ["Oklahoma"], ["Oregon"], ["Pennsylvania"], ["Rhode Island"], ["South Carolina"],
  ["South Dakota"], ["Tennessee"], ["Texas"], ["Utah"], ["Vermont"], ["Virginia"], ["Washington", "Washington State"], ["West Virginia"], ["Wisconsin"], ["Wyoming"],
];
const stateByName = new Map(STATES.map((s) => [s[0], s]));
const stateList = (names: string[]) =>
  names
    .map((n) => {
      const s = stateByName.get(n);
      if (!s) throw new Error(`Unknown state: ${n}`);
      return s.join("|");
    })
    .join("; ");

const STATE_SETS: [string, string, string[], 1 | 2 | 3][] = [
  ["us-canada", "Name a US state that borders Canada.", ["Alaska", "Washington", "Idaho", "Montana", "North Dakota", "Minnesota", "Michigan", "Ohio", "Pennsylvania", "New York", "Vermont", "New Hampshire", "Maine"], 2],
  ["us-mexico", "Name a US state that borders Mexico.", ["California", "Arizona", "New Mexico", "Texas"], 1],
  ["us-gulf", "Name a US state with a Gulf of Mexico coastline.", ["Texas", "Louisiana", "Mississippi", "Alabama", "Florida"], 2],
  ["us-pacific", "Name a US state with a Pacific Ocean coastline.", ["California", "Oregon", "Washington", "Alaska", "Hawaii"], 1],
  ["us-atlantic", "Name a US state with an Atlantic Ocean coastline.", ["Maine", "New Hampshire", "Massachusetts", "Rhode Island", "Connecticut", "New York", "New Jersey", "Delaware", "Maryland", "Virginia", "North Carolina", "South Carolina", "Georgia", "Florida"], 1],
  ["us-colonies", "Name one of the original 13 colonies (as a US state).", ["Delaware", "Pennsylvania", "New Jersey", "Georgia", "Connecticut", "Massachusetts", "Maryland", "South Carolina", "New Hampshire", "Virginia", "New York", "North Carolina", "Rhode Island"], 2],
  ["us-tennessee", "Name a US state that borders Tennessee.", ["Kentucky", "Virginia", "North Carolina", "Georgia", "Alabama", "Mississippi", "Arkansas", "Missouri"], 2],
  ["us-missouri", "Name a US state that borders Missouri.", ["Iowa", "Illinois", "Kentucky", "Tennessee", "Arkansas", "Oklahoma", "Kansas", "Nebraska"], 2],
  ["us-colorado", "Name a US state that borders Colorado.", ["Wyoming", "Nebraska", "Kansas", "Oklahoma", "New Mexico", "Arizona", "Utah"], 2],
  ["us-pennsylvania", "Name a US state that borders Pennsylvania.", ["New York", "New Jersey", "Delaware", "Maryland", "West Virginia", "Ohio"], 2],
  ["us-kentucky", "Name a US state that borders Kentucky.", ["Illinois", "Indiana", "Ohio", "West Virginia", "Virginia", "Tennessee", "Missouri"], 2],
  ["us-greatlakes", "Name a US state with a Great Lakes shoreline.", ["Minnesota", "Wisconsin", "Illinois", "Indiana", "Michigan", "Ohio", "Pennsylvania", "New York"], 2],
  ["us-mississippi", "Name a US state that borders the Mississippi River.", ["Minnesota", "Wisconsin", "Iowa", "Illinois", "Missouri", "Kentucky", "Tennessee", "Arkansas", "Mississippi", "Louisiana"], 2],
  ["us-confederate", "Name a state that joined the Confederacy.", ["South Carolina", "Mississippi", "Florida", "Alabama", "Georgia", "Louisiana", "Texas", "Virginia", "Arkansas", "North Carolina", "Tennessee"], 2],
  ["us-texas", "Name a US state that borders Texas.", ["New Mexico", "Oklahoma", "Arkansas", "Louisiana"], 2],
  ["us-fourcorners", "Name one of the Four Corners states.", ["Arizona", "Colorado", "New Mexico", "Utah"], 2],
  ["us-newengland", "Name a New England state.", ["Maine", "New Hampshire", "Vermont", "Massachusetts", "Rhode Island", "Connecticut"], 1],
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^the\s+/, "");

export function geoPrompts(): Prompt[] {
  const out: Prompt[] = [];
  for (const [code, label, d] of CONTINENTS) {
    const names = COUNTRIES.filter((c) => c[1].includes(code)).map((c) => c[0]);
    out.push({ id: `geo-cont-${code}`, cat: "geography", q: `Name a country in ${label}.`, d, a: list(names) });
  }
  for (const [country, neighbors, d] of BORDERS) {
    const name = country === "Democratic Republic of the Congo" ? "the Democratic Republic of the Congo" : country;
    out.push({ id: `geo-border-${norm(country).replace(/\W+/g, "-")}`, cat: "geography", q: `Name a country that borders ${name}.`, d, a: list(neighbors) });
  }
  // Countries by first letter: only spellings starting with the letter count.
  const letters = "ABCEGIKLMNPSTU".split("");
  for (const L of letters) {
    const entries: string[] = [];
    for (const c of COUNTRIES) {
      const ok = [c[0], ...(c.slice(2) as string[])].filter((s) => norm(s).startsWith(L.toLowerCase()));
      if (ok.length) entries.push(ok.join("|"));
    }
    const d = entries.length >= 10 ? 1 : 2;
    out.push({ id: `geo-letter-${L}`, cat: "geography", q: `Name a country that starts with the letter ${L}.`, d, a: entries.join("; ") });
  }
  for (const L of "MNIAWO".split("")) {
    const names = STATES.filter((s) => s[0].startsWith(L));
    if (names.length < 3) continue;
    out.push({ id: `geo-state-${L}`, cat: "geography", q: `Name a US state that starts with the letter ${L}.`, d: names.length >= 6 ? 1 : 2, a: names.map((s) => s.join("|")).join("; ") });
  }
  for (const [id, q, names, d] of STATE_SETS) {
    out.push({ id: `geo-${id}`, cat: id === "us-confederate" || id === "us-colonies" ? "history" : "geography", q, d, a: stateList(names) });
  }
  out.push({ id: "geo-cap-eu", cat: "geography", q: "Name a European capital city.", d: 1, a: EUROPE_CAPITALS });
  out.push({ id: "geo-cap-sa", cat: "geography", q: "Name a capital city in South America.", d: 2, a: SOUTH_AMERICA_CAPITALS });
  out.push({ id: "geo-cap-as", cat: "geography", q: "Name a capital city in Asia.", d: 2, a: ASIA_CAPITALS });
  out.push({ id: "geo-landlocked", cat: "geography", q: "Name a landlocked country.", d: 2, a: list(["Afghanistan", "Andorra", "Armenia", "Austria", "Azerbaijan", "Belarus", "Bhutan", "Bolivia", "Botswana", "Burkina Faso", "Burundi", "Central African Republic", "Chad", "Czechia", "Eswatini", "Ethiopia", "Hungary", "Kazakhstan", "Kosovo", "Kyrgyzstan", "Laos", "Lesotho", "Liechtenstein", "Luxembourg", "Malawi", "Mali", "Moldova", "Mongolia", "Nepal", "Niger", "North Macedonia", "Paraguay", "Rwanda", "San Marino", "Serbia", "Slovakia", "South Sudan", "Switzerland", "Tajikistan", "Turkmenistan", "Uganda", "Uzbekistan", "Vatican City", "Zambia", "Zimbabwe"]) });
  out.push({ id: "geo-euro", cat: "geography", q: "Name a country that uses the euro.", d: 1, a: list(["Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Estonia", "Finland", "France", "Germany", "Greece", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Malta", "Netherlands", "Portugal", "Slovakia", "Slovenia", "Spain", "Andorra", "Monaco", "San Marino", "Vatican City", "Montenegro", "Kosovo"]) });
  out.push({ id: "geo-ussr", cat: "history", q: "Name a country that was part of the Soviet Union.", d: 1, a: list(["Russia", "Ukraine", "Belarus", "Estonia", "Latvia", "Lithuania", "Moldova", "Georgia", "Armenia", "Azerbaijan", "Kazakhstan", "Uzbekistan", "Turkmenistan", "Kyrgyzstan", "Tajikistan"]) });
  out.push({ id: "geo-nato49", cat: "history", q: "Name a founding member of NATO (1949).", d: 3, a: list(["United States", "Canada", "United Kingdom", "France", "Belgium", "Netherlands", "Luxembourg", "Norway", "Denmark", "Iceland", "Portugal", "Italy"]) });
  out.push({ id: "geo-eec", cat: "history", q: "Name a founding member of the European Economic Community (1957).", d: 3, a: list(["Belgium", "France", "Germany", "Italy", "Luxembourg", "Netherlands"], { Germany: ["West Germany"] }) });
  out.push({ id: "geo-g7", cat: "business", q: "Name a G7 country.", d: 2, a: list(["United States", "Canada", "United Kingdom", "France", "Germany", "Italy", "Japan"]) });
  out.push({ id: "geo-unsc", cat: "history", q: "Name a permanent member of the UN Security Council.", d: 2, a: list(["United States", "United Kingdom", "France", "Russia", "China"], { Russia: ["Soviet Union", "USSR"] }) });
  out.push({ id: "geo-summer-oly", cat: "sports", q: "Name a country that has hosted the Summer Olympics.", d: 2, a: list(["Greece", "France", "United States", "United Kingdom", "Sweden", "Belgium", "Netherlands", "Germany", "Finland", "Australia", "Italy", "Japan", "Mexico", "Canada", "South Korea", "Spain", "China", "Brazil", "Russia"], { Russia: ["Soviet Union", "USSR"], Germany: ["West Germany"] }) });
  out.push({ id: "geo-world-cup", cat: "sports", q: "Name a country that has hosted the men's FIFA World Cup.", d: 2, a: list(["Uruguay", "Italy", "France", "Brazil", "Switzerland", "Sweden", "Chile", "United Kingdom", "Mexico", "Germany", "Argentina", "Spain", "United States", "South Korea", "Japan", "South Africa", "Russia", "Qatar", "Canada"], { Germany: ["West Germany"] }) });
  out.push({ id: "geo-island", cat: "geography", q: "Name an island country.", d: 1, a: list(["Antigua and Barbuda", "Australia", "Bahamas", "Bahrain", "Barbados", "Brunei", "Cabo Verde", "Comoros", "Cuba", "Cyprus", "Dominica", "Dominican Republic", "Fiji", "Grenada", "Haiti", "Iceland", "Indonesia", "Ireland", "Jamaica", "Japan", "Kiribati", "Madagascar", "Maldives", "Malta", "Marshall Islands", "Mauritius", "Micronesia", "Nauru", "New Zealand", "Palau", "Papua New Guinea", "Philippines", "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "São Tomé and Príncipe", "Seychelles", "Singapore", "Solomon Islands", "Sri Lanka", "Taiwan", "Timor-Leste", "Tonga", "Trinidad and Tobago", "Tuvalu", "United Kingdom", "Vanuatu"]) });
  out.push({ id: "geo-spanish", cat: "geography", q: "Name a country where Spanish is an official language.", d: 1, a: list(["Spain", "Mexico", "Guatemala", "Honduras", "El Salvador", "Nicaragua", "Costa Rica", "Panama", "Cuba", "Dominican Republic", "Colombia", "Venezuela", "Ecuador", "Peru", "Bolivia", "Chile", "Argentina", "Paraguay", "Uruguay", "Equatorial Guinea"]) });
  out.push({ id: "geo-french", cat: "geography", q: "Name a country where French is an official language.", d: 2, a: list(["France", "Belgium", "Switzerland", "Luxembourg", "Monaco", "Canada", "Haiti", "Senegal", "Côte d'Ivoire", "Mali", "Niger", "Burkina Faso", "Guinea", "Benin", "Togo", "Cameroon", "Chad", "Central African Republic", "Republic of the Congo", "Democratic Republic of the Congo", "Gabon", "Equatorial Guinea", "Madagascar", "Comoros", "Djibouti", "Rwanda", "Burundi", "Seychelles", "Vanuatu"]) });
  out.push({ id: "geo-portuguese", cat: "geography", q: "Name a country where Portuguese is an official language.", d: 3, a: list(["Portugal", "Brazil", "Angola", "Mozambique", "Cabo Verde", "Guinea-Bissau", "São Tomé and Príncipe", "Timor-Leste", "Equatorial Guinea"]) });
  out.push({ id: "geo-se-asia", cat: "geography", q: "Name a country in Southeast Asia.", d: 2, a: list(["Brunei", "Cambodia", "Indonesia", "Laos", "Malaysia", "Myanmar", "Philippines", "Singapore", "Thailand", "Timor-Leste", "Vietnam"]) });
  out.push({ id: "geo-central-am", cat: "geography", q: "Name a country in Central America.", d: 2, a: list(["Belize", "Guatemala", "Honduras", "El Salvador", "Nicaragua", "Costa Rica", "Panama"]) });
  out.push({ id: "geo-nordic", cat: "geography", q: "Name a Nordic country.", d: 2, a: list(["Denmark", "Finland", "Iceland", "Norway", "Sweden"]) });
  out.push({ id: "geo-caribbean", cat: "geography", q: "Name a Caribbean island country.", d: 2, a: list(["Antigua and Barbuda", "Bahamas", "Barbados", "Cuba", "Dominica", "Dominican Republic", "Grenada", "Haiti", "Jamaica", "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Trinidad and Tobago"]) });
  out.push({ id: "geo-middle-east", cat: "geography", q: "Name a country in the Middle East.", d: 1, a: list(["Bahrain", "Cyprus", "Egypt", "Iran", "Iraq", "Israel", "Jordan", "Kuwait", "Lebanon", "Oman", "Palestine", "Qatar", "Saudi Arabia", "Syria", "Turkey", "United Arab Emirates", "Yemen"]) });
  out.push({ id: "geo-equator", cat: "geography", q: "Name a country the equator passes through.", d: 3, a: list(["Ecuador", "Colombia", "Brazil", "São Tomé and Príncipe", "Gabon", "Republic of the Congo", "Democratic Republic of the Congo", "Uganda", "Kenya", "Somalia", "Indonesia", "Maldives", "Kiribati"]) });
  out.push({ id: "geo-100m", cat: "geography", q: "Name a country with more than 100 million people.", d: 3, a: list(["India", "China", "United States", "Indonesia", "Pakistan", "Nigeria", "Brazil", "Bangladesh", "Russia", "Ethiopia", "Mexico", "Japan", "Egypt", "Philippines", "Democratic Republic of the Congo", "Vietnam"]) });
  out.push({ id: "geo-arabic", cat: "geography", q: "Name a country where Arabic is an official language.", d: 2, a: list(["Algeria", "Bahrain", "Chad", "Comoros", "Djibouti", "Egypt", "Iraq", "Jordan", "Kuwait", "Lebanon", "Libya", "Mauritania", "Morocco", "Oman", "Palestine", "Qatar", "Saudi Arabia", "Somalia", "Sudan", "Syria", "Tunisia", "United Arab Emirates", "Yemen"]) });
  out.push({ id: "geo-cap-us", cat: "geography", q: "Name a US state capital.", d: 1, a: US_CAPITALS.map(([c]) => c).join("; ") });
  out.push({ id: "geo-cap-us-state", cat: "geography", q: "Name a US state whose capital is not its largest city.", d: 3, a: stateList(["Alabama", "Alaska", "California", "Connecticut", "Delaware", "Florida", "Illinois", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Michigan", "Minnesota", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Oregon", "Pennsylvania", "South Carolina", "South Dakota", "Texas", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin"]) });
  out.push({ id: "geo-cap-eu-b", cat: "geography", q: "Name a European capital that starts with B.", d: 2, a: "Berlin; Bern|Berne; Brussels; Bratislava; Belgrade; Bucharest; Budapest" });
  return out;
}

// [capital, state]
const US_CAPITALS: [string, string][] = [
  ["Montgomery", "Alabama"], ["Juneau", "Alaska"], ["Phoenix", "Arizona"], ["Little Rock", "Arkansas"], ["Sacramento", "California"],
  ["Denver", "Colorado"], ["Hartford", "Connecticut"], ["Dover", "Delaware"], ["Tallahassee", "Florida"], ["Atlanta", "Georgia"],
  ["Honolulu", "Hawaii"], ["Boise", "Idaho"], ["Springfield", "Illinois"], ["Indianapolis", "Indiana"], ["Des Moines", "Iowa"],
  ["Topeka", "Kansas"], ["Frankfort", "Kentucky"], ["Baton Rouge", "Louisiana"], ["Augusta", "Maine"], ["Annapolis", "Maryland"],
  ["Boston", "Massachusetts"], ["Lansing", "Michigan"], ["Saint Paul|St. Paul|St Paul", "Minnesota"], ["Jackson", "Mississippi"], ["Jefferson City", "Missouri"],
  ["Helena", "Montana"], ["Lincoln", "Nebraska"], ["Carson City", "Nevada"], ["Concord", "New Hampshire"], ["Trenton", "New Jersey"],
  ["Santa Fe", "New Mexico"], ["Albany", "New York"], ["Raleigh", "North Carolina"], ["Bismarck", "North Dakota"], ["Columbus", "Ohio"],
  ["Oklahoma City", "Oklahoma"], ["Salem", "Oregon"], ["Harrisburg", "Pennsylvania"], ["Providence", "Rhode Island"], ["Columbia", "South Carolina"],
  ["Pierre", "South Dakota"], ["Nashville", "Tennessee"], ["Austin", "Texas"], ["Salt Lake City", "Utah"], ["Montpelier", "Vermont"],
  ["Richmond", "Virginia"], ["Olympia", "Washington"], ["Charleston", "West Virginia"], ["Madison", "Wisconsin"], ["Cheyenne", "Wyoming"],
];
