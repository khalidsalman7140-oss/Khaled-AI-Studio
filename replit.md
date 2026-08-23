# Khaled AI Studio

استوديو عربي يساعد المستخدم على تحويل الأفكار إلى خطط، ومراجعة الملفات والمشاريع، والتحدث مع وكيل ذكي بالصوت أو الكتابة.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/khaled-ai-studio/src/App.tsx` — مساحة العمل، المحادثة، رفع الملفات، الصوت، والصفحات التعريفية.
- `artifacts/khaled-ai-studio/src/index.css` — هوية الاستوديو وتنسيق RTL والاستجابة.
- `artifacts/khaled-ai-studio/public/profile_1787466317007.jpg` — صورة الباشمهندس خالد المستخدمة في الهوية.

## Architecture decisions

- الواجهة تعمل محليًا في المتصفح أولًا لتوفير تجربة فورية حتى قبل ربط مزود الذكاء الاصطناعي.
- الاستماع والنطق العربيان يعتمدان على Web Speech APIs مع رسائل واضحة عند عدم دعم المتصفح.
- الملفات النصية الشائعة تُقرأ محليًا ولا تُرسل خارج المتصفح في هذه النسخة.

## Product

مساحة عمل عربية RTL فيها دردشة خالد AI، إدخال صوتي، نطق للردود، رفع وتحليل أولي للملفات النصية، ومداخل لمراجعة المشاريع وخدمات الطلاب وتحليل البيانات وصفحة عن المالك.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
