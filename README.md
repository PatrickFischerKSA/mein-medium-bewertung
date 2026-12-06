# Mein Medium · Podcast beurteilen

Kleines statisches Klicktool für den Auftrag **«Mein Buch, mein Lied, mein Game und ich»**. Keine Installation, keine Datenbank und keine Anmeldung nötig. Funktioniert mit relativen Pfaden auch unter einer GitHub-Pages-Projektadresse.

## Verwenden

`index.html` im Browser öffnen. Alternativ mit Python 3 `python3 -m http.server 4173 --bind 127.0.0.1` in diesem Ordner starten und `http://127.0.0.1:4173` öffnen.

**Du kannst ohne Datei direkt starten.** Eine JSON-Datei brauchst du nur, wenn du eine zuvor gespeicherte Bewertung wieder öffnen möchtest.

1. Name, Klasse, Werk, Medium und Datum eintragen. Als Medium stehen Buch, Lied, Game, Film und Andere zur Verfügung.
2. Pro Teilkriterium **0, ½ oder 1 Punkt** anklicken. «Offen lassen» hebt die Auswahl auf.
3. Beobachtungen mit Zeitstellen und eine allgemeine Rückmeldung ergänzen.
4. Mit **«Bewertung speichern»** eine JSON-Datei herunterladen. Über **«Gesicherte Bewertung öffnen»** diese Datei später wieder öffnen und weiterbearbeiten. Alternativ die Rückmeldung als Text herunterladen oder über den Druckdialog als PDF speichern.

Die elf Originalbereiche erhalten weiterhin je **5 Punkte**, insgesamt **55 Punkte**. Jeder Bereich ist in fünf einzeln beschriebene Teilkriterien aufgeteilt. Offene Bewertungen bleiben erkennbar; eine Zwischenstandssumme ist kein abgeschlossenes Ergebnis. Die Note auf der Skala 1–6 wird mit **1 + 5 × Punkte / 55** berechnet und auf eine Dezimalstelle gerundet. Solange Kriterien offen sind, ist sie als vorläufig gekennzeichnet. Ohne bewertete Kriterien erscheint noch keine Note.

**Die vollständige Punkteverteilung steht in [BEWERTUNG.md](BEWERTUNG.md).** Die Teilkriterien und Halbpunktregeln sind ein aus dem Originalauftrag abgeleiteter Vorschlag. Der Originalauftrag selbst enthält nur das Raster mit elf Bereichen und allgemeinen Beschreibungen. Sounds oder Musik sind optional.

Die Dateinamen für JSON, Text und den PDF-Speichervorschlag enthalten den eingetragenen Schülernamen und das Bewertungsdatum: `Mein-Medium_Vorname-Nachname_JJJJ-MM-TT`. Ohne Namen steht `ohne-name` im Dateinamen.

## Speichern und Datenschutz

Die aktuelle Bewertung wird automatisch im `localStorage` dieses Browsers gespeichert. In der lokalen GitHub-Version werden keine Bewertungsdaten übertragen; die geschützte Cloud-Version ist unten beschrieben. Neben dem aktuellen Formular gibt es eine **interne Ablage für mehrere Bewertungen** je Browser und Websiteadresse. **«Intern speichern»** legt den aktuellen Stand dort ab. **«Speichern & nächste Bewertung»** speichert zuerst intern und leert danach das Formular. Über **«Gespeicherte Bewertungen anzeigen» → «Öffnen»** kann eine Bewertung wieder bearbeitet werden; erneutes internes Speichern aktualisiert denselben Eintrag. Beim Wechsel zu einer anderen Bewertung oder einem JSON-Import wird die aktuelle Bewertung ebenfalls zuerst intern abgelegt. Leere Formulare werden nicht archiviert. Schlägt das interne Speichern fehl, bleibt das Formular erhalten. Ein Wechsel der Adresse, ein anderer Browser, privates Browsen oder das Löschen der Browserdaten kann die lokale Speicherung unzugänglich machen. Bei direkt geöffneten lokalen Dateien hängt die Speicherfunktion vom Browser ab. Ein Speicherfehler wird angezeigt.

**JSON-Dateien sind die dauerhafte Sicherung und ermöglichen den Wechsel zwischen Geräten.** Vor einem JSON-Import fragt das Tool nach. Die interne Ablage bleibt ausschliesslich in diesem Browser und ist keine geräteübergreifende Sicherung. Gesicherte Bewertungen mit Namen gehören nicht in ein öffentliches Repository.

Die lokale Website benötigt keine externen Schriften, Bibliotheken, Cookies oder Trackingdienste. Die Cloud-Version verwendet die Anmeldecookies von Cloudflare Access. Externe Links werden erst beim Öffnen aufgerufen.

## Auf GitHub veröffentlichen

1. Ein neues Repository anlegen und den Inhalt dieses Ordners hineinladen. `index.html` liegt auf der obersten Ebene.
2. Der Hauptbranch muss `main` heissen (oder den Branch in `.github/workflows/pages.yml` ändern).
3. Unter **Settings → Pages → Build and deployment → Source** die Option **GitHub Actions** wählen.
4. Den Workflow **GitHub Pages** im Reiter **Actions** ausführen oder auf `main` pushen. Er prüft die Bewertungslogik und veröffentlicht nur die Website-Dateien.

Veröffentlichte Website: https://patrickfischerksa.github.io/mein-medium-bewertung/

Repository: https://github.com/PatrickFischerKSA/mein-medium-bewertung

Änderungen auf `main` werden nach erfolgreichen Tests automatisch über GitHub Pages veröffentlicht. Es wird kein Buildsystem benötigt.

## Anpassen und prüfen

- `rubric.js`: Bereiche und Formulierungen (fünf Teilkriterien pro Bereich beibehalten).
- `styles.css`: Gestaltung, mobile Darstellung und Druckansicht.
- `app.js`: Oberfläche, lokales Speichern, Import, Exporte und Druckvorbereitung.
- `core.js`: Punktesummen und Validierung importierter Bewertungen.
- `BEWERTUNG.md`: lesbare Dokumentation; bei Änderungen am Raster mit aktualisieren.

Mit Node.js 22 oder neuer: `npm test` (keine Abhängigkeiten zu installieren). Die Tests prüfen die 55-Punkte-Grenze, halbe Punkte, den Unterschied zwischen offen und null sowie valide und ungültige JSON-Importe.

## Auftragsgrundlage

[Projektauftrag](https://mein-medium-projektjournal.patrick-fischer.workers.dev/#auftrag), Screenshot mit elf Bereichen sowie die im lokalen Originalprojekt vorhandene Auftragsdatei. Die verlinkte Live-Seite zeigte bei der Erstellung eine Anmeldung; deshalb wurden die ausführlichen Inhalte aus der vorhandenen Originaldatei und dem Quelltext des Projektjournals übernommen. Vollständige Abgrenzung in `BEWERTUNG.md`.

## Geschützte Cloud-Ablage

Die geräteübergreifende Version läuft unter **https://mein-medium-bewertung.patrick-fischer.workers.dev/**. Cloudflare Access erlaubt ausschliesslich die konfigurierte Lehrpersonen-Adresse; der Worker prüft zusätzlich Signatur, Ablauf, Aussteller, Audience und E-Mail des Access-JWT. Die öffentliche GitHub-Pages-Version bleibt lokal und enthält einen Link zur Cloud-Version.

- **«In Cloud speichern»** speichert die aktuelle Bewertung einschliesslich Punkten, Note (aus den Punkten berechnet), Beobachtungen und Kurzrückmeldung in Cloudflare D1.
- **«Speichern & nächste Bewertung»** wartet auf die erfolgreiche Cloud-Speicherung, bevor es das Formular leert. Bei einem Fehler bleibt der Entwurf geöffnet.
- Auf einem anderen Gerät dieselbe Cloud-Adresse öffnen, mit der Lehrpersonen-Adresse anmelden und unter **«Gespeicherte Bewertungen anzeigen» → «Öffnen»** auswählen.
- Während der Eingabe wird ein lokaler Entwurf gesichert. Änderungen werden erst über die Speicherknöpfe in die Cloud übernommen. Bei abgelaufener Anmeldung zuerst den Entwurf als JSON sichern, dann neu anmelden.
- **«Cloud-Liste neu laden»** aktualisiert die Ablage. Revisionsnummern verhindern, dass ein veralteter Entwurf eine neuere Cloud-Version überschreibt. Im Konfliktfall kann der Entwurf als JSON oder mit **«Entwurf als separate Bewertung speichern»** als eigene Bewertung gesichert werden.
- Bisherige Bewertungen aus der lokalen GitHub-Version einmal als JSON herunterladen, in der Cloud-Version über **«Gesicherte Bewertung öffnen»** laden und **«In Cloud speichern»** wählen. Die lokalen Originale bleiben bestehen.

Die Tabelle `mein_medium_assessments` liegt getrennt von den Journal-Tabellen in der vorhandenen Datenbank `mein-medium-projektjournal-db`, weil die zehn D1-Datenbankplätze des kostenlosen Kontos bereits belegt sind. Es wird kein kostenpflichtiger Tarif aktiviert. Es gibt keine öffentlichen Bewertungs-URLs und keine Löschfunktion.

### Cloud-Version bereitstellen

Mit der offiziellen Cloudflare-CLI (`wrangler`) und einer Anmeldung im richtigen Konto:

1. `npm run prepare:cloudflare` erstellt ausschliesslich die freigegebenen Website-Dateien in `.cloudflare-assets`.
2. `wrangler d1 execute mein-medium-projektjournal-db --remote --file cloudflare/schema.sql` erstellt nur die neue Tabelle, sofern sie noch nicht existiert.
3. In `wrangler.jsonc` Datenbankbindung und Access-Werte prüfen. Die Access-Anwendung muss den Worker schützen und ausschliesslich die Lehrpersonen-Regel verwenden. Fehlende Access-Konfiguration sperrt den Worker vollständig.
4. `wrangler deploy` veröffentlicht die Cloud-Version. Vorschau-URLs sind deaktiviert. Änderungen an den gemeinsamen Website-Dateien danach jeweils auch auf Cloudflare bereitstellen; der GitHub-Workflow veröffentlicht nur die lokale Version.

`npm test` prüft zusätzlich echte SQL-Schreibkonflikte in einer SQLite-Testdatenbank, Importvalidierung, fremde Anfragequellen und die kryptografische Access-Tokenprüfung. Die Testdaten sind erfunden. Schülerdaten gehören weder ins Repository noch in die ZIP-Datei.

## Alle Bewertungen als einzelne PDFs exportieren

Oben in der Ablage **«Alle Bewertungen als einzelne PDFs (ZIP)»** wählen. Das Tool speichert zuerst die geöffnete Bewertung und lädt in der Cloud-Version anschliessend alle aktuellen Einträge erneut vom Server. Pro gespeichertem Eintrag wird genau dessen neuester Stand exportiert; frühere Revisionen werden nicht zusätzlich ausgegeben. Falls das Speichern wegen einer neueren Revision auf einem anderen Gerät scheitert, wird der Export abgebrochen und der Entwurf bleibt erhalten.

Die ZIP-Datei enthält ein eigenständiges PDF pro Bewertung mit Name, Klasse, Datum, Werk, Medium, Punkten, Note, allen Teilkriterien, Beobachtungen und Kurzrückmeldung. Offene Kriterien und vorläufige Noten bleiben erkennbar. Dateinamen enthalten Schülername und Datum; bei gleichen Namen und Daten wird eine laufende Endung ergänzt, damit kein PDF überschrieben wird. Auch unvollständige gespeicherte Bewertungen werden exportiert und als Zwischenstand gekennzeichnet.

Die PDFs werden direkt im Browser erstellt, ohne einzelne Druckdialoge. Die gebündelten Bibliotheken jsPDF (4.2.1), fflate (0.8.3) und die eingebetteten Bitstream-Vera-Schriften werden erst beim Export von derselben Website geladen. Es werden dabei keine Bewertungen an weitere Dienste gesendet. Bibliotheken und Lizenzen liegen in `vendor/`; ihre npm-Versionen sind für die Pflege in `package.json` und `package-lock.json` festgehalten. Der bisherige Einzel-PDF-Druck bleibt verfügbar.

## Warnung bei unvollständigen Bewertungen

Die Ablage nennt die Anzahl unvollständiger Einträge und zeigt bei jeder Bewertung ein Textkennzeichen **«Unvollständig»** oder **«Vollständig»**. Eine Übersicht oberhalb der gespeicherten Einträge nennt Namen und fehlende Bestandteile.

Im geöffneten Formular zeigt ein farbiger Hinweis die fehlenden Angaben und die Anzahl offener Teilkriterien. Unter **«Offene Punkte anzeigen und direkt ergänzen»** führen Links zu den jeweiligen Eingabefeldern bzw. Teilkriterien; zugeklappte Kriterien werden dabei geöffnet. Offene Teilkriterien sind zusätzlich markiert. Der Hinweis aktualisiert sich während der Eingabe.

Als vollständig gilt eine Bewertung, wenn alle **55 Teilkriterien** bewertet sind und **Name, Klasse, Datum, Werktitel, Medium und Kurzrückmeldung** vorhanden sind. **0 Punkte zählen als bewertet**, eine nicht gesetzte Auswahl bleibt offen. Beobachtungen sind optional. Entwürfe können weiterhin gespeichert und exportiert werden; die Warnung verhindert das nicht und ändert keine Punktzahl.

## Automatische Kurzrückmeldung

Fehlende Kurzrückmeldungen werden automatisch ergänzt, sobald Beobachtungen oder bewertete Teilkriterien vorhanden sind. Das gilt für alle Bewertungen beim Eingeben, Öffnen, Speichern und Sammel-Export. Ohne schriftliche Beobachtungen ist die Ableitung aus den Teilpunkten gekennzeichnet; bei offenen Kriterien bleibt die Rückmeldung vorläufig.

In der Cloud formuliert Cloudflare Workers AI (`@cf/google/gemma-4-26b-a4b-it`) aus den vorhandenen Beobachtungen eine kurze Zusammenfassung. Die Namensfelder werden nicht an das Modell übergeben. Noten und Punkte werden nicht geändert. Bei nicht erreichbarer KI oder ausgeschöpftem Kontingent bleibt eine lokal erstellte, belegte Zusammenfassung verfügbar. Die bestehende Zugriffsbeschränkung gilt auch für die automatische Ergänzung.

Automatische Texte werden bei neuen Beobachtungen oder geänderten Teilpunkten neu erstellt. Sobald die Lehrperson den Rückmeldungstext selbst bearbeitet, wird er als eigene Formulierung erhalten. Bereits vorhandene Rückmeldungen aus älteren Bewertungen gelten als eigene Texte und werden nicht ersetzt. Die Herkunft wird mit `feedbackMode`, `feedbackBasis` und `feedbackEngine` in Version-1-JSON-Dateien mitgesichert; alte Dateien bleiben lesbar.

Beim Laden der Cloud-Ablage werden auch ältere Einträge mit leerem Rückmeldungsfeld ergänzt und mit Revisionsprüfung gespeichert. Bereits geöffnete lokale Entwürfe übernehmen eine neue Cloud-Rückmeldung nur, wenn Punkte, Beobachtungen und Aufnahmeangaben übereinstimmen und dabei keine eigene Rückmeldung überschrieben wird.
