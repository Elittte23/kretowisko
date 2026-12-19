# Kretowisko: Totalny Chaos

Prototyp przeglądarkowej gry imprezowej dla 2–20 osób:
- wspólny pokój z kodem,
- prosta fizyka postaci i losowe zdarzenia,
- czat głosowy WebRTC (mesh) po kliknięciu „Włącz mikrofon”.

## Uruchomienie lokalne
Wymagany Node.js 18+.

```bash
npm install
npm start
```
Otwórz http://localhost:3000.

## Gra przez internet
Aby znajomi mogli wejść z innych komputerów, serwer musi być wdrożony na publicznym hostingu obsługującym Node.js i WebSockety. Następnie udostępnij im publiczny adres strony. Mikrofon wymaga HTTPS (localhost jest wyjątkiem).

## Ważne ograniczenie prototypu voice
Voice chat używa połączeń WebRTC peer-to-peer w układzie mesh i publicznego serwera STUN. To demonstrator, nie docelowa infrastruktura dla dużej grupy. Przy 10+ osobach jakość i niezawodność mogą być różne; do stabilnej wersji produkcyjnej zalecany jest serwer TURN oraz SFU (np. LiveKit). Do publicznego wdrożenia warto też dodać moderację, wyciszanie graczy i zabezpieczenia pokoi.

## Sterowanie
- A / D lub strzałki: ruch
- Spacja: skok
- Przycisk mikrofonu: włącz/wyłącz voice chat
- Kod pokoju: udostępnij znajomym
