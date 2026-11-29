# Historia zmian

Wszystkie istotne zmiany moda **Bieżące zużycie zasobów**. Numeracja wersji według [Semantic Versioning](https://semver.org/lang/pl/).

## [0.4.0] – 2026-11-29

### Dodane
- Ustawienie wysokości paska: **niski** (jedna linia, opis obok paska) i **wysoki** (opis nad paskiem, jak w 0.3.0).
- Polecenie `/wysokosc-paska niski|wysoki`; bez argumentu przełącza wysokość.
- Przyciski wyboru wysokości w panelu szczegółów.

### Zmienione
- Domyślnie pasek jest **normalny i niski**, czyli zajmuje jedną linię.

## [0.3.0] – 2026-11-29

### Dodane
- Trzy rozmiary paska: **kompaktowy**, **normalny** i **szeroki**. Różnią się długością pasków, odstępami i długością opisów.
- Polecenie `/rozmiar-paska kompaktowy|normalny|szeroki`; bez argumentu przełącza na kolejny rozmiar.
- Przyciski wyboru rozmiaru w panelu szczegółów.
- Wybrany rozmiar jest zapamiętywany na stałe, we wszystkich sesjach.

### Zmienione
- Domyślny rozmiar to teraz **normalny**, węższy niż w wersji 0.2.0.
- Twarda spacja w etykietach zapisana w kodzie w formie odpornej na edytory.

## [0.2.0] – 2026-11-29

Pierwsza publiczna wersja.

### Dodane
- Pasek nad polem wiadomości: limit 5 h, limit tygodniowy, zajętość kontekstu i postęp bieżącego polecenia.
- Postęp liczony z listy zadań: krok, procent ukończenia, czas i bieżąca czynność.
- Czarno-biały wygląd (znaki █ i ░), opis każdej kategorii nad paskiem.
- Polecenie `/pasek-zuzycia` chowa lub przywraca pasek.
- Dane autora, licencja MIT i plik marketplace do instalacji jednym poleceniem.

## [0.1.0] – 2026-11-29

Wersja robocza, niepublikowana.

### Dodane
- Pozycja menu kontekstowego „Aktualne zużycie zasobów silnika AI”.
- Panel szczegółów: tokeny wejściowe i wyjściowe, zajętość okna kontekstu, limity z czasem do resetu, szacunkowy koszt.
- Polecenie `/zuzycie`.

[0.4.0]: https://github.com/webpodatki/zuzycie-zasobow/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/webpodatki/zuzycie-zasobow/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/webpodatki/zuzycie-zasobow/releases/tag/v0.2.0
