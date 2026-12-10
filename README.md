# Bolso Rico

Aplicativo web de controle financeiro pessoal, com visual de app de celular e
estilo de banco digital. O usuário acompanha salário, despesas do mês e
compras parceladas, com gráficos em formato de rodinha que mostram quanto já
foi usado e quanto ainda está disponível.

## Funcionalidades

- **Conta de usuário** — cadastro e login com e-mail e senha, Google e Apple
  (Supabase Auth), com recuperação de senha.
- **Início** — salário e limite do cartão em blocos separados, cada um com
  sua rodinha: a do crédito mostra limite total, valor utilizado por produto
  e crédito disponível; a do salário mostra as despesas do mês e o saldo
  restante. Cada despesa e cada produto parcelado tem uma cor própria.
- **Despesas** — cadastro das despesas do mês, com navegação para ver meses
  anteriores e próximos.
- **Compras parceladas** — cadastro com nome do produto, valor total e
  quantidade de parcelas (até 12x). O valor de cada parcela é calculado na
  hora e a lista de parcelas é gerada já com os meses (dezembro, janeiro,
  fevereiro...). Dá para cadastrar compra nova ou antiga, abrir a lista
  tocando no produto e pagar uma parcela de cada vez, liberando o crédito
  conforme paga.
- **Perfil** — nome e foto do usuário, com a foto aparecendo também no botão
  Perfil das abas inferiores.
- **Painel administrativo** — usuário administrador vê o total e a lista de
  usuários cadastrados.
- **Instalável (PWA)** — `manifest.json` e ícone em `assets/icone.svg`
  permitem instalar no celular, tablet e PC com o nome Bolso Rico.

A navegação é por abas fixas na parte inferior da tela: **Início, Despesas,
Parcelas e Perfil**.

## Tecnologias

- HTML, CSS e JavaScript (sem framework)
- Supabase (autenticação, banco de dados PostgreSQL e Row Level Security)
- PWA (manifest e ícone vetorial)

## Estrutura do projeto

| Arquivo | Descrição |
| --- | --- |
| `index.html` | Tela principal do aplicativo |
| `bolso-rico.css` | Visual completo do app |
| `jscript.js` | Login, cadastro, perfil e painel administrativo |
| `financeiro.js` | Salário, despesas, parcelas e rodinhas |
| `config.js` | Endereço do Supabase e chave pública (anon) |
| `supabase.sql` | Tabelas e políticas de segurança do banco |
| `manifest.json` | Configuração para instalar como aplicativo |
| `assets/icone.svg` | Ícone do aplicativo |

## Convenções do projeto

- O repositório mantém só os arquivos oficiais listados na estrutura acima.
- Atualizações de visual ou de funcionamento são feitas **nos arquivos
  existentes** (`index.html`, `bolso-rico.css`, `jscript.js` e
  `financeiro.js`), sem criar um arquivo novo a cada mudança.
- Cada commit tem uma mensagem clara dizendo o que mudou, sem repetir a
  mesma mensagem várias vezes.

## Como rodar

Sirva a pasta com um servidor local, por exemplo:

```bash
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## Banco de dados

Execute `supabase.sql` no SQL Editor do Supabase para criar as tabelas
`moneytrack_dados` e `moneytrack_admins` e as políticas de segurança.
A URL e a chave pública (anon) do projeto ficam em `config.js`. Nunca coloque
a chave secreta (service role) no código.

## Virar administrador

1. Crie sua conta normalmente no Bolso Rico e confirme o e-mail.
2. No Supabase, abra **Authentication > Users** e copie o `id` do seu usuário.
3. No **SQL Editor**, execute trocando o id:

```sql
insert into public.moneytrack_admins (user_id)
values ('COLE-SEU-ID-AQUI')
on conflict do nothing;
```

4. Saia e entre de novo no Bolso Rico. Você cai direto no painel
   administrativo, com o total e a lista de usuários cadastrados.

## Login com Google e Apple

Os botões já estão na tela. Para funcionarem, ative cada provedor no Supabase
em **Authentication > Providers** (Google e Apple) e cadastre a URL do site
em **Authentication > URL Configuration > Redirect URLs**.
O login com Apple também exige uma conta paga de desenvolvedor da Apple.
