# Planejamento Estratégico para Igrejas

Sistema web para conduzir o planejamento estratégico de uma igreja, do diagnóstico ao plano de ações por área, com exportação para **Excel, PowerPoint, PDF e Word**.

## Publicar na Cloudflare

[Publicar o portal da ADRB](https://deploy.workers.cloudflare.com/?url=https://github.com/Christian-Mariz/multimidia-strategy)

Entre na conta Cloudflare, escolha um projeto próprio para a ADRB e confirme o banco D1. Defina o segredo `APP_PASSWORD` com um código privado escolhido por você. Se o assistente não pedir o código, adicione-o nas configurações de variáveis e segredos do Worker e publique a alteração. O portal exige esse código para criar o primeiro administrador. Guarde-o fora do repositório.

O Worker cria as tabelas na primeira abertura. Acesse o endereço HTTPS publicado, cadastre o administrador e use **Equipe** para criar os demais acessos. O D1 começa vazio em novas instalações. Na Cloudflare, somente o administrador cria, renomeia e exclui planos. Em **Acessos do plano**, ele marca quem pode abrir, editar e exportar cada plano. Na atualização de um portal que já contém planos, os dados e contas são preservados, mas os planos ficam inicialmente restritos ao administrador até ele liberar cada acesso. Essa regra de permissões por plano é da versão Cloudflare. As exportações são geradas no navegador e as bibliotecas são servidas pelo próprio portal.

Para testar a versão Cloudflare localmente com Node 22.12 ou superior, execute `npm ci`, defina `APP_PASSWORD` em `.dev.vars` e rode `npx wrangler dev`. Para conferir o pacote, use `npx wrangler deploy --dry-run`.

## O que o sistema faz

**Parte 1: Planejamento**
- Diagnóstico com 30 perguntas em 8 blocos e barra de progresso
- Missão, visão e valores, com a explicação de cada item
- Análise SWOT
- Leitura do diagnóstico (contradições, dados que faltam, congregações, nova geração)
- Objetivos e metas (eixo, meta, indicador, situação atual, responsável, prazo)
- Cronograma por fases e orçamento

**Parte 2: Plano de ações por área** (14 áreas: acolhimento, discipulado, jovens, crianças, mulheres, homens, louvor, multimídia, missões, ação social, finanças, governança, congregações e marco principal). Cada área tem necessidade e tabela de ações com responsável, prazo, custo e status.

**Sistema**
- Vários planos (por exemplo, Matriz e cada congregação), com criar, renomear e excluir
- Salvamento automático em SQLite
- Login individual e cadastro da equipe pelo administrador
- API REST e testes automatizados

## Identidade visual

Tema escuro com quatro cores: `#0B110D` (fundo), `#18241B` (superfícies), `#BCFF40` (destaque) e `#F5F5F5` (texto). As mesmas cores valem para os arquivos exportados (capa e cabeçalhos de tabela). Para trocar, edite as variáveis no topo de `public/style.css` e as constantes no topo de `src/exports.js`.

## Como rodar

```bash
npm install
npm start          # http://localhost:3000
npm test
```

Com Docker:

```bash
docker build -t planejamento .
docker run -p 3000:3000 -v planejamento-data:/data -e APP_PASSWORD=troque-esta-senha planejamento
```

## Configuração

| Variável | Padrão | Função |
|---|---|---|
| `PORT` | 3000 | Porta do servidor |
| `DB_FILE` | `data/planejamento.db` | Caminho do banco SQLite |
| `APP_PASSWORD` | vazio | Código de primeiro acesso usado apenas para criar o administrador |

No primeiro acesso a `/`, crie a conta de administrador com nome, e-mail, senha individual e código de primeiro acesso. Se `APP_PASSWORD` estiver vazia, o servidor exibe um código temporário no terminal ao iniciar. Em instalações existentes, use a antiga senha compartilhada como código de primeiro acesso. Os planos continuam no mesmo banco.

Depois de entrar, abra **Equipe → Cadastrar pessoa**. Cada membro usa seu próprio e-mail e senha para trabalhar nos planos compartilhados. Somente o administrador pode cadastrar e listar contas. As sessões duram 12 horas. Em hospedagem com HTTPS terminado por proxy, configure `COOKIE_SECURE=1`.

## API

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/schema` | Perguntas, tabelas e áreas |
| GET, POST | `/api/plans` | Lista e cria planos |
| GET, PUT, DELETE | `/api/plans/:id` | Lê, salva e exclui um plano |
| GET | `/api/plans/:id/export/:fmt` | Baixa `xlsx`, `pptx`, `pdf` ou `docx` |

## Estrutura

```
src/content.js   perguntas, tabelas, áreas e montagem do modelo de exportação
src/store.js     persistência SQLite
src/exports.js   geradores de xlsx, pptx, pdf e docx
src/app.js       rotas da API
public/          interface web
test/            testes
```

## Publicar no seu GitHub

Com o [GitHub CLI](https://cli.github.com) instalado e autenticado (`gh auth login`):

```bash
./scripts/publish-github.sh                              # repositório privado
./scripts/publish-github.sh meu-nome --public            # nome e visibilidade à escolha
```

## Próximos passos sugeridos

- Sugestão automática de ações a partir do diagnóstico, usando a API do Claude
- Acompanhamento de status com painel de indicadores
