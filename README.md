# AetherCore RAG interface

React + TypeScript + Vite frontend для запланированного RAG-приложения. Корпус и компания вымышлены. Интерфейс на английском; серверная логика остаётся в n8n.

Реализованы:

- `/chat` — готовый `@n8n/chat`, три примера вопросов, Markdown-цитаты, ожидание и сообщение об ошибке. После ошибки вопрос можно отправить снова. История остаётся в открытом виджете; вопросы обрабатываются независимо.
- `/admin/documents` — загрузка PDF/TXT/MD до 10 MiB, title/source_url, таблица реестра, поиск, фильтр, серверная сортировка и пагинация по 20 строк; Download, Reindex, Delete с подтверждением названия.
- `/sources/:chunkId` — экранированный текст, название, версия и страница при наличии; безопасная ссылка на оригинал, если она предоставлена API. Устаревший источник получает отдельное состояние 404.
- Опрос раз в 2.5 секунды, пока есть обнаруженные незавершённые задания, в том числе начатые из интерфейса и скрытые текущими фильтрами. После завершения, ошибки или ухода со страницы опрос останавливается. Даты показываются в часовом поясе браузера.
- Состояния загрузки, пустого списка, ошибок, повтора, дубликата загрузки и истёкшей сессии.

## Локальный запуск

Node.js 22.12+ или 24+, npm.

```sh
npm ci
# Только если .env ещё нет:
cp -n .env.example .env
npm run dev
```

Открыть <http://localhost:5173>. `.env` используется только Vite-сервером:

| Переменная | Значение |
| --- | --- |
| `N8N_ORIGIN` | По умолчанию `http://localhost:5680` |
| `RAG_WEBHOOK_KEY` | Существующий локальный секрет admin Webhook |
| `N8N_CHAT_PATH` | Точный path production Chat URL, например `/webhook/<id>/chat` |
| `N8N_SOURCE_PATH` | Production path Source Webhook без `/:chunkId` и завершающего `/`, например `/webhook/<webhookId>/rag/sources`. По умолчанию `/webhook/rag/sources` |

Не использовать `VITE_*` для секретов. Proxy добавляет `X-RAG-Local-Key` только к admin-запросам. В браузере используются относительные `/api/...`, `X-Requested-With: RAG-Frontend` и same-origin cookies. Dev server слушает только localhost на фиксированном порту 5173; изменяющие запросы проверяются на origin и frontend header. `.env` и локальные skills исключены из Git.

## Ожидаемый API

Типы и проверка JSON-ответов находятся в `src/api.ts`. Основа — [план](https://github.com/bob/upwork/blob/main/RAG-corp/docs/n8n-rag-react-lightsail-implementation-plan.md) и [инструкции workflow](https://github.com/bob/upwork/blob/main/RAG-corp/docs/local-n8n-workflows.md).

| Запрос | Ожидаемый ответ |
| --- | --- |
| `GET /api/admin/documents?page=1&limit=20&q=...&status=...&sort=uploaded_at&order=desc` | `{items, total, page, limit}` |
| `POST /api/admin/documents` | Multipart `file`, `title`, `source_url`; `{document_id, status, job_id?}` |
| `GET /api/admin/documents/:id` | `{document, latest_job?}`; нужен для отслеживания скрытых фильтром заданий |
| `GET /api/admin/documents/:id/download` | Оригинал с `Content-Disposition: attachment` |
| `POST /api/admin/documents/:id/reindex` | `{document_id, status, job_id?}` |
| `DELETE /api/admin/documents/:id` | `{document_id, status, job_id?}` |
| `GET /api/sources/:chunkId` | `{chunk_id, document_id, title, content, version_id, page?, source_url?, corpus_metadata?}` |
| `POST /api/chat` | Нативный протокол `@n8n/chat`: `action`, `sessionId`, `chatInput`; ответ с `output` |

Ошибки: HTTP 4xx/5xx, `{error: {code, message}, request_id?}`. HTML или неожиданный JSON вместо результата приводят к понятной ошибке. Upload с `job_id` означает принятую индексацию, без него — уже существующий файл.

Сортировка: `sort` принимает `uploaded_at` или `title`; `order` — `asc` или `desc`. Это конкретизация требования сортировки из общего плана. В текущей инструкции List SQL сортировка пока зафиксирована по uploaded_at DESC: для работы всех вариантов серверу потребуется поддержать эти параметры по разрешённому списку до LIMIT/OFFSET. Frontend не сортирует отдельную страницу, выдавая её за весь набор.

Dev proxy отображает `/api/admin/*` → `/webhook/rag/admin/*`, `/api/sources/<chunkId>` → `N8N_SOURCE_PATH/<chunkId>` и `/api/chat` → `N8N_CHAT_PATH`. У динамического Source Webhook n8n добавляет UUID ноды перед `rag/sources/:chunkId`: копировать адрес из поля **Production URL**, а не составлять его только из поля Path. После изменения `.env` перезапустить `npm run dev`.

## Подключение n8n и публикация

По просьбе пользователя существующие workflow **не изменялись и не дополнялись**. Frontend реализован для готового API. Когда backend будет готов:

1. Опубликовать соответствующие endpoints, включая Download/Reindex/Delete. `/me` интерфейсу не нужен: права проверяются при каждом admin-запросе.
2. В существующем Chat Trigger выбрать Embedded Chat, подходящий режим доступа, CORS `http://localhost:5173` для локального запуска, Load Previous Session off и Response Mode When Last Node Finishes. Указать его path в `.env`.
3. Ответы чата должны содержать ссылки `/sources/<chunkId>` вместо прямого JSON-webhook URL.
4. Для production собрать `npm run build`, раздавать `dist/` через Nginx с SPA fallback на `index.html`; `/api/*` проксировать отдельно, без HTML fallback. Защитить `/admin/*` и `/api/admin/*` через запланированный oauth2-proxy. API должен возвращать 401/403 при отсутствии доступа; интерфейс предлагает `/oauth2/start?rd=%2Fadmin%2Fdocuments`.

`npm run preview` показывает только статическую сборку. Dev secret/proxy не заменяют production OAuth. Развёртывание Nginx, Google-входа и AWS в эту реализацию не входит.

Для существующей ноды `RAG 10 Chat → Final Answer` строка формирования ссылки:

```js
const link = s => '/sources/' + s.chunk_id;
```

После публикации изменения отправить вопрос снова: ссылки в уже полученных ответах не изменятся. Страница React загружает JSON через `/api/sources/<chunkId>`; прямой webhook URL предназначен для API, а не для просмотра источника пользователем.

## Проверки

```sh
npm test
npm run test:coverage
npm run build
```

Тесты проверяют API-контракт, загрузку и дубликаты, подтверждение удаления, конфликты, фильтры/пагинацию, опрос и его остановку, 401/404, экранирование источника, proxy и настоящий n8n-виджет с тестовым HTTP-ответом. Браузерная проверка выполнена в Chrome на desktop и ширине 390 px с временным тестовым API; это не проверка индексации или модели n8n.

Готовый chat-виджет закреплён на `1.47.3` и загружается отдельным chunk. Его bundle около 1.49 MB (около 498 kB gzip); предупреждение Vite о размере ожидаемо. `npm audit` выявляет уязвимости в транзитивных зависимостях `@n8n/chat`, в том числе Markdown-парсере. Совместимые обновления применены; принудительный downgrade виджета не выполнялся. Перед публичным деплоем нужно обновление upstream-пакета и повторная проверка: успешные UI-тесты не означают отсутствия этих уязвимостей.

Журнал реализации и проверок: [WORK_LOG.md](WORK_LOG.md).
