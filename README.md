# Tablo — Табло

[Сайт](https://kuzmi4.github.io/tablo/) · [Демо](https://kuzmi4.github.io/tablo/demo/) · [Релизы](https://github.com/kuzmi4/tablo/releases)

[![Tablo](store/website.jpg)](https://kuzmi4.github.io/tablo/?lang=ru)

Новая вкладка для Chrome и Firefox: сайты на свободной сетке, папки, фоны и значки. Соберите нужные сайты в одном месте и открывайте их с новой вкладки. Интерфейс на русском.

**Полностью локальный.** Нет аккаунта, аналитики и серверов разработчика: настройки, ссылки и изображения хранятся в профиле браузера. Сам Tablo обращается в сеть только за значками сайтов. Веб-поиск использует поисковую систему браузера. Подробнее — в [политике конфиденциальности](PRIVACY.md).

## Установка

**Chrome** · [tablo-chrome.zip](https://github.com/kuzmi4/tablo/releases/latest/download/tablo-chrome.zip)

1. Распакуйте архив в постоянную папку.
2. Откройте `chrome://extensions/`, включите режим разработчика и нажмите «Загрузить распакованное расширение».
3. Выберите папку с `manifest.json` и откройте новую вкладку.

**Firefox 140+** · [tablo-firefox.zip](https://github.com/kuzmi4/tablo/releases/latest/download/tablo-firefox.zip)

1. Распакуйте архив в постоянную папку.
2. Откройте `about:debugging#/runtime/this-firefox` и нажмите «Загрузить временное дополнение…».
3. Выберите `manifest.json`. Дополнение работает до перезапуска Firefox; для постоянной установки нужна подпись Mozilla (addons.mozilla.org).
4. В Firefox обычные значки сайтов не берутся из Chrome: Tablo покажет инициалы или сохранённые значки после «Улучшить значки сайтов».

**Обновление.** Сделайте резервную копию JSON в настройках, замените файлы и нажмите ↻ в Chrome или заново загрузите временное дополнение в Firefox. Расширение не удаляйте.

## Разработка

`bash build.sh` (Node.js 22, Python 3) проверяет код и тесты, синхронизирует демо в `docs/demo` и собирает `tablo-store.zip`, `tablo-firefox.zip` и `build/firefox`.

Chrome: загрузите папку `extension` как распакованное расширение. Firefox: загрузите `build/firefox/manifest.json` через `about:debugging`.

[Подготовка публикации](store/README.md) · [Обратная связь](https://github.com/kuzmi4/tablo/issues)
