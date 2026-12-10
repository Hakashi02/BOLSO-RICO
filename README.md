# Bolso Rico

Sistema de controle financeiro pessoal feito com HTML, CSS, JavaScript e Supabase.
O ícone do app fica em `assets/icone.svg` e o `manifest.json` permite instalar
como aplicativo (PWA) no celular, tablet e PC com o nome Bolso Rico.

## O que tem

- Login e cadastro com e-mail e senha, Google e Apple (Supabase Auth)
- Salário, entradas, saídas, despesas e compras parceladas
- Visão geral, calendário, histórico e previsão financeira
- Dados salvos por usuário no Supabase, com Row Level Security

## Como rodar

Abra `index.html` em um servidor local, por exemplo:

```bash
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## Banco de dados

Execute `supabase.sql` no SQL Editor do Supabase para criar as tabelas
`moneytrack_dados` e `moneytrack_admins` e as políticas de segurança.
A URL e a chave pública (anon) do projeto ficam em `config.js`.

## Virar administrador

1. Crie sua conta normalmente no Bolso Rico e confirme o e-mail.
2. No Supabase, abra **Authentication > Users** e copie o `id` do seu usuário.
3. No **SQL Editor**, execute trocando o id:

```sql
insert into public.moneytrack_admins (user_id)
values ('COLE-SEU-ID-AQUI')
on conflict do nothing;
```

4. Saia e entre de novo no Bolso Rico. Você cai direto no painel administrativo,
   com o total e a lista de usuários cadastrados.

## Login com Google e Apple

Os botões já estão na tela. Para funcionarem, ative cada provedor no Supabase em
**Authentication > Providers** (Google e Apple) e cadastre a URL do site em
**Authentication > URL Configuration > Redirect URLs**.
O login com Apple também exige uma conta paga de desenvolvedor da Apple.
