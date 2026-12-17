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
  demoId?: string
}
const source = `
Borst|Triceps,Schouders|press|Bankdrukken|Halterstang|Breng de stang rustig richting borst en duw recht omhoog.
Borst|Triceps,Schouders|press|Dumbbell bench press|Dumbbells|Duw beide gewichten gelijkmatig omhoog met je voeten op de grond.
Borst|Triceps,Schouders|press|Chest press|Machine|Zet de handgrepen op borsthoogte en duw vanuit een stabiele rug.
Borst|Triceps,Schouders|incline|Incline dumbbell press|Dumbbells|Gebruik een licht schuin bankje en laat gecontroleerd zakken.
Borst|Triceps,Schouders|incline|Incline chest press|Machine|Houd je schouderbladen tegen de leuning en duw schuin naar boven.
Borst|Triceps,Core|push|Push-up|Lichaamsgewicht|Houd je romp recht en breng je borst rustig omlaag.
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
Benen|Billen,Core|squat|Goblet squat|Dumbbell|Houd het gewicht dicht bij je borst en zak tussen je heupen.
Benen|Billen,Core|squat|Front squat|Halterstang|Houd de ellebogen hoog en blijf met de hele voet op de grond.
Benen|Billen,Core|squat|Back squat|Halterstang|Buig je knieën in lijn met je tenen en kom beheerst terug.
Benen|Billen|legpress|Leg press|Machine|Duw via de hele voet en houd je bekken op de zitting.
Benen|Billen|legpress|Hack squat|Machine|Houd je rug tegen de steun en zak tot een comfortabele diepte.
Benen|Billen|lunge|Reverse lunge|Lichaamsgewicht|Stap rustig achteruit en duw jezelf terug via de voorste voet.
Benen|Billen|lunge|Split squat|Lichaamsgewicht|Zak vanuit een gespreide stand recht omlaag. Doe beide kanten.
Benen||quad|Leg extension|Machine|Lijn je knieën uit met het draaipunt en strek rustig.
Benen||ham|Seated leg curl|Machine|Trek je hielen onder de zitting en laat beheerst los.
Benen||ham|Lying leg curl|Machine|Breng je hielen richting billen en houd je heupen stil.
Benen|Billen,Rug|hinge|Romanian deadlift|Halterstang|Beweeg je heupen naar achteren en houd de stang dicht bij je benen.
Benen|Billen,Rug|hinge|Dumbbell RDL|Dumbbells|Schuif je heupen naar achteren en laat de gewichten langs je benen zakken.
Billen|Benen|glute|Hip thrust|Machine|Duw je heupen omhoog zonder je onderrug hol te trekken.
Billen|Benen|glute|Barbell hip thrust|Halterstang|Steun je bovenrug en breng je heupen gecontroleerd omhoog.
Billen|Core|bridge|Glute bridge|Lichaamsgewicht|Duw vanuit ruglig je heupen omhoog via beide voeten.
Billen||abduct|Hip abduction|Machine|Open je knieën rustig en houd je bekken stil.
Kuiten||calf|Standing calf raise|Machine|Kom rustig op je voorvoeten en laat je hielen zakken.
Kuiten||calf|Seated calf raise|Machine|Houd je voorvoeten op de rand en beweeg je hielen op en neer.
Schouders|Triceps|ohp|Shoulder press|Machine|Duw boven je hoofd en houd je rug tegen de leuning.
Schouders|Triceps|ohp|Dumbbell shoulder press|Dumbbells|Duw vanuit schouderhoogte omhoog zonder je rug te overstrekken.
Schouders||side|Lateral raise|Dumbbells|Til de armen zijwaarts tot ongeveer schouderhoogte.
Schouders||side|Cable lateral raise|Kabel|Breng de handgreep zijwaarts omhoog met een rustige romp.
Schouders|Rug|rear|Reverse pec deck|Machine|Beweeg je armen naar buiten met je borst tegen de steun.
Schouders|Rug|rear|Reverse fly|Dumbbells|Steun op een schuine bank en beweeg je armen naar buiten.
Biceps||curl|Dumbbell curl|Dumbbells|Buig de ellebogen met je bovenarmen stabiel naast je lichaam.
Biceps||curl|Cable curl|Kabel|Trek de stang vanuit gestrekte armen omhoog zonder mee te bewegen.
Biceps||curl|Hammer curl|Dumbbells|Houd de handpalmen naar elkaar en buig de armen.
Biceps||curl|Preacher curl|Machine|Laat je bovenarmen op de steun en beweeg rustig.
Triceps||extend|Triceps pushdown|Kabel|Houd de ellebogen langs je zij en duw het touw omlaag.
Triceps||extend|Overhead extension|Kabel|Strek je armen boven je hoofd met de ellebogen op hun plek.
Triceps||extend|Triceps extension|Machine|Houd de bovenarmen op de steun en strek de ellebogen.
Core||abs|Crunch|Lichaamsgewicht|Rol je schouders rustig van de vloer zonder aan je nek te trekken.
Core||abs|Reverse crunch|Lichaamsgewicht|Rol je bekken gecontroleerd van de vloer vanuit gebogen knieën.
Core||stability|Dead bug|Lichaamsgewicht|Strek om en om een arm en het tegenoverliggende been.
Core||stability|Bird dog|Lichaamsgewicht|Strek vanuit handen en knieën de tegenoverliggende arm en het been.
Core||cableabs|Cable crunch|Kabel|Breng je ribben naar je bekken en rol langzaam terug.
Core||cableabs|Ab crunch|Machine|Buig je romp rustig voorover zonder je armen te laten trekken.`
export const catalog: Exercise[] = source
  .trim()
  .split('\n')
  .map((line) => {
    const [group, sec, family, name, gear, tip] = line.split('|')
    return {
      id: name.toLowerCase().replaceAll(' ', '-'),
      name,
      group,
      secondary: sec ? sec.split(',') : [],
      family,
      gear,
      tip,
      body: gear === 'Lichaamsgewicht',
      type: 'press incline push row pull chin squat legpress lunge hinge glute ohp'
        .split(' ')
        .includes(family)
        ? 'Samengesteld'
        : 'Isolatie',
    }
  })
export const groups = [...new Set(catalog.map((x) => x.group))]
export const alternatives = (x: Exercise, list: Exercise[]) =>
  list.filter((y) => x.id !== y.id && x.family === y.family && x.group === y.group && x.body === y.body)
