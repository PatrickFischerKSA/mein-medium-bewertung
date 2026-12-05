# Mein Medium · Podcast beurteilen

Kleines statisches Klicktool für den Auftrag **«Mein Buch, mein Lied, mein Game und ich»**. Keine Installation, keine Datenbank und keine Anmeldung nötig. Funktioniert mit relativen Pfaden auch unter einer GitHub-Pages-Projektadresse.

## Verwenden

`index.html` im Browser öffnen. Alternativ mit Python 3 `python3 -m http.server 4173 --bind 127.0.0.1` in diesem Ordner starten und `http://127.0.0.1:4173` öffnen.

**Du kannst ohne Datei direkt starten.** Eine JSON-Datei brauchst du nur, wenn du eine zuvor gespeicherte Bewertung wieder öffnen möchtest.

1. Name, Klasse, Werk, Medium und Datum eintragen.
2. Pro Teilkriterium **0, ½ oder 1 Punkt** anklicken. «Offen lassen» hebt die Auswahl auf.
3. Beobachtungen mit Zeitstellen und eine allgemeine Rückmeldung ergänzen.
4. Mit **«Bewertung speichern»** eine JSON-Datei herunterladen. Über **«Gesicherte Bewertung öffnen»** diese Datei später wieder öffnen und weiterbearbeiten. Alternativ die Rückmeldung als Text herunterladen oder über den Druckdialog als PDF speichern.

Die elf Originalbereiche erhalten weiterhin je **5 Punkte**, insgesamt **55 Punkte**. Jeder Bereich ist in fünf einzeln beschriebene Teilkriterien aufgeteilt. Offene Bewertungen bleiben erkennbar; eine Zwischenstandssumme ist kein abgeschlossenes Ergebnis. Die Note auf der Skala 1–6 wird mit **1 + 5 × Punkte / 55** berechnet und auf eine Dezimalstelle gerundet. Solange Kriterien offen sind, ist sie als vorläufig gekennzeichnet. Ohne bewertete Kriterien erscheint noch keine Note.

**Die vollständige Punkteverteilung steht in [BEWERTUNG.md](BEWERTUNG.md).** Die Teilkriterien und Halbpunktregeln sind ein aus dem Originalauftrag abgeleiteter Vorschlag. Der Originalauftrag selbst enthält nur das Raster mit elf Bereichen und allgemeinen Beschreibungen. Sounds oder Musik sind optional.

Die Dateinamen für JSON, Text und den PDF-Speichervorschlag enthalten den eingetragenen Schülernamen und das Bewertungsdatum: `Mein-Medium_Vorname-Nachname_JJJJ-MM-TT`. Ohne Namen steht `ohne-name` im Dateinamen.

## Speichern und Datenschutz

Die aktuelle Bewertung wird automatisch im `localStorage` dieses Browsers gespeichert. Es werden keine Bewertungsdaten übertragen. Neben dem aktuellen Formular gibt es eine **interne Ablage für mehrere Bewertungen** je Browser und Websiteadresse. **«Intern speichern»** legt den aktuellen Stand dort ab. **«Speichern & nächste Bewertung»** speichert zuerst intern und leert danach das Formular. Über **«Gespeicherte Bewertungen anzeigen» → «Öffnen»** kann eine Bewertung wieder bearbeitet werden; erneutes internes Speichern aktualisiert denselben Eintrag. Beim Wechsel zu einer anderen Bewertung oder einem JSON-Import wird die aktuelle Bewertung ebenfalls zuerst intern abgelegt. Leere Formulare werden nicht archiviert. Schlägt das interne Speichern fehl, bleibt das Formular erhalten. Ein Wechsel der Adresse, ein anderer Browser, privates Browsen oder das Löschen der Browserdaten kann die lokale Speicherung unzugänglich machen. Bei direkt geöffneten lokalen Dateien hängt die Speicherfunktion vom Browser ab. Ein Speicherfehler wird angezeigt.

**JSON-Dateien sind die dauerhafte Sicherung und ermöglichen den Wechsel zwischen Geräten.** Vor einem JSON-Import fragt das Tool nach. Die interne Ablage bleibt ausschliesslich in diesem Browser und ist keine geräteübergreifende Sicherung. Gesicherte Bewertungen mit Namen gehören nicht in ein öffentliches Repository.

Die Website selbst benötigt keine externen Schriften, Bibliotheken, Cookies oder Trackingdienste. Externe Links werden erst beim Öffnen aufgerufen.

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
