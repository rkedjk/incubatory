# incubatory

Локальный планировщик инкубатория с backend на `FastAPI + SQLite3` и frontend на `React + TypeScript + Vite`.

## Возможности MVP

- главный экран `Heatmap + Timeline` для обзора сезона;
- русскоязычный интерфейс в светлой палитре Catppuccin Latte;
- справочники оборудования, камер и видов птицы;
- preview партии с конфликтами и предупреждениями;
- сохранение партий в SQLite и seed-данные для демо;
- backend- и frontend-автотесты.

## Структура

- `src/incubatory/` — backend-приложение, API, модели и доменные правила;
- `frontend/` — React SPA;
- `tests/` — backend-тесты `pytest`;
- `alembic/` — миграции БД;
- `data/` — локальная SQLite база;
- `run-local.sh` — основной локальный запуск без Docker;
- `run-docker.sh` — основной запуск через Docker Compose.

## Локальный запуск

```bash
./run-local.sh
```

Фиксированные порты:

- UI: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:8000`
- SQLite: `./data/incubatory.sqlite3`

Скрипт сам:

- создаёт `.venv`, если его ещё нет;
- ставит backend-зависимости при первом запуске;
- ставит frontend-зависимости при первом запуске;
- поднимает backend на `8000`;
- поднимает Vite dev server на `5173`;
- пишет логи в `.run/backend.log` и `.run/frontend.log`.

## Docker запуск

```bash
./run-docker.sh
```

Фиксированные порты:

- UI: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:8000`

База монтируется из рабочей директории в `./data/incubatory.sqlite3`.

Остановить контур:

```bash
docker compose down
```

## Проверки

```bash
.venv/bin/pytest
cd frontend && npm test
cd frontend && npm run build
```
