# Dzen Clean (RSYA & Anti-Adblock)

Лёгкое распакованное расширение **Manifest V3** без фонового Service Worker для блокировки рекламы РСЯ, VK Ads (MyTarget), пустых серых рекламных заглушек (скелетонов) и отложенных антиадблок-баннеров «Дзен Про» на `dzen.ru` в Яндекс Браузере и других браузерах на базе Chromium (**macOS, Windows, Linux**).

---

## Зачем это нужно

В Яндекс Браузере (ветка `26.x`, Manifest V3) популярные магазинные блокировщики (например, `AdGuard Антибаннер` MV3) блокируют первичные сетевые запросы рекламы через `declarativeNetRequest`, но их фоновый **Service Worker** не применяет косметическую CSS-инъекцию (`chrome.scripting.insertCSS`) на `dzen.ru`.

Из-за этого:
- через 2–5 секунд после загрузки страницы антиадблок Дзена обнаруживает заблокированную рекламу и дорисовывает резервные баннеры и плашки **«Рекламу можно отключить» / «С подпиской рекламы не будет»** («Дзен Про»);
- на месте вырезанных слотов РСЯ и MyTarget остаются крупные серые прямоугольники-скелетоны с обфусцированными именами классов и атрибутов.

Десктопные системные фильтры трафика с локальной MITM-подменой HTTPS-сертификатов подходят не всегда, поскольку часто конфликтуют с локальными прокси и VPN-клиентами.

**Решение Dzen Clean:** расширение вообще не использует Service Worker и опирается только на статические правила `declarativeNetRequest` и синхронные `content_scripts` на `document_start`. Движок Blink внедряет их напрямую при создании каждого документа — они никогда не «засыпают» и работают полностью внутри вкладки после любых прокси и VPN.

---

## Что блокируется и скрывается

- **Главная лента (`dzen.ru/`):** рекламные карточки `card-rtb` и MyTarget, обфусцированные карточки-заглушки (`NeedStub-`, `data-allowed-click`, шифрованные `aria-label`), правая рекламная колонка (`feed-one-column-right-panel__ad-`, `auto-slide-ad`), горизонтальные рекламные скелетоны. Якорь бесконечной прокрутки `skeletonAnchor` намеренно не скрывается, поэтому обычная лента подгружается штатно.
- **Новости Дзена (`dzen.ru/news/rubric/*`, `dzen.ru/news/story/*`):** верхние рекламные растяжки `preloaded-swap`, правые рекламные колонки `story-advert-slot` (с аккуратным схлопыванием пустых обёрток), встроенные пустые слоты PCODE/РСЯ.
- **Статьи и SPA-оверлеи (`dzen.ru/a/*`):** верхние баннеры и заглушки `content--unified-article-and-news-`, боковые блоки `rightAdWrapper`, нижняя реклама под комментариями, промо-баннеры и всплывающие плашки «Дзен Про».

---

## Архитектура (3 уровня очистки)

1. **Сетевой фильтр ([`dzen-adblock/rules.json`](dzen-adblock/rules.json)):** 10 статических правил `declarativeNetRequest` блокируют запросы к `an.yandex.ru`, `yandex.ru/ads/`, `ad.mail.ru`, `r.mradx.net`, `target.my.com`, `adfox.ru`, `banners.adfox.ru`, `yastatic.net/pcode/`, `avatars.mds.yandex.net/get-direct/` и `static-mon.yandex.net`. Все правила строго ограничены `initiatorDomains: ["dzen.ru", "m.dzen.ru"]`, поэтому расширение **не влияет на другие сайты и сервисы Яндекса**.
2. **Мгновенный CSS ([`dzen-adblock/dzen.css`](dzen-adblock/dzen.css), `run_at: "document_start"`):** скрывает известные рекламные слоты ещё до первой отрисовки кадра — без мигания и скачков вёрстки.
3. **DOM-скрипт обхода антиадблока и обфускации ([`dzen-adblock/dzen-main.js`](dzen-adblock/dzen-main.js), `world: "MAIN"`, `run_at: "document_start"`):**
   - безопасно нейтрализует инициализацию `rtb` и `initAdvManager` на `Object.prototype` с `enumerable: false` (не ломает циклы `for..in` в React);
   - через `MutationObserver` и перехват SPA-навигации (`history.pushState` / `history.replaceState`) скрывает отложенные баннеры «Дзен Про» и обфусцированные скелетоны по открытым значениям атрибутов независимо от их случайного имени (`preloaded-swap`, `story-advert-slot`, `*-desktop-placeholder`), пустым 10-символьным hex-атрибутам PCODE (`data-[0-9a-f]{10}=""`) и маркерам `_R-V-` / `_R-E-` / `-R-A-` / `lXqs-`.

---

## Установка

### 1. Скачайте репозиторий

```bash
git clone https://github.com/aliuskonte/dzen-clean.git
cd dzen-clean
```

Либо скачайте ZIP-архив репозитория через кнопку **Code → Download ZIP** и распакуйте его.

### 2. Скопируйте `dzen-adblock` в постоянную локальную папку

Браузер читает файлы распакованного расширения напрямую с диска при каждом запуске и вычисляет его внутренний ID по реальному пути. Поэтому **не загружайте папку из `Загрузок`, из облачных дисков с автовыгрузкой файлов и не используйте симлинк** — скопируйте `dzen-adblock` в постоянный локальный каталог:

- **macOS** (копирует в `~/Library/Application Support/Yandex/dzen-adblock`):
  ```bash
  ./scripts/sync_dzen_adblock.sh --apply
  ```
- **Linux** (копирует в `~/.config/yandex-browser/dzen-adblock`):
  ```bash
  ./scripts/sync_dzen_adblock.sh --apply
  ```
- **Свой путь или другой Chromium-браузер (macOS / Linux):**
  ```bash
  DZEN_ADBLOCK_DIR="$HOME/.local/share/dzen-adblock" ./scripts/sync_dzen_adblock.sh --apply
  ```
- **Windows (PowerShell):**
  ```powershell
  Copy-Item -Recurse -Force .\dzen-adblock "$env:LOCALAPPDATA\Yandex\dzen-adblock"
  ```

### 3. Подключите расширение в браузере

1. Откройте в адресной строке `browser://extensions/` (или `chrome://extensions/`).
2. Включите переключатель **«Режим разработчика»** в правом верхнем углу и оставьте его включённым.
3. Нажмите **«Загрузить распакованное расширение»** и выберите локальную папку `dzen-adblock` из шага 2.
4. Убедитесь, что **Dzen Clean (RSYA & Anti-Adblock)** включено, и обновите вкладку `https://dzen.ru/` (`Cmd+Shift+R` на macOS или `Ctrl+Shift+R` на Windows/Linux).

---

## Обновление

1. Получите свежую версию репозитория:
   ```bash
   git pull
   ```
2. Обновите локальную рабочую копию:
   - **macOS / Linux:**
     ```bash
     ./scripts/sync_dzen_adblock.sh --apply
     ```
   - **Windows (PowerShell):**
     ```powershell
     Copy-Item -Recurse -Force .\dzen-adblock "$env:LOCALAPPDATA\Yandex\dzen-adblock"
     ```
3. Откройте `browser://extensions/` и нажмите **«Обновить»** на карточке **Dzen Clean (RSYA & Anti-Adblock)**, затем перезагрузите вкладку Дзена.

### Команды `scripts/sync_dzen_adblock.sh`

- `./scripts/sync_dzen_adblock.sh --check` — сверить исходники `dzen-adblock/` с установленной рабочей копией (режим по умолчанию).
- `./scripts/sync_dzen_adblock.sh --apply` — скопировать файлы из репозитория в рабочую папку браузера.
- `./scripts/sync_dzen_adblock.sh --pull` — перенести локальные правки из рабочей папки браузера обратно в `dzen-adblock/`.
- `DZEN_ADBLOCK_DIR=/путь ./scripts/sync_dzen_adblock.sh ...` — переопределить путь к рабочей папке расширения.

---

## Совместная работа с основным блокировщиком рекламы

`Dzen Clean` намеренно ограничен доменами `dzen.ru` и `*.dzen.ru`, поэтому не конфликтует с другими блокировщиками и не влияет на остальные сайты. Для защиты остального веба рекомендуется использовать его в паре со штатным блокировщиком (например, **AdGuard Антибаннер** с включёнными фильтрами *Русский*, *Базовый*, *Антитрекинг*, *Раздражители* и опцией *«Разрешить пользовательские скрипты»* в параметрах расширения).

---

## Приватность и безопасность

- Никаких фоновых процессов, телеметрии, аналитики, удалённых скриптов и сетевых запросов к внешним серверам.
- Минимальные права в [`manifest.json`](dzen-adblock/manifest.json): только `declarativeNetRequest` и `host_permissions` для `*://dzen.ru/*` и `*://*.dzen.ru/*`.
- Весь исходный код расширения состоит из 4 небольших файлов (~400 строк суммарно) и легко проверяется глазами.

---

## Структура репозитория

```text
.
├── dzen-adblock/
│   ├── manifest.json         # Конфигурация Manifest V3 без Service Worker
│   ├── rules.json            # Статические правила declarativeNetRequest
│   ├── dzen.css              # Синхронное скрытие рекламных слотов на document_start
│   └── dzen-main.js          # Обход антиадблока «Дзен Про» и обфусцированных скелетонов
├── scripts/
│   └── sync_dzen_adblock.sh  # Проверка и синхронизация с локальной папкой браузера (macOS/Linux)
├── LICENSE                   # Лицензия MIT
└── README.md
```

---

## Лицензия

Проект распространяется под лицензией [MIT](LICENSE).
