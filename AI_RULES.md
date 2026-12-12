# AI_RULES.md

## Tech Stack
- **React** com TypeScript — framework principal para UI
- **React Router** — rotas definidas em `src/App.tsx`
- **Tailwind CSS** — estilização de todos os componentes (classes utilitárias)
- **shadcn/ui** — componentes de UI base (Button, Card, Dialog, Table, Input, Select, Badge, Tabs, etc.)
- **lucide-react** — ícones
- **Supabase JS** (`@supabase/supabase-js`) — sincronização opcional na nuvem (dados também ficam em `localStorage`)
- **localStorage** — persistência local dos dados por loja

## Regras de Bibliotecas
- **Estilização**: Sempre use Tailwind CSS classes. Não crie arquivos CSS separados.
- **Componentes de UI**: Use componentes do shadcn/ui quando disponíveis. Não edite os arquivos do shadcn/ui — crie novos componentes se precisar modificar.
- **Ícones**: Use `lucide-react` para todos os ícones.
- **Rotas**: Mantenha todas as rotas em `src/App.tsx`. Não use rotas embutidas em páginas.
- **Páginas**: Coloque páginas em `src/pages/`. A página principal é `src/pages/Index.tsx`.
- **Componentes**: Coloque componentes reutilizáveis em `src/components/`.
- **Persistência**: Dados ficam em `localStorage` (chave por loja) e são sincronizados com Supabase quando disponível.
- **Idioma**: Português do Brasil (pt-BR) para textos, moeda (R$) e datas.