/**
 * Cours ajoutés le 28 déc. 2026 depuis les catalogues complets des universités, toutes matières confondues (statique,
 * biochimie, gestion). `data/catalogue` ne couvre que l'informatique, le génie électrique et les mathématiques : ils n'y sont
 * pas. Leur titre et leur description sont déjà publiés en anglais, donc le site n'y perd rien.
 */
const CODES: Readonly<Record<string, string>> = {
  'chulalongkorn-university-th': '2183221 2183231 2184201 2184301 2184401 2310380',
  'indian-institute-of-technology-bombay-iit-bombay-in': 'EE206 EE353 MA106 MA110 MA401 SI404 SI423 SI426',
  'indian-institute-of-technology-delhi-iit-delhi-in': 'AML1000 AML1050 BBL2208 ESL1000 ESL2100 MEL1002 MEL2004 MEL2011 PYL3005',
  'indian-institute-of-technology-guwahati-iit-guwahati-in': 'HT1101 HT1105 HT2301H MA2091M MA211M MA212M MA3091M ME101',
  'kaist-kr': 'AE.25000 AIC.20100 AIC.20500 BCS.30003 BS.20005 BTM.20004 CS.40700 ID.30007 IE.30043 MAS.20042 ME.20051',
  'korea-kr': 'BUSS154 BUSS306 BUSS356 ECON174 EGRN150 ENGY204 IMEN333 LIET339 LIFS329 LIST305 MECH201 MECH226 MECH419 MECH424 SMRT201 STAT436',
  'nanyang-technological-university-sg': 'BH3604 CH2010 ET5001 ET5132 MA2007 MA4811 RE1017',
  'ntust-tw': 'CH4109 CT1002 ET3408 GD2103 GD3201 IC1007 IC2005 IM3117 IM3302 IM3407 IM4104 IM4501 MI3008 TE1006 TE2007 TX4229',
  'nycu-tw': 'AAAI20007 BEBE20012 BEIR10025 GEPY10001',
  'postech-kr': 'CHEM461 CSED407 ENTP201 IMEN242 IMEN266 IMEN272 IMEN281 IMEN303 IMEN411 MECH451 MECH490G',
  'singapore-university-of-technology-and-design-sg': '02.168 10.004 30.110 30.111 30.508 40.002 40.230 40.520 41.520',
  'sjtu-cn': 'ME2350J ME2400J PSY3110J',
  'universiti-malaya-um-my': 'EIH2001 KIE1003 KIE1008 KIE4011 KIE4026 KIE4032 KIG1009 KIG1015 KIG4063 KIL1001 KIL4018 KIX2006',
  'vinuniversity-vn': 'BANA3020 MANA3150 MECE3020 MECE3030 PHYS2030 STAT1011',
};

export const horsCatalogue = (universite: string): ReadonlySet<string> => new Set(CODES[universite]?.split(' '));
