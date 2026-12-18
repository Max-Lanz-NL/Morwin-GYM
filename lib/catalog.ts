export type Exercise = {
  id: string
  name: string
  group: string
  secondary: string[]
  gear: string
  type: string
  tip: string
  family: string
  body: boolean
  home?: boolean
  demoId?: string
}
const source = `
Borst|Triceps,Schouders|press|Bankdrukken|Halterstang|Breng de stang rustig richting borst en duw recht omhoog.
Borst|Triceps,Schouders|press|Dumbbell bench press|Dumbbells|Duw beide gewichten gelijkmatig omhoog met je voeten op de grond.
Borst|Triceps,Schouders|press|Chest press|Machine|Zet de handgrepen op borsthoogte en duw vanuit een stabiele rug.
Borst|Triceps,Schouders|incline|Incline dumbbell press|Dumbbells|Gebruik een licht schuin bankje en laat gecontroleerd zakken.
Borst|Triceps,Schouders|incline|Incline chest press|Machine|Houd je schouderbladen tegen de leuning en duw schuin naar boven.
Borst|Triceps,Core|push|Push-up|Lichaamsgewicht|Houd je romp recht en breng je borst rustig omlaag.|home
Borst|Triceps,Core|push|Incline push-up|Lichaamsgewicht|Steun met je handen op een stevige verhoging en houd je lichaam recht.
Borst|Schouders|fly|Cable fly|Kabel|Beweeg je handen in een boog naar elkaar toe met licht gebogen armen.
Borst|Schouders|fly|Pec deck|Machine|Houd je borst op en sluit je armen zonder te zwaaien.
Rug|Biceps,Schouders|row|Seated cable row|Kabel|Trek de handgreep naar je buik zonder naar achteren te leunen.
Rug|Biceps,Schouders|row|Chest-supported row|Machine|Houd je borst tegen de steun en trek je ellebogen naar achteren.
Rug|Biceps,Schouders|row|Dumbbell row|Dumbbells|Steun op de bank en trek het gewicht richting heup. Wissel van kant.
Rug|Biceps|pull|Lat pulldown|Kabel|Trek de stang voor je gezicht langs naar je bovenborst.
Rug|Biceps|pull|Neutral pulldown|Machine|Trek met de handpalmen naar elkaar en beweeg je ellebogen omlaag.
Rug|Biceps|chin|Pull-up|Lichaamsgewicht|Trek je gecontroleerd omhoog en laat rustig zakken.
Rug|Biceps|chin|Chin-up|Lichaamsgewicht|Pak de stang onderhands en trek op zonder te slingeren.
Rug|Schouders|pullover|Straight-arm pulldown|Kabel|Breng de stang met licht gebogen armen naar je heupen.
Rug|Schouders|pullover|Machine pullover|Machine|Leid je ellebogen in een boog richting je heupen.
Benen|Billen,Core|squat|Goblet squat|Dumbbell|Houd het gewicht dicht bij je borst en zak tussen je heupen.|home
Benen|Billen,Core|squat|Front squat|Halterstang|Houd de ellebogen hoog en blijf met de hele voet op de grond.
Benen|Billen,Core|squat|Back squat|Halterstang|Buig je knieën in lijn met je tenen en kom beheerst terug.
Benen|Billen|legpress|Leg press|Machine|Duw via de hele voet en houd je bekken op de zitting.
Benen|Billen|legpress|Hack squat|Machine|Houd je rug tegen de steun en zak tot een comfortabele diepte.
Benen|Billen|lunge|Reverse lunge|Lichaamsgewicht|Stap rustig achteruit en duw jezelf terug via de voorste voet.|home
Benen|Billen|lunge|Split squat|Lichaamsgewicht|Zak vanuit een gespreide stand recht omlaag. Doe beide kanten.|home
Benen||quad|Leg extension|Machine|Lijn je knieën uit met het draaipunt en strek rustig.
Benen||ham|Seated leg curl|Machine|Trek je hielen onder de zitting en laat beheerst los.
Benen||ham|Lying leg curl|Machine|Breng je hielen richting billen en houd je heupen stil.
Benen|Billen,Rug|hinge|Romanian deadlift|Halterstang|Beweeg je heupen naar achteren en houd de stang dicht bij je benen.
Benen|Billen,Rug|hinge|Dumbbell RDL|Dumbbells|Schuif je heupen naar achteren en laat de gewichten langs je benen zakken.|home
Billen|Benen|glute|Hip thrust|Machine|Duw je heupen omhoog zonder je onderrug hol te trekken.
Billen|Benen|glute|Barbell hip thrust|Halterstang|Steun je bovenrug en breng je heupen gecontroleerd omhoog.
Billen|Core|bridge|Glute bridge|Lichaamsgewicht|Duw vanuit ruglig je heupen omhoog via beide voeten.|home
Billen||abduct|Hip abduction|Machine|Open je knieën rustig en houd je bekken stil.
Kuiten||calf|Standing calf raise|Machine|Kom rustig op je voorvoeten en laat je hielen zakken.
Kuiten||calf|Seated calf raise|Machine|Houd je voorvoeten op de rand en beweeg je hielen op en neer.
Schouders|Triceps|ohp|Shoulder press|Machine|Duw boven je hoofd en houd je rug tegen de leuning.
Schouders|Triceps|ohp|Dumbbell shoulder press|Dumbbells|Duw vanuit schouderhoogte omhoog zonder je rug te overstrekken.
Schouders||side|Lateral raise|Dumbbells|Til de armen zijwaarts tot ongeveer schouderhoogte.|home
Schouders||side|Cable lateral raise|Kabel|Breng de handgreep zijwaarts omhoog met een rustige romp.
Schouders|Rug|rear|Reverse pec deck|Machine|Beweeg je armen naar buiten met je borst tegen de steun.
Schouders|Rug|rear|Reverse fly|Dumbbells|Steun op een schuine bank en beweeg je armen naar buiten.
Biceps||curl|Dumbbell curl|Dumbbells|Buig de ellebogen met je bovenarmen stabiel naast je lichaam.|home
Biceps||curl|Cable curl|Kabel|Trek de stang vanuit gestrekte armen omhoog zonder mee te bewegen.
Biceps||curl|Hammer curl|Dumbbells|Houd de handpalmen naar elkaar en buig de armen.|home
Biceps||curl|Preacher curl|Machine|Laat je bovenarmen op de steun en beweeg rustig.
Triceps||extend|Triceps pushdown|Kabel|Houd de ellebogen langs je zij en duw het touw omlaag.
Triceps||extend|Overhead extension|Kabel|Strek je armen boven je hoofd met de ellebogen op hun plek.
Triceps||extend|Triceps extension|Machine|Houd de bovenarmen op de steun en strek de ellebogen.
Core||abs|Crunch|Lichaamsgewicht|Rol je schouders rustig van de vloer zonder aan je nek te trekken.|home
Core||abs|Reverse crunch|Lichaamsgewicht|Rol je bekken gecontroleerd van de vloer vanuit gebogen knieën.|home
Core||stability|Dead bug|Lichaamsgewicht|Strek om en om een arm en het tegenoverliggende been.|home
Core||stability|Bird dog|Lichaamsgewicht|Strek vanuit handen en knieën de tegenoverliggende arm en het been.|home
Core||cableabs|Cable crunch|Kabel|Breng je ribben naar je bekken en rol langzaam terug.
Core||cableabs|Ab crunch|Machine|Buig je romp rustig voorover zonder je armen te laten trekken.
Benen|Billen,Core|squat|Air squat|Lichaamsgewicht|Strek je armen naar voren. Houd je voeten plat en volg met je knieën de richting van je tenen.|home
Benen|Billen,Core|squat|Sumo squat|Lichaamsgewicht|Zet je voeten wat breder en draai je tenen licht naar buiten. Duw de vloer weg.|home
Benen|Billen,Rug|hinge|Good morning|Lichaamsgewicht|Kruis je armen op je borst. Schuif je heupen naar achteren totdat je spanning in je bovenbenen voelt.|home
Borst|Triceps,Schouders|push|Knie push-up|Lichaamsgewicht|Steun op je knieën en handen. Houd van je knieën tot je hoofd een rechte lijn.|home
Triceps|Borst,Core|push|Smalle push-up|Lichaamsgewicht|Plaats je handen onder je schouders en houd je ellebogen dicht bij je romp.|home
Borst|Triceps,Core|push|Brede push-up|Lichaamsgewicht|Zet je handen iets breder dan je schouders. Zak zover als prettig voelt en duw terug.|home
Core|Schouders,Triceps|plank|Plank shoulder tap|Lichaamsgewicht|Zet je voeten wat uit elkaar. Tik afwisselend de andere schouder aan en houd je heupen stil.|home
Core|Benen,Schouders|plank|Mountain climber|Lichaamsgewicht|Breng om en om één knie rustig naar je borst. Houd je schouders boven je handen.|home
Kuiten||calf|Calf raise|Lichaamsgewicht|Houd je gewicht gelijk verdeeld over je voorvoeten. Laat je hielen heel rustig terugzakken.|home
Kuiten|Core|calf|Single-leg calf raise|Lichaamsgewicht|Houd één voet los van de vloer. Gebruik zo nodig een muur voor balans en wissel na de set.|home
Billen|Benen,Core|bridge|Single-leg glute bridge|Lichaamsgewicht|Strek één been langs het andere bovenbeen. Houd je bekken recht en wissel na de set.|home
Billen|Core,Benen|bridge|Glute bridge march|Lichaamsgewicht|Houd je bekken omhoog. Til afwisselend een voet op zonder met je heupen mee te draaien.|home
Billen|Benen,Core|quadruped|Donkey kick|Lichaamsgewicht|Steun op handen en knieën. Duw je hiel omhoog met gebogen knie en houd je rug neutraal. Wissel na de set.|home
Billen|Core|quadruped|Fire hydrant|Lichaamsgewicht|Til je gebogen knie opzij tot waar je bekken stil blijft. Wissel na de set.|home
Billen|Core|quadruped|Leg reach|Lichaamsgewicht|Schuif één been naar achteren tot op heuphoogte. Houd beide heupen naar de vloer gericht. Wissel af.|home
Core|Schouders,Rug|quadruped|Arm reach|Lichaamsgewicht|Houd beide knieën op de grond en reik om de beurt met één hand naar voren.|home
Core|Benen|supine|Toe taps|Lichaamsgewicht|Start met je knieën boven je heupen. Laat om de beurt één voet zakken en tik de vloer licht aan.|home
Core|Benen|supine|Heel slides|Lichaamsgewicht|Schuif om de beurt één hiel over de vloer van je af. Houd je onderrug rustig.|home
Core|Benen|supine|Leg lowers|Lichaamsgewicht|Begin met beide benen omhoog en de knieën licht gebogen. Stop zodra je onderrug los wil komen.|home
Core|Benen|supine|Knee tuck|Lichaamsgewicht|Breng beide knieën vanuit een bijna gestrekte positie naar je toe. Houd je onderrug tegen de vloer.|home
Rug|Schouders|prone|Prone Y raise|Lichaamsgewicht|Lig op je buik met je armen in een Y. Til je armen een klein stukje op, duimen omhoog.|home
Schouders|Rug|prone|Prone T raise|Lichaamsgewicht|Strek je armen zijwaarts. Breng je schouderbladen rustig naar elkaar terwijl je je armen optilt.|home
Rug|Schouders|prone|Reverse snow angel|Lichaamsgewicht|Beweeg je armen in een wijde boog van je heupen tot boven je hoofd. Kijk naar de vloer.|home
Billen|Core|standing|Staande heupabductie|Lichaamsgewicht|Beweeg één gestrekt been opzij zonder je romp te kantelen. Wissel na de set.|home
Billen|Benen,Core|standing|Staande heupextensie|Lichaamsgewicht|Beweeg één been iets naar achteren zonder je onderrug te hollen. Wissel na de set.|home
Core|Benen|march|Staande kniehef|Lichaamsgewicht|Hef afwisselend een knie tot heuphoogte. Blijf rechtop staan.|home
Borst|Triceps,Schouders|floor|Dumbbell floor press|Dumbbells|Lig op je rug met je voeten plat. Laat je bovenarmen zacht de vloer raken en druk de gewichten omhoog.|home
Borst|Triceps,Schouders|floor|Neutral floor press|Dumbbells|Houd je handpalmen naar elkaar en je ellebogen dicht bij je romp. Pauzeer even op de vloer.|home
Borst|Schouders|fly|Dumbbell floor fly|Dumbbells|Houd een lichte buiging in je ellebogen. Open je armen rustig tot de vloer, sluit ze boven je borst.|home
Rug|Biceps,Schouders|bent|Bent-over dumbbell row|Dumbbells|Buig vanuit je heupen. Trek beide gewichten naar je onderste ribben en laat ze rustig zakken.|home
Rug|Biceps,Core|bent|Single-arm dumbbell row|Dumbbells|Steun op je bovenbeen en trek de dumbbell langs je zij omhoog. Wissel van kant na je set.|home
Schouders|Rug|rear|Bent-over reverse fly|Dumbbells|Kantel vanuit je heupen en open je armen met licht gebogen ellebogen. Houd je nek ontspannen.|home
Schouders|Triceps,Core|ohp|Standing dumbbell press|Dumbbells|Houd je ribben laag en druk beide dumbbells vanaf je schouders omhoog.|home
Schouders|Triceps,Core|ohp|Alternating shoulder press|Dumbbells|Druk om de beurt één gewicht omhoog. Laat de andere hand bij je schouder en houd je romp stil.|home
Schouders|Borst|front|Dumbbell front raise|Dumbbells|Hef de gewichten vóór je op tot schouderhoogte. Laat ze zonder zwaaien terugzakken.|home
Schouders||side|Alternating lateral raise|Dumbbells|Til om de beurt een arm opzij. Houd beide schouders laag.|home
Biceps||curl|Alternating dumbbell curl|Dumbbells|Buig afwisselend één elleboog met je handpalm naar voren en houd je bovenarm stil.|home
Biceps||curl|Alternating hammer curl|Dumbbells|Houd je handpalmen naar elkaar en breng de gewichten om de beurt richting je schouders.|home
Triceps||kickback|Dumbbell kickback|Dumbbells|Kantel je romp en houd je bovenarmen naast je lichaam. Strek beide ellebogen naar achteren.|home
Triceps||lyingExtension|Lying triceps extension|Dumbbells|Lig op je rug. Laat de dumbbells aan weerszijden van je hoofd zakken en strek je armen weer.|home
Rug|Schouders|shrug|Dumbbell shrug|Dumbbells|Hef je schouders recht omhoog. Houd je armen lang en rol je schouders niet.|home
Benen|Billen,Core|squat|Dumbbell squat|Dumbbells|Houd de gewichten langs je zij. Buig je knieën en heupen tegelijk en kom rustig terug.|home
Benen|Billen|lunge|Dumbbell reverse lunge|Dumbbells|Houd de dumbbells naast je. Stap om de beurt achteruit en duw jezelf terug met je voorste voet.|home
Benen|Billen|lunge|Dumbbell split squat|Dumbbells|Zet je voeten in een ruime schredestand. Zak omlaag met de gewichten naast je. Wissel na de set.|home
Billen|Benen,Core|bridge|Dumbbell glute bridge|Dumbbells|Houd één dumbbell op je heupen vast. Druk je voeten in de vloer en til je heupen op.|home
Kuiten||calf|Dumbbell calf raise|Dumbbells|Houd beide gewichten stil naast je. Kom op je voorvoeten en laat je hielen langzaam zakken.|home
Core||abs|Dumbbell crunch|Dumbbells|Houd één gewicht dicht bij je borst. Rol alleen je schouderbladen op en kijk schuin omhoog.|home
Core|Benen|march|Dumbbell march|Dumbbells|Draag de gewichten naast je. Hef afwisselend je knieën zonder je romp te kantelen.|home
Benen|Billen,Core|squat|Kettlebell goblet squat|Kettlebell|Pak de zijkanten van de greep vast en houd het gewicht tegen je borst. Zak tussen je knieën.|home
Benen|Billen|squat|Kettlebell sumo squat|Kettlebell|Zet je voeten breed. Laat de kettlebell tussen je benen zakken zonder je rug te ronden.|home
Benen|Billen,Rug|hinge|Kettlebell RDL|Kettlebell|Houd de kettlebell met twee handen vast. Duw je heupen naar achteren en houd de bel dicht bij je benen.|home
Rug|Biceps,Core|bent|Kettlebell row|Kettlebell|Steun op je bovenbeen. Trek het gewicht naar je heup zonder je romp te draaien. Wissel na je set.|home
Borst|Triceps,Core|floor|Kettlebell floor press|Kettlebell|Laat de bel tegen je onderarm rusten. Duw één arm omhoog en laat je bovenarm rustig terugkomen. Wissel na de set.|home
Schouders|Triceps,Core|ohp|Kettlebell shoulder press|Kettlebell|Houd de bel tegen de buitenkant van je onderarm en druk recht omhoog. Wissel na de set.|home
Benen|Billen,Core|lunge|Kettlebell reverse lunge|Kettlebell|Houd de bel bij je borst. Stap om de beurt naar achteren en kom via je voorste voet terug.|home
Benen|Billen,Core|lunge|Kettlebell split squat|Kettlebell|Houd de bel bij je borst. Laat je achterste knie naar de grond zakken. Wissel na de set.|home
Core|Benen,Rug|march|Suitcase march|Kettlebell|Houd de bel naast je in één hand en til om de beurt een knie op. Blijf rechtop. Wissel van hand na de set.|home
Core|Benen|march|Goblet march|Kettlebell|Houd de greep met beide handen voor je borst en til je knieën om de beurt op. Houd je bekken stabiel.|home
Kuiten|Core|calf|Kettlebell calf raise|Kettlebell|Houd de bel dicht bij je borst. Kom beheerst op je tenen en pauzeer kort bovenaan.|home
Biceps||curl|Kettlebell curl|Kettlebell|Pak de greep aan beide kanten. Houd je ellebogen bij je zij en breng de bel voor je borst.|home
Billen|Benen,Core|bridge|Kettlebell glute bridge|Kettlebell|Houd de bel stevig op je heupen met beide handen. Til je heupen op zonder je rug hol te trekken.|home
Rug|Biceps,Schouders|bent|Barbell row|Halterstang|Kantel je romp en trek de stang naar je onderste ribben. Houd de hoek van je romp gelijk.
Biceps||curl|Barbell curl|Halterstang|Houd de stang op schouderbreedte met de handpalmen omhoog. Buig alleen je ellebogen.
Schouders|Triceps,Core|ohp|Barbell overhead press|Halterstang|Houd de stang voor je schouders. Geef de stang ruimte langs je gezicht en strek boven je hoofd uit.
Rug|Biceps,Schouders|row|Wide cable row|Kabel|Pak de stang breed. Trek naar je borst met je ellebogen iets naar buiten.
Rug|Biceps|pull|Smalle lat pulldown|Kabel|Pak de stang op schouderbreedte en trek je ellebogen dicht langs je zij naar beneden.
Triceps|Borst,Schouders|press|Close-grip bench press|Halterstang|Houd je handen op schouderbreedte. Laat de stang zakken naar je borst met de ellebogen dicht bij je romp.
Schouders|Borst|front|Cable front raise|Kabel|Sta met je rug naar de lage katrollen. Hef beide handgrepen tot schouderhoogte.
Borst|Schouders|fly|Dumbbell bench fly|Dumbbells|Laat de gewichten met gebogen ellebogen tot naast je borst zakken. Breng ze in een boog terug.
Borst|Schouders|fly|Incline dumbbell fly|Dumbbells|Lig op een schuine bank. Open je armen tot naast je borst en sluit boven je schouders.
Rug|Schouders|shrug|Barbell shrug|Halterstang|Houd de stang voor je bovenbenen met lange armen. Til beide schouders recht op.
Benen|Billen|lunge|Barbell split squat|Halterstang|Laat de stang op je bovenrug rusten. Zak tussen je voeten en duw via je voorste been omhoog. Wissel na de set.
Rug|Biceps|chin|Neutral pull-up|Lichaamsgewicht|Hang met je handpalmen naar elkaar. Trek je ellebogen naar je zij en laat je beheerst terugzakken.`
export const catalog: Exercise[] = source
  .trim()
  .split('\n')
  .map((line) => {
    const [group, sec, family, name, gear, tip, place] = line.split('|')
    return {
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      group,
      secondary: sec ? sec.split(',') : [],
      family,
      home: place === 'home',
      gear,
      tip,
      body: gear === 'Lichaamsgewicht',
      type: 'press incline push row pull chin squat legpress lunge hinge glute ohp bent floor bridge quadruped plank stability march'
        .split(' ')
        .includes(family)
        ? 'Samengesteld'
        : 'Isolatie',
    }
  })
export const groups = [...new Set(catalog.map((x) => x.group))]
export function equipment(x: Exercise) {
  if (x.body) return 'Lichaamsgewicht'
  if (/dumbbell/i.test(x.gear)) return 'Dumbbells'
  if (/kettlebell/i.test(x.gear)) return 'Kettlebell'
  return x.gear
}
export const alternatives = (x: Exercise, list: Exercise[]) => {
  const home = catalog.find((item) => item.id === x.id)?.home ?? x.home
  return list.filter(
    (y) =>
      x.id !== y.id &&
      x.family === y.family &&
      x.group === y.group &&
      x.body === y.body &&
      (!home || (y.home && equipment(x) === equipment(y))),
  )
}
