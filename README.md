# Morwin Gym

[Open Morwin Gym](https://morwin-gym.vercel.app/) · [Morwin Calendar](https://agenda-schoolpulse.vercel.app/) · [Broncode Calendar](https://github.com/Max-Lanz-NL/Agenda)

Nederlandstalige trainingsplanner voor telefoon en desktop. Next.js App Router, React, TypeScript, Supabase Auth en PostgreSQL. De illustratie, het rode Morwin-beeldmerk en de oefeningenteksten staan in de repository. Er zijn geen externe afbeeldingendiensten nodig.

## Eerste training

1. Open op je iPhone de website in Safari. Kies **Delen → Zet op beginscherm** en open Gym via het nieuwe icoon. Meld je daar aan met het Google-account van Calendar. Je sessie in de gewone browser kan verschillen van die in de beginscherm-app.
2. Kies **Planning → Weekrooster voorstellen** of open een dag en kies **Training maken**. Tik op een oefening om sets, herhalingen, startgewicht, stap en rusttijd aan te passen. Je kunt oefeningen vastzetten. Het vaste rooster werkt door in automatisch gemaakte weken. Voor een uitzondering kies je **Alleen deze datum**.
3. Tik op **Start training**. Voer vóór je eerste set per oefening het gewicht in of bevestig het gewicht uit je schema. Na een opgeslagen set gebruikt Gym bij hetzelfde schema je laatste gewicht. Bij oefeningen met lichaamsgewicht vervalt de vraag. Corrigeer het gewicht via het potlood. **Klaar** start direct de rusttijd. Zet de schuif op het werkelijke aantal herhalingen en tik op **Set opslaan**. Gebruik **Wissel oefening** als een apparaat bezet is of om eerder af te ronden.
4. Via **Progressie** zie je metingen, kracht, historie en weekoverzichten. Gewichtsstappen zijn voorstellen. Kies een passend gewicht met goede techniek. De app kent geen veilige persoonlijke startbelasting en vraagt daarom om je eerste gewicht.
5. Activeer desgewenst **Instellingen → Morwin Calendar → Beschikbaarheid gebruiken**. Controleer de momenten via Planning. Bij automatisch plannen schrijft Gym bij het openen na synchronisatie vrije blokken in deze en volgende week.

Het lokale profiel blijft gescheiden van online accounts. Meld je vóór je eerste training aan als je wilt synchroniseren. Gebruik een eigen apparaat. Wis de browseropslag niet als er nog niet-gesynchroniseerde sets zijn.

## Lokaal ontwikkelen

Gebruik Node.js 24 en npm. Kopieer `.env.example` naar `.env.local` en vul de gewenste variabelen in. Het lokale profiel werkt zonder accountconfiguratie.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/). De serviceworker wordt alleen in productie geregistreerd. De scripts vóór de build en ontwikkelserver maken de PNG-iconen en een unieke cacheversie. De gegenereerde bestanden staan in .gitignore.

| Variabele | Doel |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Project-URL van de bestaande Agenda-database |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Publiceerbare clientsleutel van hetzelfde project |
| OPENAI_API_KEY | Optioneel, alleen op de server. Activeert de coach na een nieuwe build |
| OPENAI_MODEL | Optioneel model voor Chat Completions met JSON-uitvoer |
| NEXT_PUBLIC_GYM_VAPID | Publieke VAPID-sleutel voor dit domein |
| GYM_VAPID_PRIVATE | Bijbehorende privésleutel, uitsluitend server-side |
| GYM_PUSH_HOOK | Willekeurig geheim voor de meldingsroute, identiek aan de Vault-waarde gym_push_hook |

Gebruik nooit een service-role-key in de app. Houd de privésleutels buiten Git en browserbundels. Activeer de coach alleen als de betaalde provider en kostenlimieten bewust zijn ingericht. De coach vraagt een geldige sessie, deelt alleen de expliciete vraag en eventueel de gekozen roostergegevens en wijzigt niets zonder bevestiging.

## Supabase en agenda

Morwin Gym gebruikt het bestaande project **Agenda**. De migraties in [supabase/migrations](supabase/migrations) staan al in de migratiehistorie van dat project. Voer ze daar niet opnieuw uit. Controleer vóór toekomstige wijzigingen de bestaande migraties en het verschil met de doelomgeving. Gebruik nooit een reset op een gedeelde database.

- `20261216221913_gym_core.sql` maakt het profiel, de accountgebonden gegevensverzamelingen en de relationele setindex. Een sessie bevat een momentopname van de oefeningen en de uitgevoerde sets. De index gebruikt sessie, positie en setnummer als unieke sleutel. Alle tabellen hebben RLS en eigenaarscontroles. De standaardbibliotheek is alleen-lezen appcode.
- `gym_snapshot` en `gym_commit` werken met de rechten van de aanmelder. Een generatie en versienummer voorkomen dat een verouderde aanvraag een nieuwe versie overschrijft. Lokale en online wijzigingen worden per record vergeleken met de laatste gesynchroniseerde versie. Bij strijdige wijzigingen kiest de gebruiker. Exporteer eerst de lokale versie als je beide wilt bewaren.
- IndexedDB houdt per account de huidige toestand en laatste serverversie bij. Hervatten gebruikt een absolute eindtijd. Synchronisatie wordt bij wijzigingen, terugkeer van de verbinding, focus en periodiek in de actieve app geprobeerd. Gebruik één actief trainingsvenster per apparaat.
- `20261217085553_gym_push.sql` voegt apparaatabonnementen en één cron-taak toe. De database heeft pg_cron, pg_net en Vault nodig. Bij een onafhankelijke installatie moeten de webhook-URL en VAPID-contact-URL bij het eigen domein horen. Genereer een uniek VAPID-paar en een apart sterk webhookgeheim in beveiligde opslag. Deel uitsluitend dat laatste met Vault onder de naam `gym_push_hook`. De taak controleert 08.00 uur in Europe/Amsterdam, ook bij zomertijd. Aanmelding per apparaat én de afzonderlijke voorkeur zijn nodig.
- Bij **Gymgegevens wissen** verdwijnt het eigen profiel met alle gekoppelde gymrijen. Agenda-afspraken en de Auth-identiteit blijven intact. Oude offline caches krijgen bij de volgende synchronisatie een generatiecontrole.

Google gebruikt Supabase Auth, PKCE en een eigen browsersessie. Behoud de bestaande Calendar-site-URL en voeg in **Authentication → URL Configuration** de exacte app-root `https://morwin-gym.vercel.app/` en eventueel `http://localhost:3000/` toe. De bestaande Google-provider verwijst naar de Supabase-callback. Gebruik hetzelfde Google-account in beide apps.

Calendar bewaart afspraken per gebruiker in `workspaces.data.events` en categorieën in `workspaces.data.calendars`. Gym gebruikt alle opgeslagen afspraken, inclusief verborgen categorieën. Vrije tijd wordt in minuten per Amsterdamse kalenderdag bepaald, binnen één tijdvenster. Een standaardblok reserveert vijf minuten voor elk van de vier stappen rond de training. Een apart rood agenda-item per datum krijgt een stabiele ID. De update vereist dezelfde `revision` als bij het lezen. Bij een conflict moet je opnieuw zoeken. Er worden geen Calendar-tabellen aangepast. Bestaande blokken verplaats of verwijder je in Calendar. Ververs externe roosters daar eerst.

## Testen en publiceren

```sh
npm test
npm run check
npm run build
npm start -- --hostname 127.0.0.1 --port 3218
```

Draai in een tweede terminal `node tests/browser.mjs` met Chrome geïnstalleerd. De test gebruikt lege, tijdelijke profielen. Optioneel stelt `SHOTS` een uitvoermap voor visuele controles in. Met `node tests/poses.mjs` maak je ter controle beelden van de begin- en eindpositie van alle animaties. De tests bestrijken het weekrooster, variatie, geschiedenis, records, progressieregels, Amsterdamse tijd, ruimte in de agenda, synchronisatieconflicten, pushbestemmingen, verschillende schermformaten en hervatten na offline verversen. [tests/isolation.sql](tests/isolation.sql) vereist twee bestaande testidentiteiten en een beheerverbinding. Draai het bestand als één transactie met rollback in een testomgeving.

Koppel in Vercel de repository **Max-Lanz-NL/Morwin-GYM** met de Next.js-preset, projectroot op de hoofdmap en productiebranch **main**. Configureer de bovenstaande variabelen per omgeving. Gebruik `npm run build` en controleer na publicatie het vaste domein, login, manifest, serviceworker en beide API-routes. Autoriseer uitsluitend vertrouwde redirect-adressen. Geef willekeurige previews geen toegang tot productiegeheimen.

## Grenzen

- Een apparaat kan meldingen, geluid, trilling of schermvergrendeling beperken. De rusttimer berekent na ontgrendelen opnieuw de tijd. Een geluid bij vergrendeld scherm is niet gegarandeerd. Push is een dagelijkse herinnering, geen achtergrondtimer per set.
- Offline gebruik vereist een geslaagde eerste online installatie. Browseropslag kan bij ruimtegebrek worden verwijderd. De app synchroniseert bij terugkeer zolang deze open is. Het maken van nieuwe trainingsweken en het automatisch inplannen vinden plaats bij gebruik van Gym.
- De telefoonweergave is in Chromium op meerdere breedtes getest. Fysieke iPhones, de bezorging van een pushbericht en een echte betaalde coachaanvraag vereisen aparte verificatie.
- Het overzicht van spiergroepen telt directe en indirecte sets. Het is een indicatie. Grafieken tonen de volgorde van de metingen. Tik op de afspeelknop bij een oefening om het voorbeeld te pauzeren, te vertragen of vanuit een andere hoek te bekijken. Koppel bij een eigen oefening zelf een passende beweging. De server leest voor de synchronisatie één volledige persoonlijke momentopname, geschikt voor het huidige persoonlijke gebruik.
