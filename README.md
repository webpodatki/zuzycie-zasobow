# Bieżące zużycie zasobów

Mod do Claude Code, który pokazuje w oknie rozmowy, ile zasobów silnika AI zużywasz i jak postępuje bieżące polecenie. Interfejs jest w całości po polsku.

Autor: **Rafał Kotyła** ([@webpodatki](https://github.com/webpodatki))

## Co robi

**Pasek nad polem wiadomości** (czarno-biały, opis każdej kategorii nad paskiem):

```
Limit 5 h        Limit tygodniowy   Kontekst          Krok 2/4: Pisanie plików · 1 min 12 s · edytuję plik…
██████░░░░ 58%   █████░░░░░ 51%     █░░░░░░░░░ 14%    █████░░░░░ 50%                          [Szczegóły]
```

- **Limity planu** – 5-godzinny i tygodniowy (gdy konto ma subskrypcję; przy rozliczaniu przez API pokazuje „brak danych”).
- **Kontekst** – zajętość okna kontekstu modelu.
- **Postęp polecenia** – krok z listy zadań i procent ukończenia, czas od początku polecenia oraz to, co właśnie się dzieje. Po zakończeniu: „gotowe w … · N wywołań narzędzi”.
- Przy przekroczeniu 90% pasek i procent są pogrubione.

**Panel szczegółów** – przycisk „Szczegóły”, polecenie `/zuzycie` albo w aplikacji desktopowej prawy przycisk myszy → **Aktualne zużycie zasobów silnika AI**. Pokazuje tokeny wejściowe (bez cache, odczyt i zapis cache) i wyjściowe, liczbę tur, zajętość kontekstu, limity z czasem do resetu i szacunkowy koszt.

**Polecenia**

- `/zuzycie` – otwiera panel szczegółów.
- `/pasek-zuzycia` – chowa lub przywraca pasek.
- `/rozmiar-paska kompaktowy|normalny|szeroki` – zmienia szerokość paska (bez argumentu przełącza na kolejny rozmiar).
- `/wysokosc-paska niski|wysoki` – niski: jedna linia, opis obok paska (domyślnie); wysoki: opis nad paskiem.

Rozmiar i wysokość można też wybrać przyciskami w panelu szczegółów. Wybór jest zapamiętywany we wszystkich sesjach. Domyślnie pasek jest normalny i niski.

Mod nie wysyła niczego do modelu i nie dopisuje niczego do rozmowy, więc nie zużywa tokenów ani limitów.

## Instalacja

W sesji Claude Code w terminalu:

```
/plugin install zuzycie-zasobow --marketplace webpodatki/zuzycie-zasobow
```

Odpowiedz `y` na pytanie o dodanie marketplace, a potem wybierz zakres (domyślnie: użytkownik).

Z wiersza poleceń:

```
claude plugin install zuzycie-zasobow --marketplace webpodatki/zuzycie-zasobow
```

W aplikacji desktopowej: kliknij **+** obok pola wiadomości → **Plugins** → **Add marketplace** i wpisz `webpodatki/zuzycie-zasobow`, a potem **Add plugin**.

## Uwagi

- Liczniki tokenów liczą od chwili załadowania moda w danej sesji.
- Koszt jest szacunkiem po cenach katalogowych, a nie fakturą.
- Mod korzysta z systemu modów Claude Code, który jest we wczesnej fazie i może się zmieniać między wersjami.

## Licencja

MIT – zob. [LICENSE](LICENSE).
